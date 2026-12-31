import { elTotalContado, esLoContado } from '@estook/dominio';
import type { ComoVaLaCaja, LaCajaCerrada, LaCajaDelAparato, UnMovimiento } from '../caja/tipos.ts';
import { loQueEspera, type CosaPorSubir } from './laCola.ts';

/**
 * **La caja sin internet** (M20C · 2, decisión 0157; maqueta del 29-nov, pestaña 3): abrir el cajón,
 * «Cómo va» y cerrar caja siguen funcionando, porque **la caja sabe todo lo cobrado**: lo último que
 * leyó de Estook, más lo cobrado y movido aquí sin internet y lo que los comanderos cobraron a través
 * de ella. Con las mismas cuentas que Estook (`loQueDeberiaHaber`). Cálculo puro.
 */

/** Lo de la caja hecho aquí sin internet, en su orden: abrir, mover dinero, cerrar. */
function loDeLaCaja(cola: readonly CosaPorSubir[], nombre: string): readonly CosaPorSubir[] {
  return loQueEspera(cola).filter((c) => c.nombre === nombre);
}

function elFondoAlAbrir(entrada: Record<string, unknown>, deLaUltimaVez: number | null): number {
  const total = entrada['contado_total'];
  if (typeof total === 'number') return total;
  const contado = entrada['contado'];
  if (esLoContado(contado)) return elTotalContado(contado);
  return deLaUltimaVez ?? 0;
}

/**
 * **La caja de este aparato, con lo hecho sin internet**: abierta si se abrió aquí, cerrada si se
 * cerró, con el fondo que se contó. Sin nada guardado, la misma.
 */
export function laCajaConLoGuardado(
  caja: LaCajaDelAparato,
  cola: readonly CosaPorSubir[],
): LaCajaDelAparato {
  let resultado = caja;
  for (const cosa of loQueEspera(cola)) {
    const entrada = cosa.entrada as Record<string, unknown>;
    if (cosa.nombre === 'abrir_caja' && typeof entrada['turno_id'] === 'string') {
      const desde = new Date(cosa.hechoEn).toISOString();
      resultado = {
        ...resultado,
        abierta: {
          turnoId: entrada['turno_id'],
          desde,
          abiertaPor: cosa.quien.nombre,
          fondo: elFondoAlAbrir(entrada, resultado.loDeLaUltimaVez),
          fecha: desde.slice(0, 10),
          deOtroDia: false,
          dias: 1,
        },
      };
    }
    if (cosa.nombre === 'cerrar_caja' && resultado.abierta?.turnoId === entrada['turno_id']) {
      const manana = entrada['para_manana'];
      resultado = {
        ...resultado,
        abierta: null,
        loDeLaUltimaVez: typeof manana === 'number' ? manana : resultado.loDeLaUltimaVez,
      };
    }
  }
  return resultado;
}

/** Un cobro sin internet, para la caja: lo pagado de cada forma y la propina. */
export interface CobroParaLaCaja {
  readonly id: string;
  readonly turnoId: string | null;
  /** El reloj del aparato al cobrar. */
  readonly en: number;
  readonly pagos: readonly { readonly forma: string; readonly importe: number }[];
  readonly propina: number;
  readonly propinaAlBote: boolean;
}

/** Lo cobrado sin internet en esta caja, de la cola de este aparato. */
export function losCobrosDeLaCola(cola: readonly CosaPorSubir[]): CobroParaLaCaja[] {
  return loDeLaCaja(cola, 'cobrar').flatMap((c) =>
    c.cobro === undefined
      ? []
      : [
          {
            id: c.id,
            turnoId: c.cobro.turnoId,
            en: c.hechoEn,
            pagos: c.cobro.pagos,
            propina: c.cobro.propina,
            propinaAlBote: c.cobro.propinaAlBote,
          },
        ],
  );
}

/**
 * **«Cómo va» sin internet**: lo último que dijo Estook de esta caja, más lo cobrado y movido después.
 * Si la caja se abrió sin internet, desde cero con su fondo. `sinInternet` dice cuántos cobros van sin
 * confirmar, para decirlo.
 */
