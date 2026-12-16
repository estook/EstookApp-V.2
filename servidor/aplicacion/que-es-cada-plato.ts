import { CATEGORIAS_FISCALES, loQueProponeEstook, type CategoriaFiscal } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import type { ElLibro } from './escandallos.ts';
import { comoLista } from './listas.ts';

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

/** **Lo que puede ser un tipo de bebida** para Hacienda (0166): sin alcohol, con azúcar o con alcohol. */
export function esUnTipoDeBebida(valor: string | null | undefined): valor is CategoriaFiscal {
  return (
    valor === 'bebida_refrescante' ||
    valor === 'bebida_refrescante_azucarada' ||
    valor === 'bebida_alcoholica'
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
  /** Lo que dice su tipo de bebida (0190; columna de la 0166, nula sin decir o sin migrar). */
  readonly delTipo?: string | null | undefined;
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
  const propuesta = loQueProponeEstook({
    nombre: a.nombre,
    seccion: a.seccion,
    delAlmacen,
    delTipo: esUnTipoDeBebida(a.delTipo) ? a.delTipo : null,
  });
  return {
    categoria: propuesta.categoria,
    elegida: false,
    dudaCon: propuesta.dudaCon,
    porque: propuesta.porque,
  };
}

/** Lo que hace falta de un plato para ponerle su IVA al cobrarlo (0185, 1 · 2). */
export interface LoQueSeSabeAlCobrar {
  /** Lo que eligió el dueño o, si no, lo que propone Estook; en lo dudoso, el más alto. */
  readonly categoria: CategoriaFiscal;
  /** Su precio de carta, con el impuesto dentro: con él se reparte un menú para llevar. */
  readonly precioDeCarta: number | null;
}

/**
 * **Qué es cada plato, al cobrarlo** (0185, 1 · 2): lo mismo que dice la Carta (`loQueEsElPlato`), leído
 * solo para los platos de ese cobro. Lo del almacén, lo que lleva su ficha directamente. La columna
 * `categoria_fiscal` se lee de la fila entera: la API puede ir antes que la migración 0163.
 */
export async function loQueSonLosPlatos(
  contexto: Contexto,
  localId: string,
  platoIds: readonly string[],
): Promise<Map<string, LoQueSeSabeAlCobrar>> {
  const ids = [...new Set(platoIds)];
  if (ids.length === 0) return new Map();
  const filas = await contexto.sql<
    {
      id: string;
      nombre: string;
      categoria_fiscal: string | null;
      precio_centimos: number | null;
      seccion: string | null;
      del_tipo: string | null;
      del_almacen: string[] | null;
    }[]
  >`
    select p.id::text as id, p.nombre, to_jsonb(p) ->> 'categoria_fiscal' as categoria_fiscal,
           p.precio_centimos, sc.nombre as seccion,
           to_jsonb(sc) ->> 'categoria_fiscal' as del_tipo,
           array(
             select pr.categoria_fiscal::text
               from estook.receta r
               join estook.linea_de_receta l on l.receta_id = r.id
               join estook.producto pr on pr.id = l.producto_id
              where r.plato_id = p.id and r.local_id = p.local_id
           ) as del_almacen
      from estook.plato p
      left join estook.seccion_de_carta sc on sc.id = p.seccion_id
     where p.local_id = ${localId}::uuid
       and p.id = any(${comoLista(ids)}::text::uuid[])
  `;
  return new Map(
    filas.map((f) => {
      const elegida = esCategoria(f.categoria_fiscal) ? f.categoria_fiscal : null;
      const categoria =
        elegida ??
        loQueProponeEstook({
          nombre: f.nombre,
          seccion: f.seccion,
          delAlmacen: (f.del_almacen ?? []).filter(esCategoria),
          delTipo: esUnTipoDeBebida(f.del_tipo) ? f.del_tipo : null,
        }).categoria;
      return [f.id, { categoria, precioDeCarta: f.precio_centimos }];
    }),
  );
}

/**
 * **Lo que es una línea sin plato** (un producto de Glovo o de Uber sin emparejar con la carta): lo que
 * propone Estook por su nombre, como con un plato nuevo. En lo dudoso, el más alto.
 */
export function loQueEsPorSuNombre(nombre: string): CategoriaFiscal {
  return loQueProponeEstook({ nombre, seccion: null, delAlmacen: [] }).categoria;
}
