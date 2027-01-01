import { TURNOS_POR_DIA, type HorarioDeLaSemana } from './la-carta-en-las-plataformas.ts';
import { PARA_HACIENDA_DEL_TIPO } from './tipos-de-bebida.ts';

/**
 * **Pedidos online** (0262 y 0265): las reglas de la tienda de cada local, `estook.com/pedir/<local>`.
 * Las mismas cuentas en el servidor, que es quien manda, en la página del cliente y en el TPV: lo que se
 * enseña es lo que se cobra.
 */

// ═══ La tienda ═══════════════════════════════════════════════════════════════

/** Por dónde entró el pedido: la puerta, nunca la persona. */
export const PUERTAS_DE_LA_TIENDA = ['web', 'enlace', 'google', 'qr'] as const;
export type PuertaDeLaTienda = (typeof PUERTAS_DE_LA_TIENDA)[number];

export const NOMBRE_DE_LA_PUERTA: Readonly<Record<PuertaDeLaTienda, string>> = {
  web: 'Tu web',
  enlace: 'Tu enlace',
  google: 'Google',
  qr: 'Un QR',
};

/** `?por=google` → «google». Lo que no dice otra cosa, el enlace. */
export function laPuertaDe(marca: string | null | undefined): PuertaDeLaTienda {
  return PUERTAS_DE_LA_TIENDA.find((p) => p === marca) ?? 'enlace';
}

/** Un pedido que nadie acepta se anula solo a los diez minutos: el cliente no espera sin saber. */
export const MINUTOS_PARA_ACEPTAR_ONLINE = 10;
/** A los dos minutos sin que nadie lo acepte, avisa al móvil de quien lleva el servicio. */
export const MINUTOS_PARA_AVISAR_DEL_PEDIDO = 2;
/** Una caja que no da señales en estos minutos no cuenta: nadie vería el pedido. */
export const MINUTOS_DE_LA_SENAL_DE_LA_CAJA = 2;
/** Pedidos sin contestar que puede tener un mismo teléfono: más, no es un cliente. */
export const PEDIDOS_SIN_CONTESTAR_POR_TELEFONO = 3;
/** Y un mismo local. Con sesenta sin contestar, la cocina no los va a ver. */
export const PEDIDOS_SIN_CONTESTAR_POR_LOCAL = 60;
/** Lo que se puede pedir de una vez: más es una errata, o se habla por teléfono. */
export const UNIDADES_DE_UN_PLATO_ONLINE = 50;
export const PLATOS_DE_UN_PEDIDO_ONLINE = 60;

export type PorQueNoSePide =
  | 'sin_empezar'
  /** No se sabe quién vende: su empresa, su dirección, su teléfono o su correo (0275). */
  | 'sin_quien_vende'
  | 'sin_entrega'
  | 'pausada'
  | 'sin_caja'
  | 'sin_senal'
  | 'fuera_de_hora';

export interface ComoEstaLaTienda {
  readonly abierta: boolean;
  readonly porque: PorQueNoSePide | null;
  /** «20:00»: a qué hora vuelve a abrir hoy, si se sabe. */
  readonly abreALas: string | null;
}

export interface LoQueAbreLaTienda {
  readonly empezada: boolean;
  /** Si está puesto todo lo que la ley pide enseñar de quien vende (0275). */
  readonly seSabeQuienVende: boolean;
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly hayCajaAbierta: boolean;
  /** Si alguna caja del local ha dado señales hace nada. */
  readonly laCajaDaSenales: boolean;
  /** Infinito: hasta que la abra el local. */
  readonly pausadaHastaMs: number | null;
  /** Solo el reparto, con la tienda abierta para recoger. */
  readonly domicilioPausadoHastaMs: number | null;
  readonly ahoraMs: number;
  /** Nulo: no se sabe su horario, y manda la caja. */
  readonly enHora: { readonly abierto: boolean; readonly hora: string | null } | null;
}

