import { elIdiomaPorElNombre, type HuellaDeLaImpresora } from '@estook/dominio';
import type { ImpresoraEncontrada } from '@estook/impresion';
import type { ColaDeWindows, PuertoSerie, PuertoUsb } from './el-ayudante.ts';

/**
 * **Lo que se encuentra en Windows** (la caja 1.10.0, decisión 0179): además de la red, las colas de
 * impresión, las USB sin controlador, los puertos serie (y Bluetooth) y los cajones OPOS. Puro, para
 * probarlo sin Windows: el ayudante dice lo que hay y aquí se decide qué es cada cosa.
 */

/** Las colas que no son impresoras: PDF, XPS, fax, OneNote, enviar a… */
const NO_ES_UNA_IMPRESORA =
  /pdf|xps|onenote|fax|send to|enviar a|anydesk|teamviewer|microsoft print/i;
const PUERTOS_QUE_NO_SON = /^(portprompt:|nul:|file:|shrfax:|xpsport:)/i;
/** Lo que dice que es de tickets (si no, es de oficina y va por su controlador). */
const ES_DE_TICKETS =
  /pos|receipt|ticket|tm-|tsp|srp-|xp-|thermal|t[ée]rmica|80 ?mm|58 ?mm|generic \/ text|star|epson|bixolon|citizen|xprinter|sewoo|posiflex|sam4s|custom/i;

/** Los fabricantes de USB que se ven en hostelería, por su número: para llamarla por su marca. */
const FABRICANTES: Readonly<Record<string, string>> = {
  '04b8': 'Epson',
  '0519': 'Star',
  '1504': 'Bixolon',
  '1d90': 'Citizen',
  '0dd4': 'Custom',
  '0d3a': 'Posiflex',
  '0525': 'Sewoo',
  '1fc9': 'china',
  '0416': 'china',
  '0483': 'china',
  '0fe6': 'china',
  '28e9': 'china',
  '6868': 'china',
  '1659': 'china',
};

function porSuMarca(vid: string): string {
  const marca = FABRICANTES[vid];
  if (marca === undefined) return 'Impresora USB';
  return marca === 'china' ? 'Impresora USB genérica' : `Impresora USB ${marca}`;
}

type Suya = {
  readonly id: string;
  readonly direccion: string;
  readonly camino?: string;
  readonly como?: { readonly huella: HuellaDeLaImpresora };
};

/** Si ya está dada de alta: por su camino y su dirección, o por su huella. */
export function laQueYaEsta(
  suyas: readonly Suya[],
  camino: string,
  direccion: string,
  huella: HuellaDeLaImpresora,
): string | null {
  for (const s of suyas) {
    if ((s.camino ?? 'red') === camino && s.direccion === direccion) return s.id;
    const suya = s.como?.huella;
    if (suya === undefined) continue;
    if (huella.mac !== undefined && suya.mac === huella.mac) return s.id;
    if (
      huella.usb !== undefined &&
      suya.usb !== undefined &&
      huella.usb.vid === suya.usb.vid &&
      huella.usb.pid === suya.usb.pid &&
      huella.usb.serie !== null &&
      huella.usb.serie === suya.usb.serie
    ) {
      return s.id;
    }
  }
  return null;
}

export function loQueHayEnWindows(
  colas: readonly ColaDeWindows[],
  puertosUsb: readonly PuertoUsb[],
  puertosSerie: readonly PuertoSerie[],
  cajonesOpos: readonly string[],
  suyas: readonly Suya[],
): ImpresoraEncontrada[] {
  const encontradas: ImpresoraEncontrada[] = [];
  for (const cola of colas) {
    if (NO_ES_UNA_IMPRESORA.test(`${cola.nombre} ${cola.controlador}`)) continue;
    if (PUERTOS_QUE_NO_SON.test(cola.puerto)) continue;
    const usb = puertosUsb.find((p) => p.puerto === cola.puerto);
    const huella: HuellaDeLaImpresora =
      usb === undefined ? {} : { usb: { vid: usb.vid, pid: usb.pid, serie: usb.serie } };
    const nombre = `${cola.nombre} ${cola.controlador}`;
    const deTickets = ES_DE_TICKETS.test(nombre);
    const supuesto = elIdiomaPorElNombre(nombre);
    const camino = /^USB\d{3}$/i.test(cola.puerto) ? 'usb' : 'windows';
    encontradas.push({
      direccion: cola.nombre,
      modelo: cola.nombre,
      camino,
      clase: 'impresora',
      idioma: deTickets ? supuesto.idioma : 'controlador',
      conocida: deTickets ? supuesto.conocida : true,
      impacto: supuesto.impacto,
      huella,
      yaDadaDeAlta: laQueYaEsta(suyas, camino, cola.nombre, huella),
    });
  }
  // Las USB que Windows ve, enchufadas y sin cola: «sin controlador».
  for (const p of puertosUsb) {
    if (!p.conectado || colas.some((c) => c.puerto === p.puerto)) continue;
    const huella: HuellaDeLaImpresora = { usb: { vid: p.vid, pid: p.pid, serie: p.serie } };
    const marca = FABRICANTES[p.vid];
    encontradas.push({
      direccion: p.puerto,
      modelo: porSuMarca(p.vid),
      camino: 'usb',
      clase: 'impresora',
      idioma: marca === 'Star' ? 'star_linea' : 'escpos',
      conocida: marca !== undefined && marca !== 'china',
      impacto: false,
      sinControlador: true,
      huella,
      yaDadaDeAlta: laQueYaEsta(suyas, 'usb', p.puerto, huella),
    });
  }
  for (const p of puertosSerie) {
    const esCajon = /drawer|caj[oó]n|cash/i.test(p.nombre);
    const bluetooth = /bluetooth/i.test(p.nombre);
    encontradas.push({
      direccion: p.puerto,
      modelo: bluetooth
        ? `Bluetooth (${p.puerto})`
        : esCajon
          ? `Cajón (${p.puerto})`
          : `Puerto serie (${p.puerto})`,
      camino: 'serie',
      clase: esCajon ? 'cajon' : 'impresora',
      idioma: 'escpos',
      conocida: false,
      impacto: false,
      huella: {},
      yaDadaDeAlta: laQueYaEsta(suyas, 'serie', p.puerto, {}),
    });
  }
  for (const nombre of cajonesOpos) {
    encontradas.push({
      direccion: nombre,
      modelo: `Cajón del TPV (${nombre})`,
      camino: 'opos',
      clase: 'cajon',
      idioma: 'escpos',
      conocida: true,
      impacto: false,
      huella: {},
      yaDadaDeAlta: laQueYaEsta(suyas, 'opos', nombre, {}),
    });
  }
  return encontradas;
}
