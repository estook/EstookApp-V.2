import {
  conSusLetras,
  dondeSeConsumio,
  laLineaDeUnaParte,
  laLineaSinPlatos,
  lasLetrasDelLocal,
  lasLineasConDescuento,
  loConsumido,
  noDicePlatos,
  repartirPorTipo,
  type Descuento,
  type LineaDelTicket,
  type LoCobradoSinInternet,
  type LoConsumido,
  type UnPago,
} from '@estook/dominio';
import type { LoCobradoDeLaMesa } from '../caja/tipos.ts';
import type {
  CobroPendienteEnLaMesa,
  CuentaEnElPlano,
  ElPlano,
  LaMesa,
  PlatoDeLaCuenta,
} from '../datos/tipos.ts';
import { lasLineasConSuIva } from '../logica/elIva.ts';
import type { DejadoEnLaCaja } from './laCaja.ts';
import {
  loQueEspera,
  type CobroGuardado,
  type CosaPorSubir,
  type PlatoGuardado,
} from './laCola.ts';

/**
 * **Cobrar sin internet, en la pantalla** (M20C · 2, decisión 0157; maqueta del 29-nov, pestañas 3 a
 * 5). Cálculo puro, sin red: dónde se puede cobrar, la mesa con lo pedido y lo cobrado sin internet,
 * y el cobro armado **con las mismas reglas que Estook** (`loQueCubre` en el servidor), para que el
 * justificante diga lo mismo que dirá el ticket y que al subir cuadre al céntimo.
 */

/**
 * **Dónde se cobra sin internet**:
 *
 *   · `en_la_caja`     dentro de la caja para Windows: se cobra todo y lo guarda su disco
 *   · `por_la_caja`    un comandero que llega a la caja por el wifi del local: cobra en la mesa
 *   · `no_llega`       un comandero que no llega a la caja: toma nota y dice dónde cobrar
 *   · `web`            una caja abierta en el navegador: sin internet no cobra, ofrece la caja
 *   · `sin_caja`       el local no tiene la caja para Windows: sin internet no se cobra
 */
export type DondeSeCobraSinInternet =
  'en_la_caja' | 'por_la_caja' | 'no_llega' | 'web' | 'sin_caja';

export function dondeSeCobraSinInternet(como: {
  /** Esta pantalla está dentro del programa de la caja para Windows. */
  readonly enElPrograma: boolean;
  /** El aparato tiene cajón (es una caja). */
  readonly conCajon: boolean;
  /** El local tiene caja de centro y este aparato sabe hablarle. */
  readonly hayCaja: boolean;
  /** La última vez se llegó a ella; nulo si aún no se ha probado. */
  readonly llega: boolean | null;
}): DondeSeCobraSinInternet {
  if (como.enElPrograma) return como.hayCaja ? 'en_la_caja' : 'sin_caja';
  if (como.conCajon) return 'web';
  if (!como.hayCaja) return 'sin_caja';
  return como.llega === false ? 'no_llega' : 'por_la_caja';
}

// ── La mesa, con lo guardado ─────────────────────────────────────────────────

/** Lo cobrado sin internet de una cuenta, en su orden. */
export function losCobrosGuardados(
  cuentaId: string,
  cola: readonly CosaPorSubir[],
): readonly CobroGuardado[] {
  return loQueEspera(cola).flatMap((c) =>
    c.cuentaId === cuentaId && c.cobro !== undefined ? [c.cobro] : [],
  );
}

/** Los platos pedidos sin internet en una cuenta, con su id, aún sin subir. */
export function losPlatosGuardados(
  cuentaId: string,
  cola: readonly CosaPorSubir[],
): readonly PlatoGuardado[] {
  return loQueEspera(cola).flatMap((c) =>
    c.cuentaId === cuentaId && c.nombre === 'pedir' ? (c.platos ?? []) : [],
  );
}

