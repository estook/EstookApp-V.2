/**
 * **El registro de eventos de «sin envío»** (RD 1007/2023, art. 8.3; Orden HAC/1177/2024, art. 9).
 *
 * Un programa que puede facturar sin envío tiene que apuntar lo que pasa en él: cuándo empieza y
 * acaba a funcionar así, las anomalías que detecta, las exportaciones y, **al menos cada 6 horas de
 * funcionamiento y antes de apagarse, un resumen** (art. 9.2). Cada evento va encadenado al
 * anterior y firmado, como los tickets (art. 9.3). El formato es el del esquema oficial
 * `EventosSIF.xsd` (AEAT, descargado el 30-nov-2026); los tipos, sus enumeraciones.
 */

import { laHuellaDeUnEvento } from './huella.ts';
import type { ElSistemaInformatico } from './registro.ts';
import { escribir, grupo, texto, type Nodo } from './xml.ts';

/** El espacio de nombres de los eventos (EventosSIF.xsd). */
export const ESPACIO_DE_LOS_EVENTOS =
  'https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/EventosSIF.xsd';

const P = 'sf';

/** Los tipos de evento de la AEAT (`TipoEventoType`). */
export const TIPOS_DE_EVENTO = {
  empieza_sin_envio: '01',
  acaba_sin_envio: '02',
  busca_anomalias_en_registros: '03',
  anomalia_en_registros: '04',
  busca_anomalias_en_eventos: '05',
  anomalia_en_eventos: '06',
  restaura_copia: '07',
  exporta_registros: '08',
  exporta_eventos: '09',
  resumen: '10',
  otro: '90',
} as const;

export type TipoDeEvento = keyof typeof TIPOS_DE_EVENTO;
export type CodigoDeEvento = (typeof TIPOS_DE_EVENTO)[TipoDeEvento];

/** Cómo lo ve quien lleva la facturación (apartado 6 de la maqueta). */
export const NOMBRE_DEL_EVENTO: Readonly<Record<TipoDeEvento, string>> = {
  empieza_sin_envio: 'Empieza «Sin envío»',
  acaba_sin_envio: 'Acaba «Sin envío»',
  busca_anomalias_en_registros: 'Comprobación de los tickets',
  anomalia_en_registros: 'Algo raro en los tickets',
  busca_anomalias_en_eventos: 'Comprobación de los eventos',
  anomalia_en_eventos: 'Algo raro en los eventos',
  restaura_copia: 'Copia restaurada',
  exporta_registros: 'Tickets descargados',
  exporta_eventos: 'Eventos descargados',
  resumen: 'Resumen de 6 horas',
  otro: 'Otro evento',
};

/** Los tipos de anomalía de la AEAT (`TipoAnomaliaType`) que detecta Estook. */
export const TIPOS_DE_ANOMALIA = {
  huella: '01',
  firma: '02',
  falta_el_anterior: '04',
  huella_anterior_no_cuadra: '08',
  fecha_antes_que_la_anterior: '11',
  fecha_en_el_futuro: '13',
  otra: '90',
} as const;

export type TipoDeAnomalia = keyof typeof TIPOS_DE_ANOMALIA;

/** Un registro de facturación como lo nombra un evento (`IDFacturaExpedidaHuellaType`). */
export interface RegistroNombrado {
  readonly nif: string;
  readonly numSerie: string;
  /** `dd-mm-aaaa`. */
  readonly fechaExpedicion: string;
  readonly huella: string;
}

/** Lo que dice cada evento por su cuenta (`DatosPropiosEventoType`). */
export type DatosDelEvento =
  | { readonly que: 'ninguno' }
  | {
      readonly que: 'resumen';
      readonly cuantosPorTipo: readonly {
        readonly tipo: CodigoDeEvento;
        readonly cuantos: number;
      }[];
      readonly primero: RegistroNombrado | null;
      readonly ultimo: RegistroNombrado | null;
      readonly altas: number;
      /** Como en el registro: «1234.56». */
      readonly sumaCuotas: string;
      readonly sumaImportes: string;
      readonly anulaciones: number;
    }
  | {
      readonly que: 'busqueda_en_registros';
      readonly huellas: number;
      readonly firmas: number;
      readonly cadena: number;
      readonly fechas: number;
    }
  | {
      readonly que: 'anomalia_en_registros';
      readonly tipo: TipoDeAnomalia;
      readonly detalle: string;
      readonly registro: {
        readonly nif: string;
        readonly numSerie: string;
        readonly fechaExpedicion: string;
      } | null;
    }
  | {
      readonly que: 'exportacion';
      readonly desde: string;
      readonly hasta: string;
      readonly primero: RegistroNombrado;
      readonly ultimo: RegistroNombrado;
      readonly altas: number;
      readonly sumaCuotas: string;
      readonly sumaImportes: string;
      readonly anulaciones: number;
    };

