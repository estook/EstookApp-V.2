/**
 * La sala y la cocina (M20A · 1, decisión 0106): lo que se deduce de una mesa sin
 * preguntarle a nadie.
 *
 * Todo sale de los platos de la cuenta y de sus pases. Nada de esto se guarda: se
 * calcula cada vez, en el servidor y en la pantalla con la misma función (regla 6), así
 * que la sala y la cocina no pueden decir dos cosas distintas.
 *
 *   · **Qué pase sale al mandar.** Sale el que no tiene a nadie delante esperando: en la
 *     primera comanda, el 1.º; los postres del final, porque el 1.º y el 2.º ya salieron;
 *     un segundo pedido tarde, si el 2.º ya está marchado. El 2.º de una mesa que aún
 *     come el 1.º, espera.
 *   · **Cuándo toca marchar.** Cuando la cocina ha sacado todo lo de antes. **Marcha la
 *     sala, nunca la cocina** (0106): esto solo le dice a la sala que ya puede.
 *   · **Qué dice el botón grande.** Lo siguiente: pedir en una mesa recién abierta, mandar
 *     lo que no se ha mandado, marchar lo que toca, y si no, cobrar. El camarero no tiene
 *     que pensar.
 *   · **Dónde está la mesa en la cocina.** En marcha, esperando a que la sala marche, o
 *     fuera, cuando ha salido todo.
 */

import { sinAcentos } from './parecido.ts';
import { ALERGENOS } from './referencia.ts';

export type DestinoDeLaLinea = 'cocina' | 'barra' | 'ninguno';

/**
 * Las palabras que hacen de una sección una de bebidas (0106), las mismas que marcaron
 * lo que ya había en la migración 0082. Una sección nueva que se llama así nace de
 * bebidas; el local lo cambia en la Carta con un toque.
 */
const PALABRAS_DE_BEBIDAS =
  /(bebida|vino|cerveza|refresco|cafe|infusion|copa|combinado|coctel|licor|cava|champan|zumo|vermut|sidra)/;

/** Si el nombre de una sección dice que es de bebidas: «Vinos», «Cafés e infusiones». */
export function esDeBebidas(nombre: string): boolean {
  return PALABRAS_DE_BEBIDAS.test(sinAcentos(nombre));
}

// ═══ Los pases: P1, P2, Postre y los que se van añadiendo (0163) ═══════════════

/**
 * **El postre, por dentro, es el pase 9** (el sistema de estados, 0163): el último, para que salga
 * cuando ha salido lo de antes. Antes era el 4, y con los pases que se añaden (P3, P4…) chocaba.
 */
export const PASE_DEL_POSTRE = 9;

/**
 * **El primer pase que se añade** (Richi, 4-dic: «el botón Extra pasa a ser P3; una vez enviado se
 * convierte en P4»): del 3 al 8. P1 y P2 son los de siempre.
 */
export const PRIMER_PASE_QUE_SE_ANADE = 3;
export const ULTIMO_PASE_QUE_SE_ANADE = 8;

/** «P1», «P2», «P3»… y «Postre». Lo mismo en la sala, en la cocina y en el papel. */
export function elNombreDelPase(numero: number): string {
  return numero >= PASE_DEL_POSTRE ? 'Postre' : `P${String(numero)}`;
}

/** Corto, para la mesa del plano, que es pequeña: «P1», «Post.». */
export function elNombreCortoDelPase(numero: number): string {
  return numero >= PASE_DEL_POSTRE ? 'Post.' : `P${String(numero)}`;
}

/** Lo que hace falta de un plato de la cuenta para saber cómo va la mesa. */
export interface PlatoDeLaMesa {
  readonly destino: DestinoDeLaLinea;
  /** El pase, si va a cocina: 1, 2… y el postre, 9. */
  readonly pase: number | null;
  readonly mandado: boolean;
  readonly salio: boolean;
  readonly quitado: boolean;
  /**
   * Cuántos son (0163): «P1 · 2/3» cuenta platos de verdad, no líneas. Sin decirlo, uno.
   */
  readonly cantidad?: number;
}

export interface PaseDeLaMesa {
  readonly numero: number;
  readonly marchado: boolean;
  /** Salió todo, o se pulsó «Todo fuera». «Recuperar» lo quita. */
  readonly fuera: boolean;
}

/** Lo que la cocina tiene que hacer de verdad: en cocina, mandado, sin quitar. */
function cuentaEnCocina(plato: PlatoDeLaMesa): boolean {
  return plato.destino === 'cocina' && plato.pase !== null && !plato.quitado;
}

/** Los pases que tienen algo en cocina (mandado o a punto de mandarse), en orden. */
function losPasesConPlatos(platos: readonly PlatoDeLaMesa[]): number[] {
  const pases = new Set<number>();
  for (const p of platos) if (cuentaEnCocina(p) && p.pase !== null) pases.add(p.pase);
  return [...pases].sort((a, b) => a - b);
}

/** Si a un pase le queda algo por salir de lo que está (o va a estar) en cocina. */
function lePendiente(platos: readonly PlatoDeLaMesa[], pase: number): boolean {
  return platos.some((p) => cuentaEnCocina(p) && p.pase === pase && !p.salio);
}

/**
 * Los pases que se marchan solos al mandar lo nuevo.
 *
 * Con «todo junto» (`porPases` falso) sale todo. Por pases, sale un pase si **ningún pase
 * anterior tiene nada pendiente**, contando lo que se manda ahora: así la primera
 * comanda saca el 1.º y deja el 2.º en espera, y los postres del final salen solos. Un
 * pase ya marchado no se vuelve a marchar.
 *
 * **Un pase que ya estaba esperando sigue esperando** aunque se le añada algo
 * (`yaEsperaban`): si el 1.º ha salido de cocina pero la mesa aún se lo está comiendo,
 * pedir otro principal no saca el 2.º. Ese lo marcha el camarero (0106). Solo sale solo
 * un pase **nuevo**: el postre que se pide al final, los principales de una mesa que
 * primero pidió solo entrantes.
 *
 * `platos` son todos los de la mesa, con lo que se manda ahora ya como `mandado`.
 */
export function losPasesQueSalenAlMandar(
  platos: readonly PlatoDeLaMesa[],
  pases: readonly PaseDeLaMesa[],
  porPases: boolean,
  yaEsperaban: readonly number[] = [],
): number[] {
  const marchados = new Set(pases.filter((p) => p.marchado).map((p) => p.numero));
  const esperando = new Set(yaEsperaban);
  const conPlatos = losPasesConPlatos(platos.filter((p) => p.mandado));
  const salen: number[] = [];
  for (const numero of conPlatos) {
    if (marchados.has(numero)) continue;
    if (porPases && esperando.has(numero)) continue;
    const delante = conPlatos.filter((n) => n < numero);
    const nadieDelante = delante.every((n) => !lePendiente(platos, n));
    if (!porPases || nadieDelante) salen.push(numero);
  }
  return salen;
}

/**
 * El pase que toca marchar, si toca: el primero sin marchar cuyo de delante **ya ha
 * salido entero**. Nulo si no toca nada (o si lo de delante aún se está cocinando).
 */