export function comoPlatoDeLaCuenta(p: PlatoGuardado): PlatoDeLaCuenta {
  return {
    id: p.id,
    platoId: p.platoId ?? null,
    menuId: p.menuId ?? null,
    parteDe: p.parteDe,
    nombre: p.nombre,
    cantidad: p.cantidad,
    precioCentimos: p.precioCentimos,
    destino: 'ninguno',
    pase: null,
    nota: null,
    // Lo guardado sin internet se pidió con «Mandar»: va camino de la cocina, y se cobra (0167).
    estado: 'en_espera',
    salioEn: null,
    motivoDeQuitar: null,
    vuelve: null,
    // Lo que es para Hacienda (0185, 1 · 2), si se guardó: si no, lo que propone su nombre.
    ...(p.paraHacienda === undefined ? {} : { paraHacienda: p.paraHacienda }),
    ...(p.precioDeCartaCentimos === undefined
      ? {}
      : { precioDeCartaCentimos: p.precioDeCartaCentimos }),
  };
}

/** Lo ya cobrado de la cuenta: lo que dice Estook y lo cobrado aquí sin internet. */
export function loCobradoConLoGuardado(
  deEstook: LoCobradoDeLaMesa | undefined,
  guardados: readonly CobroGuardado[],
): LoCobradoDeLaMesa {
  const base = deEstook ?? { importe: 0, lineas: [], partes: null };
  if (guardados.length === 0) return base;
  const conParte = guardados.flatMap((g) => (g.parte === null ? [] : [g.parte]));
  const de = base.partes?.de ?? conParte[0]?.de ?? null;
  return {
    importe: base.importe + guardados.reduce((s, g) => s + g.importe, 0),
    lineas: [...base.lineas, ...guardados.flatMap((g) => g.lineas)],
    partes:
      de === null
        ? null
        : { de, pagadas: [...(base.partes?.pagadas ?? []), ...conParte.map((p) => p.parte)] },
  };
}

/**
 * **La mesa para cobrar**: lo que dice Estook (o lo último que leyó el aparato), con los platos pedidos
 * y lo cobrado sin internet. Sin nada guardado, la misma mesa.
 */
export function laMesaConLoGuardado(mesa: LaMesa, cola: readonly CosaPorSubir[]): LaMesa {
  const yaEstan = new Set(mesa.platos.map((p) => p.id));
  const nuevos = losPlatosGuardados(mesa.cuentaId, cola).filter((p) => !yaEstan.has(p.id));
  const cobros = losCobrosGuardados(mesa.cuentaId, cola);
  if (nuevos.length === 0 && cobros.length === 0) return mesa;
  return {
    ...mesa,
    platos: [...mesa.platos, ...nuevos.map(comoPlatoDeLaCuenta)],
    totalCentimos:
      mesa.totalCentimos + nuevos.reduce((s, p) => s + p.precioCentimos * p.cantidad, 0),
    cobrado: loCobradoConLoGuardado(mesa.cobrado, cobros),
  };
}

/** Si la mesa quedó pagada del todo sin internet: en el plano sale libre, como al cobrar con red. */
export function cobradaSinInternet(cuentaId: string, cola: readonly CosaPorSubir[]): boolean {
  return losCobrosGuardados(cuentaId, cola).some((c) => c.liberada);
}

/** El plano sin las mesas cobradas del todo sin internet: quedan libres para la siguiente. */
export function elPlanoSinLoCobrado(plano: ElPlano, cola: readonly CosaPorSubir[]): ElPlano {
  const cobradas = new Set(
    loQueEspera(cola).flatMap((c) =>
      c.cobro?.liberada === true && c.cuentaId !== undefined ? [c.cuentaId] : [],
    ),
  );
  return elPlanoSinLasCuentas(plano, cobradas);
}

/**
 * El plano con esas mesas ya libres. También al liberarla o anularla con internet (0206): en cuanto el
 * servidor dice que sí, la mesa sale libre, sin esperar a releer la sala entera.
 */
