import { FORMAS_DE_PAGO, type FormaDePago } from './caja.ts';
import { elDesglose } from './emitir.ts';
import type { Regimen } from './fiscal/vocabulario.ts';
import {
  elJustificanteEnPapel,
  type ImpuestoDelTicket,
  type LaEmpresaEnElPapel,
  type LineaDelTicket,
  type PapelCompuesto,
} from './impresion.ts';
import { esLoConsumido, type LoConsumido } from './lo-consumido.ts';
import { direccionParaPedirLaFactura } from './pide-tu-factura.ts';
import { repartirElDescuento } from './descuentos.ts';

/**
 * **Cobrar sin internet** (M20C · 2, decisión 0157; maqueta del 29-nov, pestañas 3 a 5).
 *
 * Sin internet la caja para Windows sigue cobrando: efectivo, tarjeta en el datáfono o Bizum. Se da
 * un **justificante provisional de venta** —dice claro que no es una factura— con un código y su QR,
 * y el ticket se emite al volver, en orden y con la incidencia que pide Hacienda (Anexo 4.11). El
 * registro de Hacienda lo genera Verifacti al mandarlo, con la fecha de ese día: por eso, sin llegar a
 * él, no se imprime un ticket, sino el justificante, como recomienda el propio Verifacti.
 *
 * Aquí, sin red: el código, lo que viaja a la caja de centro (`LoCobradoSinInternet`, `LoDejadoSinInternet`)
 * y el papel. Lo cobra siempre un aparato con la caja a mano: **la caja lo guarda en su disco**.
 */

/** La forma del código del justificante: «J-» y diez cifras hexadecimales, como lo da la base. */
export const CON_SU_JUSTIFICANTE = /^J-[0-9A-F]{10}$/;

/**
 * **Hasta cuándo sube lo cobrado sin internet**: un mes. Hacienda no pone plazo, solo que se mande en
 * cuanto se pueda (Anexo 4.11); lo demás hecho sin conexión, una semana (0070). Un mes sin internet
 * no pasa: es para que nada cobrado se quede fuera por un corte largo.
 */
export const LO_COBRADO_SE_SUBE_HASTA_MS = 31 * 24 * 60 * 60 * 1000;

const HEXADECIMAL = '0123456789ABCDEF';

/**
 * **Un código nuevo**, nacido en el aparato: «J-4F7A2C91B0». Cuarenta bits al azar: no se adivina, y
 * la página de recogerlo frena a quien prueba (0141).
 */
export function unJustificanteNuevo(
  azar: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b),
): string {
  const bytes = azar(new Uint8Array(5));
  let codigo = 'J-';
  for (const b of bytes) codigo += (HEXADECIMAL[b >> 4] ?? '0') + (HEXADECIMAL[b & 15] ?? '0');
  return codigo;
}

/** Dónde se recoge el ticket de ese justificante: lo que lleva su QR. */
export function laDireccionDelJustificante(codigo: string): string {
  return direccionParaPedirLaFactura(codigo);
}

// ── Lo que viaja a la caja de centro ─────────────────────────────────────────

export interface UnPagoSinInternet {
  readonly forma: FormaDePago;
  readonly importe: number;
}

/**
 * **Un cobro hecho sin internet**, como lo guarda la caja: lo que sale en el justificante, cómo se
 * pagó (para «Cómo va» y el cierre) y de qué cuenta (para que nadie la cobre dos veces).
 */
export interface LoCobradoSinInternet {
  /** El id del cobro: la misma clave con la que sube a Estook. */
  readonly id: string;
  readonly justificante: string;
  readonly cuentaId: string;
  /** «Mesa 9», «Para llevar · Ana». */
  readonly titulo: string;
  /** Quien llevaba la mesa, para el papel: «Mesa 9 · Saioa». */
  readonly camarero: string | null;
  /** Con descuento (0173), cada línea ya descontada y con su precio de carta. */
  readonly lineas: readonly LineaDelTicket[];
  /** Lo que se cobra en este cobro, con el impuesto dentro: con descuento, lo que paga el cliente. */
  readonly totalCentimos: number;
  readonly pagos: readonly UnPagoSinInternet[];
  /** **El descuento** (0173): cuánto y cómo se dijo. Ya va repartido en las líneas. */
  readonly descuento?: ElDescuentoSinInternet;
  /** **Lo consumido en la mesa** (0220), si las líneas no dicen platos. Un TPV de antes no lo manda. */
  readonly consumido?: LoConsumido;
  /** Lo que se quedó de propina del cambio, y si fue al bote (0140). Fuera del justificante. */
  readonly propina: number;
  readonly propinaAlBote: boolean;
  /** Con esto la mesa queda pagada del todo. */
  readonly liberada: boolean;
  /** La caja en la que va: la abierta en la caja de centro. Nula si no se sabe. */
  readonly turnoId: string | null;
  /** El efectivo que dejó un comandero y que se cobra con esto en la caja. */
  readonly pendienteId: string | null;
  /** «29/11/2026 21:14», en la hora del aparato, que es la del local. */
  readonly cuando: string;
  /** El reloj del aparato al cobrar, para el orden y para «Cómo va». */
  readonly cobradoEn: string;
  /** «Caja 1», «Móvil de Mikel». */
  readonly aparato: string;
  readonly quien: { readonly id: string; readonly nombre: string };
}