export function elPaseQueTocaMarchar(
  platos: readonly PlatoDeLaMesa[],
  pases: readonly PaseDeLaMesa[],
): number | null {
  const marchados = new Set(pases.filter((p) => p.marchado).map((p) => p.numero));
  const mandados = platos.filter((p) => p.mandado);
  const conPlatos = losPasesConPlatos(mandados);
  for (const numero of conPlatos) {
    if (marchados.has(numero)) continue;
    const delante = conPlatos.filter((n) => n < numero);
    if (delante.length === 0) return null;
    return delante.every((n) => !lePendiente(mandados, n)) ? numero : null;
  }
  return null;
}

/** Lo que dice el botón grande de la mesa. */
export type LoSiguiente =
  | { readonly que: 'pedir' }
  | { readonly que: 'mandar' }
  | { readonly que: 'marchar'; readonly pase: number }
  | { readonly que: 'cobrar' };

export function loSiguienteDeLaMesa(
  platos: readonly PlatoDeLaMesa[],
  pases: readonly PaseDeLaMesa[],
): LoSiguiente {
  // Recién abierta (o con todo quitado): lo primero es tomar nota.
  if (platos.every((p) => p.quitado)) return { que: 'pedir' };
  if (platos.some((p) => !p.mandado && !p.quitado && p.destino !== 'ninguno')) {
    return { que: 'mandar' };
  }
  const toca = elPaseQueTocaMarchar(platos, pases);
  if (toca !== null) return { que: 'marchar', pase: toca };
  return { que: 'cobrar' };
}

/** Dónde está la mesa en la pantalla de cocina. */
export type LaMesaEnCocina = 'nada' | 'en_marcha' | 'esperando' | 'fuera';

/**
 * En marcha si a algún pase marchado le queda algo por salir; esperando si lo marchado
 * ha salido entero y hay un pase sin marchar; fuera si ha salido todo (o se pulsó «Todo
 * fuera» en cada pase). «Nada» si no tiene ni un plato en cocina.
 */
export function laMesaEnCocina(
  platos: readonly PlatoDeLaMesa[],
  pases: readonly PaseDeLaMesa[],
): LaMesaEnCocina {
  const mandados = platos.filter((p) => p.mandado);
  const conPlatos = losPasesConPlatos(mandados);
  if (conPlatos.length === 0) return 'nada';
  const elPase = (n: number) => pases.find((p) => p.numero === n);
  const sigue = (n: number) => lePendiente(mandados, n) && elPase(n)?.fuera !== true;
  const marchados = conPlatos.filter((n) => elPase(n)?.marchado === true);
  if (marchados.some(sigue)) return 'en_marcha';
  if (conPlatos.some((n) => elPase(n)?.marchado !== true)) return 'esperando';
  return 'fuera';
}

// ═══ Cómo va la mesa en el plano (la pausa del 5-nov, 0131) ═══════════════════

/**
 * **El color del tiempo** (T4 · 1, 0116): verde, ámbar a los `avisoMin` y rojo a los
 * `tardeMin` (Ajustes del TPV › Cocina y barra). Lo usan la pantalla de cocina y el plano de
 * la sala, que así no pueden decir cosas distintas.
 */
export type ColorDelTiempo = 'en_hora' | 'justo' | 'tarde';

export function elColorDelTiempo(
  minutos: number,
  ajustes: { readonly avisoMin: number; readonly tardeMin: number },
): ColorDelTiempo {
  if (minutos >= ajustes.tardeMin) return 'tarde';
  if (minutos >= ajustes.avisoMin) return 'justo';
  return 'en_hora';
}

/**
 * **Desde cuándo cuenta la cocina** (0116): desde la última marcha si hubo más de una (el 2.º
 * empieza al marcharlo) y, si no, desde lo primero que le llegó. Es lo que pone la tarjeta de
 * cocina, y lo que pone el plano. Las horas, en ISO; nulo sin nada en cocina.
 */
export function desdeCuandoEnCocina(
  mandadasACocina: readonly string[],
  marchas: readonly string[],
): string | null {
  const llego = [...mandadasACocina].sort()[0];
  if (llego === undefined) return null;
  const enOrden = [...marchas].sort();
  return enOrden.length > 1 ? (enOrden[enOrden.length - 1] ?? llego) : llego;
}

/**
 * **A los cuántos minutos de lo último una mesa pide la cuenta** (Richi, 5-nov: «avisar a
 * los camareros de pendiente de pago unos minutos después de los últimos platos»). Sin sonido
 * ni aviso: la mesa se pone en morado con «¿Cuenta?» y sale arriba, en «Para cobrar».
 */
/** Los minutos de «¿Cuenta?» de fábrica; cada local pone los suyos en Cocina y barra (0132). */
export const MINUTOS_PARA_LA_CUENTA = 15;

/** Lo que dejan Ajustes del TPV › Cocina y barra para «¿Cuenta?» (la base dice lo mismo). */
export const TOPES_DE_LOS_MINUTOS_PARA_LA_CUENTA = { minimo: 5, maximo: 120 } as const;

/**
 * **A los cuántos minutos de salir entero un pase avisa la sala de marchar el siguiente** (el
 * rediseño del TPV, 0162; Richi, 4-dic): antes saltaba al momento y la mesa aún se estaba comiendo
 * el 1.º. De fábrica 10; cada local pone los suyos en Ajustes del TPV › Colores. 0 es al momento, y
 * **sin minutos (nulo) no avisa nunca** (0163): la mesa sigue en «P1 listo» hasta que la marchan.
 */
export const MINUTOS_PARA_MARCHAR = 10;

/** Lo que dejan Ajustes del TPV › Colores para «Marchar» (la base dice lo mismo, 0151). */
export const TOPES_DE_LOS_MINUTOS_PARA_MARCHAR = { minimo: 0, maximo: 60 } as const;

/**
 * **La campana de lo que acaba de salir** (0163): cuando la cocina tacha platos nuevos, la mesa lleva
 * una campanita estos minutos, pase lo que pase con su color. Dice «ha salido algo», no que siga en
 * el pase ni que esté servido. De fábrica 3; cada local los suyos en Ajustes del TPV › Colores.
 */
export const MINUTOS_DE_LA_CAMPANA = 3;

/** Lo que dejan Ajustes del TPV › Colores para la campana (la base dice lo mismo, 0152). */
export const TOPES_DE_LOS_MINUTOS_DE_LA_CAMPANA = { minimo: 1, maximo: 30 } as const;

/**
 * **La bebida que no llega** (la mesa que paga y se queda, 0167; Richi, 6-dic: «si pides solo bebidas
 * no sale ningún contador de tiempo ni avisa si te pasas»): una bebida pedida y sin servir más de
 * estos minutos pone la mesa en rojo, como el retraso de la cocina. De fábrica 5; cada local los
 * suyos en Ajustes del TPV › Colores.
 */
export const MINUTOS_DE_LA_BEBIDA = 5;

