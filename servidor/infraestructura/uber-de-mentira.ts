/* eslint-disable @typescript-eslint/require-await -- imita a Uber, que es asíncrono: no espera nada. */
import { centimos } from '@estook/dominio';
import {
  UberNoContesta,
  cuerpoDelAgotado,
  laFirmaEsDeUber,
  type PedidoDeUber,
  type PlatoDeLaCartaDeUber,
  type TiendaDeUber,
  type Uber,
} from './uber.ts';

/**
 * **Uber de mentira** (M29 · 1 · 2, decisión 0183), para la API de pruebas y sus e2e: no sale a
 * internet, contesta lo que se le pone y apunta lo que le dicen.
 *
 *   · **Conectar**: la «página de Uber» es la propia vuelta, con un código de mentira; así el viaje
 *     entero (Estook → Uber → Estook → elegir la tienda) se prueba en el navegador sin Uber.
 *   · **Un pedido**: se avisa firmado con el secreto de pruebas a `/api/uber/aviso`, y al traerlo
 *     contesta el que se le puso en `lo.pedidos`, o el de la maqueta (Laura G., tres platos), de la
 *     tienda del local si su id es `pedido-<local>-…`.
 */
export const SECRETO_DE_UBER_DE_MENTIRA = 'el-secreto-de-uber-de-mentira';

export interface LoQueApuntaUber {
  readonly pedidos: Map<string, PedidoDeUber>;
  readonly aceptados: string[];
  readonly rechazados: { pedido: string; motivo: string }[];
  readonly listos: string[];
  readonly activadas: { tienda: string; local: string }[];
  readonly desactivadas: string[];
  readonly pausas: string[];
  readonly retrasos: number[];
  readonly tiempos: number[];
  /** La carta que «hay en Uber» de cada tienda, para traerla (0190); sin poner, la de la maqueta. */
  readonly cartas: Map<string, PlatoDeLaCartaDeUber[]>;
  /** La carta entera de cada tienda, como la tiene Uber: la última subida, con lo agotado después. */
  readonly enLaTienda: Map<string, unknown>;
  /** Las cartas subidas, tal cual, con su tienda. */
  readonly subidas: { tienda: string; carta: unknown }[];
  /** Lo agotado que se mandó: el plato y hasta cuándo (nulo: se vuelve a vender). */
  readonly agotados: { tienda: string; plato: string; hasta: string | null }[];
  noContesta: boolean;
}

/** La carta que ya hay en Uber de siempre: la de la maqueta («Trae tu carta de Uber Eats»). */
export const LA_CARTA_QUE_HAY_EN_UBER: readonly PlatoDeLaCartaDeUber[] = [
  {
    id: 'uber-1',
    nombre: 'Croquetas de jamón',
    descripcion: null,
    precio: 1090,
    seccion: 'Entrantes',
  },
  {
    id: 'uber-2',
    nombre: 'Hamburguesa clasica',
    descripcion: null,
    precio: 1350,
    seccion: 'Principales',
  },
  {
    id: 'uber-3',
    nombre: 'Tarta de la abuela',
    descripcion: null,
    precio: 590,
    seccion: 'Postres',
  },
];

/** El pedido de siempre: el de la maqueta. */
export function unPedidoDeUber(
  id: string,
  tienda: string,
  cambios: Partial<PedidoDeUber> = {},
): PedidoDeUber {
  return {
    id,
    tienda,
    codigo: id
      .replace(/[^0-9a-z]/gi, '')
      .slice(-5)
      .toUpperCase(),
    estado: 'OFFERED',
    programado: false,
    paraCuando: null,
    entrega: 'DELIVERY_BY_UBER',
    cliente: 'Laura G.',
    platos: [
      {
        id: null,
        nombre: 'Hamburguesa',
        cantidad: 2,
        opciones: ['Sin cebolla'],
        elegidas: [],
        nota: null,
        alergia: 'Frutos secos',
      },
      {
        id: null,
        nombre: 'Patatas',
        cantidad: 1,
        opciones: [],
        elegidas: [],
        nota: 'Muy hechas',
        alergia: null,
      },
    ],
    notas: 'Llamar al timbre',
    listoA: null,
    totalCentimos: centimos(2450),
    sinIvaCentimos: centimos(2227),
    porQueFallo: null,
    ...cambios,
  };
}

