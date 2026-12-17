import { elHorarioParaUber, type HorarioDeLaSemana } from '@estook/dominio';
import { cuerpoDelAgotado, textoParaUber } from './uber.ts';

/**
 * **La carta como la pide Uber** (M29 · 2, decisión 0190; «Upload Menu», `PUT
 * /v2/eats/stores/{store_id}/menus`, leída el 17-dic). Sin base ni red: lo que se sube sale de aquí y
 * se prueba aquí.
 *
 *   · Un solo menú, con el horario de la tienda (`service_availability`, que no pasa de un día).
 *   · Una sección de la carta, una `category`; cada plato, un `item` con el id del plato de Estook (y
 *     en `external_data`), que es el que vuelve en los pedidos.
 *   · Cada grupo de opciones, un `modifier_group`, y cada opción, un `item` más.
 *   · El precio, en céntimos y con IVA (`vat_rate_percentage`: «already included»). **Sin
 *     `in_store_price`**: Uber no necesita los precios de sala del local.
 *   · Los alérgenos (`nutritional_info.allergens`, lista de textos), las etiquetas VEGAN y VEGETARIAN
 *     (`dish_info.classifications.dietary_label_info`) y el alcohol (`alcoholic_items`).
 */

export interface PlatoParaSubir {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly precio: number;
  /** El IVA de llevar, como fracción (0,10); nulo si el local aún no tiene sus tipos. */
  readonly iva: number | null;
  readonly foto: string | null;
  /** Los alérgenos, con su nombre en castellano («Cereales con gluten»). */
  readonly alergenos: readonly string[];
  readonly vegano: boolean;
  readonly vegetariano: boolean;
  readonly alcohol: boolean;
  readonly grupos: readonly string[];
  /** Hasta cuándo está agotado; nulo si se vende. */
  readonly agotadoHasta: Date | null;
}

export interface GrupoParaSubir {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  readonly maximo: number;
  readonly opciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly precio: number;
    readonly iva: number | null;
  }[];
}

export interface CartaParaSubir {
  readonly titulo: string;
  readonly horario: HorarioDeLaSemana;
  readonly secciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly platos: readonly PlatoParaSubir[];
  }[];
  readonly grupos: readonly GrupoParaSubir[];
  readonly ahora: Date;
}

/** El id del único menú de Estook en la tienda. */
export const MENU_DE_ESTOOK = 'estook';

function elIva(iva: number | null) {
  // `tax_info` va siempre (no es opcional); el tipo, solo si se sabe: no se inventa.
  return iva === null ? {} : { vat_rate_percentage: Number((iva * 100).toFixed(2)) };
}

export function laCartaParaUber(carta: CartaParaSubir) {
  const secciones = carta.secciones.filter((s) => s.platos.length > 0);
  const platos = secciones.flatMap((s) => s.platos);
  const gruposUsados = new Set(platos.flatMap((p) => p.grupos));
  // **Las opciones que restan no van** (una sustitución más barata): Uber no admite precios negativos
  // («Price should always be integer», en céntimos, y el plato no puede bajar).
  const grupos = carta.grupos
    .filter((g) => gruposUsados.has(g.id))
    .map((g) => ({ ...g, opciones: g.opciones.filter((o) => o.precio >= 0) }))
    .filter((g) => g.opciones.length > 0);
  const gruposQueVan = new Set(grupos.map((g) => g.id));

  return {
    menus: [
      {
        id: MENU_DE_ESTOOK,
        title: textoParaUber(carta.titulo),
        service_availability: elHorarioParaUber(carta.horario),
        category_ids: secciones.map((s) => s.id),
      },
    ],
    categories: secciones.map((s) => ({
      id: s.id,
      title: textoParaUber(s.nombre),
      entities: s.platos.map((p) => ({ id: p.id, type: 'ITEM' })),
    })),
    items: [
      ...platos.map((p) => {
        const etiquetas = p.vegano ? ['VEGAN'] : p.vegetariano ? ['VEGETARIAN'] : [];
        const susGrupos = p.grupos.filter((g) => gruposQueVan.has(g));
        return {
          id: p.id,
          external_data: p.id,
          title: textoParaUber(p.nombre),
          ...(p.descripcion === null || p.descripcion.trim() === ''
            ? {}
            : { description: textoParaUber(p.descripcion) }),
          ...(p.foto === null ? {} : { image_url: p.foto }),
          price_info: { price: p.precio },
          tax_info: elIva(p.iva),
          ...(p.agotadoHasta === null
            ? {}
            : { suspension_info: cuerpoDelAgotado(p.agotadoHasta, carta.ahora).suspension_info }),
          ...(susGrupos.length === 0 ? {} : { modifier_group_ids: { ids: susGrupos } }),
          ...(p.alergenos.length === 0
            ? {}
            : { nutritional_info: { allergens: [...p.alergenos] } }),
          ...(etiquetas.length === 0 && !p.alcohol
            ? {}
            : {
                dish_info: {
                  classifications: {
                    ...(p.alcohol ? { alcoholic_items: 1 } : {}),
                    ...(etiquetas.length === 0
                      ? {}
                      : { dietary_label_info: { labels: etiquetas } }),
                  },
                },
              }),
        };
      }),
      ...grupos.flatMap((g) =>
        g.opciones.map((o) => ({
          id: o.id,
          external_data: o.id,
          title: textoParaUber(o.nombre),
          price_info: { price: o.precio },
          tax_info: elIva(o.iva),
        })),
      ),
    ],
    modifier_groups: grupos.map((g) => {
      const maximo = Math.min(g.maximo, g.opciones.length);
      return {
        id: g.id,
        external_data: g.id,
        title: textoParaUber(g.nombre),
        quantity_info: {
          quantity: { min_permitted: Math.min(g.minimo, maximo), max_permitted: maximo },
        },
        modifier_options: g.opciones.map((o) => ({ id: o.id, type: 'ITEM' })),
      };
    }),
  };
}
