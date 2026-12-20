import { elNumero } from './albaran-numeros.ts';
import { sinAcentos } from './parecido.ts';

/**
 * Cuánto trae cada unidad del papel (0199, apartado 18). **Es donde más falla una lectura**:
 * «12 UD» de una caja de 6 pueden ser doce botellas o doce cajas, y las dos cosas se leen
 * bien. Si lo dicen la unidad, el texto o el precio, se sabe; si no, se pregunta.
 */

/** A qué medida pertenece cada forma de escribir un peso o un volumen, y cuánto es. */
const DE_PESO_O_VOLUMEN = new Map<string, readonly ['g' | 'ml', number]>([
  ...['kg', 'kgs', 'k', 'kilo', 'kilos', 'kgr', 'kgrs'].map((u) => [u, ['g', 1000]] as const),
  ...['g', 'gr', 'grs', 'gramos'].map((u) => [u, ['g', 1]] as const),
  ...['l', 'lt', 'lts', 'ltr', 'ltrs', 'litro', 'litros'].map((u) => [u, ['ml', 1000]] as const),
  ['cl', ['ml', 10]],
  ['ml', ['ml', 1]],
]);

/** Cada envase, con las formas de abreviarlo. */
const ENVASES: readonly (readonly string[])[] = [
  ['caja', 'cajas', 'cj', 'cjs', 'caj', 'c', 'ca', 'cja', 'bulto', 'bultos', 'bto', 'btos'],
  ['saco', 'sacos', 'sc', 'sac'],
  ['bolsa', 'bolsas', 'bol', 'bl', 'bls'],
  ['botella', 'botellas', 'bot', 'bt', 'bots'],
  ['lata', 'latas'],
  ['bandeja', 'bandejas', 'bdja', 'band', 'bj', 'bdj'],
  ['barril', 'barriles', 'bar', 'brl'],
  ['garrafa', 'garrafas', 'gfa', 'garr', 'gar'],
  ['malla', 'mallas', 'mll'],
  ['pack', 'packs', 'pk'],
  ['paquete', 'paquetes', 'paq', 'pq', 'pqt'],
  ['manojo', 'manojos', 'mjo', 'mj'],
  ['brik', 'briks', 'brick', 'bricks'],
  ['bote', 'botes', 'tarro', 'tarros'],
  ['cubo', 'cubos'],
];
const DOCENAS = new Set(['docena', 'docenas', 'doc', 'dc', 'dna']);
const UNIDADES = new Set(
  ['', 'ud', 'uds', 'u', 'un', 'und', 'unds', 'uni', 'unid', 'unidad', 'unidades'].concat([
    'pz',
    'pza',
    'pzas',
    'pieza',
    'piezas',
    'x',
  ]),
);

/** «C.J.» → «cj», «Uds.» → «uds». */
export function limpiaLaUnidad(unidad: string): string {
  return sinAcentos(unidad).replace(/[^a-z]/g, '');
}

const queEnvase = (palabra: string): number => ENVASES.findIndex((e) => e.includes(palabra));

/** «cj» → «caja», «mll» → «malla», «ud» → «unidad». Nulo si no se sabe qué es. */
export function nombreDeLaUnidad(unidad: string): string | null {
  const limpia = limpiaLaUnidad(unidad);
  if (UNIDADES.has(limpia)) return 'unidad';
  if (DOCENAS.has(limpia)) return 'docena';
  return ENVASES[queEnvase(limpia)]?.[0] ?? null;
}

/** De kg, g, l, ml o ud a su medida de base, y cuánto es una. */
export function aSuBase(unidadDeUso: string): readonly [string, number] {
  if (unidadDeUso === 'kg') return ['g', 1000];
  if (unidadDeUso === 'l') return ['ml', 1000];
  return [unidadDeUso, 1];
}

/**
 * Lo que el propio texto dice que trae: «24X33CL», «C/12», «GARRAFA 5L», «BOLSA 1KG». En la
 * unidad en que se guarda el producto. Nulo si no lo dice.
 */
export function loQueTraeElTexto(texto: string, unidadDeUso: string): number | null {
  const t = sinAcentos(texto);
  const [base, enBase] = aSuBase(unidadDeUso);
  const varios = /(\d{1,3})\s*(?:uds?|bot|latas?)?\s*x\s*(\d+(?:[.,]\d+)?)\s*([a-z]+)?/.exec(t);
  if (base === 'ud') {
    // «30X30» sin unidad es una medida de la servilleta, no cuántas trae.
    const contados =
      (varios !== null && DE_PESO_O_VOLUMEN.has(varios[3] ?? '') ? varios : null) ??
      /\bc\/\s*(\d{1,3})\b/.exec(t) ??
      /\b(\d{1,3})\s*(?:uds?|unid|unidades|bot|botellas|latas)\b/.exec(t) ??
      /\bx\s*(\d{1,3})\b/.exec(t);
    const n = Number(contados?.[1] ?? 0);
    return n > 0 ? n : null;
  }
  const medida = (cuanto: string | undefined, unidad: string | undefined): number | null => {
    const de = DE_PESO_O_VOLUMEN.get(unidad ?? '');
    const n = Number((cuanto ?? '').replace(',', '.'));
    return de?.[0] === base && n > 0 ? Number(((n * de[1]) / enBase).toFixed(4)) : null;
  };
  if (varios !== null) {
    const cada = medida(varios[2], varios[3]);
    if (cada !== null) return Number(varios[1]) * cada;
  }
  const suelta = /(\d+(?:[.,]\d+)?)\s*(kgs?|grs?|g|cl|ml|lts?|litros?|l)\b/.exec(t);
  return suelta === null ? null : medida(suelta[1], suelta[2]);
}

