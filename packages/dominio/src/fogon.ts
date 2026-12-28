import { desdeEuros } from './dinero.ts';
import { parecido, sinAcentos } from './parecido.ts';
import { plural } from './textos.ts';

/**
 * Fogón · lo que gasta y hasta dónde (Fogón 1 · 1, decisión 0097).
 *
 * Richi, 18-oct: «un local en IA no debe superar los 5 euros en consumo, y tirando por
 * lo alto… hay que poner límites diarios, si no se nos va de las manos». El 6-nov (0135),
 * **la IA a un tercio**: 1,65 € al mes y 100 o 500 créditos. **Todos los
 * números de gasto viven aquí, una sola vez**: el servidor corta con ellos y la app
 * enseña lo que queda con ellos.
 *
 * Dos frenos, y no se mezclan:
 *
 *   · **Los créditos**, que es lo que ve el local: los de su plan (Manifiesto 32), y
 *     una décima parte al día, para que un día raro no se coma el mes.
 *   · **Los euros**, que es lo que paga Estook, por dentro: lo que de verdad ha costado
 *     cada llamada. Es la red de seguridad: si mañana cambia el modelo o su precio,
 *     corta antes de pasarse de los 1,65 € al mes.
 */

/**
 * Lo que se le puede pedir a Fogón, y lo que gasta cada cosa. La 1 · 1 (0097) y lo que
 * trajeron la 1 · 2 y la 1 · 3 (0098). **Una foto gasta más que un texto**: el modelo
 * lee la imagen entera. La revisión y el cuadrante, lo que más, porque leen más.
 */
export const CREDITOS_DE_FOGON = {
  preguntar: 1,
  rellenar_escandallo: 2,
  escribir_pasos: 2,
  // ── 1 · 2 · Fotos y voz ────────────────────────────────────────────────────
  leer_albaran: 3,
  // ── La factura del proveedor (0199, apartado 22): lo mismo que un albarán.
  leer_factura: 3,
  leer_cierre: 2,
  leer_merma_foto: 2,
  leer_merma_voz: 1,
  // ── 1 · 3 · El que revisa y prepara ────────────────────────────────────────
  revisar_datos: 3,
  ajustar_pedido: 2,
  hacer_cuadrante: 3,
  responder_resena: 1,
  // ── M10 · 1 · Leer tu carta (0102): una página, por foto o escaneada ────────
  leer_carta: 3,
  // ── M10 · 2 · Analiza mi zona (0104): busca en internet, y eso se paga aparte.
  // Desde la 0135 (la IA a un tercio), 8: un tercio de los 25 de antes, que cabe en el día
  // de Esencial (10) y es lo que cuesta de verdad (unos 8 céntimos, casi todo búsquedas).
  // Y una vez cada diez días (`tu-zona.ts`).
  analizar_zona: 8,
  // ── La Ampliación 3 · La ficha del trabajador (0153): el contrato, de una vez ──
  leer_contrato: 3,
  // ── La Ampliación 3 · 2 · Las nóminas (0153): el PDF del mes, o cinco fotos ──
  leer_nominas: 3,
  // ── El APPCC · Sanidad (0239): un certificado o un justificante, de una hoja ──
  leer_papel: 2,
  // ── M12 · La carta online (0194): el inglés de la carta, de 40 en 40 textos ──
  traducir_carta: 1,
} as const;

export type QueSeLePide = keyof typeof CREDITOS_DE_FOGON;

/**
 * Los créditos del mes de cada plan (Manifiesto 32). Pausa no tiene Fogón. **A un tercio
 * desde el 6-nov-2026** (Richi, 0135): 100 en Esencial y 500 en Pro; antes, 300 y 1.500. Pay
 * es Pro con el cobro con tarjeta (0160): los mismos 500.
 */
export const CREDITOS_AL_MES = {
  // Las 30 preguntas. Las fotos van aparte (`CUPO_DE_GESTION`).
  gestion: 30,
  esencial: 100,
  pro: 500,
  pay: 500,
  pausa: 0,
} as const;

