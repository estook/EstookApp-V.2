import {
  aCentimos as deMilesimasACentimos,
  centimos,
  loQueCuestaMasOMenos,
  porcentajeDe,
  sinIva,
  type LoQueLlevaUnCafe,
  type UnidadDeUso,
} from '@estook/dominio';

/**
 * **Lo que manda `las_bebidas_para_anadir`** (0190, la parte 3): lo mismo que
 * `servidor/aplicacion/consultas/bebidas.ts`. Se escribe aquí, como la facturación, para no depender
 * del servidor: Estook y Estook TPV pasan cada uno su cliente.
 *
 * Los costes van en **milésimas de céntimo** (como Escandallos); los precios, en céntimos.
 */

/** Lo que cuesta una unidad de algo del almacén, en milésimas: un mililitro, un gramo o una unidad. */
export interface CosteDeUno {
  readonly ml: number | null;
  readonly g: number | null;
  readonly ud: number | null;
}

export interface TipoQueToca {
  readonly nombre: string;
  readonly seccionId: string | null;
  readonly saleAlFinal: boolean;
}

export interface PrecioDelAlmacen {
  readonly centimos: number;
  readonly por: 'litro' | 'kilo' | 'unidad';
}

export interface RacionParaAnadir {
  readonly nombre: string;
  readonly racion: string;
  readonly cantidad: number;
  readonly unidad: UnidadDeUso;
  readonly platoId: string | null;
}

export interface BebidaDelAlmacen {
  readonly productoId: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly unidad: UnidadDeUso;
  readonly precio: PrecioDelAlmacen | null;
  readonly costeDeUno: CosteDeUno;
  readonly alergenos: readonly string[];
  readonly conAlcohol: boolean;
  readonly raciones: readonly RacionParaAnadir[];
  readonly tipo: TipoQueToca | null;
}

export interface BotellaParaCopas {
  readonly productoId: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly precio: PrecioDelAlmacen | null;
  readonly costeDeUno: CosteDeUno;
  readonly destilado: boolean;
}

export interface RefrescoParaCopas {
  readonly productoId: string;
  readonly nombre: string;
  readonly costeMilesimas: number | null;
}

export interface Ingrediente {
  readonly productoId: string;
  readonly nombre: string;
  readonly unidad: UnidadDeUso;
  readonly costeDeUno: CosteDeUno;
}

export interface LineaDelCafe {
  readonly que: LoQueLlevaUnCafe;
  readonly cantidad: number;
  readonly unidad: UnidadDeUso;
  readonly productoId: string | null;
  readonly costeDeUnoMilesimas: number | null;
}

export interface CafeParaAnadir {
  readonly clave: string;
  readonly nombre: string;
  readonly puesto: boolean;
  readonly lleva: readonly LineaDelCafe[];
  readonly platoId: string | null;
  readonly precioCentimos: number | null;
}

export interface LasBebidasParaAnadir {
  readonly dosis: {
    readonly copaMl: number;
    readonly copaDeVinoMl: number;
    readonly cafeG: number;
  };
  readonly puede: {
    readonly anadir: boolean;
    readonly combinado: boolean;
    readonly altaEnElAlmacen: boolean;
    readonly verCostes: boolean;
  };
  readonly ivaEnElLocal: number | null;
  readonly canales: readonly { readonly canal: string; readonly nombre: string }[];
  readonly delAlmacen: readonly BebidaDelAlmacen[];
  readonly botellas: readonly BotellaParaCopas[];
  readonly refrescos: readonly RefrescoParaCopas[];
  /** Una API de antes no los manda. */
  readonly ingredientes?: readonly Ingrediente[];
  readonly combinado: { readonly tipo: TipoQueToca | null };
  readonly cafes: {
    readonly tipo: TipoQueToca | null;
    readonly cafe: {
      readonly productoId: string;
      readonly nombre: string;
      readonly kiloCentimos: number | null;
    } | null;
    readonly leche: {
      readonly productoId: string;
      readonly nombre: string;
      readonly litroCentimos: number | null;
    } | null;
    readonly lista: readonly CafeParaAnadir[];
  };
}

// ── Las cuentas ──────────────────────────────────────────────────────────────

/** Lo que cuesta una cantidad de algo, en milésimas. Nulo si no se sabe: no se inventa. */
export function elCosteDeLaCantidad(
  coste: CosteDeUno,
  cantidad: number,
  unidad: UnidadDeUso,
): number | null {
  switch (unidad) {
    case 'ml':
      return coste.ml === null ? null : coste.ml * cantidad;
    case 'l':
      return coste.ml === null ? null : coste.ml * cantidad * 1000;
    case 'g':
      return coste.g === null ? null : coste.g * cantidad;
    case 'kg':
      return coste.g === null ? null : coste.g * cantidad * 1000;
    default:
      return coste.ud === null ? null : coste.ud * cantidad;
  }
}

/**
 * **Lo que cuesta de media el refresco** de una copa (la maqueta: «Refresco · lo que cuesta de
 * media»): la media de los elegidos. Cero si no se elige ninguno (solo, con hielo); nulo si a alguno
 * le falta el precio.
 */
