import type { ColorDeLaBotonera, IconoDeLaSeccion, PeriodoDelServicio } from '@estook/dominio';

/**
 * Lo que devuelve `lo_que_se_vende` (la pausa del 8-nov, 0142),
 * escrito aquí porque la app no importa del servidor; lo que dice cada campo, en
 * `servidor/aplicacion/consultas/lo-que-se-vende.ts`. Los importes, en céntimos y sin IVA, salvo
 * el ticket medio, que es con IVA (como lo paga el cliente).
 */
export interface PlatoVendido {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly bebida: boolean;
  readonly uds: number;
  readonly ventas: number;
  readonly margen: number | null;
  readonly margenPorUnidad: number | null;
  /** La miniatura firmada, si tiene foto (0148). Opcional: la API se despliega después de la web. */
  readonly foto?: string | null;
}

export interface Cifra {
  readonly ahora: number | null;
  readonly antes: number | null;
}

interface ElPeriodoQueSeMira {
  readonly periodo: PeriodoDelServicio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
}

export interface LoQueSeVende extends ElPeriodoQueSeMira {
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly cifras: {
    readonly ventas: Cifra;
    readonly platos: Cifra;
    readonly ticketMedio: Cifra;
    readonly personas: Cifra;
  };
  readonly platos: readonly PlatoVendido[];
  readonly secciones: readonly {
    readonly nombre: string;
    readonly ventas: number;
    /** El icono y el color de la sección (0148). Opcionales: la API va después de la web. */
    readonly icono?: IconoDeLaSeccion;
    readonly color?: ColorDeLaBotonera | null;
  }[];
  readonly conMargen: boolean;
  readonly sinEscandallo: { readonly platos: number; readonly ventas: number };
  readonly ahoraMismo: {
    readonly mesas: number;
    readonly personas: number;
    readonly enCocina: number;
    readonly minutosDeCocina: number | null;
  } | null;
}