export function elPlanoSinLasCuentas(plano: ElPlano, cobradas: ReadonlySet<string>): ElPlano {
  if (cobradas.size === 0) return plano;
  return {
    ...plano,
    zonas: plano.zonas.map((z) => ({
      ...z,
      mesas: z.mesas.map((m) =>
        m.cuenta !== null && cobradas.has(m.cuenta.cuentaId)
          ? { ...m, cuenta: null, estado: 'libre' }
          : m,
      ),
    })),
    sinMesa: plano.sinMesa.filter((c) => !cobradas.has(c.cuentaId)),
    tocaMarchar: plano.tocaMarchar.filter((t) => !cobradas.has(t.cuentaId)),
  };
}

/** Lo que un comandero dejó en efectivo sin internet, como un cobro pendiente de la mesa. */
export function comoPendiente(d: DejadoEnLaCaja): CobroPendienteEnLaMesa {
  return {
    id: d.lo.id,
    que: d.lo.que,
    lineas: d.lo.lineasIds,
    parte: d.lo.parte,
    de: d.lo.de,
    importe: d.lo.totalCentimos,
    enEfectivo: d.lo.enEfectivo,
    yaPagado: d.lo.yaPagado.map((p) => ({
      forma: p.forma === 'bizum' || p.forma === 'cheque' ? p.forma : 'tarjeta',
      importe: p.importe,
    })),
    por: d.lo.quien.nombre,
    desde: d.lo.dejadoEn,
    ...(d.lo.descuento === undefined ? {} : { descuento: d.lo.descuento }),
    ...(d.lo.entregado === undefined ? {} : { entregado: d.lo.entregado }),
    ...(d.lo.propina === undefined ? {} : { propina: d.lo.propina }),
    sinInternet: {
      lineas: d.lo.lineas,
      liberada: d.lo.liberada,
      camarero: d.lo.camarero,
      ...(d.lo.consumido === undefined ? {} : { consumido: d.lo.consumido }),
    },
  };
}

/**
 * **El plano de la caja, con lo que dejaron los comanderos sin internet** (0157): «Efectivo pendiente»
 * en su mesa para cobrarlo; si la caja no conoce la mesa (se abrió sin internet en el móvil), aparte.
 * Lo ya cobrado no sale.
 */
export function elPlanoConLoDejado(plano: ElPlano, dejados: readonly DejadoEnLaCaja[]): ElPlano {
  const vivos = dejados.filter((d) => d.cobradoCon === null);
  if (vivos.length === 0) return plano;
  const conPendientes = (cuenta: CuentaEnElPlano): CuentaEnElPlano => {
    const suyos = vivos.filter((d) => d.lo.cuentaId === cuenta.cuentaId);
    if (suyos.length === 0) return cuenta;
    const yaEstan = new Set((cuenta.pendientes ?? []).map((p) => p.id));
    return {
      ...cuenta,
      pendientes: [
        ...(cuenta.pendientes ?? []),
        ...suyos.filter((d) => !yaEstan.has(d.lo.id)).map(comoPendiente),
      ],
    };
  };
  const conocidas = new Set([
    ...plano.zonas.flatMap((z) =>
      z.mesas.flatMap((m) => (m.cuenta === null ? [] : [m.cuenta.cuentaId])),
    ),
    ...plano.sinMesa.map((c) => c.cuentaId),
  ]);
  const desconocidas = vivos.filter((d) => !conocidas.has(d.lo.cuentaId));
  return {
    ...plano,
    zonas: plano.zonas.map((z) => ({
      ...z,
      mesas: z.mesas.map((m) =>
        m.cuenta === null ? m : { ...m, cuenta: conPendientes(m.cuenta) },
      ),
    })),
    sinMesa: [
      ...plano.sinMesa.map(conPendientes),
      ...desconocidas.map((d): CuentaEnElPlano => ({
        cuentaId: d.lo.cuentaId,
        titulo: d.lo.titulo,
        tipo: 'barra',
        personas: null,
        camarero: d.lo.camarero ?? d.lo.quien.nombre,
        camareroId: d.lo.quien.id,
        iniciales: d.lo.quien.nombre.slice(0, 2).toUpperCase(),
        esMia: false,
        minutos: 0,
        totalCentimos: d.lo.totalCentimos,
        porPases: false,
        notaParaCocina: null,
        conPrisa: false,
        cocinaLlamaEn: null,
        loSiguiente: { que: 'cobrar' },
        suCamareroSeHaIdo: false,
        pendientes: [comoPendiente(d)],
      })),
    ],
  };
}