/** Lo que dejan Ajustes del TPV › Colores para la bebida (la base dice lo mismo, 0154). */
export const TOPES_DE_LOS_MINUTOS_DE_LA_BEBIDA = { minimo: 1, maximo: 60 } as const;

/**
 * **Lo que la sala marca servido, la cocina lo puede deshacer** durante estos minutos (0132): se
 * ve en verde en su tarjeta, con quién y «Deshacer». Después se queda tachado, como lo suyo.
 */
export const MINUTOS_PARA_DESHACER_SERVIDO = 5;

/**
 * **Cómo va una mesa abierta** (el sistema de estados, 0163; Richi, 4-dic): siete estados y nada
 * más, de lo que se sabe sin preguntar a nadie ni pedirle un toque de más al camarero.
 *
 *   · `sin_pedir` (amarillo): sentados, sin nada mandado
 *   · `por_mandar` (amarillo): hay algo pedido y guardado que no ha salido del aparato
 *   · `bebidas` (azul): solo han pedido de beber
 *   · `cocina` (naranja): un pase en marcha, «P1 · 2/3»
 *   · `listo` (verde): ha salido entero un pase y el siguiente espera, «P1 listo»; o ha salido
 *     todo y no queda nada por marchar, «Todo listo»
 *   · `toca_marchar` (morado): a los minutos del local de salir el pase de antes, «Marchar P2».
 *     **Nunca se marcha solo**: lo marcha el camarero, antes o después del aviso
 *   · `para_cobrar` (magenta): han pedido la cuenta (se imprimió, hay un cobro a medias o uno
 *     esperando en la caja), o hace los minutos del local de lo último (15 de fábrica)
 *
 * **Si coinciden varios**, manda en este orden: cobro, sin mandar, cocina, marchar, listo, bebidas,
 * sin pedir. **El retraso no es un estado**: pinta la mesa de rojo y dice por qué
 * (`elRetrasoDeLaMesa`, 0169). Y «Comiendo» ya no existe: la cocina dice cuándo sale, no cuándo se lo
 * comen.
 *
 * **Con la cocina solo en papel** nadie tacha: el pase sigue «en cocina» hasta que el camarero lo
 * marca servido (0132), que es la única forma de que la sala sepa qué ha salido.
 */
export type ComoVaLaMesa =
  'sin_pedir' | 'por_mandar' | 'bebidas' | 'cocina' | 'listo' | 'toca_marchar' | 'para_cobrar';

export function comoVaLaMesa(datos: {
  readonly loSiguiente: LoSiguiente;
  readonly enCocina: LaMesaEnCocina;
  /** Si tiene algo de cocina mandado y sin quitar: una mesa solo de bebida no pide la cuenta sola. */
  readonly conComida: boolean;
  /** Si tiene algo de la barra mandado y sin quitar: «Bebidas». */
  readonly conBebida?: boolean;
  /**
   * **Lo de la barra que la sala aún no ha llevado** (la Ampliación, 0153, fallo 2): mientras esperan
   * su bebida, no están esperando la cuenta, y «Cobro» no salta solo.
   */
  readonly bebidaPorServir?: boolean;
  /**
   * **Han pedido la cuenta** (0163): se imprimió, se cobró una parte o un camarero dejó el efectivo
   * en la caja. Manda sobre todo lo demás.
   */
  readonly pidieronLaCuenta?: boolean;
  /** Minutos desde lo último servido o pedido; nulo si no hay nada. */
  readonly minutosDesdeLoUltimo: number | null;
  /** Los minutos de «Cobro» solo del local; sin ellos, los de fábrica. */
  readonly minutosParaLaCuenta?: number;
  /**
   * Minutos desde que salió entero el pase de antes del que toca marchar (0162). Sin saberlo, como
   * antes: toca marchar en cuanto sale.
   */
  readonly minutosDesdeQueSalioElPase?: number | null;
  /** Los minutos de «Marchar» del local; sin ellos, los de fábrica; nulo, no avisa nunca (0163). */
  readonly minutosParaMarchar?: number | null;
  /**
   * **Pagada y abierta** (0167): todo lo pedido está cobrado y la mesa sigue. No espera la cuenta, y
   * no se pone en «Cobro» ni por haberla pedido ni por los minutos.
   */
  readonly pagada?: boolean;
}): ComoVaLaMesa {
  const { loSiguiente } = datos;
  if (loSiguiente.que === 'pedir') return 'sin_pedir';
  // **Pagar antes de comer** (0171; Richi, 8-dic, la A): con algo de cocina por hacer (apuntado sin
  // mandar, en marcha o un pase por marchar) la mesa sigue en su estado de cocina aunque pidan la
  // cuenta, y lleva la etiqueta «Cuenta pedida» (`cuentaPedida`). Lo importante es que no se olvide el
  // segundo plato; el cobro puede esperar. Con todo servido, «Cobro» manda.
  const cocinaPendiente =
    loSiguiente.que === 'mandar' || loSiguiente.que === 'marchar' || datos.enCocina === 'en_marcha';
  if (datos.pidieronLaCuenta === true && datos.pagada !== true && !cocinaPendiente) {
    return 'para_cobrar';
  }
  if (loSiguiente.que === 'mandar') return 'por_mandar';
  if (datos.enCocina === 'en_marcha') return 'cocina';
  if (loSiguiente.que === 'marchar') {
    // Hasta los minutos del local, la mesa se está comiendo lo de antes (0162): «P1 listo».
    const avisa =
      datos.minutosParaMarchar === undefined ? MINUTOS_PARA_MARCHAR : datos.minutosParaMarchar;
    const desde = datos.minutosDesdeQueSalioElPase ?? null;
    if (avisa !== null && (desde === null || desde >= avisa)) return 'toca_marchar';
    // Con un pase por marchar no se pide la cuenta, por muchos minutos que pongan los dos ajustes.
    return 'listo';
  }
  if (datos.conComida) {
    const cuenta = datos.minutosParaLaCuenta ?? MINUTOS_PARA_LA_CUENTA;
    const desde = datos.minutosDesdeLoUltimo;
    if (datos.bebidaPorServir === true || datos.pagada === true) return 'listo';
    return desde !== null && desde >= cuenta ? 'para_cobrar' : 'listo';
  }
  return datos.conBebida === true ? 'bebidas' : 'listo';
}

/** Cómo va un pase que la cocina tiene entre manos: «P1 · 2/3». */
export interface PaseEnMarcha {
  /** El pase; nulo con «Marcha y pasa», que lo saca todo a la vez («M/P · 5/8»). */
  readonly pase: number | null;
  /** Los platos que han salido, y cuántos son: unidades, no líneas (0163). */
  readonly hechos: number;
  readonly de: number;
}

/**
 * **Los pases que la cocina tiene en marcha** (0163), con lo que ha salido de cada uno: marchados,
 * con algo por salir y sin «Todo fuera». Varios a la vez si los hay (un P3 que salió solo mientras
 * acababa el P2). Con «Marcha y pasa» (`porPases` falso), todo es uno: «M/P».
 *
 * Cuenta **lo que se cocina**: lo quitado no cuenta, y el menú cuenta por sus platos, nunca por su
 * línea (que no va a cocina).
 */
