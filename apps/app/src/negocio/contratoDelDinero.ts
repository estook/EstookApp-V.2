import type { ParteDelDinero, PeriodoDeNegocio, Semaforo } from '@estook/dominio';

/** Lo que devuelven las consultas de Negocio › Resumen y Negocio › Dinero (0242). */
export interface ElPeriodoQueSeMira {
  readonly periodo: PeriodoDeNegocio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly antesDesde: string;
  readonly antesHasta: string;
}

/** Cada parte sin permiso para verla llega nula. */
export interface ElDinero extends Readonly<Record<ParteDelDinero, number | null>> {
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly vendido: number;
  readonly caja: number;
  readonly uber: number;
  readonly glovo: number;
  readonly comprado: number | null;
  readonly personas: number | null;
  readonly ticketMedio: number | null;
  readonly porPersona: number | null;
  readonly sinSueldo: number;
}

export interface UnTramoDeVentas {
  readonly desde: string;
  readonly ventas: number | null;
  readonly caja: number;
  readonly uber: number;
  readonly glovo: number;
  readonly marca: number | null;
  readonly antes: number;
  readonly porLlegar: boolean;
}

export interface ElResumen extends ElPeriodoQueSeMira {
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly ahora: ElDinero;
  readonly antes: ElDinero | null;
  readonly queda: { readonly ahora: number | null; readonly antes: number | null };
  readonly porVender: number | null;
  readonly fijos: { readonly puestos: boolean; readonly puedePonerlos: boolean };
  readonly faltan: readonly string[];
  readonly sinEscandallo: number;
  readonly tramos: readonly UnTramoDeVentas[];
  readonly acabara: number | null;
  readonly objetivos: readonly {
    readonly que: 'materia_prima' | 'personal' | 'merma';
    readonly nombre: string;
    readonly valor: number | null;
    readonly objetivo: number | null;
    readonly como: Semaforo;
  }[];
  readonly hoyVa: { readonly ventas: number | null; readonly normal: number | null };
  readonly cajas: {
    readonly cerradas: number;
    readonly cuadran: number;
    readonly laPeor: { readonly dia: string; readonly diferencia: number } | null;
  } | null;
}

export interface LoQueQuedaPorDentro extends ElPeriodoQueSeMira {
  readonly necesitas: {
    readonly punto: number;
    readonly llevas: number;
    readonly cubiertoEl: string | null;
    readonly conFijos: boolean;
  } | null;
  readonly meses: readonly {
    readonly desde: string;
    readonly vendido: number;
    readonly queda: number | null;
    readonly enCurso: boolean;
  }[];
  readonly media: number | null;
  readonly compras: {
    readonly total: number;
    readonly vendido: number;
    readonly tirado: number;
    readonly proveedores: readonly { readonly nombre: string; readonly importe: number }[];
  } | null;
}

export interface DeQueSeCompone {
  readonly parte: ParteDelDinero;
  readonly lineas: readonly { readonly nombre: string; readonly importe: number }[];
  readonly sinEscandallo: number;
}