/**
 * **El efectivo que un comandero deja para la caja sin internet** (0145 y 0157): la mesa ya está
 * cobrada con tarjeta o Bizum en lo que no es efectivo; el efectivo se cobra en la caja.
 */
export interface LoDejadoSinInternet {
  /** El id del pendiente: la misma clave con la que sube a Estook. */
  readonly id: string;
  readonly cuentaId: string;
  readonly titulo: string;
  readonly camarero: string | null;
  /** Las de la carta: el descuento se reparte al cobrarlo. */
  readonly lineas: readonly LineaDelTicket[];
  /** Lo que cubre de la cuenta (lo de la carta), con lo ya pagado en la mesa. */
  readonly totalCentimos: number;
  /** Lo que queda por pagar en efectivo: lo de la carta, menos el descuento y lo ya pagado. */
  readonly enEfectivo: number;
  /** **El descuento puesto en el comandero** (0173): la caja cobra con él. */
  readonly descuento?: ElDescuentoSinInternet;
  /** **Con cuánto paga** y lo que deja del cambio (0260). Una caja de antes no lo mira. */
  readonly entregado?: number;
  readonly propina?: number;
  /** Lo consumido en la mesa (0220): la caja quizá no conoce esa mesa. */
  readonly consumido?: LoConsumido;
  readonly yaPagado: readonly UnPagoSinInternet[];
  /** Lo que cubre, como lo pide Estook al cobrarlo: la cuenta entera, unos platos o una parte. */
  readonly que: 'toda' | 'platos' | 'parte';
  readonly lineasIds: readonly string[];
  readonly parte: number | null;
  readonly de: number | null;
  readonly liberada: boolean;
  readonly cuando: string;
  readonly dejadoEn: string;
  readonly aparato: string;
  readonly quien: { readonly id: string; readonly nombre: string };
}

/** Un descuento ya calculado (0173): lo quitado, en céntimos, y «10 %» o «5,00 €». */
export interface ElDescuentoSinInternet {
  readonly centimos: number;
  readonly como: string;
}

/**
 * **Las líneas con el descuento repartido** (0173), con la misma cuenta que Estook
 * (`repartirElDescuento`): cada una con lo que se cobra y su precio de carta para el papel.
 */
export function lasLineasConDescuento(
  lineas: readonly LineaDelTicket[],
  quita: number,
): LineaDelTicket[] {
  if (quita <= 0) return [...lineas];
  return repartirElDescuento(
    lineas.map((l) => ({ ...l, importe: l.importeCentimos })),
    quita,
  ).map(({ importe, sinDescuento, ...l }) => ({
    ...l,
    importeCentimos: importe,
    ...(sinDescuento === undefined ? {} : { sinDescuentoCentimos: sinDescuento }),
  }));
}

const esTexto = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max;
const esTextoONulo = (v: unknown, max: number): boolean => v === null || esTexto(v, max);
const esEntero = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const esId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);
const esFecha = (v: unknown): v is string => esTexto(v, 40) && !Number.isNaN(Date.parse(v));

function esLinea(v: unknown): v is LineaDelTicket {
  if (typeof v !== 'object' || v === null) return false;
  const l = v as Record<string, unknown>;
  return (
    esEntero(l['cantidad'], 1, 999) &&
    esTexto(l['nombre'], 200) &&
    esEntero(l['importeCentimos'], 0, 10_000_000) &&
    // Con descuento (0173), su precio de carta: nunca menos de lo que se cobra.
    (l['sinDescuentoCentimos'] === undefined ||
      esEntero(l['sinDescuentoCentimos'], l['importeCentimos'], 10_000_000)) &&
    // Su tipo y su letra (0185, 1 · 2): de un TPV de antes no vienen, y vale el del local.
    (l['tipo'] === undefined ||
      (typeof l['tipo'] === 'number' &&
        Number.isFinite(l['tipo']) &&
        l['tipo'] >= 0 &&
        l['tipo'] < 1)) &&
    (l['letra'] === undefined || (typeof l['letra'] === 'string' && /^[A-L]$/.test(l['letra']))) &&
    (l['menu'] === undefined || esDeUnMenu(l['menu']))
  );
}

