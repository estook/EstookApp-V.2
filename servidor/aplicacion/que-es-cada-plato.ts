import { CATEGORIAS_FISCALES, loQueProponeEstook, type CategoriaFiscal } from '@estook/dominio';
import type { ElLibro } from './escandallos.ts';

/**
 * **Qué es un plato para Hacienda** (0185): lo que eligió el dueño o, si no ha dicho nada, lo que
 * propone Estook por su nombre, su sección y lo que lleva del almacén. Lo dudoso se vende al tipo
 * más alto de las dos opciones mientras nadie lo revise.
 */
export interface LoQueEsElPlato {
  readonly categoria: CategoriaFiscal;
  /** Lo eligió alguien: ya no se propone ni se pregunta. */
  readonly elegida: boolean;
  /** La otra opción, si Estook no lo sabe seguro y nadie lo ha mirado: sale «Por revisar». */
  readonly dudaCon: CategoriaFiscal | null;
  /** Por qué lo propone Estook («Es pan, sin nada más»). Nulo si lo eligió alguien. */
  readonly porque: string | null;
}

function esCategoria(valor: string | null | undefined): valor is CategoriaFiscal {
  return (
    valor !== null &&
    valor !== undefined &&
    (CATEGORIAS_FISCALES as readonly string[]).includes(valor)
  );
}

/**
 * `categoriaFiscal` es la columna del plato (nula si nadie la ha elegido, o si la API corre antes que
 * la migración 0163). Lo del almacén cuenta solo lo que lleva directamente (la cerveza del barril, el
 * café): una elaboración de cocina no hace bebida a nadie.
 */
export function loQueEsElPlato(a: {
  readonly categoriaFiscal: string | null | undefined;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly platoId: string;
  readonly libro: ElLibro;
}): LoQueEsElPlato {
  if (esCategoria(a.categoriaFiscal)) {
    return { categoria: a.categoriaFiscal, elegida: true, dudaCon: null, porque: null };
  }
  const receta = a.libro.recetaDelPlato.get(a.platoId);
  const delAlmacen = (receta?.lineas ?? []).flatMap((l) => {
    if (l.productoId === null) return [];
    const producto = a.libro.productos.get(l.productoId);
    return producto === undefined ? [] : [producto.categoriaFiscal];
  });
  const propuesta = loQueProponeEstook({ nombre: a.nombre, seccion: a.seccion, delAlmacen });
  return {
    categoria: propuesta.categoria,
    elegida: false,
    dudaCon: propuesta.dudaCon,
    porque: propuesta.porque,
  };
}
