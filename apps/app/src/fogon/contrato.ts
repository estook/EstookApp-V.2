/**
 * Lo que contesta la API de Fogón (Fogón 1 · 1, decisión 0097). Copia de los tipos del
 * servidor: el cliente no importa el servidor (A4).
 */
import type {
  DudaDeLaLinea,
  DudaDelPapel,
  FacturaRevisada,
  ProveedorDelPapel,
  QuienEsElProveedor,
} from '@estook/dominio';

export interface LoQueQueda {
  readonly hoy: number;
  readonly mes: number;
  readonly delMes: number;
  /** En el plan de gestión: lo usado este mes y lo que hay (0231). */
  readonly gestion?: {
    readonly fotos: { readonly usadas: number; readonly de: number };
    readonly preguntas: { readonly usadas: number; readonly de: number };
  };
}

export type FogonYYo =
  | {
      readonly habla: true;
      readonly queda: LoQueQueda;
      readonly casiSinCreditos: boolean;
      readonly puedeRellenar: boolean;
      readonly puedeRevisar: boolean;
    }
  | { readonly habla: false; readonly porque: string };

export interface RespuestaDeFogon {
  readonly respuesta: string;
  readonly queda: LoQueQueda;
}

export interface BorradorDelEscandallo {
  readonly raciones: number;
  readonly lineas: readonly {
    readonly ingrediente: string;
    readonly cantidad: number;
    readonly unidad: 'g' | 'ml' | 'ud' | 'kg' | 'l';
  }[];
  readonly queda: LoQueQueda;
}

export interface BorradorDeLosPasos {
  readonly pasos: readonly string[];
  readonly minutos: number | null;
  readonly queda: LoQueQueda;
}

/** Dónde estás, como lo entiende la API: «almacen/compras». */
export function dondeEstas(pathname: string): string {
  return pathname
    .replace(/^\/+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9/-]/g, '-')
    .slice(0, 80);
}

// ── Fogón 1 · 2 · Lo que lee (0098) ──────────────────────────────────────────

export interface ProductoLeido {
  readonly id: string;
  readonly nombre: string;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly pesoVariable: boolean;
  /** Cuánto hay ahora, en la unidad de uso (0199, apartado 21). */
  readonly hay?: number;
  /** Su último precio, por formato y sin IVA. Solo a quien ve precios. */
  readonly precioCentimos?: number | null;
}

export interface LineaLeidaDelAlbaran {
  readonly texto: string;
  readonly producto: ProductoLeido | null;
  readonly formatos: number | null;
  readonly cantidad: number | null;
  readonly precioCentimos?: number | null;
  readonly importeCentimos?: number | null;
  readonly lote: string | null;
  readonly caducaEl: string | null;
  // Lo de la 0199, apartado 18. Opcional: la app puede ir por delante de la API.
  /** El producto que parece, si hay algo que preguntar de la línea. */
  readonly quiza?: ProductoLeido | null;
  readonly cantidadDelPapel?: number | null;
  readonly unidad?: string;
  readonly porUnidad?: number | null;
  readonly puedeTraer?: readonly number[];
  readonly dudas?: readonly DudaDeLaLinea[];
  /** Si no es ninguno de tus productos: cómo se llamaría, para crearlo ya relleno (0199, 21). */
  readonly nombrePropuesto?: string | null;
  /** Lo que cuesta cada unidad del papel, sin IVA. Solo a quien ve precios. */
  readonly precioDelPapelCentimos?: number | null;
}

/**
 * De quién es el papel (0199, apartado 21): **seguro** (el NIF o el nombre de uno de los tuyos),
 * **quizá** (se parece a uno: se pregunta), **nuevo** (se propone crearlo, ya relleno) o
 * **no se lee** (se elige de la lista).
 */
export interface ElProveedorLeido {
  readonly como: QuienEsElProveedor['como'];
  readonly id: string | null;
  readonly nombre: string | null;
  readonly delPapel: ProveedorDelPapel;
}

export interface AlbaranYaRegistrado {
  readonly id: string;
  readonly numero: string;
  readonly fecha: string;
  readonly quien: string | null;
}

