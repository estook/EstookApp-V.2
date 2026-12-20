import { LADO_DE_LA_FOTO_PARA_FOGON } from '@estook/dominio';
import { reducirParaLeer, type FotoParaLeer } from '../almacen/reducirFoto.ts';
import {
  NoSeHaPodidoLeer,
  cuantasPaginas,
  esPdf,
  paginasParaFogon,
} from '../carta/paginasDeLaCarta.ts';

/**
 * Un PDF o varias fotos del mismo papel, en hojas para que Fogón las lea (0199, apartado 19).
 *
 * **Si no caben todas, no se lee ninguna**: leer las seis primeras y callar las demás sería
 * apuntar un albarán a medias. El PDF se pinta aquí, en el móvil, y viaja como fotos del mismo
 * tamaño que las de siempre: así se lee igual de bien que lo ya medido.
 */
export async function hojasParaLeer(
  ficheros: readonly File[],
  tope: number,
): Promise<readonly FotoParaLeer[]> {
  let cuantas = 0;
  for (const fichero of ficheros) cuantas += esPdf(fichero) ? await cuantasPaginas(fichero) : 1;
  if (cuantas > tope) {
    throw new NoSeHaPodidoLeer(
      `Son ${String(cuantas)} hojas y Fogón lee ${String(tope)} como mucho. Sube fotos solo de las que llevan productos.`,
    );
  }
  const hojas: FotoParaLeer[] = [];
  for (const fichero of ficheros) {
    if (esPdf(fichero)) {
      hojas.push(...(await paginasParaFogon([fichero], tope, LADO_DE_LA_FOTO_PARA_FOGON)));
    } else {
      hojas.push(await reducirParaLeer(fichero, LADO_DE_LA_FOTO_PARA_FOGON));
    }
  }
  return hojas;
}