export function laMediaDeLosRefrescos(
  refrescos: readonly RefrescoParaCopas[],
  elegidos: ReadonlySet<string>,
): number | null {
  const suyos = refrescos.filter((r) => elegidos.has(r.productoId));
  if (suyos.length === 0) return 0;
  let suma = 0;
  for (const r of suyos) {
    if (r.costeMilesimas === null) return null;
    suma += r.costeMilesimas;
  }
  return suma / suyos.length;
}

/** La cuenta del coste, como la pinta la hoja: el precio sin IVA, lo que cuesta y lo que te deja. */
export interface LaCuenta {
  readonly costeCentimos: number;
  readonly sinIvaCentimos: number;
  readonly dejaCentimos: number;
  /** De 0 a 100, sin decimales. */
  readonly porciento: number;
}

/** Nula si falta el precio, el coste o el IVA del local: «Te deja» no se inventa. */
export function laCuenta(
  precioCentimos: number | null,
  ivaEnElLocal: number | null,
  costeMilesimas: number | null,
): LaCuenta | null {
  if (precioCentimos === null || ivaEnElLocal === null || costeMilesimas === null) return null;
  const sinIvaCentimos = sinIva(centimos(precioCentimos), ivaEnElLocal);
  const costeCentimos = deMilesimasACentimos(costeMilesimas);
  const dejaCentimos = sinIvaCentimos - costeCentimos;
  return {
    costeCentimos,
    sinIvaCentimos,
    dejaCentimos,
    porciento: Number((porcentajeDe(dejaCentimos, sinIvaCentimos) ?? 0).toFixed(0)),
  };
}

/** Lo que ocupa una parte del coste en la barra de «Te deja», de 0 a 100. */
export function elAnchoEnLaBarra(parteMilesimas: number, sinIvaCentimos: number): number {
  if (sinIvaCentimos <= 0) return 0;
  return Math.min(100, Math.max(0, (deMilesimasACentimos(parteMilesimas) / sinIvaCentimos) * 100));
}

/**
 * **Lo que cuesta un café**: lo de cada cosa que lleva, del almacén. El café y la leche que no están
 * pueden llevar el precio escrito en la hoja (el kilo y el litro): con él, el coste es el de verdad.
 * Lo que falta, **más o menos** (`loQueCuestaMasOMenos`), y la hoja lo dice.
 */
export function elCosteDelCafe(
  lleva: readonly LineaDelCafe[],
  escrito: { readonly kiloDeCafe: number | null; readonly litroDeLeche: number | null },
): { readonly milesimas: number; readonly aproximado: boolean } {
  let milesimas = 0;
  let aproximado = false;
  for (const l of lleva) {
    if (l.costeDeUnoMilesimas !== null) {
      milesimas += l.costeDeUnoMilesimas * l.cantidad;
      continue;
    }
    // El kilo en céntimos es lo que cuesta un gramo en milésimas (1 € el kilo, 0,1 céntimos el gramo).
    const porEscrito =
      l.productoId === null && l.que === 'cafe'
        ? escrito.kiloDeCafe
        : l.productoId === null && l.que === 'leche'
          ? escrito.litroDeLeche
          : null;
    if (porEscrito !== null) {
      milesimas += porEscrito * l.cantidad;
      continue;
    }
    aproximado = true;
    milesimas += loQueCuestaMasOMenos(l) * 1000;
  }
  return { milesimas, aproximado };
}

const DE_QUE: Readonly<Record<LoQueLlevaUnCafe, string>> = {
  cafe: '',
  descafeinado: 'de descafeinado',
  leche: 'de leche',
  leche_condensada: 'de leche condensada',
  brandy: 'de brandy',
  cacao: 'de cacao',
  te: '',
  manzanilla: '',
  poleo: '',
};

/** Lo que lleva un café, corto, como la maqueta: «7 g + 30 ml de leche», «1 bolsita». */
export function loQueLlevaDicho(cafe: Pick<CafeParaAnadir, 'clave' | 'lleva'>): string {
  const partes = cafe.lleva.map((l) => {
    if (l.que === 'te' || l.que === 'manzanilla' || l.que === 'poleo') {
      return l.cantidad === 1 ? '1 bolsita' : `${String(l.cantidad)} bolsitas`;
    }
    const cuanto = `${String(l.cantidad).replace('.', ',')} ${l.unidad}`;
    return DE_QUE[l.que] === '' ? cuanto : `${cuanto} ${DE_QUE[l.que]}`;
  });
  if (cafe.clave === 'americano') partes.push('agua');
  return partes.join(' + ');
}

/** «2,20 € el litro»: lo que cuesta del almacén, como se lee. */
export function elPrecioDicho(precio: PrecioDelAlmacen, enEuros: (c: number) => string): string {
  const por = precio.por === 'litro' ? 'el litro' : precio.por === 'kilo' ? 'el kilo' : 'la unidad';
  return `${enEuros(precio.centimos)} ${por}`;
}

/** Los mililitros de un producto en mililitros o litros; las unidades, de lo demás. */
export function laUnidadDeLaRacion(unidad: UnidadDeUso): 'ml' | 'g' | 'ud' {
  if (unidad === 'ml' || unidad === 'l') return 'ml';
  if (unidad === 'g' || unidad === 'kg') return 'g';
  return 'ud';
}