/** El evento anterior de la misma cadena. */
export interface ElEventoAnterior {
  readonly tipo: CodigoDeEvento;
  readonly generadoEn: string;
  readonly huella: string;
}

export interface EventoParaFirmar {
  readonly sistema: ElSistemaInformatico;
  /** Quien factura. */
  readonly obligado: { readonly nif: string; readonly nombre: string };
  readonly tipo: TipoDeEvento;
  readonly datos: DatosDelEvento;
  /** Hasta 100 caracteres (`OtrosDatosEvento`). */
  readonly otros?: string | undefined;
  readonly anterior: ElEventoAnterior | null;
  /** `aaaa-mm-ddThh:mm:ss+hh:mm`. */
  readonly generadoEn: string;
}

function registroNombrado(nombre: string, r: RegistroNombrado): Nodo {
  return grupo(`${P}:${nombre}`, [
    texto(`${P}:IDEmisorFactura`, r.nif),
    texto(`${P}:NumSerieFactura`, r.numSerie),
    texto(`${P}:FechaExpedicionFactura`, r.fechaExpedicion),
    texto(`${P}:Huella`, r.huella),
  ]);
}

const siNo = (n: number): string => (n > 0 ? 'S' : 'N');

function losDatos(d: DatosDelEvento): Nodo | null {
  switch (d.que) {
    case 'ninguno':
      return null;
    case 'resumen':
      return grupo(`${P}:DatosPropiosEvento`, [
        grupo(`${P}:ResumenEventos`, [
          ...(d.cuantosPorTipo.length === 0
            ? [{ tipo: TIPOS_DE_EVENTO.resumen, cuantos: 0 }]
            : d.cuantosPorTipo
          )
            .slice(0, 20)
            .map((t) =>
              grupo(`${P}:TipoEvento`, [
                texto(`${P}:TipoEvento`, t.tipo),
                texto(`${P}:NumeroDeEventos`, String(Math.min(t.cuantos, 9999))),
              ]),
            ),
          d.primero === null
            ? null
            : registroNombrado('RegistroFacturacionInicialPeriodo', d.primero),
          d.ultimo === null ? null : registroNombrado('RegistroFacturacionFinalPeriodo', d.ultimo),
          texto(`${P}:NumeroDeRegistrosFacturacionAltaGenerados`, String(d.altas)),
          texto(`${P}:SumaCuotaTotalAlta`, d.sumaCuotas),
          texto(`${P}:SumaImporteTotalAlta`, d.sumaImportes),
          texto(`${P}:NumeroDeRegistrosFacturacionAnulacionGenerados`, String(d.anulaciones)),
        ]),
      ]);
    case 'busqueda_en_registros':
      return grupo(`${P}:DatosPropiosEvento`, [
        grupo(`${P}:LanzamientoProcesoDeteccionAnomaliasRegFacturacion`, [
          texto(`${P}:RealizadoProcesoSobreIntegridadHuellasRegFacturacion`, siNo(d.huellas)),
          d.huellas > 0
            ? texto(
                `${P}:NumeroDeRegistrosFacturacionProcesadosSobreIntegridadHuellas`,
                String(d.huellas),
              )
            : null,
          texto(`${P}:RealizadoProcesoSobreIntegridadFirmasRegFacturacion`, siNo(d.firmas)),
          d.firmas > 0
            ? texto(
                `${P}:NumeroDeRegistrosFacturacionProcesadosSobreIntegridadFirmas`,
                String(d.firmas),
              )
            : null,
          texto(`${P}:RealizadoProcesoSobreTrazabilidadCadenaRegFacturacion`, siNo(d.cadena)),
          d.cadena > 0
            ? texto(
                `${P}:NumeroDeRegistrosFacturacionProcesadosSobreTrazabilidadCadena`,
                String(d.cadena),
              )
            : null,
          texto(`${P}:RealizadoProcesoSobreTrazabilidadFechasRegFacturacion`, siNo(d.fechas)),
          d.fechas > 0
            ? texto(
                `${P}:NumeroDeRegistrosFacturacionProcesadosSobreTrazabilidadFechas`,
                String(d.fechas),
              )
            : null,
        ]),
      ]);
    case 'anomalia_en_registros':
      return grupo(`${P}:DatosPropiosEvento`, [
        grupo(`${P}:DeteccionAnomaliasRegFacturacion`, [
          texto(`${P}:TipoAnomalia`, TIPOS_DE_ANOMALIA[d.tipo]),
          d.detalle === '' ? null : texto(`${P}:OtrosDatosAnomalia`, d.detalle.slice(0, 100)),
          d.registro === null
            ? null
            : grupo(`${P}:RegistroFacturacionAnomalo`, [
                texto(`${P}:IDEmisorFactura`, d.registro.nif),
                texto(`${P}:NumSerieFactura`, d.registro.numSerie),
                texto(`${P}:FechaExpedicionFactura`, d.registro.fechaExpedicion),
              ]),
        ]),
      ]);
    case 'exportacion':
      return grupo(`${P}:DatosPropiosEvento`, [
        grupo(`${P}:ExportacionRegFacturacionPeriodo`, [
          texto(`${P}:FechaHoraHusoInicioPeriodoExport`, d.desde),
          texto(`${P}:FechaHoraHusoFinPeriodoExport`, d.hasta),
          registroNombrado('RegistroFacturacionInicialPeriodo', d.primero),
          registroNombrado('RegistroFacturacionFinalPeriodo', d.ultimo),
          texto(`${P}:NumeroDeRegistrosFacturacionAltaExportados`, String(d.altas)),
          texto(`${P}:SumaCuotaTotalAlta`, d.sumaCuotas),
          texto(`${P}:SumaImporteTotalAlta`, d.sumaImportes),
          texto(`${P}:NumeroDeRegistrosFacturacionAnulacionExportados`, String(d.anulaciones)),
          texto(`${P}:RegistrosFacturacionExportadosDejanDeConservarse`, 'N'),
        ]),
      ]);
  }
}

