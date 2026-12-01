/**
 * **La huella de cada registro, en «sin envío»** (T6 · 3, NO VERI*FACTU).
 *
 * Con VERI*FACTU la calcula Verifacti. Sin envío la calcula Estook, en la caja que firma, y tiene
 * que salir exactamente igual que la de Hacienda. Lo dicen la Orden HAC/1177/2024 (arts. 7 y 13)
 * y el documento de la AEAT «Detalle de las especificaciones técnicas para generación de la huella
 * o hash de los registros de facturación» (v0.1.2, 27-ago-2024), leído entero el 30-nov-2026:
 *
 *   · **SHA-256** (el único que admite la lista L12 del anexo de la Orden).
 *   · Los campos, **en su orden**, como `nombre=valor` unidos por `&`, en UTF-8.
 *   · Cada valor **sin espacios al principio ni al final**. Un campo que falta o va vacío se
 *     escribe igual, con el nombre y el `=` (el primer registro: `Huella=`).
 *   · La salida, en **hexadecimal y mayúsculas**: 64 caracteres.
 *
 * La prueba de este fichero usa los tres ejemplos del propio documento de la AEAT. Funciona igual
 * en la caja para Windows, en Android y en el servidor (`crypto.subtle`): no lleva nada de red.
 */

/** Los campos de un registro de alta, en el orden de la AEAT (apartado 3.a). */
export interface LoQueEntraEnLaHuellaDeUnAlta {
  /** El NIF de quien expide (`IDEmisorFactura`). */
  readonly idEmisorFactura: string;
  /** Serie y número juntos, como van en el papel (`NumSerieFactura`). */
  readonly numSerieFactura: string;
  /** `dd-mm-aaaa` (`FechaExpedicionFactura`). */
  readonly fechaExpedicionFactura: string;
  /** F1, F2, F3, R1… R5 (`TipoFactura`). */
  readonly tipoFactura: string;
  /** Con punto decimal, como va en el XML (`CuotaTotal`). */
  readonly cuotaTotal: string;
  /** Con punto decimal, como va en el XML (`ImporteTotal`). */
  readonly importeTotal: string;
  /** La huella del registro anterior; vacía en el primero. */
  readonly huellaAnterior: string;
  /** `aaaa-mm-ddThh:mm:ss+hh:mm` (`FechaHoraHusoGenRegistro`). */
  readonly fechaHoraHusoGenRegistro: string;
}

/** Los campos de un registro de anulación (apartado 3.b). */
export interface LoQueEntraEnLaHuellaDeUnaAnulacion {
  readonly idEmisorFacturaAnulada: string;
  readonly numSerieFacturaAnulada: string;
  readonly fechaExpedicionFacturaAnulada: string;
  readonly huellaAnterior: string;
  readonly fechaHoraHusoGenRegistro: string;
}

/** Los campos de un registro de evento (apartado 3.c). */
export interface LoQueEntraEnLaHuellaDeUnEvento {
  /** El NIF del productor del programa; o `idOtroProductor` si no tiene NIF español. */
  readonly nifProductor: string;
  readonly idOtroProductor: string;
  readonly idSistemaInformatico: string;
  readonly version: string;
  readonly numeroInstalacion: string;
  /** El NIF de quien factura (`ObligadoEmision/NIF`). */
  readonly nifObligado: string;
  readonly tipoEvento: string;
  /** La huella del evento anterior; vacía en el primero. */
  readonly huellaEventoAnterior: string;
  readonly fechaHoraHusoGenEvento: string;
}

type Par = readonly [nombre: string, valor: string];

/** La cadena sobre la que se calcula: `nombre=valor&…`, cada valor sin espacios en los bordes. */
export function laCadenaDeLaHuella(pares: readonly Par[]): string {
  return pares.map(([nombre, valor]) => `${nombre}=${valor.trim()}`).join('&');
}

export function laCadenaDeUnAlta(r: LoQueEntraEnLaHuellaDeUnAlta): string {
  return laCadenaDeLaHuella([
    ['IDEmisorFactura', r.idEmisorFactura],
    ['NumSerieFactura', r.numSerieFactura],
    ['FechaExpedicionFactura', r.fechaExpedicionFactura],
    ['TipoFactura', r.tipoFactura],
    ['CuotaTotal', r.cuotaTotal],
    ['ImporteTotal', r.importeTotal],
    ['Huella', r.huellaAnterior],
    ['FechaHoraHusoGenRegistro', r.fechaHoraHusoGenRegistro],
  ]);
}

export function laCadenaDeUnaAnulacion(r: LoQueEntraEnLaHuellaDeUnaAnulacion): string {
  return laCadenaDeLaHuella([
    ['IDEmisorFacturaAnulada', r.idEmisorFacturaAnulada],
    ['NumSerieFacturaAnulada', r.numSerieFacturaAnulada],
    ['FechaExpedicionFacturaAnulada', r.fechaExpedicionFacturaAnulada],
    ['Huella', r.huellaAnterior],
    ['FechaHoraHusoGenRegistro', r.fechaHoraHusoGenRegistro],
  ]);
}

export function laCadenaDeUnEvento(r: LoQueEntraEnLaHuellaDeUnEvento): string {
  return laCadenaDeLaHuella([
    ['NIF', r.nifProductor],
    ['ID', r.idOtroProductor],
    ['IdSistemaInformatico', r.idSistemaInformatico],
    ['Version', r.version],
    ['NumeroInstalacion', r.numeroInstalacion],
    ['NIF', r.nifObligado],
    ['TipoEvento', r.tipoEvento],
    ['HuellaEvento', r.huellaEventoAnterior],
    ['FechaHoraHusoGenEvento', r.fechaHoraHusoGenEvento],
  ]);
}

/** SHA-256 de la cadena en UTF-8, en hexadecimal y mayúsculas (apartado 5). */
export async function calcularHuella(cadena: string): Promise<string> {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cadena));
  let hex = '';
  for (const b of new Uint8Array(resumen)) hex += b.toString(16).padStart(2, '0');
  return hex.toUpperCase();
}

export const laHuellaDeUnAlta = (r: LoQueEntraEnLaHuellaDeUnAlta): Promise<string> =>
  calcularHuella(laCadenaDeUnAlta(r));

export const laHuellaDeUnaAnulacion = (r: LoQueEntraEnLaHuellaDeUnaAnulacion): Promise<string> =>
  calcularHuella(laCadenaDeUnaAnulacion(r));

export const laHuellaDeUnEvento = (r: LoQueEntraEnLaHuellaDeUnEvento): Promise<string> =>
  calcularHuella(laCadenaDeUnEvento(r));

/** Una huella bien formada: 64 caracteres hexadecimales en mayúsculas. */
export function esUnaHuella(texto: string): boolean {
  return /^[0-9A-F]{64}$/.test(texto);
}