/**
 * **Si se puede pedir ahora** (0262, apartado 6). No la abre ni la cierra nadie: sale de la caja, del horario
 * y de la pausa. Se dice **lo que el local tiene que hacer**, por orden: primero lo que se arregla en
 * Estook, después la pausa, la hora y la caja.
 */
export function comoEstaLaTienda(t: LoQueAbreLaTienda): ComoEstaLaTienda {
  const no = (porque: PorQueNoSePide, abreALas: string | null = null): ComoEstaLaTienda => ({
    abierta: false,
    porque,
    abreALas,
  });
  if (!t.empezada) return no('sin_empezar');
  if (!t.seSabeQuienVende) return no('sin_quien_vende');
  if (!t.recoger && !t.aDomicilio) return no('sin_entrega');
  if (t.enHora !== null && !t.enHora.abierto) return no('fuera_de_hora', t.enHora.hora);
  if (!t.hayCajaAbierta) return no('sin_caja');
  if (!t.laCajaDaSenales) return no('sin_senal');
  const enPausa = (hastaMs: number | null) => hastaMs !== null && hastaMs > t.ahoraMs;
  if (enPausa(t.pausadaHastaMs)) return no('pausada');
  // Solo a domicilio, y el reparto en pausa: no queda ninguna forma de pedir.
  if (!t.recoger && enPausa(t.domicilioPausadoHastaMs)) return no('pausada');
  return { abierta: true, porque: null, abreALas: null };
}

// ═══ A qué hora ══════════════════════════════════════════════════════════════

const CUARTO = 15;
const DEL_DIA = 24 * 60;

