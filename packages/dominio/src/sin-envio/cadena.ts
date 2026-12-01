/**
 * **Comprobar la cadena** (Orden HAC/1177/2024, art. 7.i; RD 1007/2023, art. 8.2).
 *
 * Antes de cada registro nuevo la caja mira el último: que su huella sigue saliendo igual y que su
 * hora no está más de un minuto por delante de la actual. Y de vez en cuando (al arrancar, al
 * pedirlo quien lleva la facturación) mira la cadena entera: cada huella, cada enlace con el
 * anterior, el orden de las horas y, si se pide, cada firma. **Lo que no cuadra se apunta como
 * evento y se avisa, y la facturación no se para** (aclaraciones a desarrolladores, punto 15).
 */

import { comprobarLaFirma } from './firma.ts';
import { laHuellaDeUnAlta, laHuellaDeUnaAnulacion } from './huella.ts';
import { MARGEN_DE_LA_HORA_MS, type TipoDeAnomalia } from './eventos.ts';

/** Lo que se lee de un registro guardado. */
export interface RegistroLeido {
  readonly clase: 'alta' | 'anulacion';
  readonly nif: string;
  readonly numSerie: string;
  readonly fechaExpedicion: string;
  readonly tipoFactura: string;
  readonly cuotaTotal: string;
  readonly importeTotal: string;
  readonly huella: string;
  /** Vacío en el primero. */
  readonly huellaAnterior: string;
  readonly numSerieAnterior: string;
  readonly generadoEn: string;
}

function valor(xml: string, etiqueta: string): string {
  // El primero que aparece: los del encadenamiento van después de los del propio registro.
  return new RegExp(`<sum1:${etiqueta}>([^<]*)</sum1:${etiqueta}>`).exec(xml)?.[1] ?? '';
}

function delEncadenamiento(xml: string, etiqueta: string): string {
  const bloque = /<sum1:RegistroAnterior>(.*?)<\/sum1:RegistroAnterior>/.exec(xml)?.[1] ?? '';
  return new RegExp(`<sum1:${etiqueta}>([^<]*)</sum1:${etiqueta}>`).exec(bloque)?.[1] ?? '';
}

/** La huella propia del registro: la última `Huella`, fuera del encadenamiento. */
function laHuellaPropia(xml: string): string {
  const sinEncadenamiento = xml.replace(/<sum1:Encadenamiento>.*?<\/sum1:Encadenamiento>/, '');
  return /<sum1:Huella>([^<]*)<\/sum1:Huella>/.exec(sinEncadenamiento)?.[1] ?? '';
}

/** Lee un registro de alta o anulación escrito por Estook. */
export function leerRegistro(xml: string): RegistroLeido {
  const alta = xml.startsWith('<sum1:RegistroAlta');
  return {
    clase: alta ? 'alta' : 'anulacion',
    nif: alta ? valor(xml, 'IDEmisorFactura') : valor(xml, 'IDEmisorFacturaAnulada'),
    numSerie: alta ? valor(xml, 'NumSerieFactura') : valor(xml, 'NumSerieFacturaAnulada'),
    fechaExpedicion: alta
      ? valor(xml, 'FechaExpedicionFactura')
      : valor(xml, 'FechaExpedicionFacturaAnulada'),
    tipoFactura: alta ? valor(xml, 'TipoFactura') : '',
    cuotaTotal: alta ? valor(xml, 'CuotaTotal') : '',
    importeTotal: alta ? valor(xml, 'ImporteTotal') : '',
    huella: laHuellaPropia(xml),
    huellaAnterior: delEncadenamiento(xml, 'Huella'),
    numSerieAnterior: delEncadenamiento(xml, 'NumSerieFactura'),
    generadoEn: valor(xml, 'FechaHoraHusoGenRegistro'),
  };
}