export function losPasesEnMarcha(
  platos: readonly PlatoDeLaMesa[],
  pases: readonly PaseDeLaMesa[],
  porPases = true,
): PaseEnMarcha[] {
  const mandados = platos.filter((p) => p.mandado && cuentaEnCocina(p));
  const elPase = (n: number) => pases.find((p) => p.numero === n);
  const enMarcha = losPasesConPlatos(mandados).filter(
    (n) => elPase(n)?.marchado === true && elPase(n)?.fuera !== true && lePendiente(mandados, n),
  );
  const cuantos = (lista: readonly PlatoDeLaMesa[]) =>
    lista.reduce((suma, p) => suma + (p.cantidad ?? 1), 0);
  const delPase = (n: number) => mandados.filter((p) => p.pase === n);
  if (!porPases) {
    if (enMarcha.length === 0) return [];
    // Lo de un pase con «Todo fuera» cuenta como salido.
    const todos = mandados;
    const hechos = todos.filter((p) => p.salio || elPase(p.pase ?? 0)?.fuera === true);
    return [{ pase: null, hechos: cuantos(hechos), de: cuantos(todos) }];
  }
  return enMarcha.map((n) => ({
    pase: n,
    hechos: cuantos(delPase(n).filter((p) => p.salio)),
    de: cuantos(delPase(n)),
  }));
}

/**
 * **El pase que acaba de salir** (0163), el de «P1 listo»: el más alto marchado y salido entero,
 * de los que van delante del que espera. Nulo si no hay ninguno.
 */
export function elPaseListo(
  platos: readonly PlatoDeLaMesa[],
  pases: readonly PaseDeLaMesa[],
  antesDe: number,
): number | null {
  const mandados = platos.filter((p) => p.mandado && cuentaEnCocina(p));
  const listos = losPasesConPlatos(mandados).filter(
    (n) => n < antesDe && pases.some((p) => p.numero === n && p.marchado),
  );
  return listos[listos.length - 1] ?? null;
}

/**
 * **El retraso** (0163): un pase en cocina más de los minutos de «tarde» del local (los de su
 * pantalla, Ajustes del TPV › Cocina y barra) pinta la mesa de rojo, con lo que dice y su icono
 * de siempre. No es un estado: al salir, vuelve sola a su color. Con la cocina solo en papel no se
 * retrasa (nadie tacha). Lo que espera a que la sala lo marche, en `laMarchaSeRetrasa` (7-dic).
 */
export function hayRetraso(
  comoVa: ComoVaLaMesa,
  minutosEnCocina: number | null,
  ajustes: { readonly tardeMin: number; readonly nadieTacha: boolean },
): boolean {
  return (
    comoVa === 'cocina' &&
    !ajustes.nadieTacha &&
    minutosEnCocina !== null &&
    minutosEnCocina >= ajustes.tardeMin
  );
}

/**
 * **Los minutos de espera** (los colores de la sala, 0169; Richi, 7-dic: «audita tiempos, unifica
 * todo»): lo que la sala tiene en la mano y no hace se pone en rojo a estos minutos, sea lo que sea.
 * Sentados sin pedir, lo apuntado sin mandar, «Marchar» sin marchar (contados desde el aviso) y la
 * cuenta pedida sin cobrar. Antes solo «Marchar» se ponía en rojo, a 10 fijos (7-dic); ahora es uno
 * para todo, 10 de fábrica, y cada local pone los suyos en Ajustes del TPV › Colores.
 */
export const MINUTOS_DE_ESPERA = 10;

/** Lo que dejan Ajustes del TPV › Colores para la espera (la base dice lo mismo, 0155). */
export const TOPES_DE_LOS_MINUTOS_DE_ESPERA = { minimo: 1, maximo: 60 } as const;

/**
 * **La marcha que se retrasa** (7-dic): en «Marchar», a los minutos de espera del aviso sin que nadie
 * lo marche, la mesa se pone en rojo. El aviso sale a los minutos de «Marchar» del local; sin minutos
 * (no avisa nunca), tampoco se pone roja.
 */
export function laMarchaSeRetrasa(
  comoVa: ComoVaLaMesa,
  /** Minutos desde que salió entero el pase de antes; nulo si no se sabe. */
  minutosDesdeQueSalioElPase: number | null,
  /** Los minutos de «Marchar» del local; nulo, no avisa nunca. */
  minutosParaMarchar: number | null = MINUTOS_PARA_MARCHAR,
  minutosDeEspera: number = MINUTOS_DE_ESPERA,
): boolean {
  return (
    comoVa === 'toca_marchar' &&
    minutosParaMarchar !== null &&
    minutosDesdeQueSalioElPase !== null &&
    minutosDesdeQueSalioElPase >= minutosParaMarchar + minutosDeEspera
  );
}

/**
 * **La bebida que se retrasa** (0167; desde la 0169, esté como esté la mesa): lo de la barra pedido y
 * sin servir más de los minutos del local pone la mesa en rojo, y la mesa dice «Sin servir». Antes
 * solo con «Bebidas» o con todo listo, y la mesa seguía diciendo «Todo listo» en rojo (Richi, 7-dic:
 * «unos salen listo en verde, otros listo en rojo… no entiendo»). Nunca en «Cobro»: ya se van.
 */
export function laBebidaSeRetrasa(
  comoVa: ComoVaLaMesa,
  /** Minutos desde que se pidió la bebida más antigua sin servir; nulo si no hay ninguna. */
  minutosSinServir: number | null,
  minutosDeLaBebida: number = MINUTOS_DE_LA_BEBIDA,
): boolean {
  return (
    comoVa !== 'para_cobrar' &&
    comoVa !== 'sin_pedir' &&
    minutosSinServir !== null &&
    minutosSinServir >= minutosDeLaBebida
  );
}

/** Lo que pone roja una mesa (0169): cada rojo dice por qué. */
export type PorQueSeRetrasa = 'pedir' | 'mandar' | 'cocina' | 'bebida' | 'marchar' | 'cobro';

export interface ElRetrasoDeLaMesa {
  readonly por: PorQueSeRetrasa;
  /**
   * Cuánto lleva esperando lo que se retrasa: desde que se sentaron, desde que se apuntó lo que no se
   * ha mandado, desde que se marchó el pase, desde que se pidió la bebida, desde que salió el pase de
   * antes o desde que pidieron la cuenta. Son los minutos que enseña la mesa en rojo.
   */
  readonly minutos: number;
}

/**
 * **Por qué se pone roja una mesa** (los colores de la sala, 0169). Un solo rojo, y siempre con su
 * porqué, que la mesa enseña con su palabra y sus minutos:
 *
 *   · **Sin pedir**: sentados más de los minutos de espera
 *   · **Sin mandar**: algo apuntado y sin mandar más de los minutos de espera
 *   · **Cocina**: el pase en cocina más de lo de «tarde» (Cocina y barra); con la cocina solo en papel,
 *     nunca (nadie tacha)
 *   · **Marchar**: los minutos de espera después del aviso, sin marcharlo
 *   · **Cobro**: pidieron la cuenta (imprimirla, enseñarla, cobrar una parte o dejar el efectivo en la
 *     caja) y siguen sin cobrar los minutos de espera. El «Cobro» que salta solo a los minutos de
 *     acabar no se pone rojo: nadie la ha pedido
 *   · **Sin servir**: una bebida sin servir más de sus minutos, esté como esté la mesa, salvo en Cobro
 *
 * **Si coinciden, primero lo de su estado** (una mesa en cocina tarde es de la cocina, aunque además
 * espere una caña) y, si no, la bebida. Nulo: la mesa va bien.
 */
