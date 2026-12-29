import {
  elMesEnLetra,
  loMismoEnTodos,
  planPorCodigo,
  type CifrasDeUnVendedor,
  type Comision,
  type Oferta,
  type PlanConOferta,
  type TipoDeCodigo,
  type TipoDeComision,
} from '@estook/dominio';
import type { ClienteEnLista } from './clientes.ts';
import type { LoQueNosDeja } from './rentabilidad.ts';

/**
 * Lo que la API del admin dice de los vendedores (A3 · 0076). Las formas son las de
 * `servidor/aplicacion/consultas/vendedores.ts`.
 */

export interface CodigoDeUnVendedor {
  readonly id: string;
  readonly codigo: string;
  readonly campana: string | null;
  /** Lo que da (0247). La API de antes solo dice el descuento del primer mes. */
  readonly oferta?: Oferta;
  readonly descuento?: number;
  readonly unaVez?: boolean;
  readonly valeHasta?: string | null;
  readonly caducado?: boolean;
  readonly creadoEn: string;
  readonly cerradoEn: string | null;
  readonly enlace: string;
  readonly enlaceALaWeb?: string;
  readonly traidos: number;
  /** Cuántas veces se ha abierto su enlace o su QR (A4 · 0077). */
  readonly visitas: number;
}

export interface VendedorEnLista {
  readonly id: string;
  readonly nombre: string;
  readonly telefono: string | null;
  readonly correo: string | null;
  readonly notas: string | null;
  readonly altaEn: string;
  readonly bajaEn: string | null;
  readonly codigos: readonly CodigoDeUnVendedor[];
  readonly cifras: CifrasDeUnVendedor;
}

export interface LosVendedores {
  readonly vendedores: readonly VendedorEnLista[];
  readonly sinVendedor: number;
  readonly deLaWeb?: CifrasDeUnVendedor;
  /** Lo que se paga a cada uno (0248). Falta con la API de antes, y es nulo sin su migración. */
  readonly comisiones?: LasComisiones | null;
  /** Lo que nos deja cada uno este mes, y «web» (0251). Falta con la API de antes, y es nulo sin su migración. */
  readonly dejan?: Readonly<Record<string, LoQueNosDeja>> | null;
}

/** Quien este mes no ha pagado ni ha costado nada. */
export const NO_DEJA_NADA: LoQueNosDeja = { pagado: 0, comision: 0, cuesta: 0, queda: 0 };

export interface EsteMes {
  readonly comision: (Comision & { readonly desde: string }) | null;
  /** Lo que han pagado sus clientes en el mes en curso, sin IVA, y lo que gana él. */
  readonly pagado: number;
  readonly gana: number;
}

export interface UnPagoDelMes {
  readonly mes: string;
  readonly vendedorId: string;
  readonly nombre: string;
  readonly clientes: number;
  readonly importe: number;
  readonly pagado: boolean;
}

export interface LasComisiones {
  readonly mes: string;
  readonly ultimoCerrado: string | null;
  readonly de: Readonly<Record<string, EsteMes>>;
  readonly deLaWeb: number;
  readonly pagos: readonly UnPagoDelMes[];
  /** Si se puede guardar el contrato (0249). Falta con la API de antes. */
  readonly conContratos?: boolean;
}

/** Lo que gana su vendedor con un cliente este mes, y de dónde sale. */
export interface LoQueGanaConUnCliente {
  readonly pagado: number;
  readonly gana: number;
  readonly porque: string;
  readonly mes: number | null;
}

export interface PagoApuntado {
  readonly mes: string;
  readonly total: number;
  readonly comision: number;
  readonly iva: number;
  readonly retencionPct: number;
  readonly retencion: number;
  readonly factura: string;
  readonly pagadoEl: string;
}

export interface MesDeUnVendedor {
  readonly mes: string;
  readonly clientes: number;
  readonly pagado: number;
  readonly importe: number;
  readonly pago: PagoApuntado | null;
}

export interface LasDeUnVendedor extends EsteMes {
  readonly mes: string;
  readonly ultimoCerrado: string | null;
  readonly baja: {
    readonly porque: 'fallo' | 'se_va' | null;
    readonly ganaHasta: string;
    readonly aunGana: boolean;
  } | null;
  readonly meses: readonly MesDeUnVendedor[];
  readonly clientes: Readonly<Record<string, LoQueGanaConUnCliente>>;
  /** Las que ha tenido, la de ahora la primera (0249). Falta, o es nulo, con la API o la base de antes. */
  readonly lasQueHaTenido?: readonly ComisionConSusContratos[] | null;
}

export interface ComisionConSusContratos {
  readonly id: string;
  readonly comision: Comision;
  readonly desde: string;
  /** El día que se cambió por la siguiente. Nulo: es la de ahora. */
  readonly hasta: string | null;
  /** Del último al primero. */
  readonly contratos: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly subidoEn: string;
  }[];
}

interface LineaDelPago {
  readonly cliente: string;
  readonly pagado: number;
  readonly importe: number;
  readonly porque: string;
}