// ── El cobro ─────────────────────────────────────────────────────────────────

export type LoQueSeCobraSinInternet =
  | { readonly que: 'toda' }
  | { readonly que: 'parte'; readonly parte: number; readonly de: number }
  | { readonly que: 'platos'; readonly lineas: readonly string[] };

function enElTicket(
  mesa: LaMesa,
  platos: readonly PlatoDeLaCuenta[],
  deLaCuenta: readonly PlatoDeLaCuenta[],
): LineaDelTicket[] {
  // **Con los tipos del local** (0185, 1 · 2), cada línea con su IVA y su letra, y el menú para llevar
  // repartido, como lo hará Estook. Una API de antes no los dice: el del local, como siempre.
  if (mesa.iva != null) {
    return lasLineasConSuIva(mesa.tipo, platos, mesa.iva, undefined, deLaCuenta).map((l) => ({
      cantidad: l.cantidad,
      nombre: l.nombre,
      importeCentimos: l.importe,
      tipo: l.tipo,
      ...(l.letra === undefined ? {} : { letra: l.letra }),
      ...(l.menu === undefined ? {} : { menu: l.menu }),
    }));
  }
  // Los platos de un menú sin suplemento no cobran: van dentro de su menú.
  return platos
    .filter((p) => p.precioCentimos > 0)
    .map((p) => ({
      cantidad: p.cantidad,
      nombre: p.nombre,
      importeCentimos: p.precioCentimos * p.cantidad,
    }));
}

/**
 * **Lo que no son platos** (una parte, «el resto»), por tipos (0185, 1 · 2): entre los tipos de lo que
 * lleva la cuenta, en proporción. En la mesa todo va al mismo tipo: una sola línea, como siempre.
 */
function sinPlatos(
  mesa: LaMesa,
  vivas: readonly PlatoDeLaCuenta[],
  nombre: string,
  importe: number,
): LineaDelTicket[] {
  if (mesa.iva == null) return [{ cantidad: 1, nombre, importeCentimos: importe }];
  const tipos = mesa.iva;
  const partes = repartirPorTipo(
    importe,
    lasLineasConSuIva(mesa.tipo, vivas, tipos),
    tipos.restauracion,
  );
  return conSusLetras(partes, lasLetrasDelLocal(tipos)).map((p) => ({
    cantidad: 1,
    nombre,
    importeCentimos: p.importe,
    tipo: p.tipo,
    ...(p.letra === undefined ? {} : { letra: p.letra }),
  }));
}

/** Lo que se cobra de una mesa, y de ello lo que falta por cobrar: «3 Cañas» de 4. */
function loQueSeCobraDe(mesa: LaMesa): {
  readonly vivas: readonly PlatoDeLaCuenta[];
  readonly sinCobrar: readonly PlatoDeLaCuenta[];
} {
  const pagadas = new Set(mesa.cobrado?.lineas ?? []);
  // En una mesa, lo mandado (0167).
  const vivas = mesa.platos.filter(
    (p) => p.estado !== 'quitado' && (mesa.tipo !== 'mesa' || p.estado !== 'sin_mandar'),
  );
  const sinCobrar = vivas
    .filter((p) => !pagadas.has(p.id))
    .map((p) => {
      const ya = mesa.cobrado?.unidades?.[p.id] ?? 0;
      return ya > 0 ? { ...p, cantidad: Math.max(0, p.cantidad - ya) } : p;
    })
    .filter((p) => p.cantidad > 0);
  return { vivas, sinCobrar };
}

/**
 * **Lo consumido en la mesa** (0220), si el ticket no dice platos: lo mismo que guardará Estook al subir.
 * Nulo si los dice, o si este aparato no conoce los platos de la mesa.
 */
