/**
 * **El registro de facturación de «sin envío»**, en el XML de la AEAT (T6 · 3).
 *
 * Sigue el esquema oficial `SuministroInformacion.xsd` (AEAT, descargado el 30-nov-2026; la copia
 * con la que se prueba está en `esquemas-aeat/`) y el ejemplo de la especificación de firma
 * v0.1.5: `RegistroAlta` y `RegistroAnulacion`, con su encadenamiento, el sistema informático que
 * los genera y su huella. El nodo raíz lleva su espacio de nombres: es el que se firma (apartado 5)
 * y el que se guarda.
 *
 * Lo que entra es el mismo `DocumentoParaEmitir` que hoy va a Verifacti: una sola forma de
 * describir un ticket o una factura para las dos formas de facturar.
 */

import {
  CLAVE_DEL_IMPUESTO,
  fechaParaVerifacti,
  importeParaVerifacti,
  numeroEnTexto,
  tipoParaVerifacti,
  type DocumentoParaEmitir,
  type DocumentoSustituido,
  type ElDestinatario,
} from '../emitir.ts';
import type { FechaOperativa } from '../tiempo.ts';
import { laHuellaDeUnAlta, laHuellaDeUnaAnulacion } from './huella.ts';
import { escribir, grupo, texto, type Nodo } from './xml.ts';

/** El espacio de nombres de los registros de facturación (SuministroInformacion.xsd). */
export const ESPACIO_DE_LOS_REGISTROS =
  'https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd';

/** El prefijo de los ejemplos de la AEAT. */
const P = 'sum1';

/**
 * **El sistema informático que genera el registro**: Estook, con los datos de su productor (que
 * se escriben en el admin, nunca en el código, que es público) y el número de instalación de la
 * caja que firma, que no se repite nunca (aclaraciones a desarrolladores, punto 4).
 */
export interface ElSistemaInformatico {
  /** El productor: su nombre o razón social. */
  readonly nombreRazon: string;
  /** El NIF del productor. */
  readonly nif: string;
  readonly nombreSistema: string;
  /** Dos caracteres, de la declaración responsable. */
  readonly id: string;
  readonly version: string;
  readonly numeroInstalacion: string;
  /**
   * Si quien factura tiene más de una facturación en Estook (varios locales o empresas): se calcula
   * por usuario, no para todo Estook (aclaraciones, punto 4).
   */
  readonly multiplesOT: boolean;
}

/** Quien expide: la empresa, con el NIF y el nombre con que factura. */
export interface ElEmisor {
  readonly nif: string;
  readonly nombre: string;
}

/** El registro anterior de la misma cadena (Orden HAC/1177/2024, art. 7.a). */
export interface ElRegistroAnterior {
  readonly nif: string;
  readonly numSerie: string;
  /** `dd-mm-aaaa`. */
  readonly fechaExpedicion: string;
  readonly huella: string;
}

const siNo = (si: boolean): string => (si ? 'S' : 'N');

/**
 * El bloque del sistema. En «sin envío» Estook es un programa dual: puede facturar con
 * VERI*FACTU y sin envío (`TipoUsoPosibleSoloVerifactu = N`) y sirve a muchas empresas
 * (`TipoUsoPosibleMultiOT = S`).
 */
export function elSistemaEnXml(s: ElSistemaInformatico): Nodo {
  return grupo(`${P}:SistemaInformatico`, [
    texto(`${P}:NombreRazon`, s.nombreRazon),
    texto(`${P}:NIF`, s.nif),
    texto(`${P}:NombreSistemaInformatico`, s.nombreSistema),
    texto(`${P}:IdSistemaInformatico`, s.id),
    texto(`${P}:Version`, s.version),
    texto(`${P}:NumeroInstalacion`, s.numeroInstalacion),
    texto(`${P}:TipoUsoPosibleSoloVerifactu`, 'N'),
    texto(`${P}:TipoUsoPosibleMultiOT`, 'S'),
    texto(`${P}:IndicadorMultiplesOT`, siNo(s.multiplesOT)),
  ]);
}

/** «T-LUR-2027-» y 431 → «T-LUR-2027-000431», como lo ve Hacienda. */
export const laSerieYElNumero = (serie: string, numero: number): string =>
  `${serie}${numeroEnTexto(numero)}`;

function idFactura(nombre: string, nif: string, d: DocumentoSustituido): Nodo {
  return grupo(`${P}:${nombre}`, [
    texto(`${P}:IDEmisorFactura`, nif),
    texto(`${P}:NumSerieFactura`, laSerieYElNumero(d.serie, d.numero)),
    texto(`${P}:FechaExpedicionFactura`, fechaParaVerifacti(d.fechaExpedicion)),
  ]);
}

