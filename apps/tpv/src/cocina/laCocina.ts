import type {
  AvisoDeCambio,
  LaPantallaDeCocina,
  PlatoEnCocina,
  TarjetaDeCocina,
} from '../datos/tipos.ts';
import { elSitioSinMesa, MINUTOS_PARA_DESHACER_SERVIDO } from '@estook/dominio';

/**
 * **Lo que piensa la pantalla de cocina** (T4 · 1, decisión 0116), sin pintar nada: el color
 * del tiempo, lo acabado que se ve y lo que se pliega, qué suena al llegar algo nuevo y qué
 * plato tacha el teclado de cocina. Cálculo puro: se prueba sin abrir nada.
 */

/**
 * Verde, ámbar a los `avisoMin` y rojo a los `tardeMin` (Ajustes del TPV › Cocina y barra).
 * Vive en el dominio desde la 0131: el plano de la sala pinta las mesas con la misma.
 */
export { elColorDelTiempo, type ColorDelTiempo } from '@estook/dominio';

/** Lo acabado en los últimos 40 minutos se ve entero; lo de antes, plegado (Richi, 25-oct). */
export const MINUTOS_A_LA_VISTA = 40;

export function losAcabados(
  fuera: readonly TarjetaDeCocina[],
  ahoraMs: number,
): { readonly recientes: TarjetaDeCocina[]; readonly plegados: TarjetaDeCocina[] } {
  const recientes: TarjetaDeCocina[] = [];
  const plegados: TarjetaDeCocina[] = [];
  for (const t of fuera) {
    const salio = t.fueraEn === null ? ahoraMs : Date.parse(t.fueraEn);
    if (ahoraMs - salio <= MINUTOS_A_LA_VISTA * 60_000) recientes.push(t);
    else plegados.push(t);
  }
  return { recientes, plegados };
}

/**
 * **Lo de llevar programado se empieza el tiempo de preparación antes de su hora** (0121; Richi,
 * 28-oct: «el cliente llama y lo quiere para una hora concreta»). Hasta entonces la cocina lo ve
 * aparte, con su hora, y no le da tecla: no se cocina antes de tiempo ni se olvida. **El tiempo es el
 * de Ajustes › Integraciones** (M29 · 1 · 1, 0181); una API de antes no lo dice: veinte minutos.
 */
export const MINUTOS_ANTES_DE_LO_PROGRAMADO = 20;

/** Cuándo empieza la cocina lo programado; nulo si es para ya. */
export function cuandoSeEmpieza(
  t: TarjetaDeCocina,
  minutos: number = MINUTOS_ANTES_DE_LO_PROGRAMADO,
): number | null {
  const paraLas = t.paraLas ?? null;
  return paraLas === null ? null : Date.parse(paraLas) - minutos * 60_000;
}

/** Lo que se hace ya, y lo programado que aún no toca, por su hora. */
export function separarLoProgramado(
  enMarcha: readonly TarjetaDeCocina[],
  ahoraMs: number,
  minutos: number = MINUTOS_ANTES_DE_LO_PROGRAMADO,
): { readonly ya: TarjetaDeCocina[]; readonly programados: TarjetaDeCocina[] } {
  const ya: TarjetaDeCocina[] = [];
  const programados: TarjetaDeCocina[] = [];
  for (const t of enMarcha) {
    const empieza = cuandoSeEmpieza(t, minutos);
    if (empieza !== null && empieza > ahoraMs) programados.push(t);
    else ya.push(t);
  }
  programados.sort(
    (a, b) => (cuandoSeEmpieza(a, minutos) ?? 0) - (cuandoSeEmpieza(b, minutos) ?? 0),
  );
  return { ya, programados };
}

export type Sonido = 'nueva' | 'marcha' | 'aviso';

/**
 * **Qué suena** al llegar lo nuevo, comparado con lo de antes: una mesa nueva, una marcha, o
 * algo que pide mirar ya (un plato anulado, «tienen prisa»). Lo que pide mirar manda: suena
 * una sola vez, lo más importante. Nada la primera vez: al encender no suena todo lo que hay.
 *
 * **Un cambio suena una vez** (0218): `oidos` guarda los que ya sonaron, porque al tachar y destachar un
 * plato su franja se va y vuelve, y no es un cambio nuevo.
 */
export function loQueSuena(
  antes: LaPantallaDeCocina | undefined,
  ahora: LaPantallaDeCocina,
  oidos: Set<string> = new Set(),
): Sonido | null {
  let hayCambio = false;
  for (const t of [...ahora.enMarcha, ...ahora.esperando]) {
    for (const a of t.avisos ?? []) {
      const cual = `${t.cuentaId} ${a.que} ${a.en}`;
      if (!oidos.has(cual)) hayCambio = true;
      oidos.add(cual);
    }
  }
  if (antes === undefined) return null;
  if (hayCambio) return 'aviso';
  const deAntes = new Map(
    [...antes.enMarcha, ...antes.esperando, ...antes.fuera].map((t) => [t.cuentaId, t]),
  );
  let suena: Sonido | null = null;
  for (const t of [...ahora.enMarcha, ...ahora.esperando]) {
    const antesEra = deAntes.get(t.cuentaId);
    const anulados = (x: TarjetaDeCocina) =>
      x.pases.flatMap((p) => p.platos).filter((p) => p.anulado).length;
    if (
      (t.conPrisa && antesEra?.conPrisa !== true) ||
      (antesEra !== undefined && anulados(t) > anulados(antesEra))
    ) {
      return 'aviso';
    }
    // Una mesa nueva, una que vuelve de Acabados (los postres, otra ronda en la barra) o lo
    // pedido de más en una que está en marcha: suena como lo nuevo (0117).
    const platos = (x: TarjetaDeCocina) => x.pases.flatMap((p) => p.platos).length;
    if (antesEra === undefined || antesEra.estado === 'fuera' || platos(t) > platos(antesEra)) {
      suena = suena ?? 'nueva';
    }
    if (
      antesEra !== undefined &&
      t.ultimaMarcha !== null &&
      t.ultimaMarcha !== antesEra.ultimaMarcha
    ) {
      suena = 'marcha';
    }
  }
  return suena;
}

