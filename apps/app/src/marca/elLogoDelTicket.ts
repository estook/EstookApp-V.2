import {
  aBase64,
  elLogoEnPuntos,
  loQueMideElLogo,
  type PapelConLogo,
  type PuntosDelLogo,
  type TamanoDelLogo,
} from '@estook/dominio';

export interface LosPuntosDelLogo {
  readonly para80: PuntosDelLogo;
  readonly para58: PuntosDelLogo;
}

async function cargada(direccion: string): Promise<HTMLImageElement> {
  const imagen = new Image();
  imagen.src = direccion;
  await imagen.decode();
  return imagen;
}

/**
 * El logo del local, abierto. Se baja como fichero: pintado desde otra dirección, el navegador no deja leer sus
 * puntos. La API de pruebas lo da ya dentro del enlace.
 */
export async function abrirElLogo(direccion: string): Promise<HTMLImageElement> {
  if (direccion.startsWith('data:')) return cargada(direccion);
  const respuesta = await fetch(direccion);
  if (!respuesta.ok) throw new Error('No ha llegado el logo.');
  return imagenDe(await respuesta.blob());
}

export async function imagenDe(fichero: Blob): Promise<HTMLImageElement> {
  const suya = URL.createObjectURL(fichero);
  try {
    return await cargada(suya);
  } finally {
    URL.revokeObjectURL(suya);
  }
}

function paraEsePapel(
  imagen: HTMLImageElement,
  papel: PapelConLogo,
  tamano: TamanoDelLogo,
): PuntosDelLogo | null {
  const { ancho, alto, delDibujo } = loQueMideElLogo(
    imagen.naturalWidth,
    imagen.naturalHeight,
    papel,
    tamano,
  );
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const pincel = lienzo.getContext('2d', { willReadFrequently: true });
  if (pincel === null) return null;
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(imagen, (ancho - delDibujo) / 2, 0, delDibujo, alto);
  const puntos = elLogoEnPuntos(pincel.getImageData(0, 0, ancho, alto).data, ancho, alto);
  return puntos === null ? null : { anchoEnBytes: ancho / 8, alto, filas: aBase64(puntos) };
}

/** **Los puntos que imprimirá la impresora**, para los dos papeles (0280). Nulo si en negro no queda nada. */
export function losPuntosDelLogo(
  imagen: HTMLImageElement,
  tamano: TamanoDelLogo,
): LosPuntosDelLogo | null {
  const para80 = paraEsePapel(imagen, 80, tamano);
  const para58 = paraEsePapel(imagen, 58, tamano);
  return para80 === null || para58 === null ? null : { para80, para58 };
}