function elDestinatario(d: ElDestinatario): Nodo {
  const deFuera = d.clase === 'de_fuera' && d.id_tipo !== null && d.codigo_pais !== null;
  return grupo(`${P}:IDDestinatario`, [
    texto(`${P}:NombreRazon`, d.nombre.slice(0, 120)),
    deFuera
      ? grupo(`${P}:IDOtro`, [
          texto(`${P}:CodigoPais`, d.codigo_pais),
          texto(`${P}:IDType`, d.id_tipo),
          texto(`${P}:ID`, d.identificador.slice(0, 20)),
        ])
      : texto(`${P}:NIF`, d.identificador),
  ]);
}

function elEncadenamiento(anterior: ElRegistroAnterior | null): Nodo {
  return grupo(`${P}:Encadenamiento`, [
    anterior === null
      ? texto(`${P}:PrimerRegistro`, 'S')
      : grupo(`${P}:RegistroAnterior`, [
          texto(`${P}:IDEmisorFactura`, anterior.nif),
          texto(`${P}:NumSerieFactura`, anterior.numSerie),
          texto(`${P}:FechaExpedicionFactura`, anterior.fechaExpedicion),
          texto(`${P}:Huella`, anterior.huella),
        ]),
  ]);
}

/** Lo que hace falta para un registro de alta. */
export interface AltaParaFirmar {
  readonly emisor: ElEmisor;
  readonly documento: DocumentoParaEmitir;
  /** El día en que se expide: el de la firma. */
  readonly fechaExpedicion: FechaOperativa;
  readonly anterior: ElRegistroAnterior | null;
  readonly sistema: ElSistemaInformatico;
  /** `aaaa-mm-ddThh:mm:ss+hh:mm`, con el huso del local (Orden, art. 7.e y 7.g). */
  readonly generadoEn: string;
}

/** El registro de alta ya escrito, sin firmar, con su huella. */
export interface RegistroEscrito {
  readonly xml: string;
  readonly huella: string;
  readonly numSerie: string;
  /** `dd-mm-aaaa`. */
  readonly fechaExpedicion: string;
}

/**
 * **El registro de alta** de un ticket o una factura, en el orden del esquema
 * (`RegistroFacturacionAltaType`). La fecha de la operación solo va si es otra que la de
 * expedición, como con VERI*FACTU. La cuota total es la suma de las del desglose.
 */
export async function elRegistroDeAlta(a: AltaParaFirmar): Promise<RegistroEscrito> {
  const d = a.documento;
  const numSerie = laSerieYElNumero(d.serie, d.numero);
  const fechaExpedicion = fechaParaVerifacti(a.fechaExpedicion);
  const cuotaTotal = importeParaVerifacti(d.desglose.cuota);
  const importeTotal = importeParaVerifacti(d.desglose.total);
  const huella = await laHuellaDeUnAlta({
    idEmisorFactura: a.emisor.nif,
    numSerieFactura: numSerie,
    fechaExpedicionFactura: fechaExpedicion,
    tipoFactura: d.tipo,
    cuotaTotal,
    importeTotal,
    huellaAnterior: a.anterior?.huella ?? '',
    fechaHoraHusoGenRegistro: a.generadoEn,
  });
  const descripcion = d.descripcion.trim() === '' ? 'Venta' : d.descripcion.trim().slice(0, 500);
  const raiz = grupo(
    `${P}:RegistroAlta`,
    [
      texto(`${P}:IDVersion`, '1.0'),
      grupo(`${P}:IDFactura`, [
        texto(`${P}:IDEmisorFactura`, a.emisor.nif),
        texto(`${P}:NumSerieFactura`, numSerie),
        texto(`${P}:FechaExpedicionFactura`, fechaExpedicion),
      ]),
      texto(`${P}:NombreRazonEmisor`, a.emisor.nombre.slice(0, 120)),
      texto(`${P}:TipoFactura`, d.tipo),
      d.rectifica === undefined ? null : texto(`${P}:TipoRectificativa`, d.rectifica.tipo),
      d.rectifica === undefined
        ? null
        : grupo(
            `${P}:FacturasRectificadas`,
            d.rectifica.facturas.map((f) => idFactura('IDFacturaRectificada', a.emisor.nif, f)),
          ),
      d.sustituidas === undefined || d.sustituidas.length === 0
        ? null
        : grupo(
            `${P}:FacturasSustituidas`,
            d.sustituidas.map((f) => idFactura('IDFacturaSustituida', a.emisor.nif, f)),
          ),
      d.rectifica?.tipo === 'S' && d.rectifica.importe !== undefined
        ? grupo(`${P}:ImporteRectificacion`, [
            texto(`${P}:BaseRectificada`, importeParaVerifacti(d.rectifica.importe.base)),
            texto(`${P}:CuotaRectificada`, importeParaVerifacti(d.rectifica.importe.cuota)),
          ])
        : null,
      d.fechaOperacion === a.fechaExpedicion
        ? null
        : texto(`${P}:FechaOperacion`, fechaParaVerifacti(d.fechaOperacion)),
      texto(`${P}:DescripcionOperacion`, descripcion),
      d.destinatario !== undefined && d.destinatario !== null
        ? grupo(`${P}:Destinatarios`, [elDestinatario(d.destinatario)])
        : null,
      grupo(
        `${P}:Desglose`,
        d.desglose.lineas.map((l) =>
          grupo(`${P}:DetalleDesglose`, [
            l.regimen === 'iva' ? null : texto(`${P}:Impuesto`, CLAVE_DEL_IMPUESTO[l.regimen]),
            texto(`${P}:ClaveRegimen`, '01'),
            texto(`${P}:CalificacionOperacion`, 'S1'),
            texto(`${P}:TipoImpositivo`, tipoParaVerifacti(l.tipo)),
            texto(`${P}:BaseImponibleOimporteNoSujeto`, importeParaVerifacti(l.base)),
            texto(`${P}:CuotaRepercutida`, importeParaVerifacti(l.cuota)),
          ]),
        ),
      ),
      texto(`${P}:CuotaTotal`, cuotaTotal),
      texto(`${P}:ImporteTotal`, importeTotal),
      elEncadenamiento(a.anterior),
      elSistemaEnXml(a.sistema),
      texto(`${P}:FechaHoraHusoGenRegistro`, a.generadoEn),
      texto(`${P}:TipoHuella`, '01'),
      texto(`${P}:Huella`, huella),
    ],
    [[`xmlns:${P}`, ESPACIO_DE_LOS_REGISTROS]],
  );
  return { xml: escribir(raiz), huella, numSerie, fechaExpedicion };
}