function esDeUnMenu(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const m = v as Record<string, unknown>;
  return (
    esTexto(m['nombre'], 200) && esEntero(m['cantidad'], 1, 999) && esEntero(m['grupo'], 1, 999)
  );
}

function esPago(v: unknown): v is UnPagoSinInternet {
  if (typeof v !== 'object' || v === null) return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p['forma'] === 'string' &&
    (FORMAS_DE_PAGO as readonly string[]).includes(p['forma']) &&
    esEntero(p['importe'], 1, 10_000_000)
  );
}

function esQuien(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const q = v as Record<string, unknown>;
  return esId(q['id']) && esTexto(q['nombre'], 120);
}

const suma = (pagos: readonly UnPagoSinInternet[]): number =>
  pagos.reduce((s, p) => s + p.importe, 0);

/** Sin descuento, o uno con su cifra y cómo se dijo. */
function esDescuentoONada(v: unknown): boolean {
  if (v === undefined) return true;
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return esEntero(d['centimos'], 1, 10_000_000) && esTexto(d['como'], 20);
}

const loDescontado = (v: unknown): number =>
  typeof v === 'object' && v !== null ? Number((v as Record<string, unknown>)['centimos']) : 0;

/** Lo mira la caja al llegarle: lo que no tiene esta forma no se guarda ni se imprime. */
export function esLoCobradoSinInternet(valor: unknown): valor is LoCobradoSinInternet {
  if (typeof valor !== 'object' || valor === null) return false;
  const v = valor as Record<string, unknown>;
  const pagos = v['pagos'];
  return (
    esId(v['id']) &&
    typeof v['justificante'] === 'string' &&
    CON_SU_JUSTIFICANTE.test(v['justificante']) &&
    esId(v['cuentaId']) &&
    esTexto(v['titulo'], 120) &&
    esTextoONulo(v['camarero'], 120) &&
    Array.isArray(v['lineas']) &&
    v['lineas'].length <= 300 &&
    v['lineas'].every(esLinea) &&
    esEntero(v['totalCentimos'], 1, 10_000_000) &&
    Array.isArray(pagos) &&
    pagos.length >= 1 &&
    pagos.length <= 4 &&
    pagos.every(esPago) &&
    suma(pagos) === v['totalCentimos'] &&
    esDescuentoONada(v['descuento']) &&
    (v['consumido'] === undefined || esLoConsumido(v['consumido'])) &&
    esEntero(v['propina'], 0, 100_000) &&
    typeof v['propinaAlBote'] === 'boolean' &&
    typeof v['liberada'] === 'boolean' &&
    (v['turnoId'] === null || esId(v['turnoId'])) &&
    (v['pendienteId'] === null || esId(v['pendienteId'])) &&
    esTexto(v['cuando'], 40) &&
    esFecha(v['cobradoEn']) &&
    esTexto(v['aparato'], 80) &&
    esQuien(v['quien'])
  );
}

export function esLoDejadoSinInternet(valor: unknown): valor is LoDejadoSinInternet {
  if (typeof valor !== 'object' || valor === null) return false;
  const v = valor as Record<string, unknown>;
  const yaPagado = v['yaPagado'];
  const lineasIds = v['lineasIds'];
  return (
    esId(v['id']) &&
    esId(v['cuentaId']) &&
    esTexto(v['titulo'], 120) &&
    esTextoONulo(v['camarero'], 120) &&
    Array.isArray(v['lineas']) &&
    v['lineas'].length <= 300 &&
    v['lineas'].every(esLinea) &&
    esEntero(v['totalCentimos'], 1, 10_000_000) &&
    esEntero(v['enEfectivo'], 1, 10_000_000) &&
    Array.isArray(yaPagado) &&
    yaPagado.length <= 3 &&
    yaPagado.every(esPago) &&
    yaPagado.every((p) => p.forma !== 'efectivo') &&
    esDescuentoONada(v['descuento']) &&
    (v['consumido'] === undefined || esLoConsumido(v['consumido'])) &&
    (v['entregado'] === undefined || esEntero(v['entregado'], v['enEfectivo'], 10_000_000)) &&
    (v['propina'] === undefined || esEntero(v['propina'], 0, 100_000)) &&
    suma(yaPagado) + v['enEfectivo'] + loDescontado(v['descuento']) === v['totalCentimos'] &&
    (v['que'] === 'toda' || v['que'] === 'platos' || v['que'] === 'parte') &&
    Array.isArray(lineasIds) &&
    lineasIds.length <= 200 &&
    lineasIds.every(esId) &&
    (v['parte'] === null || esEntero(v['parte'], 1, 20)) &&
    (v['de'] === null || esEntero(v['de'], 2, 20)) &&
    typeof v['liberada'] === 'boolean' &&
    esTexto(v['cuando'], 40) &&
    esFecha(v['dejadoEn']) &&
    esTexto(v['aparato'], 80) &&
    esQuien(v['quien'])
  );
}