/** Lo que se comprueba antes de pagar un mes: qué locales pagaron y cuáles no cuentan. */
export interface ElPagoDeUnMes {
  readonly nombre: string;
  readonly mes: string;
  readonly pagaron: readonly LineaDelPago[];
  readonly noCuentan: readonly {
    readonly cliente: string;
    readonly motivo: 'impago' | 'baja' | 'sin_cobro';
  }[];
  readonly devueltos: readonly LineaDelPago[];
  readonly arrastre: number;
  readonly despues: readonly { readonly cliente: string; readonly importe: number }[];
  readonly comision: number;
  readonly pago: PagoApuntado | null;
  readonly retencionDeAntes: number | null;
  readonly hoy: string;
}

export interface FichaDeVendedor {
  readonly vendedor: VendedorEnLista;
  readonly clientes: readonly ClienteEnLista[];
  readonly comisiones?: LasDeUnVendedor | null;
  /** Lo que nos deja, mes a mes y con cada cliente (0251). Falta, o es nulo, con la API o la base de antes. */
  readonly deja?: {
    readonly meses: readonly (LoQueNosDeja & { readonly mes: string })[];
    readonly clientes: Readonly<Record<string, LoQueNosDeja>>;
  } | null;
}

/** Lo que da un código, lo diga la API de ahora o la de antes. */
export function loQueDa({ oferta, descuento = 0 }: CodigoDeUnVendedor): Oferta {
  if (oferta !== undefined) return oferta;
  return descuento === 0
    ? { tipo: 'sin', escalones: [], dias: null }
    : { tipo: 'fijo', escalones: [{ meses: 1, menos: loMismoEnTodos(descuento) }], dias: null };
}

/** Si ya no se puede usar, y por qué. */
export function comoEstaElCodigo(c: CodigoDeUnVendedor): {
  readonly texto: string;
  readonly tono: 'neutro' | 'bien' | 'info';
} {
  if (c.cerradoEn !== null) return { texto: 'Cerrado', tono: 'neutro' };
  if (c.caducado === true) return { texto: 'Caducado', tono: 'neutro' };
  if (c.unaVez === true) {
    return c.traidos > 0
      ? { texto: 'Ya usado', tono: 'neutro' }
      : { texto: 'Vale una vez', tono: 'info' };
  }
  return { texto: 'Activo', tono: 'bien' };
}

/** Los cuatro tipos de código, dichos para quien los hace. */
export const LO_QUE_OFRECE: Readonly<
  Record<TipoDeCodigo, { readonly nombre: string; readonly que: string }>
> = {
  sin: {
    nombre: 'Sin descuento',
    que: 'El restaurante paga el precio normal. Sirve para saber quién lo trajo.',
  },
  fijo: {
    nombre: 'Descuento fijo',
    que: 'El mismo descuento durante unos meses, o para siempre.',
  },
  escalonado: {
    nombre: 'Descuento escalonado',
    que: 'Empieza alto y va bajando: 20 %, 15 %, 10 %…',
  },
  dias: { nombre: 'Días gratis', que: 'Prueba sin pagar, y después el precio normal.' },
};

/** Las tres formas de cobrar de un vendedor, en el orden en que se eligen (0245). */
export const COMO_COBRA: Readonly<
  Record<TipoDeComision, { readonly nombre: string; readonly que: string }>
> = {
  lineal: {
    nombre: 'Cuota lineal',
    que: 'El mismo tanto por ciento cada mes, para siempre o durante unos meses.',
  },
  escalonado: {
    nombre: 'Pago escalonado',
    que: 'Empieza alto y va bajando, hasta quedarse fijo o pararse.',
  },
  inicial: {
    nombre: 'Pago inicial',
    que: 'Un importe fijo, una sola vez por cada local que trae.',
  },
};

/** «Noviembre», o con su año: «Noviembre de 2026». */
export function elNombreDelMes(mes: string, conAno = false): string {
  const letra = elMesEnLetra(mes);
  const nombre = conAno ? letra : (letra.split(' ')[0] ?? letra);
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

/** Que «45 €» o «20 %» no se partan en dos líneas. */
export const sinPartir = (t: string): string => t.replace(/(\d) ([€%])/g, '$1\u00a0$2');

/** El nombre de un plan y lo que cuesta al mes, sin descuento. */
export const elPlan = (p: PlanConOferta) => ({
  nombre: planPorCodigo(p)?.nombre ?? p,
  alMes: planPorCodigo(p)?.alMesPorLocal ?? 0,
});

/** «1 cliente», «5 clientes». */
export function clientes(n: number): string {
  return n === 1 ? '1 cliente' : `${String(n)} clientes`;
}

/** «12 días», «3 meses», «1 año»: cuánto llevan de media. */
export function cuantoTiempo(dias: number | null): string {
  if (dias === null) return '—';
  if (dias < 60) return dias === 1 ? '1 día' : `${String(dias)} días`;
  // Meses y años cumplidos: «2 meses» hasta que se cumple el tercero.
  const meses = Math.trunc(dias / 30);
  if (meses < 24) return `${String(meses)} meses`;
  const anos = Math.trunc(dias / 365);
  return anos === 1 ? '1 año' : `${String(anos)} años`;
}
