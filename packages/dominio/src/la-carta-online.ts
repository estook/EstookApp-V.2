import { ALERGENOS, NOMBRE_CORTO_DEL_ALERGENO, type Alergeno } from './referencia.ts';
import type { ColorDeLaBotonera, IconoDeLaSeccion } from './botonera.ts';
import type { HorarioDeLaSemana } from './la-carta-en-las-plataformas.ts';
import {
  lasLenguasQueSalen,
  type LenguaDeLaCarta,
  type LenguaTraducida,
  type OtraLengua,
} from './pedir-online.ts';

/**
 * **La carta online** (M12, adelantada en la 0185, apartado 6; su maqueta aprobada, la segunda vuelta
 * del 18-dic, `docs/maquetas/la-carta-online.html`).
 *
 * Lo que abre el QR de la mesa, `estook.com/carta/<dirección>`: la carta de Estook con uno de sus
 * cuatro diseños, o la que subió el local. Aquí, las reglas: qué se enseña con lo que eligió el local,
 * si está abierto, el filtro de alérgenos, la bodega por copa y por botella y qué le falta por traducir
 * a Fogón. **Las mismas cuentas en el servidor (la carta pública) y en la pantalla (la vista de Carta
 * online)**: así lo que ve el dueño a la derecha es lo que verá su cliente.
 */

// ═══ Los diseños y los ajustes ═══════════════════════════════════════════════

export const DISENOS_DE_LA_CARTA = ['desenfadada', 'con_fotos', 'clasica', 'de_noche'] as const;
export type DisenoDeLaCarta = (typeof DISENOS_DE_LA_CARTA)[number];

export const NOMBRE_DEL_DISENO: Readonly<Record<DisenoDeLaCarta, string>> = {
  desenfadada: 'Desenfadada',
  con_fotos: 'Con fotos',
  clasica: 'Clásica',
  de_noche: 'De noche',
};

export function esUnDisenoDeLaCarta(valor: unknown): valor is DisenoDeLaCarta {
  return typeof valor === 'string' && (DISENOS_DE_LA_CARTA as readonly string[]).includes(valor);
}

/** Qué abre el QR: la carta de Estook, o la que subió el local (PDF o fotos, 0049). */
export type LoQueAbreElQr = 'estook' | 'subida';

export interface AjustesDeLaCartaOnline {
  readonly diseno: DisenoDeLaCarta;
  readonly abre: LoQueAbreElQr;
  /** Las secciones de Comida y los tipos de Bebidas que **no** se enseñan. */
  readonly ocultas: readonly string[];
  /** El menú del día de hoy, con sus platos. */
  readonly menuDelDia: boolean;
  /** Los alérgenos de cada plato, a la vista. */
  readonly alergenos: boolean;
  /** Lo agotado sale apagado («Agotado hoy»); si no, no sale. */
  readonly agotados: boolean;
  /** Si sale en inglés. Es lo que entiende una app o una API de antes de la 0266. */
  readonly idiomas: boolean;
  /** Todas en las que sale, con el castellano (0266). Una API de antes no lo manda: `lasLenguasDe`. */
  readonly lenguas?: readonly LenguaDeLaCarta[];
  readonly botonReservar: boolean;
  readonly botonAlergenos: boolean;
  readonly botonLlamar: boolean;
  readonly botonWeb: boolean;
  /** Para llevar (Richi, 18-dic): en pequeño al final de la carta, con el envío y el mínimo. */
  readonly paraLlevar: boolean;
  readonly envioCentimos: number | null;
  readonly pedidoMinimoCentimos: number | null;
}

/**
 * **Los de serie**, mientras el local no toca nada: todo a la vista y el diseño «Con fotos», el que
 * abre la maqueta. **El QR sigue abriendo lo de hoy**: la carta subida si la hay (no se le cambia
 * a nadie lo que ve su cliente sin que lo elija); si no, la de Estook. Para llevar, apagado: es un
 * servicio que el local dice si da.
 */
export function losAjustesDeSerie(tieneCartaSubida: boolean): AjustesDeLaCartaOnline {
  return {
    diseno: 'con_fotos',
    abre: tieneCartaSubida ? 'subida' : 'estook',
    ocultas: [],
    menuDelDia: true,
    alergenos: true,
    agotados: true,
    idiomas: true,
    botonReservar: true,
    botonAlergenos: true,
    botonLlamar: true,
    botonWeb: true,
    paraLlevar: false,
    envioCentimos: null,
    pedidoMinimoCentimos: null,
  };
}

