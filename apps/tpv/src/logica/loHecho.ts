import type { EstadoDelPlato, LaMesa } from '../datos/tipos.ts';
import { lasUnidadesPagadas } from './loPagado.ts';

/**
 * **«¿Ya estaba hecho?»** (0199, apartado 27), sin pintar nada: al quitar un plato o anular una mesa, lo que
 * ya se había hecho y no se cobra va a merma. Aquí se decide **qué se pregunta y qué viene puesto**, para
 * que en servicio casi nunca haya que tocar nada:
 *
 *   · espera a «Marcha»: nadie lo ha empezado, no se pregunta
 *   · la cocina ya lo sacó: estaba hecho, tampoco
 *   · está en marcha: se pregunta, con «Nada» puesto
 *   · con la cocina solo en papel, Estook no sabe qué ha salido: se pregunta sin nada puesto
 *   · una bebida se pregunta también servida, con «Todo» puesto: la que vuelve sin abrir no se gasta
 */
export interface PlatoMandado {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
  readonly platoId: string | null;
  readonly destino: 'cocina' | 'barra' | 'ninguno';
  readonly estado: EstadoDelPlato | null;
  readonly salioEn: string | null;
  /** Sin él, la API es de antes: la web se publica primero, y mientras tanto todo va como siempre. */
  readonly hechas?: number | null;
}

export type SePregunta = 'no' | 'ya_salio' | 'si';

export function siSePregunta(p: PlatoMandado): SePregunta {
  if (p.hechas === undefined) return 'no';
  if (p.platoId === null) return 'no';
  if (p.estado === 'en_marcha' || p.estado === 'en_la_barra') return 'si';
  if (p.estado === 'salio') return p.destino === 'cocina' ? 'ya_salio' : 'si';
  return 'no';
}

/** Lo que viene puesto. Nulo: lo tiene que decir quien lo quita (la cocina en papel). */
export function lasQueVienenHechas(p: PlatoMandado, cocinaEnPapel: boolean): number | null {
  if (siSePregunta(p) === 'no') return 0;
  // Lo de «Nadie» (el pan, el agua) sale solo al mandarlo: eso no dice que se haya gastado.
  if (p.estado === 'salio') return p.destino === 'ninguno' ? 0 : p.cantidad;
  return p.destino === 'cocina' && cocinaEnPapel ? null : 0;
}

export interface LoHechoQueSeManda {
  readonly hechas?: { linea_id: string; cuantas: number }[];
}

/** Lo que se le dice a Estook, que lo apunta en merma. Sin nada que decir, no se manda el campo. */
export function comoSeManda(hechas: ReadonlyMap<string, number>): LoHechoQueSeManda {
  if (hechas.size === 0) return {};
  return { hechas: [...hechas].map(([linea_id, cuantas]) => ({ linea_id, cuantas })) };
}

export function cuantasHechas(hechas: ReadonlyMap<string, number>): number {
  return [...hechas.values()].reduce((suma, n) => suma + n, 0);
}

/**
 * **Los platos de la mesa que pudieron hacerse**: lo mandado y sin cobrar que no espera a marchar. Lo ya
 * cobrado no está: eso baja del almacén con su cobro. Lo que salió, primero.
 */
export function losQuePudieronHacerse(mesa: LaMesa | undefined): readonly PlatoMandado[] {
  if (mesa === undefined) return [];
  const pagadas = lasUnidadesPagadas(mesa);
  const cobrada = (id: string | null) => id !== null && (pagadas.get(id) ?? 0) > 0;
  return mesa.platos
    .filter((p) => siSePregunta(p) !== 'no' && !cobrada(p.id) && !cobrada(p.parteDe))
    .map((p, i) => ({ p, i }))
    .sort((a, b) => Number(b.p.estado === 'salio') - Number(a.p.estado === 'salio') || a.i - b.i)
    .map(({ p }) => p);
}

/** Debajo de un plato quitado: «Todo hecho», «1 de 2 hechas», o nada. */
export function loQueEstabaHecho(p: {
  readonly cantidad: number;
  readonly hechas?: number | null;
}): string | null {
  const hechas = p.hechas ?? 0;
  if (hechas <= 0) return null;
  return hechas >= p.cantidad
    ? p.cantidad === 1
      ? 'Estaba hecho'
      : 'Todo hecho'
    : `Hecho ${String(hechas)} de ${String(p.cantidad)}`;
}

// ═══ Los motivos ═══════════════════════════════════════════════════════════════

export const OTRO_MOTIVO = 'Otro motivo';
/** No es merma: el plato se come en la otra mesa, y baja del almacén cuando esa lo cobra. */
export const ERA_DE_OTRA_MESA = 'Era de otra mesa';
export const SE_FUERON_SIN_PAGAR = 'Se fueron sin pagar';

export type DibujoDelMotivo =
  | 'no_gusta'
  | 'no_pedido'
  | 'mover'
  | 'tarda'
  | 'mal'
  | 'escribir'
  | 'espera'
  | 'cartera'
  | 'no'
  | 'salir';

export interface Motivo {
  readonly texto: string;
  readonly dibujo: DibujoDelMotivo;
  readonly color: string;
}

const OTRO: Motivo = { texto: OTRO_MOTIVO, dibujo: 'escribir', color: '#5d7078' };

export const MOTIVOS_DE_QUITAR: readonly Motivo[] = [
  { texto: 'No lo quieren', dibujo: 'no_gusta', color: '#c4473a' },
  { texto: 'No lo pidieron', dibujo: 'no_pedido', color: '#7a5bd0' },
  { texto: ERA_DE_OTRA_MESA, dibujo: 'mover', color: '#2f7dc4' },
  { texto: 'Tarda demasiado', dibujo: 'tarda', color: '#a86a00' },
  { texto: 'Estaba mal', dibujo: 'mal', color: '#c13f7c' },
  OTRO,
];

/**
 * Por qué se anula una mesa, de un toque (la pausa del 8-nov, 0142): así Negocio › Informes puede contar las
 * mesas que se fueron. Con algo mandado, «Se fueron sin pagar»; sin nada, «Se fueron sin pedir».
 */
export function losMotivosDeAnular(hayAlgoMandado: boolean): readonly Motivo[] {
  return [
    { texto: 'Se fueron esperando', dibujo: 'espera', color: '#a86a00' },
    hayAlgoMandado
      ? { texto: SE_FUERON_SIN_PAGAR, dibujo: 'cartera', color: '#c4473a' }
      : { texto: 'Se fueron sin pedir', dibujo: 'salir', color: '#7a5bd0' },
    { texto: 'Se abrió por error', dibujo: 'no', color: '#2f7dc4' },
    OTRO,
  ];
}

/** El motivo que se guarda, o nulo si aún no hay: lo escrito, con tres letras al menos. */
export function elMotivoDicho(elegido: string, escrito: string): string | null {
  if (elegido === '') return null;
  if (elegido !== OTRO_MOTIVO) return elegido;
  const texto = escrito.trim();
  return texto.length < 3 ? null : texto;
}
