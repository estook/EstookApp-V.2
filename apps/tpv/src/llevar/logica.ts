import {
  cuandoEmpiezaLaCocina,
  elColorDeLlevar,
  esperaSuHora,
  losMinutosQueQuedan,
  type ColorDeLlevar,
} from '@estook/dominio';
import type { LoDeLlevar, PedidoParaLlevar } from '../datos/tipos.ts';
import { euros, laHora } from '../logica/texto.ts';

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
  const partes = [comoSeLleva(p)];
  if (p.como === 'domicilio' && p.direccion !== null) partes.push(p.direccion);
  else partes.push(p.unidades === 1 ? '1 plato' : `${String(p.unidades)} platos`);
  if (conTotal) partes.push(`${euros(p.totalCentimos)} €`);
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
  /** Nula: lo antes posible. */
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

/** La entrega tal como la pide `abrir_mesa` (0181): lo que no se escribe no se manda. */
export function laEntrega(c: ElClienteDelPedido): Record<string, unknown> {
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
  };
  return Object.fromEntries(Object.entries(entrega).filter(([, v]) => v !== undefined));
}

/** «Sobre las 21:49 · Efectivo» o «Para las 22:30 · Tarjeta», debajo del nombre en la venta. */
export function cuandoYComoPaga(
  c: ElClienteDelPedido,
  ahoraMs: number,
  minutosDePreparacion: number,
): string {
  const cuando =
    c.paraLas === null
      ? `Sobre las ${laHora(new Date(ahoraMs + minutosDePreparacion * 60_000).toISOString())}`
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