/** Lo más que se pone de envío o de pedido mínimo: 500 €. Más, es una errata. */
export const TOPE_DE_LO_DE_LLEVAR = 50_000;

// ═══ La carta entera, y la que se enseña ═════════════════════════════════════

export type Distintivo = 'vegetariano' | 'vegano';

export interface EnOtraLengua {
  readonly nombre: string;
  readonly descripcion: string | null;
}

/**
 * **Lo mismo, traducido.** El inglés va en `en`, donde siempre; lo demás, en `otras` (0266), que una API de
 * antes no manda. Se lee con `enLaLengua`, nunca a mano.
 */
export interface Traducido<T> {
  readonly en: T | null;
  readonly otras?: Readonly<Partial<Record<OtraLengua, T>>>;
}

/** Lo traducido a una lengua; nulo en castellano o si todavía no lo está: sale el castellano. */
export function enLaLengua<T>(cosa: Traducido<T>, lengua: LenguaDeLaCarta): T | null {
  if (lengua === 'es') return null;
  return lengua === 'en' ? cosa.en : (cosa.otras?.[lengua] ?? null);
}

/** Reparte unas traducciones entre `en` y `otras`. */
export function traducido<T>(suyas: Readonly<Partial<Record<LenguaTraducida, T>>>): Traducido<T> {
  const { en, ...otras } = suyas;
  return { en: en ?? null, ...(Object.keys(otras).length === 0 ? {} : { otras }) };
}

/** Deja solo las lenguas que salen: lo que el local ha quitado no viaja al móvil del cliente. */
export function soloEnLasLenguas<T>(
  cosa: Traducido<T>,
  lenguas: readonly LenguaDeLaCarta[],
): Traducido<T> {
  const otras = Object.fromEntries(
    Object.entries(cosa.otras ?? {}).filter(([l]) => (lenguas as readonly string[]).includes(l)),
  );
  return { en: lenguas.includes('en') ? cosa.en : null, otras };
}

/** En qué lenguas sale: con una API de antes, el castellano y el inglés si está puesto. */
export function lasLenguasDe(carta: {
  readonly idiomas: boolean;
  readonly lenguas?: readonly LenguaDeLaCarta[];
}): readonly LenguaDeLaCarta[] {
  return carta.lenguas ?? lasLenguasQueSalen(null, carta.idiomas);
}

export interface PlatoDeLaCartaOnline extends Traducido<EnOtraLengua> {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  /** El de sala, con IVA: la carta online enseña siempre el de la carta (Richi, 18-dic). */
  readonly precioCentimos: number | null;
  readonly foto: string | null;
  readonly miniatura: string | null;
  /** Los puestos a mano y los de su receta, juntos y en el orden del reglamento. */
  readonly alergenos: readonly Alergeno[];
  readonly distintivos: readonly Distintivo[];
  /** De 0 a 3 guindillas. */
  readonly picante: number;
  /** «Sugerencia del chef»: los recomendados de la casa (0120). */
  readonly recomendado: boolean;
  /** De lo más pedido en las cuatro últimas semanas: «De noche» lo destaca. */
  readonly masPedido: boolean;
  readonly agotado: boolean;
  /**
   * Si se vende tal cual un producto del almacén (una botella de vino, una copa de ese vino): cuál, su
   * nombre y si es el producto entero. Con dos del mismo vino, la Clásica los pone en una fila.
   */
  readonly producto: {
    readonly id: string;
    readonly nombre: string;
    readonly entero: boolean;
  } | null;
}

export interface SeccionDeLaCartaOnline extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  /** Un tipo de Bebidas (0190): «De noche» los pone delante. */
  readonly esBebida: boolean;
  readonly icono: IconoDeLaSeccion;
  readonly color: ColorDeLaBotonera | null;
  readonly platos: readonly PlatoDeLaCartaOnline[];
}

export interface PlatoDelMenuOnline extends Traducido<string> {
  readonly nombre: string;
  readonly suplementoCentimos: number;
  readonly agotado: boolean;
}

/** El menú del día, con su nombre traducido («Set menu»), de Fogón o corregido a mano (0195). */
export interface MenuDeLaCartaOnline extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  readonly precioCentimos: number | null;
  readonly entraPan: boolean;
  readonly entraCafe: boolean;
  readonly partes: readonly (Traducido<string> & {
    readonly nombre: string;
    readonly platos: readonly PlatoDelMenuOnline[];
  })[];
}