export function comoVaConLoGuardado(a: {
  /** Lo último que dijo Estook, y cuándo se leyó. Nulo si nunca, o si era de otra caja. */
  readonly leido: { readonly datos: ComoVaLaCaja; readonly en: number } | null;
  readonly caja: LaCajaDelAparato;
  /** Lo cobrado sin internet: lo de esta caja y lo de los comanderos, sin repetir. */
  readonly cobros: readonly CobroParaLaCaja[];
  readonly cola: readonly CosaPorSubir[];
}): (ComoVaLaCaja & { readonly sinInternet: number }) | null {
  const abierta = a.caja.abierta;
  if (abierta === null) return null;
  const leido = a.leido !== null && a.leido.datos.turnoId === abierta.turnoId ? a.leido : null;
  const desde = leido?.en ?? 0;
  const base: ComoVaLaCaja = leido?.datos ?? {
    turnoId: abierta.turnoId,
    cajon: a.caja.cajon?.nombre ?? 'Caja',
    abiertaPor: abierta.abiertaPor,
    desde: abierta.desde,
    fondo: abierta.fondo,
    efectivo: 0,
    tarjeta: 0,
    bizum: 0,
    cheque: 0,
    tickets: 0,
    deberiaHaber: abierta.fondo,
    cajonSinVenta: 0,
    movimientos: [],
    propinas: 0,
    propinasAlBote: 0,
  };
  const cobros = a.cobros.filter(
    (c) => c.en > desde && (c.turnoId === null || c.turnoId === abierta.turnoId),
  );
  const deLaForma = (forma: string) =>
    cobros.reduce(
      (s, c) => s + c.pagos.filter((p) => p.forma === forma).reduce((t, p) => t + p.importe, 0),
      0,
    );
  const propinasAlCajon = cobros.filter((c) => !c.propinaAlBote).reduce((s, c) => s + c.propina, 0);
  const propinasAlBote = cobros.filter((c) => c.propinaAlBote).reduce((s, c) => s + c.propina, 0);
  const movimientos: UnMovimiento[] = loDeLaCaja(a.cola, 'mover_dinero')
    .filter((c) => c.hechoEn > desde)
    .map((c) => {
      const e = c.entrada as Record<string, unknown>;
      const motivo = typeof e['motivo'] === 'string' ? e['motivo'] : null;
      const nota = typeof e['nota'] === 'string' ? e['nota'] : null;
      return {
        tipo: e['que'] === 'sacar' ? 'sacar' : e['que'] === 'meter' ? 'meter' : 'cambio',
        importe: typeof e['importe'] === 'number' ? e['importe'] : 0,
        motivo: motivo === 'Otro' ? nota : motivo,
        nota: motivo === 'Otro' ? null : nota,
        quien: c.quien.nombre,
        aprobado: null,
        en: new Date(c.hechoEn).toISOString(),
      };
    });
  const metido = movimientos.filter((m) => m.tipo === 'meter').reduce((s, m) => s + m.importe, 0);
  const sacado = movimientos.filter((m) => m.tipo === 'sacar').reduce((s, m) => s + m.importe, 0);
  const efectivo = deLaForma('efectivo');
  // Las propinas del cajón cuentan en lo que debería haber; las del bote, no (0140). Dónde fue cada
  // una lo decidió el cobro, con los ajustes del local.
  const alCajon = propinasAlCajon;
  return {
    ...base,
    efectivo: base.efectivo + efectivo,
    tarjeta: base.tarjeta + deLaForma('tarjeta'),
    bizum: base.bizum + deLaForma('bizum'),
    cheque: base.cheque + deLaForma('cheque'),
    tickets: base.tickets + cobros.length,
    deberiaHaber: base.deberiaHaber + efectivo + alCajon + metido - sacado,
    cajonSinVenta: base.cajonSinVenta + movimientos.filter((m) => m.tipo === 'cambio').length,
    movimientos: [...base.movimientos, ...movimientos],
    propinas: (base.propinas ?? 0) + alCajon,
    propinasAlBote: (base.propinasAlBote ?? 0) + propinasAlBote,
    sinInternet: cobros.length,
  };
}

/**
 * **El resultado del cierre sin internet**: lo mismo que contestaría Estook, con lo que sabe la caja.
 * Estook la cierra al volver con este recuento y lo vuelve a calcular; si algo no cuadrara, se ve en
 * Cierres de caja.
 */
export function laCajaCerradaSinInternet(
  comoVa: ComoVaLaCaja,
  contado: number,
  paraManana: number,
): LaCajaCerrada {
  return {
    turnoId: comoVa.turnoId,
    deberiaHaber: comoVa.deberiaHaber,
    contado,
    diferencia: contado - comoVa.deberiaHaber,
    tarjeta: comoVa.tarjeta,
    tarjetaDevuelta: comoVa.tarjetaDevuelta ?? 0,
    enLaWeb: comoVa.enLaWeb ?? 0,
    datafono: null,
    diferenciaDeTarjeta: null,
    bizum: comoVa.bizum,
    cheque: comoVa.cheque,
    paraManana,
    retiras: contado - paraManana,
    // Sin internet no se sabe si quedan otras cajas abiertas: lo dice Estook al subir.
    diaCerrado: false,
    quedanAbiertas: [],
    propinas: comoVa.propinas ?? 0,
    propinasAlBote: comoVa.propinasAlBote ?? 0,
  };
}
