import { losMinutosQueQuedan } from '@estook/dominio';
import type { LoDeLlevar, PedidoParaLlevar } from '../datos/tipos.ts';
import { laHora } from '../logica/texto.ts';
import { elTiempoDelPedido, lasColumnasDeLlevar } from './logica.ts';

/**
 * **Para llevar, claro y en orden** (0253; maqueta aprobada el 30-dic): qué es cada pedido, en qué fase va
 * y qué hora se ve. Tres fases, siempre las mismas: Nuevos, En curso y Acabados. Lo acabado son dos
 * trabajos —atender el mostrador y sacar lo que va a la calle—, y cada uno tiene su mitad.
 */

/** Cada tipo, su color y su dibujo en el talón. */
export type TipoDePedido = 'rapida' | 'recoge' | 'domicilio' | 'uber_eats' | 'glovo';

export function elTipo(
  p: Pick<PedidoParaLlevar, 'plataforma' | 'como' | 'deLaRapida'>,
): TipoDePedido {
  if ((p.plataforma ?? null) !== null) return p.plataforma === 'glovo' ? 'glovo' : 'uber_eats';
  if (p.como === 'domicilio') return 'domicilio';
  return p.deLaRapida === true ? 'rapida' : 'recoge';
}

export const NOMBRE_DEL_TIPO: Readonly<Record<TipoDePedido, string>> = {
  rapida: 'Rápida',
  recoge: 'Lo recoge',
  domicilio: 'A domicilio',
  uber_eats: 'Uber Eats',
  glovo: 'Glovo',
};

/** Lo que sale en el talón: el número del día o el código que dice el repartidor de la plataforma. */
export function loDelTalon(p: PedidoParaLlevar): string | null {
  if (p.plataforma === 'glovo') return p.glovo?.codigoDeRecogida ?? p.codigo ?? null;
  if (p.plataforma === 'uber_eats') return p.codigo ?? null;
  return p.numero == null ? null : String(p.numero);
}

/** Las dos mitades de «Acabados». */
export type Mitad = 'recoger' | 'repartir';

/** Lo que lleva la gente del local a su casa, «Para repartir»; lo demás se recoge en el mostrador. */
export function suMitad(p: Pick<PedidoParaLlevar, 'como' | 'glovo'>): Mitad {
  return p.como === 'domicilio' || p.glovo?.quienLoLleva === 'local' ? 'repartir' : 'recoger';
}

/**
 * Por dónde va lo que lleva alguien del local (0255): esperando, por la calle, o de vuelta sin entregar.
 */
export function comoVaElReparto(
  p: Pick<PedidoParaLlevar, 'reparto'>,
): 'en_el_local' | 'en_la_calle' | 'ha_vuelto' {
  const r = p.reparto ?? null;
  if (r === null) return 'en_el_local';
  return r.noEntregado === null ? 'en_la_calle' : 'ha_vuelto';
}

/**
 * Dónde está cada pedido, para saber qué ha entrado y dónde. Lo que va por la **calle** no está en ninguna
 * lista de cosas por hacer: si vuelve, entra otra vez y avisa.
 */
export type Fase = 'programado' | 'curso' | 'calle' | Mitad;

export function lasFasesDe(lo: LoDeLlevar, ahoraMs: number): ReadonlyMap<string, Fase> {
  const { programados, enCurso, esperan } = lasColumnasDeLlevar(lo, ahoraMs);
  return new Map<string, Fase>([
    ...programados.map((p) => [p.cuentaId, 'programado'] as const),
    ...enCurso.map((p) => [p.cuentaId, 'curso'] as const),
    ...esperan.map(
      (p) => [p.cuentaId, comoVaElReparto(p) === 'en_la_calle' ? 'calle' : suMitad(p)] as const,
    ),
  ]);
}

/**
 * **Qué mitad de «Acabados» se ve.** Se empieza por la que tiene algo. **La que se vacía delante de quien
 * la mira no se va** hasta que toca la otra: nada cambia de sitio debajo del dedo.
 */
export interface LaMitadALaVista {
  readonly fin: Mitad;
  /** La que se ha vaciado y sigue ahí. */
  readonly queda: Mitad | null;
  /** La que se estaba mirando con pedidos. */
  readonly viendo: Mitad | null;
}

export const AL_EMPEZAR: LaMitadALaVista = { fin: 'recoger', queda: null, viendo: null };

export function acomodarLaMitad(
  antes: LaMitadALaVista,
  cuantos: Readonly<Record<Mitad, number>>,
  /** Si «Acabados» está a la vista: en el móvil puede estar puesta otra pestaña. */
  aLaVista: boolean,
): LaMitadALaVista {
  const otra: Mitad = antes.fin === 'recoger' ? 'repartir' : 'recoger';
  let { fin, queda } = antes;
  if (cuantos[fin] > 0 || cuantos[otra] === 0) queda = null;
  else if (antes.viendo === fin) queda = fin;
  else if (queda !== fin) fin = otra;
  const viendo = aLaVista && cuantos[fin] > 0 ? fin : null;
  return fin === antes.fin && queda === antes.queda && viendo === antes.viendo
    ? antes
    : { fin, queda, viendo };
}