/** Lo que se mira de un producto para saber cuánto trae cada unidad. */
interface ComoSeGuarda {
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly pesoVariable: boolean;
  readonly precioCentimos: number | null;
}

/** Lo que puede cambiar un precio de una vez a otra sin que se pregunte. */
const SUBE_HASTA = 1.4;
const BAJA_HASTA = 0.7;

/**
 * Si lo que cuesta cada unidad del papel va con lo último que costó, siendo cada una
 * `porUnidad`. Sin precio anterior no se sabe: falso.
 */
export function vaDeAcuerdo(
  cadaUnaCentimos: number | null,
  p: Pick<ComoSeGuarda, 'precioCentimos' | 'factor'>,
  porUnidad: number,
): boolean {
  if (cadaUnaCentimos === null || p.precioCentimos === null || p.precioCentimos <= 0) return false;
  const veces = cadaUnaCentimos / ((p.precioCentimos / p.factor) * porUnidad);
  return veces >= BAJA_HASTA && veces <= SUBE_HASTA;
}

export interface CuantoTrae {
  readonly porUnidad: number | null;
  /** Si no se sabe, lo que podría ser. */
  readonly puedeTraer: readonly number[];
}

const seSabe = (porUnidad: number): CuantoTrae => ({ porUnidad, puedeTraer: [] });
const sePregunta = (...puede: readonly (number | null)[]): CuantoTrae => ({
  porUnidad: null,
  puedeTraer: [...new Set(puede.filter((n): n is number => n !== null && n > 0))],
});
const casiIgual = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, b) * 0.001;

export function cuantoTrae(
  linea: { readonly texto: string; readonly unidad: string; readonly bultos: string },
  p: ComoSeGuarda,
  cantidad: number | null,
  cadaUnaCentimos: number | null,
): CuantoTrae {
  const unidad = limpiaLaUnidad(linea.unidad);
  const [base, enBase] = aSuBase(p.unidadDeUso);

  // ── Kilos y litros: se pasan, y no hay duda ─────────────────────────────────
  const medida = DE_PESO_O_VOLUMEN.get(unidad);
  if (medida !== undefined) {
    if (medida[0] === base) return seSabe(medida[1] / enBase);
    // «ML» de una malla de cebollas no son mililitros: lo dice el texto («MALLA 5KG»).
    const trae = loQueTraeElTexto(linea.texto, p.unidadDeUso);
    return trae !== null && casiIgual(trae, p.factor) ? seSabe(p.factor) : sePregunta(p.factor);
  }
  // Va a peso y el papel cuenta piezas: los kilos los dice la báscula.
  if (p.pesoVariable) return sePregunta();

  const dice = loQueTraeElTexto(linea.texto, p.unidadDeUso);
  const deAcuerdo = dice === null || casiIgual(dice, p.factor);

  if (DOCENAS.has(unidad)) return base === 'ud' ? seSabe(12) : sePregunta(p.factor);

  const envase = queEnvase(unidad);
  if (envase >= 0) {
    const esElMio = sinAcentos(p.formato ?? '')
      .split(/[^a-z]+/)
      .some((palabra) => palabra !== '' && queEnvase(palabra) === envase);
    if (deAcuerdo && (esElMio || dice !== null)) return seSabe(p.factor);
    return sePregunta(p.factor, dice);
  }
  if (!UNIDADES.has(unidad)) return sePregunta(p.factor, dice);

  // ── «3 UD», o sin unidad ────────────────────────────────────────────────────
  if (p.factor === 1) return dice === null || dice === 1 ? seSabe(1) : sePregunta(1, dice);
  if (base !== 'ud') {
    // «3 UD» de algo que se guarda en litros: tres garrafas, si el texto o el precio lo dicen.
    const elPrecioLoDice = dice === null && vaDeAcuerdo(cadaUnaCentimos, p, p.factor);
    return (dice !== null && deAcuerdo) || elPrecioLoDice
      ? seSabe(p.factor)
      : sePregunta(p.factor, dice);
  }
  // El papel trae las cajas y las unidades: «3 bultos · 72 uds» de una caja de 24.
  const bultos = elNumero(linea.bultos);
  if (
    bultos !== null &&
    bultos > 0 &&
    cantidad !== null &&
    casiIgual(cantidad / bultos, p.factor)
  ) {
    return seSabe(1);
  }
  // «12 UD» de una caja de 6: ¿doce cajas o doce botellas? Lo dice el precio, si se sabe.
  const sueltas = vaDeAcuerdo(cadaUnaCentimos, p, 1);
  const enteras = vaDeAcuerdo(cadaUnaCentimos, p, p.factor);
  if (sueltas !== enteras) return seSabe(sueltas ? 1 : p.factor);
  return sePregunta(1, p.factor, dice);
}