export function elRetrasoDeLaMesa(datos: {
  readonly comoVa: ComoVaLaMesa;
  /** Desde que se sentaron. */
  readonly minutosSentados: number;
  /** Desde que se apuntó lo más antiguo sin mandar; nulo si no hay nada. */
  readonly minutosSinMandar: number | null;
  /** Desde que se marchó lo que está en cocina (`desdeCuandoEnCocina`); nulo si nada. */
  readonly minutosEnCocina: number | null;
  readonly cocina: { readonly tardeMin: number; readonly nadieTacha: boolean };
  /** Desde que salió entero el pase de antes del que toca marchar; nulo si no se sabe. */
  readonly minutosDesdeQueSalioElPase: number | null;
  /** Desde que pidieron la cuenta de verdad; nulo si no la han pedido. */
  readonly minutosDesdeQueLaPidieron: number | null;
  /** Desde que se pidió la bebida más antigua sin servir; nulo si no hay ninguna. */
  readonly minutosSinServir: number | null;
  /** Los minutos del local: Marchar (nulo, no avisa), la bebida y la espera. */
  readonly minutos: {
    readonly marchar: number | null;
    readonly bebida: number;
    readonly espera: number;
  };
}): ElRetrasoDeLaMesa | null {
  const { comoVa, minutos } = datos;
  const pasa = (n: number | null): n is number => n !== null && n >= minutos.espera;
  const deSuEstado = ((): ElRetrasoDeLaMesa | null => {
    switch (comoVa) {
      case 'sin_pedir':
        return pasa(datos.minutosSentados)
          ? { por: 'pedir', minutos: datos.minutosSentados }
          : null;
      case 'por_mandar':
        return pasa(datos.minutosSinMandar)
          ? { por: 'mandar', minutos: datos.minutosSinMandar }
          : null;
      case 'cocina':
        return datos.minutosEnCocina !== null &&
          hayRetraso(comoVa, datos.minutosEnCocina, datos.cocina)
          ? { por: 'cocina', minutos: datos.minutosEnCocina }
          : null;
      case 'toca_marchar':
        return datos.minutosDesdeQueSalioElPase !== null &&
          laMarchaSeRetrasa(
            comoVa,
            datos.minutosDesdeQueSalioElPase,
            minutos.marchar,
            minutos.espera,
          )
          ? { por: 'marchar', minutos: datos.minutosDesdeQueSalioElPase }
          : null;
      case 'para_cobrar':
        return pasa(datos.minutosDesdeQueLaPidieron)
          ? { por: 'cobro', minutos: datos.minutosDesdeQueLaPidieron }
          : null;
      default:
        return null;
    }
  })();
  if (deSuEstado !== null) return deSuEstado;
  return datos.minutosSinServir !== null &&
    laBebidaSeRetrasa(comoVa, datos.minutosSinServir, minutos.bebida)
    ? { por: 'bebida', minutos: datos.minutosSinServir }
    : null;
}

// ═══ La mesa en vivo (0171) ═══════════════════════════════════════════════════

/**
 * **Lo que se sabe de una mesa, con sus horas** (0171; Richi, 8-dic: «tiene que ser live, todo el
 * rato»). Lo que no cambia con el reloj (qué toca, qué hay en cocina, si está pagada) y **las horas
 * ISO de las que cuentan los minutos**. Con esto y la hora, cualquiera dice cómo va la mesa en ese
 * instante: el servidor al leer y **el aparato cada segundo**, con la misma función, sin esperar a
 * otra lectura. Antes la API daba los minutos ya contados y el TPV solo los movía al releer.
 */
export interface LoQueSabeLaMesa {
  readonly loSiguiente: LoSiguiente;
  readonly enCocina: LaMesaEnCocina;
  readonly conComida: boolean;
  readonly conBebida: boolean;
  /** Lo de la barra que la sala aún no ha llevado (0153). */
  readonly bebidaPorServir: boolean;
  readonly pagada: boolean;
  /** Cuándo se sentaron. */
  readonly sentadosEn: string;
  /** Lo más antiguo apuntado y sin mandar (0169); nulo si nada. */
  readonly sinMandarDesde: string | null;
  /** Desde cuándo cuenta la cocina (`desdeCuandoEnCocina`); nulo si nada. */
  readonly enCocinaDesde: string | null;
  /** Lo último servido (o sacado con «Todo fuera») o pedido. */
  readonly loUltimo: string | null;
  /** Lo último que sacó la cocina, de donde cuentan «Todo listo» y la campana (0163). */
  readonly loUltimoDeCocina: string | null;
  /** Cuándo salió entero lo de antes del pase que toca marchar (0162); nulo si no toca. */
  readonly salioElPase: string | null;
  /** Cuándo pidieron la cuenta de verdad (0163, 0167); nulo si no la han pedido. */
  readonly laPidieronEn: string | null;
  /** La bebida más antigua pedida y sin servir (0167); nula si no hay. */
  readonly sinServirDesde: string | null;
  /** Lo último que salió de la barra. */
  readonly bebidaSalioEn: string | null;
  /** «P1 listo»: el pase que acaba de salir si espera otro (0163); se usa solo si la mesa está lista. */
  readonly paseListo: number | null;
}

/** Los minutos del local que miran las mesas: la cocina (0116, 0132) y la sala (0162 a 0170). */
export interface LosMinutosDeLasMesas {
  readonly avisoMin: number;
  readonly tardeMin: number;
  /** Solo en papel: nadie tacha y el tiempo de cocina no se pone en rojo (0132). */
  readonly nadieTacha: boolean;
  readonly minutosParaLaCuenta: number;
  readonly marchar: number | null;
  readonly campana: number;
  readonly bebida: number;
  readonly espera: number;
}

/** Lo de una mesa que depende del reloj, en un instante. */
export interface LaMesaAhora {
  readonly comoVa: ComoVaLaMesa;
  /** Desde que se sentaron. */
  readonly minutos: number;
  /** Los minutos de lo que dice (0163, 0167, 0169); nulo si no dice ninguno. */
  readonly minutosEnElEstado: number | null;
  readonly colorDelTiempo: ColorDelTiempo | null;
  readonly paseListo: number | null;
  readonly retrasoPor: ElRetrasoDeLaMesa | null;
  /** «Cobro» porque la pidieron, no porque saltó solo (0169). */
  readonly pidieronLaCuenta: boolean;
  /**
   * **Han pedido la cuenta y aún no está pagada** (0171), esté como esté la mesa: con el segundo sin
   * marchar sigue en «Marchar P2» y lleva la etiqueta «Cuenta pedida».
   */
  readonly cuentaPedida: boolean;
  readonly campana: boolean;
}

