import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  cuandoEmpiezaLaCocina,
  elColorDeLlevar,
  elEstadoDeLaTienda,
  esperaSuHora,
  laHoraDeSalirParaLlegar,
  losMinutosQueQuedan,
  NOMBRE_DEL_ENVIO,
  type ColorDeLlevar,
} from '@estook/dominio';
import type {
  LaTiendaDeUberEnElTablero,
  LasIntegraciones,
  LoDeLlevar,
  PedidoParaLlevar,
} from '../datos/tipos.ts';
import { euros, laHora } from '../logica/texto.ts';
import type { PlatoGuardado } from '../sinInternet/laCola.ts';

/**
 * **El tablero de Para llevar** (M29 · 1 · 1, 0181; maqueta del 11-dic): qué va en cada columna y cómo se
 * dice. Las mismas cuentas que la API, con la hora del aparato: lo programado pasa solo de «Nuevos» a «En
 * curso» al llegar su hora, sin esperar a otra lectura.
 */

export interface LasColumnasDeLlevar {
  /** «Nuevos › Programados»: aún no le toca a la cocina. */
  readonly programados: readonly PedidoParaLlevar[];
  /** «En curso», por su hora de salida: lo primero, lo que sale antes. */
  readonly enCurso: readonly PedidoParaLlevar[];
  /** «Acabados › Esperan a que los recojan». */
  readonly esperan: readonly PedidoParaLlevar[];
}

export function lasColumnasDeLlevar(lo: LoDeLlevar, ahoraMs: number): LasColumnasDeLlevar {
  const programados: PedidoParaLlevar[] = [];
  const enCurso: PedidoParaLlevar[] = [];
  for (const p of lo.enMarcha) {
    if (esperaSuHora(p.paraLas, lo.minutosDePreparacion, ahoraMs)) programados.push(p);
    else enCurso.push(p);
  }
  return { programados, enCurso, esperan: lo.listos };
}

export interface ElTiempoDelPedido {
  readonly color: ColorDeLlevar;
  /** «7 min», «2 min», «+3 min» cuando se ha pasado. */
  readonly quedan: string;
  /** «Sale a las 21:45», o «Salía a las 21:31» si se ha pasado. */
  readonly sale: string;
  readonly hora: string;
}

export function elTiempoDelPedido(
  p: PedidoParaLlevar,
  ahoraMs: number,
  minutosDelAmbar: number,
): ElTiempoDelPedido {
  const saleALas = Date.parse(p.saleALas);
  const color = elColorDeLlevar(saleALas, ahoraMs, minutosDelAmbar);
  const minutos = losMinutosQueQuedan(saleALas, ahoraMs);
  return {
    color,
    quedan: minutos < 0 ? `+${String(-minutos)} min` : `${String(minutos)} min`,
    sale: color === 'rojo' ? 'Salía a las' : 'Sale a las',
    hora: laHora(p.saleALas),
  };
}

/** «Pasa sola a cocina a las 22:15»: cuándo empieza la cocina lo programado. */
export function cuandoPasaACocina(p: PedidoParaLlevar, minutosDePreparacion: number): string {
  const empieza = cuandoEmpiezaLaCocina(p.paraLas, minutosDePreparacion);
  return empieza === null ? '' : laHora(new Date(empieza).toISOString());
}

/** «A domicilio» o «Lo recoge». */
export function comoSeLleva(p: { readonly como: PedidoParaLlevar['como'] }): string {
  return p.como === 'domicilio' ? 'A domicilio' : 'Lo recoge';
}

/** Debajo del nombre: a dónde va, o cuántos platos lleva, y lo que vale si aún no se ha cobrado. */
export function loDeDebajo(p: PedidoParaLlevar, conTotal: boolean): string {
  // De una plataforma (Uber Eats, 0183; Glovo, 0184): el código del pedido y lo que vale
  // («#4F284 · 13,00 €»).
  if ((p.plataforma ?? null) !== null) {
    return [`#${p.codigo ?? ''}`, `${euros(p.totalCentimos)} €`].join(' · ');
  }
  const partes = [comoSeLleva(p)];
  if (p.como === 'domicilio' && p.direccion !== null) partes.push(p.direccion);
  else partes.push(p.unidades === 1 ? '1 plato' : `${String(p.unidades)} platos`);
  if (conTotal) partes.push(`${euros(p.totalCentimos)} €`);
  // Cobrado al pedir (la venta rápida, 0186): que nadie lo cobre otra vez.
  if (p.pagada) partes.push('Pagado');
  return partes.join(' · ');
}