// ── El papel ─────────────────────────────────────────────────────────────────

/** El impuesto de la restauración del local, para el desglose del justificante. */
export interface ElImpuestoDelLocal {
  readonly regimen: Regimen;
  /** En fracción: 0,10 es el 10 %. */
  readonly tipo: number;
}

const NOMBRE_DEL_IMPUESTO: Readonly<Record<Regimen, string>> = {
  iva: 'IVA',
  igic: 'IGIC',
  ipsi: 'IPSI',
};

/** «IVA 10 %», como en el ticket. */
export function elNombreDelImpuesto(regimen: Regimen, tipo: number): string {
  return `${NOMBRE_DEL_IMPUESTO[regimen]} ${String(Number((tipo * 100).toFixed(2))).replace('.', ',')} %`;
}

/**
 * **El impuesto incluido**, calculado igual que lo calculará Estook al emitir el ticket (`elDesglose`):
 * un justificante lleva lo mismo que llevaría el ticket.
 */
export function losImpuestosDe(
  lineas: readonly LineaDelTicket[],
  impuesto: ElImpuestoDelLocal,
): ImpuestoDelTicket[] {
  const conImporte = lineas.filter((l) => l.importeCentimos > 0);
  if (conImporte.length === 0) return [];
  // **Cada línea, su tipo** (0185, 1 · 2); la que no lo dice (de una caja o un TPV de antes), el del
  // servicio de restauración del local, como siempre. Y la letra de cada tipo, la de sus líneas.
  const letraDe = new Map(
    conImporte.flatMap((l) => (l.letra === undefined ? [] : [[l.tipo ?? impuesto.tipo, l.letra]])),
  );
  return elDesglose(
    conImporte.map((l) => ({
      nombre: l.nombre,
      cantidad: l.cantidad,
      importe: l.importeCentimos,
      regimen: impuesto.regimen,
      tipo: l.tipo ?? impuesto.tipo,
    })),
  ).lineas.map((l) => {
    const letra = letraDe.get(l.tipo);
    return {
      nombre: elNombreDelImpuesto(l.regimen, l.tipo),
      baseCentimos: l.base,
      cuotaCentimos: l.cuota,
      ...(letra === undefined ? {} : { letra }),
    };
  });
}

/**
 * **El justificante de lo cobrado sin internet**, por la impresora de la caja: lo que llevaría el
 * ticket, «NO ES UNA FACTURA», el código y su QR para recoger el ticket en el móvil. Con efectivo,
 * abre el cajón (Anexo 10.6). Reimprimir sale igual, con «COPIA».
 */
export function elJustificanteSinInternet(
  lo: LoCobradoSinInternet,
  como: {
    readonly empresa: LaEmpresaEnElPapel;
    readonly impuesto: ElImpuestoDelLocal | null;
    readonly pruebas: boolean;
    readonly abreElCajon: boolean;
    readonly copia?: boolean;
  },
): PapelCompuesto {
  // Solo lo que lleva precio: los platos de un menú van dentro de su menú, como en el ticket.
  const lineas = lo.lineas.filter((l) => l.importeCentimos > 0);
  return elJustificanteEnPapel({
    empresa: como.empresa,
    cuando: lo.cuando,
    donde: lo.camarero === null ? lo.titulo : `${lo.titulo} · ${lo.camarero}`,
    lineas,
    totalCentimos: lo.totalCentimos,
    codigo: lo.justificante,
    pruebas: como.pruebas,
    sinInternet: true,
    impuestos: como.impuesto === null ? [] : losImpuestosDe(lineas, como.impuesto),
    direccion: laDireccionDelJustificante(lo.justificante),
    abreElCajon: como.abreElCajon,
    copia: como.copia === true,
    consumido: lo.consumido,
  });
}