/** Si está abierto ahora, y hasta cuándo; o cuándo abre hoy. Nulo: no se sabe su horario. */
export interface ComoEstaAbierto {
  readonly abierto: boolean;
  /** «00:30»: hasta cuándo, si está abierto; a qué hora abre hoy, si aún no. */
  readonly hora: string | null;
}

export interface ElLocalDeLaCartaOnline {
  readonly nombre: string;
  readonly poblacion: string | null;
  readonly direccion: string | null;
  readonly telefono: string | null;
  readonly web: string | null;
  readonly mapa: string | null;
  readonly valoracion: number | null;
  readonly resenas: number | null;
  readonly horario: readonly string[];
  readonly abierto: ComoEstaAbierto | null;
  readonly colorDeMarca: string | null;
  readonly logo: string | null;
  /** `estook.com/reservar/<dirección>` si el local reserva por internet (Pro y encendidas). */
  readonly reservar: string | null;
  /** Su tienda online (0265), con la dirección de ahora y su color; nula si no se pide por internet. */
  readonly pedir: { readonly direccion: string; readonly color: string | null } | null;
}

/** La carta entera de un local, antes de aplicar lo que eligió: la lee la vista de Carta online. */
export interface LaCartaOnlineEntera {
  readonly local: ElLocalDeLaCartaOnline;
  readonly secciones: readonly SeccionDeLaCartaOnline[];
  readonly menus: readonly MenuDeLaCartaOnline[];
  /** La carta subida, página a página (0049): enlaces firmados y caducos. */
  readonly paginas: readonly string[];
}

export interface LosBotonesDeLaCarta {
  readonly reservar: string | null;
  readonly llamar: string | null;
  readonly web: string | null;
  readonly filtro: boolean;
  /** «Pedir para llevar»: abre la tienda online. */
  readonly pedir: ElLocalDeLaCartaOnline['pedir'];
}

/** Lo que ve el cliente: lo elegido, ya aplicado. */
export interface LaCartaOnlineQueSeEnsena {
  readonly diseno: DisenoDeLaCarta;
  readonly abre: LoQueAbreElQr;
  readonly local: ElLocalDeLaCartaOnline;
  readonly secciones: readonly SeccionDeLaCartaOnline[];
  readonly menus: readonly MenuDeLaCartaOnline[];
  readonly paginas: readonly string[];
  readonly alergenos: boolean;
  /** Lo agotado sale apagado; si no, no sale (tampoco lo que se agota con la carta abierta). */
  readonly agotados: boolean;
  readonly idiomas: boolean;
  /** Las lenguas entre las que elige el cliente (0266). Una API de antes no lo manda: `lasLenguasDe`. */
  readonly lenguas?: readonly LenguaDeLaCarta[];
  readonly botones: LosBotonesDeLaCarta;
  /** Nulo si el local no lo enseña, o si ya sale el botón de pedir. Con los dos vacíos, sin cifras. */
  readonly paraLlevar: {
    readonly envioCentimos: number | null;
    readonly pedidoMinimoCentimos: number | null;
  } | null;
}

/**
 * **Lo que se enseña**, con lo que eligió el local: fuera lo oculto, lo agotado si no se enseña, los
 * alérgenos si no se enseñan y las lenguas que no quiere; sin secciones vacías; y los botones que
 * tienen a dónde llevar (Llamar sin teléfono no sale, ni Reservar sin reservas por internet).
 */