/** Lo que pone en el cobro de entrada: lo que dijo el cliente al pedir; si no dijo, efectivo. */
export function laFormaDeEntrada(p: PedidoParaLlevar): 'efectivo' | 'tarjeta' | 'bizum' {
  return p.formaPrevista ?? 'efectivo';
}

// ─── La hoja del cliente («Para llevar del local») ──────────────────────────

/** Lo que se apunta en la hoja: quién, cómo se lo lleva, para cuándo y cómo paga. */
export interface ElClienteDelPedido {
  readonly como: 'recoge' | 'domicilio';
  readonly telefono: string;
  readonly nombre: string;
  readonly direccion: string;
  readonly piso: string;
  readonly nota: string;
  /** La hora del cliente: a la que lo recoge o a la que le llega. Nula: lo antes posible. */
  readonly paraLas: Date | null;
  /** Bizum, solo si el local lo usa (Ajustes › Formas de pago). */
  readonly forma: 'efectivo' | 'tarjeta' | 'bizum';
  /** Con cuánto paga en efectivo, en céntimos; nulo, justo. */
  readonly pagaCon: number | null;
}

export const UN_CLIENTE_NUEVO: ElClienteDelPedido = {
  como: 'recoge',
  telefono: '',
  nombre: '',
  direccion: '',
  piso: '',
  nota: '',
  paraLas: null,
  forma: 'efectivo',
  pagaCon: null,
};

/**
 * **Lo que falta para seguir**, o nulo si nada: siempre el nombre (para cantarlo y para la cocina); a
 * domicilio, además, el teléfono y la calle (el repartidor tiene que llegar y poder llamar).
 */
export function loQueFalta(c: ElClienteDelPedido): string | null {
  if (c.nombre.trim() === '') return 'Falta el nombre.';
  if (c.como === 'domicilio' && c.telefono.replace(/\D/g, '').length < 9) {
    return 'A domicilio, con su teléfono.';
  }
  if (c.como === 'domicilio' && c.direccion.trim().length < 3) return 'Falta la calle y el número.';
  return null;
}

/** Los minutos del local con los que se dicen las horas (Ajustes › Integraciones y Reparto). */
export interface LosMinutosDeLlevar {
  readonly preparacion: number;
  /** Lo que se tarda en llegar (0253). Nulo: la API o la base aún no lo saben, y todo va como antes. */
  readonly reparto: number | null;
}

/**
 * La entrega tal como la pide `abrir_mesa` (0181): lo que no se escribe no se manda. Programada a domicilio,
 * con la hora a la que llega (0253); la de salir va en `para_las` (`laHoraDeSalir`).
 */
export function laEntrega(
  c: ElClienteDelPedido,
  minutos?: LosMinutosDeLlevar,
  /** El envío que se le ha dicho al cliente (0257): vale si el pedido sube después. */
  envioCentimos?: number | null,
): Record<string, unknown> {
  const texto = (v: string) => (v.trim() === '' ? undefined : v.trim());
  const telefono = c.telefono.replace(/\D/g, '').length >= 6 ? c.telefono.trim() : undefined;
  const domicilio = c.como === 'domicilio';
  const entrega: Record<string, unknown> = {
    como: c.como,
    telefono,
    direccion: domicilio ? texto(c.direccion) : undefined,
    piso: domicilio ? texto(c.piso) : undefined,
    nota: domicilio ? texto(c.nota) : undefined,
    forma_prevista: c.forma,
    paga_con: c.forma === 'efectivo' && c.pagaCon !== null ? c.pagaCon : undefined,
    llega_a_las:
      domicilio && c.paraLas !== null && (minutos?.reparto ?? null) !== null
        ? c.paraLas.toISOString()
        : undefined,
    envio_centimos: domicilio && envioCentimos != null ? envioCentimos : undefined,
  };
  return Object.fromEntries(Object.entries(entrega).filter(([, v]) => v !== undefined));
}