export type PlanConFogon = keyof typeof CREDITOS_AL_MES;

/**
 * **El plan de gestión no va por créditos** (0227 y 0231): fotos y preguntas, contadas aparte, y un freno en
 * euros más bajo. Sin tope al día: el primero se suben todos los albaranes atrasados. En millonésimas de euro.
 */
export const CUPO_DE_GESTION = { fotos: 120, preguntas: 30, microEuros: 500_000 } as const;

export interface LoGastadoEnGestion {
  readonly fotos: number;
  readonly preguntas: number;
  readonly microEuros: number;
}

/** Lo que gasta una petición: cada foto cuenta una; un documento entero, otra; lo demás es una pregunta. */
export function queGastaEnGestion(
  que: QueSeLePide,
  fotos: number,
): Pick<LoGastadoEnGestion, 'fotos' | 'preguntas'> {
  const lee = que.startsWith('leer_') && que !== 'leer_merma_voz';
  return lee ? { fotos: Math.max(1, fotos), preguntas: 0 } : { fotos: 0, preguntas: 1 };
}

/** Lo que gasta, dicho junto al botón: «3 créditos», y en el plan de gestión «cuenta 1 foto» (0232). */
export function loQueGastaEnPalabras(que: QueSeLePide, enGestion: boolean, hojas = 1): string {
  if (!enGestion) return plural(CREDITOS_DE_FOGON[que], 'crédito', 'créditos');
  const { fotos, preguntas } = queGastaEnGestion(que, hojas);
  return `cuenta ${fotos > 0 ? plural(fotos, 'foto', 'fotos') : plural(preguntas, 'pregunta', 'preguntas')}`;
}

/** Si cabe en lo que queda del mes, o qué se ha acabado. Se mira antes de llamar al modelo. */
export function cabeEnGestion(
  gastado: LoGastadoEnGestion,
  pide: Pick<LoGastadoEnGestion, 'fotos' | 'preguntas'>,
): 'sin_fotos' | 'sin_preguntas' | 'tope_de_euros_mes' | null {
  if (pide.fotos > 0 && gastado.fotos + pide.fotos > CUPO_DE_GESTION.fotos) return 'sin_fotos';
  if (pide.preguntas > 0 && gastado.preguntas + pide.preguntas > CUPO_DE_GESTION.preguntas) {
    return 'sin_preguntas';
  }
  return gastado.microEuros >= CUPO_DE_GESTION.microEuros ? 'tope_de_euros_mes' : null;
}

/** Al día, una décima parte de los del mes. */
export const PARTE_DEL_MES_AL_DIA = 10;

/**
 * El freno en euros, por local: lo que paga Estook. En millonésimas de euro. **1,65 € al
 * mes desde el 6-nov-2026** (Richi, 0135: «la IA a un tercio»; antes, 5 €). Al día, una
 * décima parte, como los créditos: así un análisis de la zona (unos 8 céntimos) no deja
 * al local sin Fogón el resto del día.
 */
export const TOPE_EN_EUROS = {
  /** 1,65 € al mes. */
  mes: 1_650_000,
  /** 16,5 céntimos al día. */
  dia: 165_000,
} as const;

/** Al 80 % de los créditos del mes se avisa (Manifiesto, «Cuando se acaban»). */
export const AVISO_AL_GASTAR = 0.8;

/**
 * Los créditos que da un plan. Sin plan (la prueba de quien acaba de entrar) o de la
 * casa, los de Pro: es lo que se está probando.
 */
export function creditosDelPlan(plan: string | null, deLaCasa: boolean): number {
  if (deLaCasa || plan === null) return CREDITOS_AL_MES.pro;
  return plan in CREDITOS_AL_MES ? CREDITOS_AL_MES[plan as PlanConFogon] : CREDITOS_AL_MES.pro;
}