/** Lo que hace falta para anular un registro (`RegistroFacturacionAnulacionType`). */
export interface AnulacionParaFirmar {
  readonly emisor: ElEmisor;
  /** La factura que se anula, como se registró. */
  readonly numSerie: string;
  /** `dd-mm-aaaa`. */
  readonly fechaExpedicion: string;
  readonly anterior: ElRegistroAnterior | null;
  readonly sistema: ElSistemaInformatico;
  readonly generadoEn: string;
}

export async function elRegistroDeAnulacion(a: AnulacionParaFirmar): Promise<RegistroEscrito> {
  const huella = await laHuellaDeUnaAnulacion({
    idEmisorFacturaAnulada: a.emisor.nif,
    numSerieFacturaAnulada: a.numSerie,
    fechaExpedicionFacturaAnulada: a.fechaExpedicion,
    huellaAnterior: a.anterior?.huella ?? '',
    fechaHoraHusoGenRegistro: a.generadoEn,
  });
  const raiz = grupo(
    `${P}:RegistroAnulacion`,
    [
      texto(`${P}:IDVersion`, '1.0'),
      grupo(`${P}:IDFactura`, [
        texto(`${P}:IDEmisorFacturaAnulada`, a.emisor.nif),
        texto(`${P}:NumSerieFacturaAnulada`, a.numSerie),
        texto(`${P}:FechaExpedicionFacturaAnulada`, a.fechaExpedicion),
      ]),
      elEncadenamiento(a.anterior),
      elSistemaEnXml(a.sistema),
      texto(`${P}:FechaHoraHusoGenRegistro`, a.generadoEn),
      texto(`${P}:TipoHuella`, '01'),
      texto(`${P}:Huella`, huella),
    ],
    [[`xmlns:${P}`, ESPACIO_DE_LOS_REGISTROS]],
  );
  return { xml: escribir(raiz), huella, numSerie: a.numSerie, fechaExpedicion: a.fechaExpedicion };
}

/**
 * **La fecha y la hora con su huso**, como las quiere la AEAT (`2027-01-14T21:37:05+01:00`), en la
 * zona del local. Se calcula con `Intl`, que está en la caja, en Android y en el servidor.
 */
export function fechaHoraConHuso(instante: Date, zonaHoraria: string): string {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: zonaHoraria,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante);
  const de = (tipo: string): string => partes.find((p) => p.type === tipo)?.value ?? '00';
  const local = Date.UTC(
    Number(de('year')),
    Number(de('month')) - 1,
    Number(de('day')),
    Number(de('hour')),
    Number(de('minute')),
    Number(de('second')),
  );
  // Los dos van en segundos enteros: la diferencia es un número exacto de minutos.
  const minutos = Math.trunc((local - Math.floor(instante.getTime() / 1000) * 1000) / 60000);
  const signo = minutos < 0 ? '-' : '+';
  const abs = Math.abs(minutos);
  const huso = `${signo}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  return `${de('year')}-${de('month')}-${de('day')}T${de('hour')}:${de('minute')}:${de('second')}${huso}`;
}