export function loConsumidoDelCobro(
  mesa: LaMesa,
  lineas: readonly LineaDelTicket[],
): LoConsumido | null {
  if (!noDicePlatos(lineas)) return null;
  const { vivas, sinCobrar } = loQueSeCobraDe(mesa);
  return loConsumido(sinCobrar, {
    donde: dondeSeConsumio(mesa.tipo),
    pagadoAparte:
      sinCobrar.reduce((s, p) => s + p.cantidad, 0) < vivas.reduce((s, p) => s + p.cantidad, 0),
  });
}

/**
 * **Las líneas del justificante**, como las pondrá Estook en el ticket: la cuenta entera o lo que
 * queda por cobrar de ella, unos platos con los de su menú, una parte igual, o «el resto» si ya se
 * cobró a partes y se pidió algo después.
 */
export function lasLineasDelCobro(
  mesa: LaMesa,
  lo: LoQueSeCobraSinInternet,
  importe: number,
): LineaDelTicket[] {
  const cobrado = mesa.cobrado ?? { importe: 0, lineas: [], partes: null };
  const { vivas, sinCobrar } = loQueSeCobraDe(mesa);
  let lineas: LineaDelTicket[];
  if (lo.que === 'platos') {
    const elegidas = new Set(lo.lineas);
    lineas = enElTicket(
      mesa,
      [
        ...sinCobrar.filter((p) => elegidas.has(p.id)),
        ...sinCobrar.filter((p) => p.parteDe !== null && elegidas.has(p.parteDe)),
      ],
      vivas,
    );
  } else if (lo.que === 'parte') {
    return sinPlatos(mesa, vivas, laLineaDeUnaParte(mesa.titulo, lo.parte, lo.de), importe);
  } else {
    // A partes o con un importe a cuenta, lo que queda no son platos: es «el resto».
    const aPartes =
      cobrado.partes !== null ||
      cobrado.ronda?.como === 'partes' ||
      cobrado.ronda?.como === 'importe';
    lineas = aPartes ? [] : enElTicket(mesa, sinCobrar, vivas);
  }
  if (lineas.length > 0) return lineas;
  return sinPlatos(mesa, vivas, laLineaSinPlatos(mesa.titulo, 'el resto'), importe);
}