export interface LoGastado {
  readonly creditosHoy: number;
  readonly creditosMes: number;
  readonly microEurosHoy: number;
  readonly microEurosMes: number;
}

export type PorQueNoHabla =
  'sin_creditos_hoy' | 'sin_creditos_mes' | 'tope_de_euros_hoy' | 'tope_de_euros_mes';

/**
 * Si caben los créditos de lo que se pide, o por qué no. Se mira **antes** de llamar
 * al modelo: lo que no cabe no se gasta.
 */
export function cabeEnLosTopes(
  gastado: LoGastado,
  creditosDelMes: number,
  pide: number,
): PorQueNoHabla | null {
  const alDia = Math.floor(creditosDelMes / PARTE_DEL_MES_AL_DIA);
  if (gastado.creditosMes + pide > creditosDelMes) return 'sin_creditos_mes';
  if (gastado.creditosHoy + pide > alDia) return 'sin_creditos_hoy';
  if (gastado.microEurosMes >= TOPE_EN_EUROS.mes) return 'tope_de_euros_mes';
  if (gastado.microEurosHoy >= TOPE_EN_EUROS.dia) return 'tope_de_euros_hoy';
  return null;
}

/** Lo que se le dice a la persona cuando no cabe. Corto y con cuándo vuelve. */
export const POR_QUE_NO_HABLA: Readonly<Record<PorQueNoHabla, string>> = {
  sin_creditos_hoy: 'Hoy ya se han gastado los créditos de Fogón de este local. Mañana vuelve.',
  sin_creditos_mes:
    'Este mes ya se han gastado los créditos de Fogón de este local. El día 1 vuelven.',
  tope_de_euros_hoy: 'Fogón ha llegado a su tope de hoy en este local. Mañana vuelve.',
  tope_de_euros_mes: 'Fogón ha llegado a su tope del mes en este local. El día 1 vuelve.',
};

/**
 * El precio de cada modelo, en dólares por millón de tokens. COMPROBADO el 25-dic-2026
 * en la documentación de Anthropic: lo cacheado que se lee cuesta una décima parte (en Sonnet y Opus
 * 5.5, una vigésima) y lo que se escribe en caché, 1,25 veces. Un modelo que no está aquí se cobra como el más
 * caro de la lista, para que el freno en euros no se quede corto.
 */
export const PRECIO_DE_LOS_MODELOS: Readonly<
  Record<string, { entrada: number; cacheLeida: number; cacheEscrita: number; salida: number }>
> = {
  'claude-haiku-5-5': { entrada: 0.1, cacheLeida: 0.01, cacheEscrita: 0.125, salida: 0.5 },
  'claude-sonnet-5-5': { entrada: 2, cacheLeida: 0.1, cacheEscrita: 2.5, salida: 10 },
  'claude-opus-5-5': { entrada: 4, cacheLeida: 0.2, cacheEscrita: 5, salida: 20 },
};

/**
 * **Haiku 5.5 vale cinco veces más, entero, si lo que se le manda pasa de 100.000 tokens** (contando lo
 * cacheado). COMPROBADO el 25-dic-2026. Sin contarlo, una carta muy larga se saltaba el tope en euros.
 */
const A_PARTIR_DE_CUANTOS_TOKENS = 100_000;
const EL_LARGO: Readonly<Record<string, number>> = { 'claude-haiku-5-5': 5 };

/** SUPUESTO, el mismo de `coste-por-local.mjs`: un dólar, en euros. */
export const EUROS_POR_DOLAR = 0.9;

export interface TokensDeUnaLlamada {
  readonly entrada: number;
  readonly cacheLeidos: number;
  readonly cacheEscritos: number;
  readonly salida: number;
  /** Las búsquedas en internet que hizo («Analiza mi zona», 0104): se pagan aparte. */
  readonly busquedas?: number;
}

/**
 * Lo que cuesta una búsqueda en internet, en dólares. COMPROBADO el 21-oct-2026 en la
 * documentación de Anthropic: 10 $ cada mil búsquedas, además de los tokens.
 */