/** El evento ya escrito, sin firmar, con su huella. */
export interface EventoEscrito {
  readonly xml: string;
  readonly huella: string;
  readonly codigo: CodigoDeEvento;
}

/**
 * **Un evento** en el orden de `EventoType`. La huella usa los campos del apartado 3.c del
 * documento de la huella: el NIF del productor, su `ID` (vacío: tiene NIF), el sistema, la versión,
 * la instalación, el NIF de quien factura, el tipo, la huella anterior y la hora.
 */
export async function elRegistroDeEvento(e: EventoParaFirmar): Promise<EventoEscrito> {
  const codigo = TIPOS_DE_EVENTO[e.tipo];
  const huella = await laHuellaDeUnEvento({
    nifProductor: e.sistema.nif,
    idOtroProductor: '',
    idSistemaInformatico: e.sistema.id,
    version: e.sistema.version,
    numeroInstalacion: e.sistema.numeroInstalacion,
    nifObligado: e.obligado.nif,
    tipoEvento: codigo,
    huellaEventoAnterior: e.anterior?.huella ?? '',
    fechaHoraHusoGenEvento: e.generadoEn,
  });
  const raiz = grupo(
    `${P}:RegistroEvento`,
    [
      texto(`${P}:IDVersion`, '1.0'),
      grupo(`${P}:Evento`, [
        grupo(`${P}:SistemaInformatico`, [
          texto(`${P}:NombreRazon`, e.sistema.nombreRazon),
          texto(`${P}:NIF`, e.sistema.nif),
          texto(`${P}:NombreSistemaInformatico`, e.sistema.nombreSistema),
          texto(`${P}:IdSistemaInformatico`, e.sistema.id),
          texto(`${P}:Version`, e.sistema.version),
          texto(`${P}:NumeroInstalacion`, e.sistema.numeroInstalacion),
          texto(`${P}:TipoUsoPosibleSoloVerifactu`, 'N'),
          texto(`${P}:TipoUsoPosibleMultiOT`, 'S'),
          texto(`${P}:IndicadorMultiplesOT`, e.sistema.multiplesOT ? 'S' : 'N'),
        ]),
        grupo(`${P}:ObligadoEmision`, [
          texto(`${P}:NombreRazon`, e.obligado.nombre.slice(0, 120)),
          texto(`${P}:NIF`, e.obligado.nif),
        ]),
        texto(`${P}:FechaHoraHusoGenEvento`, e.generadoEn),
        texto(`${P}:TipoEvento`, codigo),
        losDatos(e.datos),
        e.otros === undefined || e.otros === ''
          ? null
          : texto(`${P}:OtrosDatosEvento`, e.otros.slice(0, 100)),
        grupo(`${P}:Encadenamiento`, [
          e.anterior === null
            ? texto(`${P}:PrimerEvento`, 'S')
            : grupo(`${P}:EventoAnterior`, [
                texto(`${P}:TipoEvento`, e.anterior.tipo),
                texto(`${P}:FechaHoraHusoGenEvento`, e.anterior.generadoEn),
                texto(`${P}:HuellaEvento`, e.anterior.huella),
              ]),
        ]),
        texto(`${P}:TipoHuella`, '01'),
        texto(`${P}:HuellaEvento`, huella),
      ]),
    ],
    [[`xmlns:${P}`, ESPACIO_DE_LOS_EVENTOS]],
  );
  return { xml: escribir(raiz), huella, codigo };
}