/**
 * **El envío, como lo pone Estook en la cuenta** (0257): con el número de la cuenta por número suyo, para que
 * lo apuntado sin internet y lo que sube sean lo mismo. Nulo si no se cobra.
 */
export function elEnvioDeLaCuenta(
  cuentaId: string,
  envioCentimos: number | null,
): (PlatoGuardado & { readonly platoId: null; readonly menuId: null }) | null {
  if (envioCentimos === null || envioCentimos <= 0) return null;
  return {
    id: cuentaId,
    parteDe: null,
    nombre: NOMBRE_DEL_ENVIO,
    cantidad: 1,
    precioCentimos: envioCentimos,
    platoId: null,
    menuId: null,
  };
}

/** A qué hora sale lo programado: a domicilio, lo que se tarda en llegar antes de la del cliente (0253). */
export function laHoraDeSalir(
  c: ElClienteDelPedido,
  minutos: LosMinutosDeLlevar,
  ahoraMs: number,
): Date | null {
  if (c.paraLas === null || c.como !== 'domicilio' || minutos.reparto === null) return c.paraLas;
  return new Date(laHoraDeSalirParaLlegar(c.paraLas.getTime(), minutos.reparto, ahoraMs));
}

/** «Sobre las 21:49», lo antes posible: lo que tarda la cocina y, a domicilio, lo que se tarda en llegar. */
export function sobreLas(
  como: ElClienteDelPedido['como'],
  minutos: LosMinutosDeLlevar,
  ahoraMs: number,
): string {
  const tarda = minutos.preparacion + (como === 'domicilio' ? (minutos.reparto ?? 0) : 0);
  return laHora(new Date(ahoraMs + tarda * 60_000).toISOString());
}

/** «Sobre las 21:49 · Efectivo» o «Para las 22:30 · Tarjeta», debajo del nombre en la venta. */
export function cuandoYComoPaga(
  c: ElClienteDelPedido,
  ahoraMs: number,
  minutos: LosMinutosDeLlevar,
): string {
  const cuando =
    c.paraLas === null
      ? `Sobre las ${sobreLas(c.como, minutos, ahoraMs)}`
      : `Para las ${laHora(c.paraLas.toISOString())}`;
  const pago =
    c.forma === 'tarjeta'
      ? 'Tarjeta'
      : c.forma === 'bizum'
        ? 'Bizum'
        : c.pagaCon === null
          ? 'Efectivo'
          : `Efectivo, con ${euros(c.pagaCon).replace(/,00$/, '')} €`;
  return `${cuando} · ${pago}`;
}

/** Un pedido ya apuntado, como la hoja del cliente: para «Cambiar los datos» (0253). */
export function elClienteDe(p: PedidoParaLlevar): ElClienteDelPedido {
  return {
    como: p.como,
    telefono: p.telefono ?? '',
    nombre: p.nombre ?? '',
    direccion: p.direccion ?? '',
    piso: p.piso ?? '',
    nota: p.nota ?? '',
    paraLas: p.paraLas === null ? null : new Date(p.llegaALas ?? p.paraLas),
    forma: p.formaPrevista ?? 'efectivo',
    pagaCon: p.pagaCon,
  };
}

/**
 * Lo que se manda al cambiar los datos. **La hora, solo si cambia** (o si pasa a domicilio, o deja de ir):
 * al corregir la calle de un pedido que ya va tarde, su hora no se toca.
 */
