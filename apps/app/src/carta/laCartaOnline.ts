import {
  LA_LENGUA_EN_CASTELLANO,
  LENGUAS_DE_LA_CARTA,
  lasLenguasDe,
  type AjustesDeLaCartaOnline,
  type EntidadTraducida,
  type LaCartaOnlineEntera,
  type LenguaDeLaCarta,
  type LenguaTraducida,
} from '@estook/dominio';

/**
 * **Lo que devuelve el servidor de la carta online** (M12, la 0194): `la_carta_online`. La misma forma
 * que `servidor/aplicacion/comandos/la-carta-online.ts`.
 */
export interface TextoTraducido {
  readonly entidad: EntidadTraducida;
  readonly entidadId: string;
  readonly campo: 'nombre' | 'descripcion';
  readonly es: string;
  /** Lo traducido, a la lengua que sea: se llama así desde que solo había inglés. */
  readonly en: string | null;
  /** Una persona la dio por buena o la escribió. */
  readonly revisada: boolean;
  /** La escribió una persona: Fogón ya no la toca. */
  readonly corregida: boolean;
}

export interface LaTraduccion {
  readonly textos: readonly TextoTraducido[];
  readonly faltan: number;
}

export interface LaCartaOnlineDelLocal {
  /** La 0170 en la base: sin ella, la pantalla enseña lo de antes. */
  readonly abierta: boolean;
  readonly puedeEditar: boolean;
  readonly ajustes: AjustesDeLaCartaOnline;
  readonly carta: LaCartaOnlineEntera;
  readonly tieneCartaSubida: boolean;
  readonly ingles: LaTraduccion;
  /** Las demás que tiene puestas (0266). Una API de antes no lo manda. */
  readonly otras?: Readonly<Partial<Record<LenguaTraducida, LaTraduccion>>>;
  /** La que se le propone por dónde está el local. */
  readonly propuesta?: LenguaDeLaCarta | null;
  readonly fogon: boolean;
}

/** Los ajustes como los pide `guardar_la_carta_online`. */
export function paraGuardar(a: AjustesDeLaCartaOnline) {
  return {
    diseno: a.diseno,
    abre: a.abre,
    ocultas: [...a.ocultas],
    menu_del_dia: a.menuDelDia,
    alergenos: a.alergenos,
    agotados: a.agotados,
    idiomas: a.idiomas,
    // Con una API de antes, lo de antes: el inglés, sí o no.
    ...(a.lenguas === undefined ? {} : { idiomas_elegidos: a.lenguas.filter((l) => l !== 'es') }),
    boton_reservar: a.botonReservar,
    boton_alergenos: a.botonAlergenos,
    boton_llamar: a.botonLlamar,
    boton_web: a.botonWeb,
    para_llevar: a.paraLlevar,
    envio_centimos: a.envioCentimos,
    pedido_minimo_centimos: a.pedidoMinimoCentimos,
  };
}

/** Lo traducido a una lengua; nulo si no la tiene puesta. */
export function laTraduccionA(
  datos: Pick<LaCartaOnlineDelLocal, 'ingles' | 'otras'>,
  lengua: LenguaTraducida,
): LaTraduccion | null {
  return lengua === 'en' ? datos.ingles : (datos.otras?.[lengua] ?? null);
}

/** Lo que le falta por traducir a Fogón, entre todas las lenguas puestas. */
export function loQueFalta(
  datos: Pick<LaCartaOnlineDelLocal, 'ingles' | 'otras'>,
  lenguas: readonly LenguaDeLaCarta[],
): number {
  return lenguas.reduce((n, l) => n + (l === 'es' ? 0 : (laTraduccionA(datos, l)?.faltan ?? 0)), 0);
}

/**
 * **Se traduce sola**, y se dice mientras falta algo (0268): sin esto, una lengua recién puesta parecía hecha y
 * al cliente le salían platos en castellano. Nula si está entera. `parada`: ahora no ha podido; el servidor lo
 * vuelve a intentar cada hora.
 */
export function comoVaLaTraduccion(
  datos: Pick<LaCartaOnlineDelLocal, 'ingles' | 'otras' | 'fogon'>,
  lengua: LenguaTraducida,
  parada: boolean,
): string | null {
  const faltan = laTraduccionA(datos, lengua)?.faltan ?? 0;
  if (faltan === 0) return null;
  const cuantos = faltan === 1 ? 'Falta 1 texto' : `Faltan ${String(faltan)} textos`;
  if (!datos.fogon) return `${cuantos}: sin Fogón, escríbelos tú`;
  return parada ? `${cuantos}. Se vuelve a probar cada hora` : `Traduciendo. ${cuantos}`;
}

/** Los ajustes con una lengua puesta o quitada. `idiomas` sigue diciendo si está el inglés. */
export function conLaLengua(
  a: AjustesDeLaCartaOnline,
  lengua: LenguaTraducida,
  puesta: boolean,
): Partial<AjustesDeLaCartaOnline> {
  if (a.lenguas === undefined) return lengua === 'en' ? { idiomas: puesta } : {};
  const lenguas = puesta
    ? [...a.lenguas.filter((l) => l !== lengua), lengua]
    : a.lenguas.filter((l) => l !== lengua);
  return { lenguas, idiomas: lenguas.includes('en') };
}

/** «castellano, catalán e inglés». */
export function lasLenguasEnCorto(a: AjustesDeLaCartaOnline): string {
  const suyas = LENGUAS_DE_LA_CARTA.filter((l) => lasLenguasDe(a).includes(l)).map((l) =>
    LA_LENGUA_EN_CASTELLANO[l].toLowerCase(),
  );
  const ultima = suyas.at(-1) ?? '';
  if (suyas.length < 2) return ultima;
  return `${suyas.slice(0, -1).join(', ')} ${ultima.startsWith('i') ? 'e' : 'y'} ${ultima}`;
}

/** «Toda la carta» · «6 secciones, menú del día y alérgenos · en castellano e inglés». */
export function loQueSeEnsenaEnCorto(
  datos: Pick<LaCartaOnlineDelLocal, 'carta'>,
  a: AjustesDeLaCartaOnline,
): { readonly titulo: string; readonly nota: string } {
  const todas = datos.carta.secciones;
  const ocultas = new Set(a.ocultas);
  const cuantas = todas.filter((s) => !ocultas.has(s.id)).length;
  const cosas = [
    cuantas === 1 ? '1 sección' : `${String(cuantas)} secciones`,
    ...(a.menuDelDia ? ['menú del día'] : []),
    ...(a.alergenos ? ['alérgenos'] : []),
  ];
  const juntas =
    cosas.length === 1 ? cosas.join() : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1) ?? ''}`;
  return {
    titulo:
      cuantas === todas.length
        ? 'Toda la carta'
        : `${String(cuantas)} de tus ${String(todas.length)} secciones`,
    nota: `${juntas} · en ${lasLenguasEnCorto(a)}`,
  };
}