/** Las mitades con sitio: las que tienen algo, y la que se acaba de vaciar delante de quien mira. */
export function lasMitades(
  cuantos: Readonly<Record<Mitad, number>>,
  queda: Mitad | null,
): readonly Mitad[] {
  return (['recoger', 'repartir'] as const).filter((m) => cuantos[m] > 0 || m === queda);
}

/** La hora de cada resguardo, arriba a la derecha: qué es, cuándo, y si aprieta. */
export interface LaHoraDelResguardo {
  readonly que: string;
  readonly cual: string;
  readonly tono: 'bien' | 'aprieta' | 'tarde';
}

export function laHoraDelResguardo(
  p: PedidoParaLlevar,
  fase: Fase,
  ahoraMs: number,
  minutosDelAmbar: number,
): LaHoraDelResguardo | null {
  const llega = p.llegaALas ?? p.saleALas;
  if (fase === 'programado') return { que: '', cual: laHora(llega), tono: 'bien' };
  if (fase === 'curso') {
    const { color } = elTiempoDelPedido(p, ahoraMs, minutosDelAmbar);
    const minutos = Math.abs(losMinutosQueQuedan(Date.parse(p.saleALas), ahoraMs));
    return {
      que: color === 'rojo' ? 'tarde' : '',
      cual: `${String(minutos)} min`,
      tono: color === 'rojo' ? 'tarde' : color === 'ambar' ? 'aprieta' : 'bien',
    };
  }
  // Lo de una plataforma espera a su repartidor: la hora ya no es cosa del local.
  if ((p.plataforma ?? null) !== null) return null;
  // Ha vuelto sin entregar (0255): lo que importa es por qué, no a qué hora era.
  if (comoVaElReparto(p) === 'ha_vuelto') return null;
  if (elTipo(p) === 'rapida') {
    const espera = Math.max(0, Math.floor((ahoraMs - Date.parse(p.abiertoEn)) / 60_000));
    return {
      que: 'espera',
      cual: `${String(espera)} min`,
      tono: ahoraMs > Date.parse(p.saleALas) ? 'aprieta' : 'bien',
    };
  }
  const quedan = Date.parse(llega) - ahoraMs;
  if (quedan < 0) return { que: 'era a las', cual: laHora(llega), tono: 'tarde' };
  return {
    que: p.como === 'domicilio' ? 'llega' : 'viene',
    cual: laHora(llega),
    tono: quedan <= minutosDelAmbar * 60_000 ? 'aprieta' : 'bien',
  };
}

/** Si va tarde y hay que hacer algo: pone en rojo el número de su pestaña. */
export function vaTarde(p: PedidoParaLlevar, fase: Fase, ahoraMs: number): boolean {
  if (fase === 'programado') return false;
  if (comoVaElReparto(p) === 'ha_vuelto') return true;
  return laHoraDelResguardo(p, fase, ahoraMs, 0)?.tono === 'tarde';
}

export interface LoDeDentro {
  /** Los primeros platos, que caben en el resguardo. */
  readonly platos: readonly { readonly cantidad: number; readonly nombre: string }[];
  /** «y 2 platos más», o nulo si están todos. */
  readonly mas: string | null;
  /** Lo que alguien escribió: nunca se esconde. Una alergia, en rojo. */
  readonly notas: readonly { readonly texto: string; readonly alergia: boolean }[];
}

/** Si una nota habla de una alergia: «Alergia: nueces», «es alérgica al huevo». */
export function hablaDeAlergia(nota: string): boolean {
  return /al[eé]rg/i.test(nota);
}

/** Lo que lleva, en corto: dos platos, o uno y cuántos más; las notas y las alergias, siempre todas. */
export function loQueLlevaEnCorto(p: PedidoParaLlevar): LoDeDentro {
  const caben = p.platos.length > 2 ? 1 : 2;
  const quedan = p.platos.length - caben;
  const deFuera = (p.plataforma ?? null) !== null;
  // La alergia de una plataforma va en la nota de cada plato (así la ve la cocina): aquí se dice una vez.
  const notas = [
    ...new Set(
      p.platos.flatMap((x) => {
        const nota = x.nota?.trim() ?? '';
        if (nota === '') return [];
        return deFuera ? nota.split(' · ') : [`«${nota}»`];
      }),
    ),
  ];
  const alergia = p.glovo?.alergia ?? null;
  // La de Glovo ya puede ir montada en la nota de su plato: no se dice dos veces.
  if (alergia !== null && !notas.some((n) => n.includes(alergia)))
    notas.push(`Alergia: ${alergia}`);
  return {
    platos: p.platos.slice(0, caben).map(({ cantidad, nombre }) => ({ cantidad, nombre })),
    mas: quedan > 0 ? `y ${String(quedan)} ${quedan === 1 ? 'plato' : 'platos'} más` : null,
    notas: notas.map((texto) => ({ texto, alergia: hablaDeAlergia(texto) })),
  };
}

/** Con más de cinco, los primeros en grande y el resto en una línea: se ve qué toca y no se pierde nada. */
export const CABEN_EN_GRANDE = 5;

/**
 * **Si algún pedido que ya estaba ha cambiado de sitio**: al dar por listo el primero, el segundo sube a su
 * sitio, y un segundo toque sin querer caería en él. Mientras se mueve, los toques no cuentan.
 */
export function seHanMovido(antes: readonly string[], ahora: readonly string[]): boolean {
  return antes.some((id, i) => ahora.includes(id) && ahora[i] !== id);
}