export function laQueSeEnsena(
  entera: LaCartaOnlineEntera,
  ajustes: AjustesDeLaCartaOnline,
): LaCartaOnlineQueSeEnsena {
  const ocultas = new Set(ajustes.ocultas);
  const lenguas = lasLenguasDe(ajustes);
  const elPlato = (p: PlatoDeLaCartaOnline): PlatoDeLaCartaOnline => ({
    ...p,
    ...soloEnLasLenguas(p, lenguas),
    alergenos: ajustes.alergenos ? p.alergenos : [],
  });
  const secciones = entera.secciones
    .filter((s) => !ocultas.has(s.id))
    .map((s) => ({
      ...s,
      ...soloEnLasLenguas(s, lenguas),
      platos: s.platos.filter((p) => ajustes.agotados || !p.agotado).map(elPlato),
    }))
    .filter((s) => s.platos.length > 0);
  const menus = (ajustes.menuDelDia ? entera.menus : [])
    .map((m) => ({
      ...m,
      ...soloEnLasLenguas(m, lenguas),
      partes: m.partes
        .map((parte) => ({
          ...parte,
          ...soloEnLasLenguas(parte, lenguas),
          platos: parte.platos
            .filter((p) => ajustes.agotados || !p.agotado)
            .map((p) => ({ ...p, ...soloEnLasLenguas(p, lenguas) })),
        }))
        .filter((parte) => parte.platos.length > 0),
    }))
    .filter((m) => m.partes.length > 0);
  const { local } = entera;
  return {
    diseno: ajustes.diseno,
    abre: ajustes.abre,
    local,
    secciones,
    menus,
    paginas: entera.paginas,
    alergenos: ajustes.alergenos,
    agotados: ajustes.agotados,
    idiomas: ajustes.idiomas,
    lenguas,
    botones: {
      reservar: ajustes.botonReservar ? local.reservar : null,
      llamar: ajustes.botonLlamar ? local.telefono : null,
      web: ajustes.botonWeb ? local.web : null,
      filtro: ajustes.botonAlergenos && ajustes.alergenos && ajustes.abre === 'estook',
      pedir: ajustes.paraLlevar ? local.pedir : null,
    },
    paraLlevar:
      ajustes.paraLlevar && local.pedir === null
        ? {
            envioCentimos: ajustes.envioCentimos,
            pedidoMinimoCentimos: ajustes.pedidoMinimoCentimos,
          }
        : null,
  };
}

/** Si la carta de Estook tiene algo que enseñar; si no, el QR enseña lo de antes («muy pronto»). */
export function tieneAlgoQueEnsenar(carta: LaCartaOnlineQueSeEnsena): boolean {
  return carta.secciones.length > 0 || carta.menus.length > 0;
}

// ═══ Abierto ahora ═══════════════════════════════════════════════════════════