// ── Cuándo toca cada cosa ─────────────────────────────────────────────────────────

/** Seis horas de funcionamiento (art. 9.2). */
export const CADA_CUANTO_EL_RESUMEN_MS = 6 * 60 * 60 * 1000;

/** Un minuto de margen con la hora oficial (art. 7.f). */
export const MARGEN_DE_LA_HORA_MS = 60 * 1000;

/**
 * **Si toca el resumen**: han pasado 6 horas desde el último o desde que la caja arrancó, lo que
 * sea más tarde. Al apagarse se hace siempre uno, así que al arrancar se cuenta desde cero.
 */
export function tocaElResumen(datos: {
  readonly ultimoResumen: Date | null;
  readonly arrancoEn: Date;
  readonly ahora: Date;
}): boolean {
  const desde = Math.max(datos.ultimoResumen?.getTime() ?? 0, datos.arrancoEn.getTime());
  return datos.ahora.getTime() - desde >= CADA_CUANTO_EL_RESUMEN_MS;
}

/**
 * **La hora que vale** (art. 7.e y 7.f): la del ordenador si no se aparta más de un minuto de la
 * de Estook; si se aparta, la de Estook corregida con lo que tardó en llegar, y un aviso para el
 * registro de eventos. Sin la de Estook (sin internet), la del ordenador.
 */
export function laHoraQueVale(datos: {
  readonly delOrdenador: Date;
  /** Lo que el ordenador cree que es ahora, menos lo que dijo Estook la última vez. */
  readonly desfaseConEstookMs: number | null;
}): { readonly ahora: Date; readonly desviadaMs: number | null } {
  const desfase = datos.desfaseConEstookMs;
  if (desfase === null || Math.abs(desfase) <= MARGEN_DE_LA_HORA_MS) {
    return { ahora: datos.delOrdenador, desviadaMs: null };
  }
  return { ahora: new Date(datos.delOrdenador.getTime() - desfase), desviadaMs: desfase };
}

/** «La hora del ordenador iba 2 minutos adelantada», para el evento y la pantalla. */
export function laHoraDesviadaEnTexto(desviadaMs: number): string {
  const minutos = Math.max(1, Math.trunc(Math.abs(desviadaMs) / 60000 + 0.5));
  const cuanto = minutos === 1 ? '1 minuto' : `${String(minutos)} minutos`;
  return `La hora del ordenador iba ${cuanto} ${desviadaMs > 0 ? 'adelantada' : 'atrasada'}`;
}