const UN_MINUTO = 60_000;

/** Los minutos enteros desde una hora ISO hasta `ahora` (nunca negativos); nulo sin hora. */
export function losMinutosDesde(desde: string | null, ahora: number): number | null {
  if (desde === null) return null;
  const en = Date.parse(desde);
  if (Number.isNaN(en)) return null;
  return Math.max(0, Math.floor((ahora - en) / UN_MINUTO));
}

/**
 * **Cómo va una mesa en un instante** (0171): la misma cuenta que hacía el plano en el servidor
 * (estado, minutos, color, retraso y campana), ahora en un solo sitio para el servidor y el aparato.
 */
export function laMesaAhora(
  sabe: LoQueSabeLaMesa,
  local: LosMinutosDeLasMesas,
  ahora: number,
): LaMesaAhora {
  const desde = (hora: string | null) => losMinutosDesde(hora, ahora);
  const minutos = desde(sabe.sentadosEn) ?? 0;
  const minutosDesdeQueSalioElPase = desde(sabe.salioElPase);
  const minutosSinServir = desde(sabe.sinServirDesde);
  const minutosSinMandar = desde(sabe.sinMandarDesde);
  const minutosEnCocina = desde(sabe.enCocinaDesde) ?? 0;
  const minutosDesdeQueSalio = desde(sabe.loUltimoDeCocina);
  const comoVa = comoVaLaMesa({
    loSiguiente: sabe.loSiguiente,
    enCocina: sabe.enCocina,
    conComida: sabe.conComida,
    conBebida: sabe.conBebida,
    bebidaPorServir: sabe.bebidaPorServir,
    pidieronLaCuenta: sabe.laPidieronEn !== null,
    pagada: sabe.pagada,
    minutosDesdeLoUltimo: desde(sabe.loUltimo),
    minutosParaLaCuenta: local.minutosParaLaCuenta,
    minutosDesdeQueSalioElPase,
    minutosParaMarchar: local.marchar,
  });
  const retrasoPor = elRetrasoDeLaMesa({
    comoVa,
    minutosSentados: minutos,
    minutosSinMandar,
    minutosEnCocina,
    cocina: local,
    minutosDesdeQueSalioElPase,
    minutosDesdeQueLaPidieron: desde(sabe.laPidieronEn),
    minutosSinServir,
    minutos: { marchar: local.marchar, bebida: local.bebida, espera: local.espera },
  });
  const minutosEnElEstado = ((): number | null => {
    switch (comoVa) {
      case 'sin_pedir':
        return minutos;
      case 'por_mandar':
        return minutosSinMandar;
      case 'cocina':
        return minutosEnCocina;
      case 'para_cobrar':
        return desde(sabe.laPidieronEn ?? sabe.loUltimo) ?? 0;
      case 'toca_marchar':
        return minutosDesdeQueSalioElPase;
      case 'listo':
        return sabe.loSiguiente.que === 'marchar'
          ? minutosDesdeQueSalioElPase
          : minutosDesdeQueSalio;
      default:
        // Bebidas: desde que se pidió lo que no ha llegado, o desde que salió lo último.
        return minutosSinServir ?? desde(sabe.bebidaSalioEn);
    }
  })();
  return {
    comoVa,
    minutos,
    minutosEnElEstado,
    colorDelTiempo:
      comoVa === 'cocina' && !local.nadieTacha ? elColorDelTiempo(minutosEnCocina, local) : null,
    paseListo: comoVa === 'listo' && sabe.loSiguiente.que === 'marchar' ? sabe.paseListo : null,
    retrasoPor,
    pidieronLaCuenta: comoVa === 'para_cobrar' && sabe.laPidieronEn !== null,
    cuentaPedida: sabe.laPidieronEn !== null && !sabe.pagada,
    campana: minutosDesdeQueSalio !== null && minutosDesdeQueSalio < local.campana,
  };
}

// ═══ Lo que pide atención en la sala (0169) ═══════════════════════════════════

/**
 * **Abierta demasiado tiempo** (el rediseño, 0148; Richi, 18-nov: «con estar abierta más de 5-6 horas
 * ya avisaría»; y el 7-dic: «bajarlo a 2,5 horas predeterminado y configurable en la app», 0170): se
 * quedó sin cobrar o sin cerrar. Se ve con el borde rojo de puntos y va en «A revisar». Cada local lo
 * cambia en Ajustes del TPV › Colores, de media en media hora.
 */
export const MINUTOS_PARA_REVISAR = 150;
export const TOPES_DE_LOS_MINUTOS_PARA_REVISAR = { minimo: 30, maximo: 720 } as const;

/** Si una cuenta lleva abierta los minutos del local o más, desde que se sentaron. */
export function llevaDemasiado(
  cuenta: { readonly minutos: number } | null,
  minutosParaRevisar: number = MINUTOS_PARA_REVISAR,
): boolean {
  return cuenta !== null && cuenta.minutos >= minutosParaRevisar;
}

