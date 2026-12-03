/**
 * Un papel del alta del cobro con tarjeta (0161), listo para mandar: **una foto se reduce a JPEG**
 * y un PDF va tal cual.
 *
 * El proveedor acepta JPEG, PNG o PDF de hasta 10 MB. Una foto del móvil pesa de 3 a 8 MB y a
 * veces llega en un formato que no acepta (HEIC, WebP): se pinta en un lienzo y se guarda en
 * JPEG de 2.400 px de lado, que se lee de sobra (un DNI mide 8,5 cm) y pesa menos de un mega.
 * Fondo blanco debajo: un PNG con transparencia saldría negro.
 */

export const TOPE_DEL_PAPEL = 10 * 1024 * 1024;
const LADO = 2400;

export interface PapelLeido {
  readonly mime: 'image/jpeg' | 'image/png' | 'application/pdf';
  /** Sin el `data:` de delante. */
  readonly base64: string;
  /** El nombre del fichero, para enseñarlo. */
  readonly nombre: string;
}

export class PapelQueNoSirve extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'PapelQueNoSirve';
  }
}

function enBase64(fichero: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => {
      const texto = typeof lector.result === 'string' ? lector.result : '';
      resolver(texto.slice(texto.indexOf(',') + 1));
    };
    lector.onerror = () => {
      rechazar(new PapelQueNoSirve('No se ha podido leer el fichero. Prueba otra vez.'));
    };
    lector.readAsDataURL(fichero);
  });
}

function cargar(fichero: File): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(fichero);
    const imagen = new Image();
    imagen.onload = () => {
      URL.revokeObjectURL(url);
      resolver(imagen);
    };
    imagen.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(new PapelQueNoSirve('Esa foto no se puede abrir. Hazla otra vez o sube un PDF.'));
    };
    imagen.src = url;
  });
}

/** Los bytes que ocupa un base64, sin decodificarlo. */
function bytesDe(base64: string): number {
  return Math.floor((base64.length * 3) / 4);
}

export async function leerUnPapel(fichero: File): Promise<PapelLeido> {
  if (fichero.type === 'application/pdf' || /\.pdf$/i.test(fichero.name)) {
    if (fichero.size > TOPE_DEL_PAPEL) {
      throw new PapelQueNoSirve('Ese PDF pesa más de 10 MB. Pide al banco el PDF sin escanear.');
    }
    return { mime: 'application/pdf', base64: await enBase64(fichero), nombre: fichero.name };
  }
  if (!fichero.type.startsWith('image/') && fichero.type !== '') {
    throw new PapelQueNoSirve('Sube una foto o un PDF.');
  }
  const imagen = await cargar(fichero);
  const escala = Math.min(1, LADO / Math.max(imagen.naturalWidth, imagen.naturalHeight));
  const ancho = Math.max(1, Math.trunc(imagen.naturalWidth * escala));
  const alto = Math.max(1, Math.trunc(imagen.naturalHeight * escala));
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const pincel = lienzo.getContext('2d');
  if (pincel === null) throw new PapelQueNoSirve('Este aparato no puede preparar la foto.');
  pincel.fillStyle = '#ffffff';
  pincel.fillRect(0, 0, ancho, alto);
  pincel.drawImage(imagen, 0, 0, ancho, alto);
  const datos = lienzo.toDataURL('image/jpeg', 0.85);
  const base64 = datos.slice(datos.indexOf(',') + 1);
  if (bytesDe(base64) > TOPE_DEL_PAPEL) {
    throw new PapelQueNoSirve('Esa foto pesa demasiado. Hazla otra vez, con menos zoom.');
  }
  return { mime: 'image/jpeg', base64, nombre: fichero.name || 'foto.jpg' };
}
