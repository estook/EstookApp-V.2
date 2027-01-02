import type { DatosFiscales } from '../pago/contrato.ts';

/**
 * Lo que contesta `mi_cobro_con_tarjeta` (Estook Pay · 2 · 1, decisión 0161), tal cual lo manda
 * la API (`servidor/aplicacion/comandos/cobro-con-tarjeta.ts`).
 */

export type EstadoDelCobroConTarjeta =
  'sin_empezar' | 'revisando' | 'falta_algo' | 'activado' | 'rechazado';

/** Una cosa que falta: la pide el proveedor o el banco, o el dueño aún no la ha dado. */
export interface LoQueFalta {
  readonly item: string | null;
  readonly codigo: string;
  readonly persona: string | null;
  readonly nombre: string | null;
  /** Los tipos de papel que valen, en los números del proveedor (2 DNI, 3 domicilio…). */
  readonly papeles: readonly number[];
  readonly texto: string | null;
  readonly comoSeContesta: string | null;
  readonly pedido: boolean;
  /**
   * Si es **lo de una persona** (sus datos y sus papeles, que pone ella en la página segura del
   * proveedor): en qué va, por qué la rechazaron y hasta cuándo vale su enlace.
   */
  readonly deLaPersona?: {
    readonly enQueVa: 'sin_empezar' | 'datos' | 'papeles' | 'aceptada' | 'rechazada';
    readonly motivo: string | null;
    readonly caduca: string | null;
  } | null;
  /**
   * Si es **firmar el contrato** (código `firmarElContrato`): en qué va. Sin aviso todavía,
   * `por_llegar`; luego enviado, firmado, rechazado o caducado.
   */
  readonly contrato?: 'por_llegar' | 'enviado' | 'firmado' | 'rechazado' | 'caducado' | null;
}

/** El código de «Firma el contrato», el mismo que pone la API. */
export const CODIGO_DEL_CONTRATO = 'firmarElContrato';

export interface MiCobroConTarjeta {
  readonly abierto: boolean;
  readonly entorno: 'pruebas' | 'real' | null;
  readonly sePuedeEmpezar: boolean;
  readonly estado: EstadoDelCobroConTarjeta;
  readonly motivo: string | null;
  /** Con el estado en «activado», lo que piden solo para cobrar por internet. */
  readonly loQueFalta: readonly LoQueFalta[];
  /** Cobrar los pedidos online, que se aprueba aparte (0267). */
  readonly internet?: 'no_pedido' | 'revisando' | 'activado' | 'rechazado';
  readonly empezadoEn: string | null;
  readonly papelesEn: string | null;
  readonly activadoEn: string | null;
  readonly cuentaAcabaEn: string | null;
  readonly delLocal: {
    readonly nombre: string;
    readonly tipo: 'restaurante' | 'bar' | 'cafeteria';
    /** El de la ficha del local (0281). */
    readonly telefono?: string | null;
  };
  /** La empresa, como se escribió al pagar o en la facturación (0281). Sin ella, la API es de antes. */
  readonly delNegocio?: (DatosFiscales & { readonly persona: 'fisica' | 'juridica' }) | null;
  readonly ventas: {
    readonly ticketMedio: number;
    readonly alMes: number;
    readonly deSusVentas: boolean;
  };
}

/** Si la sección se enseña: a quien puede empezarlo, o a quien ya lo empezó. A nadie más. */
export function seVeElCobroConTarjeta(lo: MiCobroConTarjeta | undefined): boolean {
  return lo !== undefined && lo.abierto && (lo.sePuedeEmpezar || lo.estado !== 'sin_empezar');
}

/** Los papeles que se suben, como los llama la API. */
export type PapelDelAlta =
  'identidad' | 'pasaporte' | 'domicilio' | 'cuenta' | 'negocio' | 'sociedad' | 'otro';

/** El número del proveedor de cada papel (su `DocumentTypeEnum`). */
export const TIPO_DEL_PAPEL: Readonly<Record<PapelDelAlta, number>> = {
  identidad: 2,
  pasaporte: 6,
  domicilio: 3,
  cuenta: 5,
  negocio: 8,
  sociedad: 4,
  otro: 1,
};

export function papelDelTipo(tipo: number): PapelDelAlta | null {
  const hallado = Object.entries(TIPO_DEL_PAPEL).find(([, n]) => n === tipo);
  return hallado === undefined ? null : (hallado[0] as PapelDelAlta);
}

/** Los de una persona: el proveedor los casa con ella por el número de su documento. */
export function esDeUnaPersona(papel: PapelDelAlta): boolean {
  return papel === 'identidad' || papel === 'pasaporte' || papel === 'domicilio';
}

/** Cómo se llama cada papel en pantalla, y qué vale. Sin jerga: lo lee un dueño de 60 años. */
export const EL_PAPEL: Readonly<
  Record<PapelDelAlta, { readonly nombre: string; readonly vale: string; readonly caras: 1 | 2 }>
> = {
  identidad: {
    nombre: 'El DNI o el NIE',
    vale: 'Una foto de cada cara, que se lea bien',
    caras: 2,
  },
  pasaporte: { nombre: 'El pasaporte', vale: 'La hoja de la foto', caras: 1 },
  domicilio: {
    nombre: 'Un justificante de domicilio',
    vale: 'Una factura de la luz, del agua o del teléfono, el contrato de alquiler o un extracto del banco, con tu nombre y tu dirección, de los últimos seis meses',
    caras: 1,
  },
  cuenta: {
    nombre: 'Que la cuenta es tuya',
    vale: 'El certificado de titularidad que da el banco, o un extracto donde salgan el titular y el IBAN',
    caras: 1,
  },
  negocio: {
    nombre: 'Que el negocio es tuyo',
    vale: 'Una foto del local por fuera, o una factura de un proveedor a tu nombre',
    caras: 1,
  },
  sociedad: {
    nombre: 'La escritura o el CIF de la sociedad',
    vale: 'Si la tienes a mano. Si no, te la pediremos si hace falta',
    caras: 1,
  },
  otro: { nombre: 'Lo que nos piden', vale: 'Una foto o un PDF', caras: 1 },
};