function enMinutos(hora: string): number {
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

function enHora(minuto: number): string {
  const m = ((minuto % DEL_DIA) + DEL_DIA) % DEL_DIA;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * **Las horas que se ofrecen**, de cuarto en cuarto: desde lo que se tarda hasta que cierra, sin pasar de hoy
 * (un turno que cierra a la una llega hasta la una). Cada una, con los minutos que faltan desde ahora: así
 * la 00:15 de esta noche no se confunde con la de ayer. Sin horario, las cuatro horas siguientes.
 */
export function lasHorasParaPedir(p: {
  readonly horario: HorarioDeLaSemana | null;
  /** 1 el lunes … 7 el domingo. */
  readonly diaIso: number;
  /** Los minutos desde medianoche, en la hora del local. */
  readonly minuto: number;
  /** Lo que se tarda: la preparación y, a domicilio, el camino. */
  readonly tarda: number;
}): readonly { readonly hora: string; readonly dentroDe: number }[] {
  const tramos: { desde: number; hasta: number }[] = [];
  if (p.horario === null) {
    tramos.push({ desde: p.minuto, hasta: p.minuto + 4 * 60 });
  } else {
    const ayer = p.horario[(p.diaIso + 5) % 7] ?? [];
    for (const t of ayer.slice(0, TURNOS_POR_DIA)) {
      const abre = enMinutos(t.abre);
      const cierra = enMinutos(t.cierra);
      if (cierra < abre) tramos.push({ desde: 0, hasta: cierra });
    }
    for (const t of (p.horario[p.diaIso - 1] ?? []).slice(0, TURNOS_POR_DIA)) {
      const abre = enMinutos(t.abre);
      const cierra = enMinutos(t.cierra);
      tramos.push({ desde: abre, hasta: cierra <= abre ? cierra + DEL_DIA : cierra });
    }
  }
  const primera = p.minuto + p.tarda;
  const horas: { hora: string; dentroDe: number }[] = [];
  for (const t of tramos.sort((a, b) => a.desde - b.desde)) {
    const desde = Math.max(primera, t.desde + p.tarda);
    for (let m = Math.ceil(desde / CUARTO) * CUARTO; m <= t.hasta; m += CUARTO) {
      if (!horas.some((h) => h.dentroDe === m - p.minuto)) {
        horas.push({ hora: enHora(m), dentroDe: m - p.minuto });
      }
    }
  }
  return horas;
}

// ═══ El envase ═══════════════════════════════════════════════════════════════

export const COMO_SE_COBRA_EL_ENVASE = ['no', 'pedido', 'plato'] as const;
export type ComoSeCobraElEnvase = (typeof COMO_SE_COBRA_EL_ENVASE)[number];

export const NOMBRE_DE_COMO_SE_COBRA_EL_ENVASE: Readonly<Record<ComoSeCobraElEnvase, string>> = {
  no: 'No lo cobro',
  pedido: 'Por pedido',
  plato: 'Por plato',
};

/** Lo más que se pone de envase: diez euros. Más, es una errata. */
export const TOPE_DEL_ENVASE = 1000;
export const PASO_DEL_ENVASE = 5;

export interface ElEnvaseDelLocal {
  readonly como: ComoSeCobraElEnvase;
  readonly centimos: number;
}

/**
 * **Cuántos envases lleva un pedido.** «Por pedido», uno. «Por plato», uno por cada plato de comida: un
 * refresco o un vino ya vienen en el suyo. Sin nada que envasar, ninguno.
 */
export function cuantosEnvases(
  envase: ElEnvaseDelLocal,
  platos: readonly { readonly cantidad: number; readonly deBeber: boolean }[],
): number {
  if (envase.como === 'no' || envase.centimos <= 0) return 0;
  const unidades = (de: typeof platos) => de.reduce((suma, p) => suma + p.cantidad, 0);
  if (envase.como === 'pedido') return unidades(platos) > 0 ? 1 : 0;
  return unidades(platos.filter((p) => !p.deBeber));
}

/** Si eso, para el envase, es de beber: lo dice lo que es para Hacienda. */
export function yaTraeSuEnvase(categoria: string | null): boolean {
  return (PARA_HACIENDA_DEL_TIPO as readonly (string | null)[]).includes(categoria);
}

// ═══ La cuenta ═══════════════════════════════════════════════════════════════

export interface LaCuentaDelPedidoOnline {
  readonly platosCentimos: number;
  readonly envases: number;
  readonly envaseCentimos: number;
  readonly envioCentimos: number;
  readonly totalCentimos: number;
  /** Lo que falta para el pedido mínimo, a domicilio. Online, sin llegar no se pide. */
  readonly faltaParaElMinimo: number;
  /** Lo que falta para que el envío sea gratis; nulo si no lo regala, o ya lo es. */
  readonly faltaParaElEnvioGratis: number | null;
}

/** **Lo que cuesta un pedido**, renglón a renglón. El mínimo y el envío gratis se miran sobre los platos. */
export function laCuentaDelPedidoOnline(p: {
  readonly platos: readonly {
    readonly cantidad: number;
    readonly precioCentimos: number;
    readonly deBeber: boolean;
  }[];
  readonly como: 'recoge' | 'domicilio';
  readonly envase: ElEnvaseDelLocal;
  readonly envioCentimos: number | null;
  readonly envioGratisDesde: number | null;
  readonly pedidoMinimoCentimos: number | null;
}): LaCuentaDelPedidoOnline {
  const platosCentimos = p.platos.reduce((suma, x) => suma + x.cantidad * x.precioCentimos, 0);
  const envases = cuantosEnvases(p.envase, p.platos);
  const aCasa = p.como === 'domicilio';
  const cuestaElEnvio = aCasa ? (p.envioCentimos ?? 0) : 0;
  const gratis = p.envioGratisDesde !== null && platosCentimos >= p.envioGratisDesde;
  const envioCentimos = gratis ? 0 : cuestaElEnvio;
  const envaseCentimos = envases === 0 ? 0 : p.envase.centimos;
  return {
    platosCentimos,
    envases,
    envaseCentimos,
    envioCentimos,
    totalCentimos: platosCentimos + envases * envaseCentimos + envioCentimos,
    faltaParaElMinimo: aCasa ? Math.max(0, (p.pedidoMinimoCentimos ?? 0) - platosCentimos) : 0,
    faltaParaElEnvioGratis:
      cuestaElEnvio > 0 && !gratis && p.envioGratisDesde !== null
        ? p.envioGratisDesde - platosCentimos
        : null,
  };
}

// ═══ Hasta dónde se reparte ══════════════════════════════════════════════════

export const CODIGOS_POSTALES_COMO_MUCHO = 200;

/** Un código postal de España: cinco cifras, y las dos primeras de una de las 52 provincias. */
export function esUnCodigoPostal(texto: string): boolean {
  if (!/^\d{5}$/.test(texto)) return false;
  const provincia = Number(texto.slice(0, 2));
  return provincia >= 1 && provincia <= 52;
}

/** Lo que alguien escribe o pega («48001, 48002 48003»), limpio, sin repetir y en orden. */
export function losCodigosPostalesDe(texto: string): readonly string[] {
  return [...new Set(texto.split(/[^\d]+/).filter(esUnCodigoPostal))].sort();
}

/** Si se llega a ese código postal. **Sin ninguno puesto no se llega a ningún sitio**: no se supone. */
export function seLlegaA(codigos: readonly string[], codigo: string): boolean {
  return codigos.includes(codigo);
}

// ═══ Su aspecto ══════════════════════════════════════════════════════════════

/** Los seis de la maqueta, además del color del local. */
export const COLORES_DE_LA_TIENDA = [
  '#c0271a',
  '#ff7a00',
  '#1f7a4d',
  '#1d4ed8',
  '#7a3fb0',
  '#1b1512',
] as const;
/** El de quien no ha elegido ninguno. */
export const COLOR_DE_LA_TIENDA_DE_SERIE = '#1b1512';

export const TEXTOS_DEL_BOTON_DE_PEDIR = ['Pedir online', 'Para llevar', 'Haz tu pedido'] as const;
export const LETRAS_DE_LA_FRASE_DE_LA_TIENDA = 60;

// ═══ Las direcciones y el código para su web ═════════════════════════════════

const ESTOOK = 'https://estook.com';

/** `estook.com/pedir/casa-lola`, con la puerta si no es el enlace de siempre. */
export function elEnlaceDeLaTienda(local: string, puerta: PuertaDeLaTienda = 'enlace'): string {
  const enlace = `${ESTOOK}/pedir/${encodeURIComponent(local)}`;
  return puerta === 'enlace' ? enlace : `${enlace}?por=${puerta}`;
}

/** `/pedir/casa-lola` → «casa-lola». Nula si la dirección no es de pedir. */
export function laTiendaDeLaDireccion(camino: string): { readonly direccion: string } | null {
  const encontrada = /^\/pedir\/([^/?#]+)\/?$/i.exec(camino);
  if (encontrada === null) return null;
  const local = encontrada[1] ?? '';
  try {
    return { direccion: decodeURIComponent(local).toLowerCase() };
  } catch {
    return { direccion: local.toLowerCase() };
  }
}

export type FormaEnSuWeb = 'boton' | 'dentro';

function paraUnAtributo(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** El código que se pega en la web del local: un botón que abre la tienda, o la tienda dentro. */
export function elCodigoParaSuWeb(p: {
  readonly local: string;
  readonly forma: FormaEnSuWeb;
  readonly texto: string;
  readonly color: string;
}): string {
  const datos =
    p.forma === 'boton'
      ? ` data-texto="${paraUnAtributo(p.texto)}" data-color="${paraUnAtributo(p.color)}"`
      : '';
  return [
    `<div data-estook-pedir="${paraUnAtributo(p.local)}" data-forma="${p.forma}"${datos}></div>`,
    `<script src="${ESTOOK}/carta/pedir.js" async></script>`,
  ].join('\n');
}

// ═══ Los idiomas de la carta ═════════════════════════════════════════════════

/** Los cinco que admite la base. El castellano está siempre (Ley de consumidores, art. 98.1). */
export const LENGUAS_DE_LA_CARTA = ['es', 'ca', 'gl', 'eu', 'en'] as const;
export type LenguaDeLaCarta = (typeof LENGUAS_DE_LA_CARTA)[number];

/** Cada uno, como se llama a sí mismo: así lo encuentra quien lo habla. */
export const NOMBRE_DE_LA_LENGUA: Readonly<Record<LenguaDeLaCarta, string>> = {
  es: 'Castellano',
  ca: 'Català',
  gl: 'Galego',
  eu: 'Euskara',
  en: 'English',
};

/** Y en castellano, para quien los elige en «Los idiomas de tu carta». */
export const LA_LENGUA_EN_CASTELLANO: Readonly<Record<LenguaDeLaCarta, string>> = {
  es: 'Castellano',
  ca: 'Catalán',
  gl: 'Gallego',
  eu: 'Euskera',
  en: 'Inglés',
};

/** A los que se traduce la carta, que se escribe en castellano. */
export const LENGUAS_A_TRADUCIR = ['ca', 'gl', 'eu', 'en'] as const;
export type LenguaTraducida = (typeof LENGUAS_A_TRADUCIR)[number];

/** Las que no son el inglés (0266): lo que se añadió después, y una app o una API de antes no conoce. */
export type OtraLengua = Exclude<LenguaTraducida, 'en'>;

export function esUnaLenguaDeLaCarta(valor: unknown): valor is LenguaDeLaCarta {
  return typeof valor === 'string' && (LENGUAS_DE_LA_CARTA as readonly string[]).includes(valor);
}

/**
 * Los idiomas en que sale la carta de un local: el castellano y los que eligió.
 * `elegidos` nulo es quien no ha tocado nada desde antes de la 0215: el inglés, si lo tenía.
 */
export function lasLenguasQueSalen(
  elegidos: readonly LenguaDeLaCarta[] | null,
  conIngles: boolean,
): readonly LenguaDeLaCarta[] {
  const suyos = elegidos ?? (conIngles ? ['en'] : []);
  return LENGUAS_DE_LA_CARTA.filter((i) => i === 'es' || suyos.includes(i));
}

/**
 * **El idioma que le sale a un cliente**: el primero de su móvil que tenga la carta. Quien no habla ninguno
 * de los nuestros lee antes el inglés que el castellano, si lo hay; y quien lo tiene en catalán, gallego o
 * euskera, en una carta que no lo tiene, el castellano y no el inglés.
 */
export function laLenguaDelCliente(
  losDeSuMovil: readonly string[],
  losDeLaCarta: readonly LenguaDeLaCarta[],
): LenguaDeLaCarta {
  for (const suyo of losDeSuMovil) {
    const corto = suyo.toLowerCase().split('-')[0];
    const hallado = losDeLaCarta.find((i) => i === corto);
    if (hallado !== undefined) return hallado;
    if (corto === 'ca' || corto === 'gl' || corto === 'eu') return 'es';
  }
  return losDeSuMovil.length > 0 && losDeLaCarta.includes('en') ? 'en' : 'es';
}

/** El idioma que se propone a un local por su código postal: lo elige él. */
export function laLenguaQueSePropone(codigoPostal: string | null): LenguaDeLaCarta | null {
  if (codigoPostal === null || !esUnCodigoPostal(codigoPostal)) return null;
  const provincia = codigoPostal.slice(0, 2);
  // Barcelona, Girona, Lleida, Tarragona y las Illes Balears.
  if (['08', '17', '25', '43', '07'].includes(provincia)) return 'ca';
  // A Coruña, Lugo, Ourense y Pontevedra.
  if (['15', '27', '32', '36'].includes(provincia)) return 'gl';
  // Araba, Gipuzkoa y Bizkaia.
  if (['01', '20', '48'].includes(provincia)) return 'eu';
  return null;
}