/** «29/11/2026 21:14», como en el ticket. */
export function cuandoEnElPapel(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)}/${String(fecha.getFullYear())} ${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

export interface ElCobroArmado {
  /** Lo que viaja a la caja: se guarda en su disco y sale el justificante. */
  readonly lo: LoCobradoSinInternet;
  /** Lo que sube a Estook al volver, con la clave del cobro. */
  readonly entrada: Record<string, unknown>;
  /** Para la mesa, el plano y «Cómo va», mientras espera a subir. */
  readonly cobro: CobroGuardado;
  /** «Mesa 9 · 47,50 € · J-4F7A2C91B0», para «Por subir». */
  readonly que: string;
}

/** **El cobro sin internet, armado**: lo de la caja, lo que subirá y lo que se enseña mientras. */
export function armarElCobro(a: {
  readonly cobroId: string;
  readonly justificante: string;
  readonly mesa: LaMesa;
  readonly lo: LoQueSeCobraSinInternet;
  readonly importe: number;
  readonly pagos: readonly UnPago[];
  readonly propina: number;
  readonly propinaAlBote: boolean;
  readonly turnoId: string | null;
  readonly pendienteId: string | null;
  readonly entregado: number | null;
  readonly ahora: Date;
  readonly aparato: string;
  readonly quien: { readonly id: string; readonly nombre: string };
  /** «12,50 €», como lo escribe la pantalla. */
  readonly enEuros: (centimos: number) => string;
  /** Las líneas, si ya se saben (el efectivo que dejó un comandero): si no, las de la mesa. */
  readonly lineas?: readonly LineaDelTicket[];
  /** Lo consumido en la mesa (0220), si ya se sabe: lo que dejó el comandero con su efectivo. */
  readonly consumido?: LoConsumido;
  /** Si la cuenta queda pagada, si ya se sabe: si no, con lo que queda de la mesa. */
  readonly liberada?: boolean;
  /**
   * **«Liberar mesa después del cobro»** (0167): sin marcar, la mesa pagada sigue abierta. Sin
   * decirlo (una API de antes, o la barra), como siempre.
   */
  readonly liberar?: boolean;
  /**
   * **El descuento** (0173): lo quitado y cómo se dijo. `dicho` es el que se puso aquí (sube con el
   * cobro); sin él, el que se puso al dejar el efectivo, que Estook ya tiene.
   */
  readonly descuento?: {
    readonly quita: number;
    readonly como: string;
    readonly dicho?: Descuento;
  };
}): ElCobroArmado {
  const cobrado = a.mesa.cobrado ?? { importe: 0, lineas: [], partes: null };
  const queda = a.mesa.totalCentimos - cobrado.importe;
  const liberada = a.liberada ?? (queda - a.importe <= 0 && a.liberar !== false);
  const lineasCobradas =
    a.lo.que === 'platos'
      ? a.mesa.platos
          .filter(
            (p) =>
              a.lo.que === 'platos' &&
              (a.lo.lineas.includes(p.id) ||
                (p.parteDe !== null && a.lo.lineas.includes(p.parteDe))),
          )
          .map((p) => p.id)
      : [];
  const pagos = a.pagos.map((p) => ({ forma: p.forma, importe: p.importe }));
  // **Con descuento** (0173): lo que paga el cliente; el cobro salda igual lo de la carta (`importe`).
  const quita = a.descuento?.quita ?? 0;
  const lineas = a.lineas ?? lasLineasDelCobro(a.mesa, a.lo, a.importe);
  const consumido = a.consumido ?? loConsumidoDelCobro(a.mesa, lineas);
  const lo: LoCobradoSinInternet = {
    id: a.cobroId,
    justificante: a.justificante,
    cuentaId: a.mesa.cuentaId,
    titulo: a.mesa.titulo,
    camarero: a.mesa.camarero,
    lineas: lasLineasConDescuento(lineas, quita),
    ...(consumido === null ? {} : { consumido }),
    totalCentimos: a.importe - quita,
    pagos,
    ...(a.descuento === undefined || quita <= 0
      ? {}
      : { descuento: { centimos: quita, como: a.descuento.como } }),
    propina: a.propina,
    propinaAlBote: a.propinaAlBote,
    liberada,
    turnoId: a.turnoId,
    pendienteId: a.pendienteId,
    cuando: cuandoEnElPapel(a.ahora),
    cobradoEn: a.ahora.toISOString(),
    aparato: a.aparato,
    quien: a.quien,
  };
  const entrada: Record<string, unknown> = {
    cobro_id: a.cobroId,
    cuenta_id: a.mesa.cuentaId,
    que: a.lo.que,
    ...(a.lo.que === 'parte' ? { parte: a.lo.parte, de: a.lo.de } : {}),
    ...(a.lo.que === 'platos' ? { lineas: a.lo.lineas } : {}),
    importe: a.importe,
    ...(a.pendienteId === null ? { pagos: a.pagos } : { pendiente_id: a.pendienteId }),
    ...(a.pendienteId !== null && a.entregado !== null ? { entregado: a.entregado } : {}),
    ...(a.turnoId === null ? {} : { turno_id: a.turnoId }),
    ...(a.propina > 0 ? { propina: a.propina } : {}),
    ...(a.liberar === undefined ? {} : { liberar: a.liberar }),
    ...(a.descuento?.dicho === undefined || a.pendienteId !== null
      ? {}
      : { descuento: a.descuento.dicho }),
    justificante: a.justificante,
  };
  return {
    lo,
    entrada,
    cobro: {
      justificante: a.justificante,
      importe: a.importe,
      que: a.lo.que,
      lineas: lineasCobradas,
      parte: a.lo.que === 'parte' ? { parte: a.lo.parte, de: a.lo.de } : null,
      liberada,
      pagos,
      propina: a.propina,
      propinaAlBote: a.propinaAlBote,
      turnoId: a.turnoId,
    },
    que: `${a.mesa.titulo} · ${a.enEuros(a.importe - quita)} · ${a.justificante}`,
  };
}