export function losDatosCambiados(
  antes: ElClienteDelPedido,
  ahora: ElClienteDelPedido,
  minutos: LosMinutosDeLlevar,
  ahoraMs: number,
): Record<string, unknown> {
  const { llega_a_las: llega, ...entrega } = laEntrega(ahora, minutos);
  const otraHora =
    antes.paraLas?.getTime() !== ahora.paraLas?.getTime() ||
    (ahora.paraLas !== null && antes.como !== ahora.como);
  if (!otraHora) return { nombre: ahora.nombre.trim(), entrega };
  return {
    nombre: ahora.nombre.trim(),
    entrega: llega === undefined ? entrega : { ...entrega, llega_a_las: llega },
    para_las: laHoraDeSalir(ahora, minutos, ahoraMs)?.toISOString() ?? null,
  };
}

/**
 * **El nombre del pedido en su tarjeta**: el de su cuenta. La de un pedido de Uber Eats lleva detrás su
 * código («Laura G. · #4F2C1», así sale en la cocina); en el tablero el código va debajo, y se quita.
 */
export function elNombreDelPedido(p: Pick<PedidoParaLlevar, 'nombre' | 'codigo'>): string {
  const nombre = p.nombre ?? 'Sin nombre';
  const codigo = p.codigo ?? null;
  if (codigo === null) return nombre;
  const detras = ` · #${codigo}`;
  return nombre.endsWith(detras) ? nombre.slice(0, -detras.length) : nombre;
}

/** Lo que ha salido por la impresora al reimprimir un pedido (`reimprimir_el_pedido`). */
export interface LoReimpreso {
  readonly comanda: boolean;
  readonly ticket: boolean;
}

/** «Marta R.: la comanda y el ticket, impresos otra vez»: solo lo que de verdad ha salido (0185, 7). */
export function loQueSeHaReimpreso(
  p: Pick<PedidoParaLlevar, 'nombre' | 'codigo'>,
  lo: LoReimpreso,
): string {
  const que =
    lo.comanda && lo.ticket
      ? 'la comanda y el ticket, impresos otra vez'
      : lo.ticket
        ? 'el ticket, impreso otra vez'
        : 'la comanda, impresa otra vez';
  return `${p.nombre === null ? 'El pedido' : elNombreDelPedido(p)}: ${que}.`;
}

/** La hora a la que estará listo si se acepta ahora: el tiempo del local, más el retraso puesto. */
export function laHoraDeListo(
  ahora: number,
  minutos: number,
  tienda: LaTiendaDeUberEnElTablero | null,
): string {
  const estado = tienda === null ? null : elEstadoDeLaTienda(tienda, ahora);
  const mas = estado?.es === 'con_retraso' ? estado.minutos : 0;
  return laHora(new Date(ahora + (minutos + mas) * 60_000).toISOString());
}

/** «Conectado» en verde con el primer pedido; antes, «Esperando a Glovo» en ámbar. */
export function elEstadoDeGlovo(glovo: LasIntegraciones['glovo']): {
  readonly texto: string;
  readonly clase: string;
} | null {
  const tienda = glovo?.tienda ?? null;
  if (tienda === null) return null;
  return tienda.activaEn === null
    ? { texto: 'Esperando a Glovo', clase: 'text-atencion' }
    : { texto: 'Conectado', clase: 'text-bien' };
}

/** Si todavía falta para esa hora: la tienda de Glovo, cerrada un rato. */
export function esperaLaHora(hasta: string | null | undefined, ahoraMs: number): boolean {
  return hasta != null && Date.parse(hasta) > ahoraMs;
}

/** Un plato en palabras, como lo dice el servidor: «2 × Hamburguesa». */
export function elPlatoEnPalabras(plato: {
  readonly nombre: string;
  readonly cantidad: number;
}): string {
  return plato.cantidad > 1 ? `${String(plato.cantidad)} × ${plato.nombre}` : plato.nombre;
}

/**
 * Lo que la cocina tiene sin tachar, si el servidor no entregó el pedido por eso (0187): la lista que
 * devuelve con el fallo. Cualquier otro fallo, nulo.
 */
export function loQueLaCocinaNoHaTachado(error: ErrorDeLaApi): readonly string[] | null {
  const pendiente = error.detalle?.['pendiente'];
  if (error.codigo !== 'faltan_datos' || !Array.isArray(pendiente)) return null;
  const platos = pendiente.filter((p): p is string => typeof p === 'string');
  return platos.length > 0 ? platos : null;
}
