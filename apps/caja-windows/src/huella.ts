import { execFile } from 'node:child_process';
import { laMacLimpia, type HuellaDeLaImpresora } from '@estook/dominio';
import type { ColaDeWindows, PuertoUsb } from './el-ayudante.ts';

/**
 * **La huella de cada impresora** (la caja 1.10.0, decisión 0179): lo que la reconoce aunque cambie
 * de dirección. Richi, 10-dic: «que siempre se reconozcan y no se pierdan».
 *
 *   · **En la red, su MAC.** El router puede darle otra IP al reiniciarse; la MAC no cambia. Windows la
 *     sabe en cuanto le habla (la tabla ARP, `arp -a`). Si deja de contestar, se busca en la red y se
 *     mira qué IP tiene ahora esa MAC.
 *   · **Por USB, su fabricante, modelo y número de serie.** Enchufada en otro USB, Windows le da otro
 *     puerto (USB002) y a veces otra cola («Copia 1»): se busca el puerto con esa huella y su cola.
 */

/** Lo que dice `arp -a`: cada IP con su MAC. Puro, para probarlo sin Windows. */
export function lasMacsDeArp(texto: string): Map<string, string> {
  const macs = new Map<string, string>();
  for (const linea of texto.split(/\r?\n/)) {
    const m = /^\s*(\d{1,3}(?:\.\d{1,3}){3})\s+([0-9a-fA-F]{2}(?:[-:][0-9a-fA-F]{2}){5})\s/.exec(
      `${linea} `,
    );
    const mac = m === null ? null : laMacLimpia(m[2] ?? '');
    if (m !== null && mac !== null) macs.set(m[1] ?? '', mac);
  }
  return macs;
}

/** La tabla ARP de Windows, ahora. Vacía si no se puede leer. */
export function laTablaArp(): Promise<Map<string, string>> {
  return new Promise((resolver) => {
    execFile('arp', ['-a'], { windowsHide: true, timeout: 5_000 }, (fallo, salida) => {
      resolver(fallo === null ? lasMacsDeArp(salida) : new Map());
    });
  });
}

/** El host de «192.168.1.50:9100». */
export const elHost = (direccion: string) => direccion.split(':')[0] ?? '';

/** **La MAC de una impresora de la red**, si Windows la sabe (acaba de hablarle). */
export async function laMacDe(direccion: string): Promise<string | null> {
  return (await laTablaArp()).get(elHost(direccion)) ?? null;
}

/**
 * **Dónde está ahora la de esta MAC**, entre las que contestan en la red: la dirección con su puerto,
 * o nula.
 */
export function dondeEstaLaMac(
  mac: string,
  tabla: ReadonlyMap<string, string>,
  queContestan: readonly string[],
): string | null {
  for (const direccion of queContestan) if (tabla.get(elHost(direccion)) === mac) return direccion;
  return null;
}

/** Si un puerto USB es el de esta huella (con número de serie, también el número). */
export function esLaDelUsb(
  puerto: PuertoUsb,
  usb: NonNullable<HuellaDeLaImpresora['usb']>,
): boolean {
  return (
    puerto.vid === usb.vid &&
    puerto.pid === usb.pid &&
    (usb.serie === null || puerto.serie === null || puerto.serie === usb.serie)
  );
}

/**
 * **La cola de Windows de la impresora USB con esta huella**, enchufada ahora: su nombre, o nulo. Si hay
 * dos iguales sin número de serie, no se adivina: nula.
 */
export function laColaDelUsb(
  usb: NonNullable<HuellaDeLaImpresora['usb']>,
  colas: readonly ColaDeWindows[],
  puertos: readonly PuertoUsb[],
): string | null {
  const suyos = puertos.filter((p) => p.conectado && esLaDelUsb(p, usb));
  const conCola = suyos.flatMap((p) => colas.filter((c) => c.puerto === p.puerto));
  return conCola.length === 1 ? (conCola[0]?.nombre ?? null) : null;
}