export const DOLARES_POR_BUSQUEDA = 0.01;

/** Lo que ha costado una llamada, en millonésimas de euro, redondeado hacia arriba. */
export function costeEnMicroEuros(modelo: string, tokens: TokensDeUnaLlamada): number {
  const precio = PRECIO_DE_LOS_MODELOS[modelo] ?? PRECIO_DE_LOS_MODELOS['claude-opus-5-5'];
  if (precio === undefined) return 0;
  const loMandado = tokens.entrada + tokens.cacheLeidos + tokens.cacheEscritos;
  const veces = loMandado > A_PARTIR_DE_CUANTOS_TOKENS ? (EL_LARGO[modelo] ?? 1) : 1;
  // Dólares por millón de tokens × tokens = millonésimas de dólar.
  const microDolares =
    veces *
      (precio.entrada * tokens.entrada +
        precio.cacheLeida * tokens.cacheLeidos +
        precio.cacheEscrita * tokens.cacheEscritos +
        precio.salida * tokens.salida) +
    DOLARES_POR_BUSQUEDA * 1_000_000 * (tokens.busquedas ?? 0);
  return Math.ceil(microDolares * EUROS_POR_DOLAR);
}

/** De millonésimas de euro a céntimos enteros, hacia arriba: lo gastado no se queda corto. */
export function centimosDeMicroEuros(microEuros: number): number {
  return Math.ceil(microEuros / 10_000);
}

/** El modelo de Fogón 1: el más barato (0097, respuesta 1). Lo cambia el secreto del servidor. */
export const MODELO_DE_FOGON = 'claude-haiku-5-5';

/** Lo más que puede escribir una persona al preguntar o al pedir un borrador. */
export const LETRAS_PARA_FOGON = 600;

/**
 * Lo más que pesa una foto que se le enseña a Fogón, ya reducida en el móvil (lado
 * largo de 1.600 px, JPEG): lo bastante para leer un albarán, y poco para subir por la
 * red de un bar. En bytes.
 */
export const TOPE_DE_LA_FOTO_PARA_FOGON = 1_500_000;

/** El lado largo al que se reduce esa foto en el móvil, en píxeles. */
export const LADO_DE_LA_FOTO_PARA_FOGON = 1600;

/** Las hojas de un albarán que caben en una lectura (0199, apartado 18). */
export const HOJAS_POR_LECTURA = 6;

/**
 * Cuánto se tiene que parecer un nombre leído por Fogón a uno de tus productos para
 * proponerlo (Fogón 1 · 2, 0098). Por debajo, se pregunta cuál es: casar mal es peor
 * que no casar.
 */
export const PARECIDO_PARA_CASAR = 0.4;

/**
 * De lo que Fogón ha leído («Tomate pera cat. I») a uno de tus productos. Primero el
 * nombre igual, sin mayúsculas ni tildes (a Fogón se le pide que escriba el tuyo tal
 * cual); si no, el que más se parezca, si se parece lo bastante. Nulo si ninguno.
 */
export function casarConUnProducto<T extends { readonly nombre: string }>(
  leido: string,
  productos: readonly T[],
): T | null {
  const limpio = sinAcentos(leido).toLowerCase().trim();
  if (limpio === '') return null;
  const igual = productos.find((p) => sinAcentos(p.nombre).toLowerCase().trim() === limpio);
  if (igual !== undefined) return igual;
  let mejor: T | null = null;
  let cuanto = PARECIDO_PARA_CASAR;
  for (const p of productos) {
    const este = parecido(leido, p.nombre);
    if (este >= cuanto) {
      mejor = p;
      cuanto = este;
    }
  }
  return mejor;
}

/** De euros con decimales («12,5» o 12.5) a céntimos enteros. Nulo si no es un importe. */
export function centimosDeEuros(euros: number | null | undefined): number | null {
  if (euros === null || euros === undefined || !Number.isFinite(euros) || euros <= 0) return null;
  return desdeEuros(euros);
}
