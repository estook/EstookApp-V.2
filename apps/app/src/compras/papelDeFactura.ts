import type { ClienteApi, ErrorDeLaApi } from '@estook/cliente-api';
import { HOJAS_POR_LECTURA, LADO_DE_LA_FOTO_PARA_FOGON } from '@estook/dominio';
import { reducirParaLeer, type FotoParaLeer } from '@estook/ui/foto';
import { cuantasPaginas, esPdf, paginasParaFogon } from '../carta/paginasDeLaCarta.ts';

/**
 * El papel de una factura, en este aparato (0199, apartado 25): lo que se elige, lo que se guarda
 * **tal como llegó** y las hojas reducidas que se leen. Sin pintar nada.
 */

export const comoImagen = (hoja: FotoParaLeer): string => `data:${hoja.tipo};base64,${hoja.base64}`;

/** Un fichero elegido, y de dónde ha salido. */
export interface Original {
  readonly fichero: File;
  /** Una foto hecha ahora con la cámara: pesa mucho y se guarda reducida, que se lee igual. */
  readonly camara: boolean;
}

export interface FicheroDeLaFactura extends Original {
  readonly clave: string;
  readonly nombre: string;
  readonly hojas: number;
  /** La primera hoja, para verla. */
  readonly primera: FotoParaLeer;
}

/** Los mismos topes que el servidor (`papel-de-factura.ts`). */
const FICHEROS_POR_FACTURA = 12;
const PESA_COMO_MUCHO = 10 * 1024 * 1024;
const FOTOS_QUE_SE_GUARDAN_TAL_CUAL = ['image/jpeg', 'image/png', 'image/webp'];
/** Con esto se lee la letra pequeña de un A4. */
const LADO_PARA_GUARDAR = 2200;

export async function prepararLosFicheros(
  elegidos: readonly File[],
  camara: boolean,
  yaHay: number,
): Promise<readonly FicheroDeLaFactura[]> {
  if (yaHay + elegidos.length > FICHEROS_POR_FACTURA) {
    throw new Error(`Una factura lleva ${String(FICHEROS_POR_FACTURA)} ficheros como mucho.`);
  }
  const listos: FicheroDeLaFactura[] = [];
  for (const fichero of elegidos) {
    const pdf = esPdf(fichero);
    if (pdf && fichero.size > PESA_COMO_MUCHO) {
      throw new Error(`«${fichero.name}» pesa más de 10 MB. Pide al proveedor uno más pequeño.`);
    }
    const primera = pdf
      ? (await paginasParaFogon([fichero], 1, LADO_DE_LA_FOTO_PARA_FOGON))[0]
      : await reducirParaLeer(fichero, LADO_DE_LA_FOTO_PARA_FOGON);
    if (primera === undefined) throw new Error('No se ha podido abrir ese fichero.');
    listos.push({
      clave: crypto.randomUUID(),
      fichero,
      camara,
      nombre: camara ? 'Foto' : fichero.name,
      hojas: pdf ? await cuantasPaginas(fichero) : 1,
      primera,
    });
  }
  return listos;
}

/** Los ficheros de unas hojas, sin repetir: un PDF de tres hojas es uno. */
export function losOriginales(
  hojas: readonly { readonly original: Original }[],
): readonly Original[] {
  return hojas
    .map((h) => h.original)
    .filter((o, i, todos) => todos.findIndex((x) => x.fichero === o.fichero) === i);
}

export const cuantasHojas = (ficheros: readonly FicheroDeLaFactura[]): number =>
  ficheros.reduce((s, f) => s + f.hojas, 0);

/**
 * Las hojas que se leen: todas, o **las primeras y la última** si no caben, que es donde están los
 * albaranes y el total. El papel se guarda entero igual.
 */
export async function lasHojasQueSeLeen(
  ficheros: readonly FicheroDeLaFactura[],
): Promise<readonly FotoParaLeer[]> {
  const todas = ficheros.flatMap((f) =>
    Array.from({ length: f.hojas }, (_, i) => ({ f, pagina: i + 1 })),
  );
  const cuales =
    todas.length <= HOJAS_POR_LECTURA
      ? todas
      : [...todas.slice(0, HOJAS_POR_LECTURA - 1), ...todas.slice(-1)];
  const hojas: FotoParaLeer[] = [];
  for (const f of ficheros) {
    const suyas = cuales.filter((c) => c.f === f).map((c) => c.pagina);
    if (suyas.length === 0) continue;
    if (!esPdf(f.fichero) || (suyas.length === 1 && suyas[0] === 1)) hojas.push(f.primera);
    else {
      hojas.push(
        ...(await paginasParaFogon([f.fichero], suyas.length, LADO_DE_LA_FOTO_PARA_FOGON, suyas)),
      );
    }
  }
  return hojas;
}

function enBase64(fichero: File): Promise<string> {
  return new Promise((bien, mal) => {
    const lector = new FileReader();
    lector.onload = () => {
      const direccion = typeof lector.result === 'string' ? lector.result : '';
      bien(direccion.slice(direccion.indexOf(',') + 1));
    };
    lector.onerror = () => {
      mal(new Error('No se ha podido leer ese fichero.'));
    };
    lector.readAsDataURL(fichero);
  });
}

/** Un fichero tal como se sube: el PDF, entero; la foto de la cámara, reducida. */
export async function comoSeGuarda(o: Original): Promise<{ tipo: string; contenido: string }> {
  if (esPdf(o.fichero)) {
    return { tipo: 'application/pdf', contenido: await enBase64(o.fichero) };
  }
  if (
    !o.camara &&
    FOTOS_QUE_SE_GUARDAN_TAL_CUAL.includes(o.fichero.type) &&
    o.fichero.size <= PESA_COMO_MUCHO
  ) {
    return { tipo: o.fichero.type, contenido: await enBase64(o.fichero) };
  }
  const { tipo, base64 } = await reducirParaLeer(o.fichero, LADO_PARA_GUARDAR);
  return { tipo, contenido: base64 };
}

/** Sube el papel, un fichero por petición. Nulo si ha ido bien. */
export async function subirElPapel(
  cliente: ClienteApi,
  envioId: string,
  originales: readonly Original[],
  facturaId?: string,
): Promise<ErrorDeLaApi | null> {
  for (const [i, o] of originales.entries()) {
    const respuesta = await cliente.ejecutar('guardar_papel_de_factura', {
      envio_id: envioId,
      pagina: i + 1,
      nombre: (o.fichero.name === '' ? `factura-${String(i + 1)}` : o.fichero.name).slice(0, 160),
      ...(await comoSeGuarda(o)),
      // Con el último: un papel que ya es de una factura guardada no admite más hojas.
      ...(facturaId === undefined || i < originales.length - 1 ? {} : { factura_id: facturaId }),
    });
    // «Ya está guardado»: se cortó al contestar y se ha vuelto a mandar.
    if (!respuesta.ok && respuesta.error.codigo !== 'ya_hecho') return respuesta.error;
  }
  return null;
}
