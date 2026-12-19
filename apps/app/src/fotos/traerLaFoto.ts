import type { FotoReducida } from '../almacen/reducirFoto.ts';

/**
 * Nuestras fotos se sirven con la app (`public/nuestras-fotos/`): **la grande** (la que se guarda en el
 * plato) y **la pequeña** (la de la galería, que también es su miniatura). Al elegir una se sube como
 * cualquier otra, con `poner_foto_de_plato`: queda en el plato, y cambiar mañana la galería no le quita
 * la foto a nadie.
 */
export function laDireccionDeLaFoto(id: string, tamano: 'grande' | 'mini'): string {
  return `${import.meta.env.BASE_URL}nuestras-fotos/${id}${tamano === 'mini' ? '-mini' : ''}.webp`;
}

export async function traerLaFoto(id: string): Promise<FotoReducida> {
  const [foto, miniatura] = await Promise.all([
    enBase64(laDireccionDeLaFoto(id, 'grande')),
    enBase64(laDireccionDeLaFoto(id, 'mini')),
  ]);
  return { tipo: 'image/webp', foto, miniatura };
}

async function enBase64(direccion: string): Promise<string> {
  const respuesta = await fetch(direccion);
  // Un servidor que no la tiene puede contestar con la página de la app: eso no es una foto.
  if (!respuesta.ok || respuesta.headers.get('content-type')?.startsWith('image/') !== true) {
    throw new Error('No ha llegado esa foto.');
  }
  const bytes = new Uint8Array(await respuesta.arrayBuffer());
  let texto = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    texto += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(texto);
}