/** La huella que debería tener, calculada otra vez con sus campos. */
export async function laHuellaQueDeberiaTener(r: RegistroLeido): Promise<string> {
  return r.clase === 'alta'
    ? laHuellaDeUnAlta({
        idEmisorFactura: r.nif,
        numSerieFactura: r.numSerie,
        fechaExpedicionFactura: r.fechaExpedicion,
        tipoFactura: r.tipoFactura,
        cuotaTotal: r.cuotaTotal,
        importeTotal: r.importeTotal,
        huellaAnterior: r.huellaAnterior,
        fechaHoraHusoGenRegistro: r.generadoEn,
      })
    : laHuellaDeUnaAnulacion({
        idEmisorFacturaAnulada: r.nif,
        numSerieFacturaAnulada: r.numSerie,
        fechaExpedicionFacturaAnulada: r.fechaExpedicion,
        huellaAnterior: r.huellaAnterior,
        fechaHoraHusoGenRegistro: r.generadoEn,
      });
}

export interface AnomaliaEncontrada {
  readonly tipo: TipoDeAnomalia;
  readonly detalle: string;
  readonly registro: {
    readonly nif: string;
    readonly numSerie: string;
    readonly fechaExpedicion: string;
  };
}

const nombrar = (r: RegistroLeido): AnomaliaEncontrada['registro'] => ({
  nif: r.nif,
  numSerie: r.numSerie,
  fechaExpedicion: r.fechaExpedicion,
});

/**
 * **Antes de un registro nuevo**: el último sigue bien y su hora no va más de un minuto por
 * delante de ahora (art. 7.i.2). Nulo si se puede seguir sin apuntar nada.
 */
export async function antesDelSiguiente(
  ultimoXml: string | null,
  ahora: Date,
): Promise<AnomaliaEncontrada | null> {
  if (ultimoXml === null) return null;
  const ultimo = leerRegistro(ultimoXml);
  if ((await laHuellaQueDeberiaTener(ultimo)) !== ultimo.huella) {
    return {
      tipo: 'huella',
      detalle: 'La huella del último no sale igual',
      registro: nombrar(ultimo),
    };
  }
  if (Date.parse(ultimo.generadoEn) - ahora.getTime() > MARGEN_DE_LA_HORA_MS) {
    return {
      tipo: 'fecha_en_el_futuro',
      detalle: 'El último tiene una hora por delante de la actual',
      registro: nombrar(ultimo),
    };
  }
  return null;
}

export interface ComoVaLaCadena {
  readonly registros: number;
  readonly firmasMiradas: number;
  readonly anomalias: readonly AnomaliaEncontrada[];
}

/**
 * **La cadena entera**, en el orden en que se generó. Mira cada huella, cada enlace con el
 * anterior, que ninguna hora vaya hacia atrás y, con `conFirmas`, cada firma.
 */
export async function comprobarLaCadena(
  xmls: readonly string[],
  opciones: { readonly conFirmas: boolean },
): Promise<ComoVaLaCadena> {
  const anomalias: AnomaliaEncontrada[] = [];
  let anterior: RegistroLeido | null = null;
  let firmasMiradas = 0;
  for (const xml of xmls) {
    const r = leerRegistro(xml);
    if ((await laHuellaQueDeberiaTener(r)) !== r.huella) {
      anomalias.push({ tipo: 'huella', detalle: 'La huella no sale igual', registro: nombrar(r) });
    }
    if (anterior === null) {
      if (r.huellaAnterior !== '') {
        anomalias.push({
          tipo: 'falta_el_anterior',
          detalle: 'Dice tener un anterior que no está',
          registro: nombrar(r),
        });
      }
    } else {
      if (r.huellaAnterior !== anterior.huella || r.numSerieAnterior !== anterior.numSerie) {
        anomalias.push({
          tipo: 'huella_anterior_no_cuadra',
          detalle: `No enlaza con ${anterior.numSerie}`,
          registro: nombrar(r),
        });
      }
      if (Date.parse(r.generadoEn) < Date.parse(anterior.generadoEn)) {
        anomalias.push({
          tipo: 'fecha_antes_que_la_anterior',
          detalle: 'Su hora es anterior a la del anterior',
          registro: nombrar(r),
        });
      }
    }
    if (opciones.conFirmas) {
      firmasMiradas += 1;
      const firma = await comprobarLaFirma(xml);
      if (!firma.bien) {
        anomalias.push({
          tipo: 'firma',
          detalle: firma.motivo.slice(0, 100),
          registro: nombrar(r),
        });
      }
    }
    anterior = r;
  }
  return { registros: xmls.length, firmasMiradas, anomalias };
}