/** «2 h 30», «3 h»: los minutos para revisar, como se dicen en la leyenda y en Colores. */
export function lasHorasParaRevisar(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${String(resto)} min`;
  return resto === 0
    ? `${String(horas)} h`
    : `${String(horas)} h ${String(resto).padStart(2, '0')}`;
}

/**
 * **El grupo de «Ahora» de una mesa** (0162, 0165, 0169): cada mesa pide una cosa, como mucho, y la
 * más importante. En rojo, «Con retraso» (0171: antes que «A revisar»); abierta demasiado (0170), «A
 * revisar» (y nada más: saldría dos veces); si no, «Te toca» (marchar, mandar, pedir) o «Cobro». Nulo:
 * no pide nada.
 *
 * Lo usan «Ahora» y la entrada del TPV («10 mesas abiertas · 5 cosas por hacer»): las dos cuentan lo
 * mismo, con la misma función.
 *
 * **El efectivo que trae un camarero, lo primero en la caja** (0260): hay alguien delante esperando el
 * cambio. Antes salía aparte, y la misma mesa dos veces: en «Cobro» y en «Efectivo por cobrar».
 *
 * **Lo de llevar no es de la sala** (Richi, 13-dic, 0186): se sigue en su tablero, no en «Ahora» (salvo
 * su efectivo, en la caja). **La venta rápida del local, pagada y acabada en cocina**, pide «Entregar»:
 * llevársela al cliente. **La que se quedó sin cerrar otro día** (0260) no es de ahora: se avisa aparte.
 */
export type LoQuePideLaMesa =
  'efectivo' | 'a_revisar' | 'retraso' | 'marchar' | 'mandar' | 'pedir' | 'cobro' | 'entregar';

/**
 * **Cómo se llama una venta rápida** (0260): «Rápida 23 · Laura», con su número del día y el nombre si se
 * puso. Sin número (una de antes, o sin internet hasta que sube), «Rápida · Laura».
 */
export function elTituloDeLaRapida(numero: number | null, nombre: string | null): string {
  const conNumero = numero === null ? 'Rápida' : `Rápida ${String(numero)}`;
  const conNombre = nombre?.trim() ?? '';
  return conNombre === '' ? conNumero : `${conNumero} · ${conNombre}`;
}

/** Lo de llevar (del local o de una plataforma): va en su tablero, no en «Ahora» (0186). */
export function esDeLlevar(tipo: string | undefined): boolean {
  return tipo === 'para_llevar' || tipo === 'reparto';
}

export function loQuePideLaMesa(
  mesa: {
    readonly comoVa: ComoVaLaMesa;
    readonly retraso: boolean;
    /** Desde que se sentaron. */
    readonly minutos: number;
    /** El tipo de la cuenta: sin él, una mesa. */
    readonly tipo?: string;
    readonly pagada?: boolean;
    /** Le toca a este aparato el efectivo que espera (0260): cobrarlo en la caja, o llevarlo a ella. */
    readonly conEfectivo?: boolean;
    /** Lo que falta por pagar ya va a la caja en efectivo (0260): no hay que cobrarla otra vez. */
    readonly vaALaCaja?: boolean;
    /** Por qué está en rojo: si es por la cuenta y ya va a la caja, no hay nada que correr (0260). */
    readonly retrasoPor?: { readonly por: PorQueSeRetrasa } | null;
    /** La venta rápida que se quedó sin cerrar otro día (0260). */
    readonly deOtroDia?: boolean;
  },
  minutosParaRevisar: number = MINUTOS_PARA_REVISAR,
): LoQuePideLaMesa | null {
  if (mesa.conEfectivo === true) return 'efectivo';
  if (esDeLlevar(mesa.tipo) || mesa.deOtroDia === true) return null;
  // **Lo urgente, primero** (0171; Richi, 8-dic: «si lleva 2 h 40 y su segundo acumula 8 minutos de
  // retraso, lo primero que quiero leer es "P2 · 8 min retraso"»). Como en las cocinas y las salas
  // profesionales, el aviso que pide hacer algo ya (un plato tarde, una cuenta que no se cobra) va
  // antes que el que solo informa (abierta mucho rato). La mesa sigue llevando el borde de «A revisar».
  const yaVaSuCuenta = mesa.vaALaCaja === true && mesa.retrasoPor?.por === 'cobro';
  if (mesa.retraso && !yaVaSuCuenta) return 'retraso';
  if (llevaDemasiado(mesa, minutosParaRevisar)) return 'a_revisar';
  switch (mesa.comoVa) {
    case 'toca_marchar':
      return 'marchar';
    case 'por_mandar':
      return 'mandar';
    case 'sin_pedir':
      return 'pedir';
    case 'para_cobrar':
      return mesa.vaALaCaja === true ? null : 'cobro';
    case 'listo':
      return mesa.tipo === 'barra' && mesa.pagada === true ? 'entregar' : null;
    default:
      return null;
  }
}

/**
 * **Cuántas cosas pide la sala** (0169): **una por cuenta** que pide algo (0260), también si lo que pide es
 * cobrar en la caja el efectivo que trae un camarero (0145).
 */
export function cuantoPideLaSala(
  mesas: readonly {
    readonly comoVa: ComoVaLaMesa;
    readonly retraso: boolean;
    readonly minutos: number;
    /** Los cobros en efectivo que esperan en la caja, y si con ellos queda pagada. */
    readonly efectivo: number;
    readonly vaALaCaja?: boolean;
    readonly retrasoPor?: { readonly por: PorQueSeRetrasa } | null;
    readonly tipo?: string;
    readonly pagada?: boolean;
    readonly deOtroDia?: boolean;
  }[],
  enLaCaja: boolean,
  minutosParaRevisar: number = MINUTOS_PARA_REVISAR,
): number {
  return mesas.filter(
    (m) =>
      loQuePideLaMesa(
        {
          ...m,
          conEfectivo: enLaCaja && m.efectivo > 0,
          vaALaCaja: !enLaCaja && m.vaALaCaja === true,
        },
        minutosParaRevisar,
      ) !== null,
  ).length;
}

// ═══ Lo que queda por servir (0170) ═══════════════════════════════════════════

/**
 * Un plato de la mesa para saber si ya está servido: el de `PlatoDeLaMesa`, y si lo marcó servido la
 * sala. Lo de la barra se sirve cuando la sala lo marca (lo tachado en la barra aún hay que llevarlo,
 * 0153); lo de la cocina, cuando sale (tachado en cocina, «Servido» o «Todo fuera» de su pase).
 */
export interface PlatoPorServir extends PlatoDeLaMesa {
  readonly servidoEnSala?: boolean;
}

export interface LoQueQuedaPorServir {
  /** Apuntado y sin mandar: no ha ido ni a la cocina ni a la barra. */
  readonly sinMandar: number;
  /** Cada pase que espera a que lo marchen, con cuántos platos. */
  readonly porMarchar: readonly { readonly pase: number; readonly platos: number }[];
  /** Marchado y sin salir de la cocina. */
  readonly enCocina: number;
  /** Lo de la barra que la sala aún no ha llevado. */
  readonly bebidas: number;
}

/**
 * **Lo que queda por servir en una mesa** (Richi, 7-dic: «me deja liberar la mesa sin un aviso extra
 * de: hay platos pendientes, ¿seguro que desea liberar la mesa?», 0170). Una sola regla para el aviso
 * de «Liberar», para el cobro que libera la mesa y para el servidor, que no deja liberarla sin
 * preguntar: los tres dicen lo mismo. Cuenta platos de verdad (la cantidad), no líneas; lo que no va
 * a ningún sitio (`ninguno`) no se sirve.
 */
export function loQueQuedaPorServir(
  platos: readonly PlatoPorServir[],
  pases: readonly PaseDeLaMesa[],
): LoQueQuedaPorServir {
  let sinMandar = 0;
  let enCocina = 0;
  let bebidas = 0;
  const porMarchar = new Map<number, number>();
  for (const p of platos) {
    if (p.quitado || p.destino === 'ninguno') continue;
    const cuantos = p.cantidad ?? 1;
    if (!p.mandado) {
      sinMandar += cuantos;
      continue;
    }
    if (p.destino === 'barra') {
      if (!(p.salio && p.servidoEnSala === true)) bebidas += cuantos;
      continue;
    }
    if (p.salio) continue;
    const pase = pases.find((x) => x.numero === p.pase);
    if (pase?.fuera === true) continue;
    if (pase?.marchado === true) enCocina += cuantos;
    else porMarchar.set(p.pase ?? 1, (porMarchar.get(p.pase ?? 1) ?? 0) + cuantos);
  }
  return {
    sinMandar,
    porMarchar: [...porMarchar]
      .sort(([a], [b]) => a - b)
      .map(([pase, cuantos]) => ({ pase, platos: cuantos })),
    enCocina,
    bebidas,
  };
}

/** Si queda algo por servir: lo sin mandar, un pase sin marchar, la cocina o una bebida. */
export function quedaAlgoPorServir(lo: LoQueQuedaPorServir): boolean {
  return lo.sinMandar > 0 || lo.porMarchar.length > 0 || lo.enCocina > 0 || lo.bebidas > 0;
}

/**
 * **Si la cocina lo tiene aún**: un pase sin marchar o algo marchado sin salir. Lo de la barra no
 * cuenta: en la venta rápida se sirve al momento (Richi, 13-dic, 0186).
 */
export function laCocinaLoTieneAun(lo: LoQueQuedaPorServir): boolean {
  return lo.enCocina > 0 || lo.porMarchar.length > 0;
}

/**
 * «2 sin mandar», «P2 sin marchar · 3 platos», «En cocina · 2 platos», «1 bebida sin servir»: las
 * líneas del aviso de «Liberar», solo las que tocan.
 */
export function loQueQuedaEnPalabras(lo: LoQueQuedaPorServir): string[] {
  const platos = (n: number) => `${String(n)} ${n === 1 ? 'plato' : 'platos'}`;
  return [
    ...(lo.sinMandar > 0 ? [`${String(lo.sinMandar)} sin mandar · no han ido a cocina`] : []),
    ...lo.porMarchar.map((p) => `${elNombreDelPase(p.pase)} sin marchar · ${platos(p.platos)}`),
    ...(lo.enCocina > 0 ? [`En cocina · ${platos(lo.enCocina)}`] : []),
    ...(lo.bebidas > 0
      ? [`${String(lo.bebidas)} ${lo.bebidas === 1 ? 'bebida' : 'bebidas'} sin servir`]
      : []),
  ];
}

/** Si un pase ha salido entero: cada plato suyo en cocina, tachado. */
export function elPaseHaSalido(platos: readonly PlatoDeLaMesa[], pase: number): boolean {
  return (
    platos.some((p) => cuentaEnCocina(p) && p.mandado && p.pase === pase) &&
    !lePendiente(
      platos.filter((p) => p.mandado),
      pase,
    )
  );
}

/** Una sección de un menú, para saber en qué pase sale lo que se elige de ella. */
export interface SeccionDelMenuEnLaSala {
  readonly id: string;
  readonly orden: number;
  readonly esPostre: boolean;
  readonly esBebida: boolean;
}

/**
 * En qué pase sale lo de cada sección de un menú (0106): las de comida, una detrás de
 * otra (Primeros en P1, Segundos en P2); **el postre, en el suyo** (el 9, 0163), que sale al
 * final; y la bebida no tiene pase, porque va a la barra (nulo).
 */
export function losPasesDelMenu(
  secciones: readonly SeccionDelMenuEnLaSala[],
): ReadonlyMap<string, number | null> {
  const enOrden = [...secciones].sort((a, b) => a.orden - b.orden);
  const pases = new Map<string, number | null>();
  let pase = 0;
  for (const s of enOrden) {
    if (s.esBebida || s.esPostre) continue;
    pase = Math.min(pase + 1, ULTIMO_PASE_QUE_SE_ANADE);
    pases.set(s.id, pase);
  }
  for (const s of enOrden) {
    if (s.esBebida) pases.set(s.id, null);
    else if (s.esPostre) pases.set(s.id, PASE_DEL_POSTRE);
  }
  return pases;
}

// ── T4 · 2 · La barra y la alergia de la mesa (0117) ─────────────────────────

/** Lo que hace falta de una línea de la barra para saber qué ronda sale en su pantalla. */
export interface LineaDeLaBarra {
  readonly id: string;
  /** Cuándo llegó a la barra (al mandar). */
  readonly mandadaEn: string;
  readonly salioEn: string | null;
  readonly quitadaEn: string | null;
}

export interface RondaDeLaBarra {
  /** Las líneas de esta ronda, en el orden en que llegaron. */
  readonly ids: readonly string[];
  /** Cuándo llegó lo primero de la ronda: de ahí cuentan los minutos y lo «NUEVO». */
  readonly llegoEn: string;
  /** Lo que falta por servir. Sin nada, la ronda está acabada. */
  readonly pendientes: number;
  /** Cuándo se sirvió lo último, si está acabada. */
  readonly fueraEn: string | null;
}

/**
 * **La ronda de la barra de una mesa** (T4 · 2, 0117). La barra no tiene pases: cada bebida
 * sale en cuanto llega. Pero una mesa pide bebida tres o cuatro veces en la comida, y la
 * tarjeta no puede crecer con todo lo de la noche: **una ronda nueva empieza cuando llega
 * algo y lo de antes ya estaba servido**. Lo que llega mientras la barra aún sirve la ronda,
 * entra en ella («NUEVO»). Nulo si la mesa no tiene nada mandado a la barra.
 */
export function laRondaDeLaBarra(lineas: readonly LineaDeLaBarra[]): RondaDeLaBarra | null {
  // Las horas van al segundo: a la misma hora, lo ya servido va antes que lo que falta (se
  // pidió antes), para que la caña servida y el café recién pedido no caigan al azar.
  const falta = (l: LineaDeLaBarra) => Number(l.salioEn === null && l.quitadaEn === null);
  const enOrden = [...lineas].sort(
    (a, b) =>
      a.mandadaEn.localeCompare(b.mandadaEn) || falta(a) - falta(b) || a.id.localeCompare(b.id),
  );
  if (enOrden.length === 0) return null;
  let empieza = 0;
  let todoHecho = true;
  let hechoA = '';
  enOrden.forEach((l, i) => {
    if (i > 0 && todoHecho && hechoA <= l.mandadaEn) empieza = i;
    const hecho = l.salioEn ?? l.quitadaEn;
    if (hecho === null) todoHecho = false;
    else if (hecho > hechoA) hechoA = hecho;
  });
  const ronda = enOrden.slice(empieza);
  const pendientes = ronda.filter((l) => l.salioEn === null && l.quitadaEn === null).length;
  const hechos = ronda.flatMap((l) => {
    const hecho = l.salioEn ?? l.quitadaEn;
    return hecho === null ? [] : [hecho];
  });
  return {
    ids: ronda.map((l) => l.id),
    llegoEn: ronda[0]?.mandadaEn ?? enOrden[0]?.mandadaEn ?? '',
    pendientes,
    fueraEn: pendientes > 0 ? null : (hechos.sort().at(-1) ?? null),
  };
}

/**
 * **Lo que lleva un plato de lo que la mesa no puede tomar** (Anexo 3.2): lo de los dos, en
 * el orden del reglamento. Vacío: nada que avisar.
 */
export function lasAlergiasQueLleva(
  loQueLleva: readonly string[],
  alergiasDeLaMesa: readonly string[],
): string[] {
  const deLaMesa = new Set(alergiasDeLaMesa);
  return enSuOrden(loQueLleva.filter((a) => deLaMesa.has(a)));
}

/** Los alérgenos sin repetir y en el orden del reglamento (gluten, crustáceos, huevo…). */
export function enSuOrden(alergenos: readonly string[]): string[] {
  const orden = (a: string) => {
    const i = (ALERGENOS as readonly string[]).indexOf(a);
    return i === -1 ? ALERGENOS.length : i;
  };
  return [...new Set(alergenos)].sort((a, b) => orden(a) - orden(b) || a.localeCompare(b));
}