export function uberDeMentira({
  vuelta,
  tiendas,
  secreto = SECRETO_DE_UBER_DE_MENTIRA,
}: {
  readonly vuelta: string;
  readonly tiendas: readonly TiendaDeUber[];
  readonly secreto?: string;
}): { readonly uber: Uber; readonly lo: LoQueApuntaUber } {
  const lo: LoQueApuntaUber = {
    pedidos: new Map(),
    aceptados: [],
    rechazados: [],
    listos: [],
    activadas: [],
    desactivadas: [],
    pausas: [],
    retrasos: [],
    tiempos: [],
    cartas: new Map(),
    enLaTienda: new Map(),
    subidas: [],
    agotados: [],
    noContesta: false,
  };
  // La tienda que se conectó la última: a ella van los pedidos de siempre.
  let conectada = tiendas[0]?.id ?? 'tienda-de-mentira';
  // **Cada conexión, sus tiendas** (las e2e corren a la vez contra la misma API): el código lleva el
  // `state` de la conexión, el token del dueño lo lleva detrás, y sus tiendas también. Así dos locales
  // que conectan a la vez no se quitan la tienda. Y de qué local es cada tienda, al activarla.
  const laDeCadaLocal = new Map<string, string>();
  const elSufijo = (token: string) =>
    token
      .replace(/[^0-9a-z]/gi, '')
      .slice(-8)
      .toLowerCase();
  function siNoContesta() {
    if (lo.noContesta) throw new UberNoContesta(null, 'de mentira');
  }
  const uber: Uber = {
    entorno: 'pruebas',
    vuelta,
    laFirmaEsSuya: (cuerpo, cabecera) => laFirmaEsDeUber(cuerpo, cabecera, secreto),
    direccionParaConectar: (laVuelta, estado) =>
      `${laVuelta}?code=${encodeURIComponent(`codigo-${estado}`)}&state=${encodeURIComponent(estado)}`,
    tokenDelDueno: async (codigo) => `token-del-dueno-${codigo}`,
    tiendasDelDueno: async (token) =>
      tiendas.map((t) => ({ ...t, id: `${t.id}-${elSufijo(token)}` })),
    activar: async (_token, tienda, local) => {
      conectada = tienda;
      laDeCadaLocal.set(local, tienda);
      lo.activadas.push({ tienda, local });
    },
    // Como la tienda de antes del alta: Uber no la ha dejado integrada (0189).
    yaEstaIntegrada: async () => false,
    desactivar: async (tienda) => {
      lo.desactivadas.push(tienda);
    },
    tokenDeEstook: async () => ({
      token: 'token-de-estook',
      caduca: new Date(Date.now() + 86_400_000),
    }),
    traerPedido: async (_token, id) => {
      siNoContesta();
      // `pedido-<local>-…`: el de la tienda que conectó ese local.
      const local = /^pedido-([0-9a-f-]{36})-/.exec(id)?.[1];
      const tienda = (local === undefined ? undefined : laDeCadaLocal.get(local)) ?? conectada;
      return lo.pedidos.get(id) ?? unPedidoDeUber(id, tienda);
    },
    aceptar: async (_token, id) => {
      siNoContesta();
      lo.aceptados.push(id);
    },
    rechazar: async (_token, pedido, motivo) => {
      siNoContesta();
      lo.rechazados.push({ pedido, motivo });
    },
    listo: async (_token, id) => {
      siNoContesta();
      lo.listos.push(id);
    },
    pausar: async (_token, _tienda, hasta) => {
      lo.pausas.push(hasta.toISOString());
    },
    abrir: async () => {
      lo.pausas.push('abierta');
    },
    ponerElTiempo: async (_token, _tienda, minutos) => {
      lo.tiempos.push(minutos);
    },
    retrasar: async (_token, _tienda, minutos) => {
      lo.retrasos.push(minutos);
    },
    traerLaCarta: async (_token, tienda) => {
      siNoContesta();
      return lo.cartas.get(tienda) ?? [...LA_CARTA_QUE_HAY_EN_UBER];
    },
    leerLaCartaEntera: async (_token, tienda) => {
      siNoContesta();
      return structuredClone(lo.enLaTienda.get(tienda) ?? { menus: [], categories: [], items: [] });
    },
    subirLaCarta: async (_token, tienda, carta) => {
      siNoContesta();
      lo.subidas.push({ tienda, carta });
      lo.enLaTienda.set(tienda, structuredClone(carta));
    },
    agotar: async (_token, tienda, plato, hasta, ahora) => {
      siNoContesta();
      const cuando =
        hasta === null
          ? null
          : Number.isFinite(hasta.getTime())
            ? hasta.toISOString()
            : 'sin fecha';
      lo.agotados.push({ tienda, plato, hasta: cuando });
      const suya = lo.enLaTienda.get(tienda) as { items: Record<string, unknown>[] } | undefined;
      for (const item of suya?.items ?? []) {
        if (item['id'] !== plato) continue;
        item['suspension_info'] = cuerpoDelAgotado(hasta, ahora).suspension_info;
      }
    },
  };
  return { uber, lo };
}
