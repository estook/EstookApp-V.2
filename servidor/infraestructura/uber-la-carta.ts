import { elHorarioParaUber, type HorarioDeLaSemana } from '@estook/dominio';
import { CUBO_DE_LAS_FOTOS } from './almacen.ts';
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

// ── Solo el horario (0199, parte 2) ────────────────────────────────────────────

type Objeto = Record<string, unknown>;

const esObjeto = (valor: unknown): valor is Objeto =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

/** Sin los vacíos: Uber puede contestar un campo a nulo, y al subirlo, un nulo no es un valor. */
function sinNulos(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.filter((v) => v !== null).map(sinNulos);
  if (!esObjeto(valor)) return valor;
  return Object.fromEntries(
    Object.entries(valor).flatMap(([clave, v]) =>
      v === null || v === undefined ? [] : [[clave, sinNulos(v)]],
    ),
  );
}

/**
 * **La clave de una foto de este local, sacada de su enlace firmado**; nula si la foto no es de
 * nuestro almacén (la puso Uber, o es de otro sitio) y entonces no se toca.
 */
export function laClaveDeLaFoto(enlace: unknown, localId: string): string | null {
  if (typeof enlace !== 'string') return null;
  const camino = /\/storage\/v1\/object\/sign\/([^?]+)/.exec(enlace)?.[1];
  if (camino === undefined) return null;
  let clave: string;
  try {
    clave = decodeURIComponent(camino);
  } catch {
    return null;
  }
  return clave.startsWith(`${CUBO_DE_LAS_FOTOS}/${localId}/`) ? clave : null;
}

/** Las claves de nuestras fotos que hay en la carta de Uber: sus enlaces caducan y se refirman. */
export function lasFotosDeLaCarta(carta: unknown, localId: string): string[] {
  const items = esObjeto(carta) && Array.isArray(carta['items']) ? carta['items'] : [];
  return [
    ...new Set(
      items
        .map((i) => (esObjeto(i) ? laClaveDeLaFoto(i['image_url'], localId) : null))
        .filter((c): c is string => c !== null),
    ),
  ];
}

/**
 * **La carta que hay en Uber, con otro horario y nada más** (0199, parte 2: «cambiando solo el
 * horario y nada más de la carta»).
 *
 * Uber no tiene una puerta para el horario habitual: es el `service_availability` de cada menú, y
 * `PUT /menus` sustituye la carta entera. Así que se le devuelve **la suya**, no la de Estook: lo que
 * esté «Sin subir» en Estook se queda sin subir. Cambian dos cosas:
 *
 *   · el `service_availability` del menú de Estook (y solo de ese). En la referencia de «Get Menu» la
 *     clave sale escrita `service_availablity`: si llega así, se quita, para no mandar las dos;
 *   · la firma de nuestras fotos, que caduca a los treinta días: la foto es la misma.
 *
 * Y lo agotado que Estook ya le dijo se deja agotado, aunque Uber no lo cuente al leer la carta.
 *
 * Nulo si en Uber no está el menú de Estook: alguien ha puesto otra carta y no se le toca.
 */
export function laCartaConOtroHorario({
  carta,
  horario,
  localId,
  fotos,
  agotados,
  ahora,
}: {
  readonly carta: unknown;
  readonly horario: HorarioDeLaSemana;
  readonly localId: string;
  /** Cada foto nuestra, con su enlace recién firmado. */
  readonly fotos: ReadonlyMap<string, string>;
  /** Lo que Estook tiene mandado como agotado, y hasta cuándo. */
  readonly agotados: ReadonlyMap<string, Date>;
  readonly ahora: Date;
}): unknown {
  const limpia = sinNulos(carta);
  if (!esObjeto(limpia) || !Array.isArray(limpia['menus']) || !Array.isArray(limpia['items'])) {
    return null;
  }
  const menus: unknown[] = limpia['menus'];
  const items: unknown[] = limpia['items'];
  if (items.length === 0 || !menus.some((m) => esObjeto(m) && m['id'] === MENU_DE_ESTOOK)) {
    return null;
  }
  return {
    ...limpia,
    menus: menus.map((menu) => {
      if (!esObjeto(menu) || menu['id'] !== MENU_DE_ESTOOK) return menu;
      const resto = { ...menu };
      delete resto['service_availablity'];
      return { ...resto, service_availability: elHorarioParaUber(horario) };
    }),
    items: items.map((item) => {
      if (!esObjeto(item)) return item;
      const clave = laClaveDeLaFoto(item['image_url'], localId);
      const foto = clave === null ? undefined : fotos.get(clave);
      const hasta = typeof item['id'] === 'string' ? agotados.get(item['id']) : undefined;
      return {
        ...item,
        ...(foto === undefined ? {} : { image_url: foto }),
        ...(hasta === undefined || item['suspension_info'] !== undefined
          ? {}
          : { suspension_info: cuerpoDelAgotado(hasta, ahora).suspension_info }),
      };
    }),
  };
}