function aMinutos(hora: string): number {
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

/**
 * **Si está abierto ahora** con su horario por días (lunes el 0): el turno que pasa de medianoche
 * cuenta en el día que abre (de 20:00 a 00:30 es del viernes, y a la 01:00 del sábado ya cerró). Si
 * está cerrado y hoy abre más tarde, a qué hora; si no, cerrado sin hora.
 *
 * `diaIso`: 1 el lunes … 7 el domingo. `minuto`: los minutos desde medianoche, en la hora del local.
 */
export function comoEstaAbierto(
  horario: HorarioDeLaSemana,
  diaIso: number,
  minuto: number,
): ComoEstaAbierto {
  const hoy = horario[diaIso - 1] ?? [];
  const ayer = horario[(diaIso + 5) % 7] ?? [];
  // De ayer, lo que pasa de medianoche y aún no ha cerrado.
  for (const t of ayer) {
    const abre = aMinutos(t.abre);
    const cierra = aMinutos(t.cierra);
    if (cierra < abre && minuto < cierra) return { abierto: true, hora: t.cierra };
  }
  for (const t of hoy) {
    const abre = aMinutos(t.abre);
    const cierra = aMinutos(t.cierra);
    const pasaDeMedianoche = cierra <= abre;
    if (minuto >= abre && (pasaDeMedianoche || minuto < cierra)) {
      return { abierto: true, hora: t.cierra === '23:59' ? '00:00' : t.cierra };
    }
  }
  const luego = hoy
    .map((t) => t.abre)
    .filter((h) => aMinutos(h) > minuto)
    .sort((a, b) => aMinutos(a) - aMinutos(b))[0];
  return { abierto: false, hora: luego ?? null };
}

// ═══ El filtro de alérgenos y dietas ═════════════════════════════════════════

export interface ElFiltroDeLaCarta {
  /** Lo que no puede tomar: esconde lo que lo lleva. */
  readonly sin: readonly Alergeno[];
  readonly dieta: Distintivo | null;
}

export const SIN_FILTRO: ElFiltroDeLaCarta = { sin: [], dieta: null };

/**
 * Si el plato pasa el filtro: «sin gluten» esconde lo que lleva gluten; «vegano», lo que no lo es (lo
 * vegano también vale para quien pide vegetariano). **Lo que no dice lo que lleva no pasa** cuando
 * se filtra: con un alérgeno no se adivina.
 */
export function pasaElFiltro(plato: PlatoDeLaCartaOnline, filtro: ElFiltroDeLaCarta): boolean {
  if (filtro.sin.some((a) => plato.alergenos.includes(a))) return false;
  if (filtro.dieta === 'vegano') return plato.distintivos.includes('vegano');
  if (filtro.dieta === 'vegetariano') {
    return plato.distintivos.includes('vegetariano') || plato.distintivos.includes('vegano');
  }
  return true;
}

/** Cuántas cosas filtra: lo que dice el botón («Alérgenos y dietas · 2»). */
export function cuantoFiltra(filtro: ElFiltroDeLaCarta): number {
  return filtro.sin.length + (filtro.dieta === null ? 0 : 1);
}

/** Los alérgenos de un plato, juntos, sin repetir y en el orden del reglamento. */
export function losAlergenosJuntos(...listas: readonly (readonly string[])[]): Alergeno[] {
  const todos = new Set(listas.flat());
  return ALERGENOS.filter((a) => todos.has(a));
}

// ═══ La bodega, por copa y por botella ═══════════════════════════════════════

export interface FilaDeLaBodega extends Traducido<EnOtraLengua> {
  readonly clave: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly copa: PlatoDeLaCartaOnline | null;
  readonly botella: PlatoDeLaCartaOnline | null;
}

/**
 * **La bodega de la Clásica**: la copa y la botella del mismo vino del almacén, en una fila. **De los
 * dos, el más barato es la copa y el más caro la botella**: así no depende de cómo se midió la ración.
 * Lo que no tiene pareja sale solo, con su nombre: lo que vende el producto entero, en «Botella»; lo
 * demás, en «Copa». En el orden de la carta.
 */
export function laBodega(platos: readonly PlatoDeLaCartaOnline[]): FilaDeLaBodega[] {
  const grupos = new Map<string, PlatoDeLaCartaOnline[]>();
  for (const p of platos) {
    const clave = p.producto === null ? `plato:${p.id}` : `producto:${p.producto.id}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), p]);
  }
  const solo = (p: PlatoDeLaCartaOnline): FilaDeLaBodega => ({
    clave: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    en: p.en,
    ...(p.otras === undefined ? {} : { otras: p.otras }),
    copa: p.producto?.entero === true ? null : p,
    botella: p.producto?.entero === true ? p : null,
  });
  return [...grupos.values()].flatMap((grupo) => {
    if (grupo.length < 2) return grupo.map(solo);
    const porPrecio = [...grupo].sort((a, b) => (a.precioCentimos ?? 0) - (b.precioCentimos ?? 0));
    const copa = porPrecio[0];
    const botella = porPrecio[porPrecio.length - 1];
    if (copa === undefined || botella === undefined) return grupo.map(solo);
    const pareja: FilaDeLaBodega = {
      clave: botella.id,
      nombre: botella.nombre,
      descripcion: botella.descripcion ?? copa.descripcion,
      en: botella.en,
      ...(botella.otras === undefined ? {} : { otras: botella.otras }),
      copa,
      botella,
    };
    // Un tercero del mismo vino (una magnum), en su fila.
    return [pareja, ...porPrecio.slice(1, -1).map(solo)];
  });
}

/** Si una sección se lee como bodega (alguna fila con copa y botella). */
export function esUnaBodega(platos: readonly PlatoDeLaCartaOnline[]): boolean {
  return laBodega(platos).some((f) => f.copa !== null && f.botella !== null);
}

/**
 * **Los catorce, en cada lengua**, cortos como los de la sala. En inglés, los del anexo II del Reglamento (UE)
 * 1169/2011. Ese reglamento no existe en catalán, gallego ni euskera: el catalán es el de la guía de la Agència
 * de Salut Pública de Catalunya; el euskera, el de las páginas de salud del Gobierno Vasco y ELIKA; y el
 * gallego, el que llevan los menús de los comedores escolares.
 */
export const NOMBRE_DEL_ALERGENO_EN: Readonly<
  Record<LenguaDeLaCarta, Readonly<Record<Alergeno, string>>>
> = {
  es: NOMBRE_CORTO_DEL_ALERGENO,
  ca: {
    gluten: 'Gluten',
    crustaceos: 'Crustacis',
    huevos: 'Ou',
    pescado: 'Peix',
    cacahuetes: 'Cacauet',
    soja: 'Soja',
    lacteos: 'Llet',
    frutos_de_cascara: 'Fruits secs',
    apio: 'Api',
    mostaza: 'Mostassa',
    sesamo: 'Sèsam',
    sulfitos: 'Sulfits',
    altramuces: 'Tramussos',
    moluscos: 'Mol·luscs',
  },
  gl: {
    gluten: 'Glute',
    crustaceos: 'Crustáceos',
    huevos: 'Ovo',
    pescado: 'Peixe',
    cacahuetes: 'Cacahuete',
    soja: 'Soia',
    lacteos: 'Leite',
    frutos_de_cascara: 'Froitos secos',
    apio: 'Apio',
    mostaza: 'Mostaza',
    sesamo: 'Sésamo',
    sulfitos: 'Sulfitos',
    altramuces: 'Altramuces',
    moluscos: 'Moluscos',
  },
  eu: {
    gluten: 'Glutena',
    crustaceos: 'Krustazeoak',
    huevos: 'Arrautza',
    pescado: 'Arraina',
    cacahuetes: 'Kakahuetea',
    soja: 'Soja',
    lacteos: 'Esnea',
    frutos_de_cascara: 'Fruitu lehorrak',
    apio: 'Apioa',
    mostaza: 'Ziapea',
    sesamo: 'Sesamoa',
    sulfitos: 'Sulfitoak',
    altramuces: 'Lupinuak',
    moluscos: 'Moluskuak',
  },
  en: {
    gluten: 'Gluten',
    crustaceos: 'Crustaceans',
    huevos: 'Egg',
    pescado: 'Fish',
    cacahuetes: 'Peanuts',
    soja: 'Soy',
    lacteos: 'Milk',
    frutos_de_cascara: 'Nuts',
    apio: 'Celery',
    mostaza: 'Mustard',
    sesamo: 'Sesame',
    sulfitos: 'Sulphites',
    altramuces: 'Lupin',
    moluscos: 'Molluscs',
  },
};

// ═══ Lo que le falta por traducir a Fogón ════════════════════════════════════

/** De qué es un texto que se traduce. Las opciones de un plato y sus grupos, desde la 0266. */
export const ENTIDADES_TRADUCIDAS = [
  'plato',
  'seccion_de_carta',
  'seccion_de_menu',
  'menu',
  'grupo_de_opciones',
  'opcion',
] as const;
export type EntidadTraducida = (typeof ENTIDADES_TRADUCIDAS)[number];

/** Un texto de la carta para traducir: un nombre o la descripción de un plato. */
export interface TextoParaTraducir {
  readonly entidad: EntidadTraducida;
  readonly entidadId: string;
  readonly campo: 'nombre' | 'descripcion';
  readonly texto: string;
}

export interface TraduccionGuardada {
  /** El castellano del que salió: si cambia, se vuelve a traducir. */
  readonly delTexto: string | null;
  /** La escribió una persona: Fogón ya no la toca (Richi, 18-dic). */
  readonly corregida: boolean;
}

export function claveDelTexto(t: {
  readonly entidad: string;
  readonly entidadId: string;
  readonly campo: string;
}): string {
  return `${t.entidad}:${t.entidadId}:${t.campo}`;
}

/**
 * **Lo que Fogón tiene que traducir**: lo que no tiene traducción, o la tiene de otro castellano y no
 * la corrigió nadie. Lo corregido a mano no se vuelve a traducir aunque cambie el castellano: sale en
 * «Sin revisar» para que lo mire una persona.
 */
export function loQueFaltaPorTraducir(
  textos: readonly TextoParaTraducir[],
  guardadas: ReadonlyMap<string, TraduccionGuardada>,
): TextoParaTraducir[] {
  return textos.filter((t) => {
    if (t.texto.trim() === '') return false;
    const ya = guardadas.get(claveDelTexto(t));
    if (ya === undefined) return true;
    return !ya.corregida && ya.delTexto !== t.texto;
  });
}

/** Cuántos textos se le piden a Fogón de una vez: una carta de bar cabe en dos o tres. */
export const TEXTOS_POR_TRADUCCION = 40;

/**
 * **La forma del logo**: casi cuadrado, va en el marco de cada diseño (redondo o de esquinas
 * redondeadas); apaisado o alto, como el de IKATZ, sale **entero y sin recortar** (0083: «lo que suban
 * es como se verá»). Mientras se mide, no se ve: así no salta de una forma a otra.
 */
export function laFormaDelLogo(ancho: number, alto: number): 'cuadrado' | 'libre' {
  if (ancho <= 0 || alto <= 0) return 'cuadrado';
  const proporcion = ancho / alto;
  return proporcion >= 0.8 && proporcion <= 1.25 ? 'cuadrado' : 'libre';
}
