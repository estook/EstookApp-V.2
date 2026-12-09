import { elNombreDelImpuesto, type ElImpuestoDelLocal } from '../cobro-sin-internet.ts';
import {
  elDesglose,
  elNumeroEntero,
  porQueNoSeEmite,
  type DocumentoParaEmitir,
  type LineaVendida,
} from '../emitir.ts';
import {
  elTicketEnPapel,
  type LaEmpresaEnElPapel,
  type LineaDelTicket,
  type PapelCompuesto,
} from '../impresion.ts';
import type { FechaOperativa } from '../tiempo.ts';

/**
 * **El ticket de verdad sin internet, en «sin envío»** (T6 · 3, decisión 0159).
 *
 * Con VERI*FACTU, sin internet sale un justificante: el registro lo genera Verifacti al volver
 * (0157). **En «sin envío» el sistema de facturación es la propia caja**, que tiene el certificado y
 * su cadena, así que puede hacer lo que pide la ley en el momento: el registro «de forma simultánea o
 * inmediatamente anterior a la expedición de cada factura» (RD 1007/2023, art. 9) y la factura «en el
 * momento de realizarse la operación» (RD 1619/2012, art. 11.1). El cliente se lleva su ticket con su
 * QR, y Estook lo recibe al volver internet, ya firmado.
 *
 * Lo numera la caja, **en una serie suya**: la del ticket del local con «-C» (de caja) delante del
 * año, «T-LUR-C-2027-000012». Estook nunca numera en ella, así que no se pisan aunque Estook siga
 * numerando en la de siempre mientras tanto (art. 6.1.a del Reglamento de facturación: series
 * distintas cuando hay razones que lo justifican). Es todo cálculo, igual en Windows y en Android.
 */

/** «T-LUR» y «2027-12-31» → «T-LUR-C-2027-». */
export function laSerieSinInternet(prefijo: string, fecha: FechaOperativa): string {
  return `${prefijo}-C-${fecha.slice(0, 4)}-`;
}

/** Si una serie es de las de la caja sin internet: «T-LUR-C-2027-». */
export function esSerieSinInternet(serie: string): boolean {
  return /-C-\d{4}-$/.test(serie);
}

export interface ElTicketDeLaCaja {
  /** Lo que se firma: el mismo documento que haría Estook con ese cobro. */
  readonly documento: DocumentoParaEmitir;
  /** Las líneas como las guarda Estook, con su impuesto. */
  readonly lineas: readonly LineaVendida[];
}

/**
 * **El ticket de un cobro sin internet**: las líneas con precio, el impuesto del local en todas
 * (como hace Estook al cobrar) y el desglose. Nulo si no se puede emitir tal cual (sin líneas, más
 * de 3.000 €, o el desglose no cuadra al céntimo con lo cobrado): entonces sale el justificante,
 * como hasta ahora, y Estook hace el ticket al volver.
 */
export function elTicketDeLaCaja(a: {
  readonly lineas: readonly LineaDelTicket[];
  readonly totalCentimos: number;
  readonly impuesto: ElImpuestoDelLocal;
  readonly serie: string;
  readonly numero: number;
  readonly fecha: FechaOperativa;
}): ElTicketDeLaCaja | null {
  const lineas: LineaVendida[] = a.lineas
    // Los platos de un menú sin suplemento no cobran: van dentro de su menú, como en Estook.
    .filter((l) => l.importeCentimos > 0)
    .map((l) => ({
      nombre: l.nombre,
      cantidad: l.cantidad,
      importe: l.importeCentimos,
      regimen: a.impuesto.regimen,
      tipo: a.impuesto.tipo,
      // Con descuento (0173), el precio de carta, para el papel: como guarda Estook las suyas.
      ...(l.sinDescuentoCentimos === undefined ? {} : { sinDescuento: l.sinDescuentoCentimos }),
    }));
  if (porQueNoSeEmite('F2', lineas, a.impuesto.regimen) !== null) return null;
  const desglose = elDesglose(lineas);
  if (desglose.total !== a.totalCentimos) return null;
  return {
    documento: {
      tipo: 'F2',
      serie: a.serie,
      numero: a.numero,
      fechaOperacion: a.fecha,
      descripcion: 'Servicio de restauración',
      desglose,
    },
    lineas,
  };
}

/**
 * **El papel del ticket que firmó la caja sin internet**: el mismo ticket que saca Estook (con el QR
 * de cotejo y sin «VERI*FACTU»), con lo que la caja sabe del local. Reimprimir sale igual, con
 * «COPIA».
 */
export function elTicketDeLaCajaEnPapel(t: {
  readonly empresa: LaEmpresaEnElPapel;
  readonly ticket: ElTicketDeLaCaja;
  /** «29/11/2026 21:14». */
  readonly cuando: string;
  readonly donde: string | null;
  readonly qr: string;
  readonly pruebas: boolean;
  readonly copia: boolean;
  /** Cobrado con efectivo en la propia caja: abre el cajón, como el justificante (Anexo 10.6). */
  readonly abreElCajon?: boolean;
}): PapelCompuesto {
  const d = t.ticket.documento;
  const papel = elTicketEnPapel({
    empresa: t.empresa,
    numero: elNumeroEntero(d.serie, d.numero),
    cuando: t.cuando,
    donde: t.donde,
    lineas: t.ticket.lineas.map((l) => ({
      cantidad: l.cantidad,
      nombre: l.nombre,
      importeCentimos: l.importe,
      ...(l.sinDescuento === undefined ? {} : { sinDescuentoCentimos: l.sinDescuento }),
    })),
    impuestos: d.desglose.lineas.map((l) => ({
      nombre: elNombreDelImpuesto(l.regimen, l.tipo),
      baseCentimos: l.base,
      cuotaCentimos: l.cuota,
    })),
    totalCentimos: d.desglose.total,
    qr: t.qr,
    sinEnvio: true,
    pruebas: t.pruebas,
    copia: t.copia,
  });
  return t.abreElCajon === true
    ? { ...papel, piezas: [{ tipo: 'cajon' }, ...papel.piezas] }
    : papel;
}