/** «¡MARCHA P2!» durante los primeros minutos de la marcha, para que se vea. */
export function elPaseQueAcabaDeMarchar(t: TarjetaDeCocina): number | null {
  if (t.ultimaMarcha === null || t.minutos >= 5) return null;
  const marchados = t.pases.filter((p) => p.marchadoEn === t.ultimaMarcha);
  return marchados[marchados.length - 1]?.numero ?? null;
}

/**
 * **El plato que tacha el teclado de cocina** con la tecla de su tarjeta: el primero que
 * falta por salir de lo que está en marcha. Lo que espera a la sala no se tacha.
 */
export function elPlatoQueSigue(t: TarjetaDeCocina): string | null {
  // El pedido cancelado no se tacha (0193): solo se ve, y «OK, visto».
  if (t.cancelado != null) return null;
  for (const pase of t.pases) {
    if (pase.marchadoEn === null) continue;
    const plato = pase.platos.find((p) => p.salioEn === null && !p.anulado);
    if (plato !== undefined) return plato.id;
  }
  return null;
}

/**
 * **Lo que acaba de marcar servido la sala** (R2 · 2, decisión 0132): en verde en su tarjeta,
 * con quién y «Deshacer», durante `MINUTOS_PARA_DESHACER_SERVIDO`. De quien marcó lo último; lo
 * de antes ya se ve tachado, como lo suyo. Nulo si no hay nada reciente.
 */
export interface LoServidoPorLaSala {
  readonly quien: string | null;
  readonly platos: readonly { readonly id: string; readonly texto: string }[];
  /** Los minutos que quedan para poder deshacerlo, redondeando hacia arriba. */
  readonly quedan: number;
}

export function loServidoPorLaSala(t: TarjetaDeCocina, ahoraMs: number): LoServidoPorLaSala | null {
  const plazo = MINUTOS_PARA_DESHACER_SERVIDO * 60_000;
  const recientes = t.pases
    .flatMap((p) => p.platos)
    .filter(
      (p) =>
        p.servidoEnSala === true && p.salioEn !== null && ahoraMs - Date.parse(p.salioEn) < plazo,
    )
    .sort((a, b) => Date.parse(b.salioEn ?? '') - Date.parse(a.salioEn ?? ''));
  const ultimo = recientes[0];
  if (ultimo === undefined) return null;
  const quien = ultimo.servidoPor ?? null;
  const suyos = recientes.filter((p) => (p.servidoPor ?? null) === quien);
  const desde = Math.min(...suyos.map((p) => Date.parse(p.salioEn ?? '')));
  return {
    quien,
    platos: suyos.map((p) => ({ id: p.id, texto: `${String(p.cantidad)} ${p.nombre}` })),
    quedan: Math.max(1, Math.ceil((desde + plazo - ahoraMs) / 60_000)),
  };
}

/** Lo que late la tarjeta de un cambio; después se queda marcada, quieta (0218). */
export const LO_QUE_LATE_MS = 60_000;

/**
 * **Los avisos de una tarjeta, con su minuto** (0218): si aún late y qué se lee al lado de quién, «ahora»
 * o su hora. Cuenta desde que Estook lo dijo (`leidoEn`), y no con la hora del cambio: la del aparato
 * puede ir a otra. Sin internet no late: lo guardado no es de ahora.
 */
export function losAvisos(
  t: TarjetaDeCocina,
  leidoEn: number | null,
  ahoraMs: number,
): readonly (AvisoDeCambio & { readonly reciente: boolean })[] {
  if (t.estado === 'fuera' || t.anulada !== null) return [];
  return (t.avisos ?? []).map((a) => ({
    ...a,
    reciente: leidoEn !== null && ahoraMs - leidoEn + a.hace * 1000 < LO_QUE_LATE_MS,
  }));
}

/** El título de la tarjeta, en sus trozos: «Mesa», lo de antes tachado y dónde está ahora. */
export function elTituloConLoDeAntes(t: TarjetaDeCocina): {
  readonly delante: string;
  readonly antes: readonly string[];
  readonly ahora: string;
} {
  const antes = t.estado === 'fuera' ? [] : (t.mesaDeAntes ?? []).filter((m) => m !== t.titulo);
  const esMesa = (m: string) => elSitioSinMesa(m) !== m;
  if (antes.length === 0 || !esMesa(t.titulo) || !antes.every(esMesa)) {
    return { delante: '', antes, ahora: t.titulo };
  }
  return { delante: 'Mesa', antes: antes.map(elSitioSinMesa), ahora: elSitioSinMesa(t.titulo) };
}

/**
 * Los platos que se ven: el cambiado por otro del mismo sitio no tiene fila, porque va tachado en la del
 * nuevo (0218).
 */
export function losQueSeVen(platos: readonly PlatoEnCocina[]): readonly PlatoEnCocina[] {
  return platos.filter((p) => (p.enSuLugar ?? null) === null);
}

/** «Croquetas», lo que sustituye un plato por salir; con su número solo si no es el mismo. */
export function loQueHabiaAntes(p: PlatoEnCocina): string | null {
  if (p.cambioDe == null || p.salioEn !== null || p.anulado) return null;
  const suyo = `${String(p.cantidad)} `;
  return p.cambioDe.startsWith(suyo) ? p.cambioDe.slice(suyo.length) : p.cambioDe;
}