export interface AlbaranLeido {
  // Lo de la 0199, apartado 21. Opcional: la app puede ir por delante de la API.
  readonly papel?: 'albaran' | 'factura' | 'tique';
  readonly proveedor?: ElProveedorLeido;
  /** Con qué se unen las hojas a la compra al registrarla. Nulo si no se han guardado. */
  readonly lecturaId?: string | null;
  readonly numero: string | null;
  readonly fecha: string | null;
  readonly otroProveedor: string | null;
  readonly lineas: readonly LineaLeidaDelAlbaran[];
  readonly suma?: 'cuadra' | 'no_cuadra' | 'sin_total';
  readonly diferenciaCentimos?: number | null;
  readonly dudas?: readonly DudaDelPapel[];
  readonly yaRegistrado?: AlbaranYaRegistrado | null;
  /** Si el papel es la factura, lo que cobra: se guarda sola en Facturas (0199, 25). */
  readonly factura?: {
    readonly baseCentimos: number | null;
    readonly totalCentimos: number | null;
    readonly cargosCentimos: number;
  } | null;
  readonly queda: LoQueQueda;
}

/** La factura de un proveedor, leída y comprobada. Aún no se ha guardado nada (0199, 25). */
export interface FacturaLeida {
  readonly otroPapel: 'albaran' | 'tique' | null;
  readonly proveedor: ElProveedorLeido;
  readonly factura: FacturaRevisada;
  readonly yaGuardada: AlbaranYaRegistrado | null;
  readonly queda: LoQueQueda;
}

export interface CierreLeido {
  readonly fecha: string | null;
  readonly totalCentimos: number | null;
  readonly efectivoCentimos: number | null;
  readonly tarjetaCentimos: number | null;
  readonly otrosCentimos: number | null;
  readonly tickets: number | null;
  readonly comensales: number | null;
  readonly lineas: readonly {
    readonly concepto: string;
    readonly unidades: number;
    readonly importeCentimos: number | null;
  }[];
  readonly queda: LoQueQueda;
}

export interface MermaLeida {
  readonly texto: string;
  readonly producto: {
    readonly id: string;
    readonly nombre: string;
    readonly unidadDeUso: string;
  } | null;
  readonly cuanto: number | null;
  readonly motivo:
    | 'limpieza'
    | 'caducado'
    | 'mal_estado'
    | 'roto'
    | 'fallo_de_elaboracion'
    | 'comida_de_personal'
    | 'invitacion'
    | 'prueba_de_carta'
    | 'otro';
  readonly detalle: string | null;
}

export interface MermasLeidas {
  readonly mermas: readonly MermaLeida[];
  readonly queda: LoQueQueda;
}

// ── Fogón 1 · 3 · Lo que revisa y prepara (0098) ─────────────────────────────

export interface CambioDelPedido {
  readonly productoId: string;
  readonly producto: string;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly hayAhora: number;
  readonly antes: number;
  readonly ahora: number;
  readonly porque: string;
}

export interface PedidoAjustado {
  readonly cambios: readonly CambioDelPedido[];
  readonly resumen: string;
  readonly queda: LoQueQueda;
}

export interface LoQueSabeDelCuadrante {
  readonly lunes: string;
  readonly semanaVacia: boolean;
  readonly personas: readonly {
    readonly personaId: string;
    readonly nombre: string;
    readonly zona: 'sala' | 'cocina' | 'otros';
    readonly horasDeContrato: number | null;
  }[];
  readonly diasFuertes: readonly string[];
  readonly segunTusVentas: boolean;
  readonly turnos: string;
}

export interface TramoPropuesto {
  readonly personaId: string;
  readonly nombre: string;
  readonly dia: string;
  readonly entra: string;
  readonly sale: string;
  readonly descansoMinutos: number;
}

export interface CuadranteDeFogon {
  readonly tramos: readonly TramoPropuesto[];
  readonly horas: readonly {
    readonly personaId: string;
    readonly nombre: string;
    readonly minutos: number;
    readonly horasDeContrato: number | null;
  }[];
  readonly explicacion: string;
  readonly queda: LoQueQueda;
}

export interface Hallazgo {
  readonly que: 'repetido' | 'paso_raro' | 'sin_escandallo' | 'plato_sin_precio' | 'sin_precio';
  readonly texto: string;
  readonly ir: string;
}

export interface RevisionDeFogon {
  readonly hechaEn: string;
  readonly deNoche: boolean;
  readonly hallazgos: readonly Hallazgo[];
  readonly soloReglas: boolean;
}

export interface RespuestaALaResena {
  readonly respuesta: string;
  readonly queda: LoQueQueda;
}
