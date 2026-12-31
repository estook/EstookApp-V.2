import {
  PLATOS_DE_UN_PEDIDO_ONLINE,
  UNIDADES_DE_UN_PLATO_ONLINE,
  esUnaLenguaDeLaCarta,
  laCuentaDelPedidoOnline,
  loQueFaltaPorElegir,
  losAlergenosJuntos,
  type Alergeno,
  type LaCuentaDelPedidoOnline,
  type LenguaDeLaCarta,
} from '@estook/dominio';
import {
  laLlaveDelEnlace,
  type LaLlave,
  type LaTienda,
  type OpcionEnLaTienda,
  type PlatoEnLaTienda,
} from './laTienda.ts';

/**
 * **Lo que lleva el pedido**, en el móvil del cliente (0265). Solo ids y cantidades: los nombres y los precios
 * salen siempre de la tienda de ahora, así que un precio que cambia se ve antes de pedir, y nunca después.
 */
export interface LineaDelCarrito {
  readonly platoId: string;
  readonly opciones: readonly string[];
  readonly cantidad: number;
}
export type ElCarrito = readonly LineaDelCarrito[];

const mismaLinea = (a: LineaDelCarrito, platoId: string, opciones: readonly string[]) =>
  a.platoId === platoId &&
  a.opciones.length === opciones.length &&
  a.opciones.every((o) => opciones.includes(o));

/** Suma (o quita) unidades de un plato con esas opciones. Lo que se queda en cero, sale. */
export function anadir(
  carrito: ElCarrito,
  platoId: string,
  opciones: readonly string[],
  cuantas: number,
): ElCarrito {
  const i = carrito.findIndex((l) => mismaLinea(l, platoId, opciones));
  if (i < 0) {
    if (cuantas <= 0 || carrito.length >= PLATOS_DE_UN_PEDIDO_ONLINE) return carrito;
    return [
      ...carrito,
      { platoId, opciones, cantidad: Math.min(cuantas, UNIDADES_DE_UN_PLATO_ONLINE) },
    ];
  }
  return carrito.flatMap((l, j) => {
    if (j !== i) return [l];
    const cantidad = Math.min(l.cantidad + cuantas, UNIDADES_DE_UN_PLATO_ONLINE);
    return cantidad <= 0 ? [] : [{ ...l, cantidad }];
  });
}

export function cuantasUnidades(carrito: ElCarrito, platoId?: string): number {
  return carrito
    .filter((l) => platoId === undefined || l.platoId === platoId)
    .reduce((suma, l) => suma + l.cantidad, 0);
}

export interface LineaParaVer extends LineaDelCarrito {
  readonly plato: PlatoEnLaTienda;
  readonly elegidas: readonly OpcionEnLaTienda[];
  readonly precioCentimos: number;
  readonly importeCentimos: number;
  readonly alergenos: readonly Alergeno[];
}

/** El precio de una unidad con lo elegido, como lo hace el servidor: nunca por debajo de cero. */
export function elPrecioDe(plato: PlatoEnLaTienda, elegidas: readonly OpcionEnLaTienda[]): number {
  return Math.max(
    0,
    elegidas.reduce((suma, o) => suma + o.precioCentimos, plato.precioCentimos),
  );
}

export function lasElegidas(
  plato: PlatoEnLaTienda,
  opciones: readonly string[],
): readonly OpcionEnLaTienda[] {
  const todas = new Map(plato.grupos.flatMap((g) => g.opciones.map((o) => [o.id, o] as const)));
  return opciones.flatMap((o) => todas.get(o) ?? []);
}

/**
 * El carrito con la tienda de ahora: las líneas que se pueden pedir y **lo que ya no** (se ha agotado, se ha
 * quitado de la venta o ha cambiado sus opciones), con su nombre si aún se sabe.
 */
export function elCarritoDeAhora(
  carrito: ElCarrito,
  tienda: LaTienda,
  agotados: readonly string[],
): {
  readonly lineas: readonly LineaParaVer[];
  readonly fuera: readonly { readonly linea: LineaDelCarrito; readonly nombre: string | null }[];
} {
  const platos = new Map(tienda.secciones.flatMap((s) => s.platos.map((p) => [p.id, p] as const)));
  const lineas: LineaParaVer[] = [];
  const fuera: { linea: LineaDelCarrito; nombre: string | null }[] = [];
  for (const linea of carrito) {
    const plato = platos.get(linea.platoId);
    if (
      plato === undefined ||
      plato.agotado ||
      agotados.includes(plato.id) ||
      loQueFaltaPorElegir(plato.grupos, linea.opciones) !== null
    ) {
      fuera.push({ linea, nombre: plato?.nombre ?? null });
      continue;
    }
    const elegidas = lasElegidas(plato, linea.opciones);
    const precioCentimos = elPrecioDe(plato, elegidas);
    lineas.push({
      ...linea,
      plato,
      elegidas,
      precioCentimos,
      importeCentimos: precioCentimos * linea.cantidad,
      alergenos: losAlergenosJuntos(plato.alergenos, ...elegidas.map((o) => o.alergenos)),
    });
  }
  return { lineas, fuera };
}

/** La cuenta, con las mismas reglas que el servidor: si no saliera igual, el pedido no entraría. */
export function laCuenta(
  lineas: readonly LineaParaVer[],
  tienda: LaTienda,
  como: 'recoge' | 'domicilio',
): LaCuentaDelPedidoOnline {
  return laCuentaDelPedidoOnline({
    platos: lineas.map((l) => ({
      cantidad: l.cantidad,
      precioCentimos: l.precioCentimos,
      deBeber: l.plato.deBeber,
    })),
    como,
    envase: tienda.envase,
    envioCentimos: tienda.envioCentimos,
    envioGratisDesde: tienda.envioGratisDesde,
    pedidoMinimoCentimos: tienda.pedidoMinimoCentimos,
  });
}

/** Con qué billetes puede pagar: «Justo» y los que cubren el total. */
export function losBilletes(totalCentimos: number): readonly number[] {
  const billetes = [1000, 2000, 5000, 10000].filter((b) => b > totalCentimos);
  return billetes.slice(0, 3);
}

// ═══ Lo que se guarda en su móvil ════════════════════════════════════════════

/**
 * Lo que el cliente está pidiendo, para que recargar la página no lo borre: **el carrito y el
 * idioma que ha elegido, y nada más**. Sin
 * nombre, ni teléfono, ni dirección. Se va al cerrar la pestaña (Ley 34/2002, art. 22.2: es lo que hace falta
 * para lo que ha pedido, y no necesita permiso). En un marco dentro de otra web puede no dejar: entonces no
 * se guarda y todo lo demás funciona igual.
 */
const clave = (local: string) => `estook.pedir.${local}`;

/** El idioma que ha elegido él, para que recargar no se lo cambie. Sin elegir, el de su móvil. */
export function guardarLaLengua(local: string, lengua: LenguaDeLaCarta): void {
  try {
    window.sessionStorage.setItem(`${clave(local)}.lengua`, lengua);
  } catch {
    // Sin sitio donde guardarlo: vale mientras la página esté abierta.
  }
}

export function leerLaLengua(local: string): LenguaDeLaCarta | null {
  try {
    const suya = window.sessionStorage.getItem(`${clave(local)}.lengua`);
    return esUnaLenguaDeLaCarta(suya) ? suya : null;
  } catch {
    return null;
  }
}

/**
 * El pedido en marcha de quien pide **dentro de la web del local**: al recargarla, el marco pierde su
 * dirección. Se va al cerrar la pestaña, como el carrito.
 */
export function guardarMiPedido(local: string, llave: LaLlave | null): void {
  try {
    if (llave === null) window.sessionStorage.removeItem(`${clave(local)}.mio`);
    else window.sessionStorage.setItem(`${clave(local)}.mio`, JSON.stringify(llave));
  } catch {
    // Sin sitio donde guardarlo: queda el enlace de la propia página.
  }
}

export function leerMiPedido(local: string): LaLlave | null {
  try {
    const l = JSON.parse(
      window.sessionStorage.getItem(`${clave(local)}.mio`) ?? 'null',
    ) as Partial<LaLlave> | null;
    // Por el mismo colador que un enlace: con otra forma, no se usa.
    return l === null ? null : laLlaveDelEnlace(`#/mi-pedido?p=${l.id ?? ''}&c=${l.clave ?? ''}`);
  } catch {
    return null;
  }
}

/**
 * **Su pedido en marcha** (0268): la llave del último, para volver a él si se cierra la página, se va la luz o se
 * pierde internet. Solo la llave: ni nombre, ni teléfono, ni dirección. Se borra al acabar, y a las doce horas ya
 * no vale. Con `sinSaber`, se mandó y no llegó la respuesta: al volver, se pregunta si entró.
 */
interface ElPedidoEnMarcha {
  readonly llave: LaLlave;
  readonly sinSaber: boolean;
}
const DOCE_HORAS = 12 * 60 * 60_000;

export function guardarElEnMarcha(local: string, en: ElPedidoEnMarcha | null): void {
  try {
    if (en === null) window.localStorage.removeItem(`${clave(local)}.en-marcha`);
    else {
      window.localStorage.setItem(
        `${clave(local)}.en-marcha`,
        JSON.stringify({ ...en, desde: Date.now() }),
      );
    }
  } catch {
    // Sin sitio donde guardarlo: queda el enlace de la propia página, y el de su correo.
  }
}

export function leerElEnMarcha(local: string): ElPedidoEnMarcha | null {
  try {
    const en = JSON.parse(window.localStorage.getItem(`${clave(local)}.en-marcha`) ?? 'null') as
      (Partial<ElPedidoEnMarcha> & { desde?: unknown }) | null;
    if (en === null) return null;
    const llave = laLlaveDelEnlace(
      `#/mi-pedido?p=${en.llave?.id ?? ''}&c=${en.llave?.clave ?? ''}`,
    );
    if (llave === null || typeof en.desde !== 'number' || Date.now() - en.desde > DOCE_HORAS) {
      window.localStorage.removeItem(`${clave(local)}.en-marcha`);
      return null;
    }
    return { llave, sinSaber: en.sinSaber === true };
  } catch {
    return null;
  }
}

/** Se olvida solo si es ese: el que se mira puede ser uno viejo, abierto desde un correo. */
export function olvidarElEnMarcha(local: string, id: string): void {
  if (leerElEnMarcha(local)?.llave.id === id) guardarElEnMarcha(local, null);
}

export function leerElCarrito(local: string): ElCarrito {
  try {
    const guardado: unknown = JSON.parse(window.sessionStorage.getItem(clave(local)) ?? '[]');
    if (!Array.isArray(guardado)) return [];
    return guardado.flatMap((l: Partial<LineaDelCarrito> | null): LineaDelCarrito[] =>
      typeof l?.platoId === 'string' &&
      Array.isArray(l.opciones) &&
      l.opciones.every((o) => typeof o === 'string') &&
      Number.isInteger(l.cantidad) &&
      Number(l.cantidad) > 0
        ? [{ platoId: l.platoId, opciones: l.opciones, cantidad: Number(l.cantidad) }]
        : [],
    );
  } catch {
    return [];
  }
}

export function guardarElCarrito(local: string, carrito: ElCarrito): void {
  try {
    if (carrito.length === 0) window.sessionStorage.removeItem(clave(local));
    else window.sessionStorage.setItem(clave(local), JSON.stringify(carrito));
  } catch {
    // Sin sitio donde guardarlo: vive mientras la página esté abierta.
  }
}

// ═══ Mientras paga ═══════════════════════════════════════════════════════════

/**
 * **Lo que hace falta para volver de la página de pago** (0267), que es de otra web: la llave de su pedido y lo
 * que había escrito, por si no paga y quiere cambiar algo. Se borra al volver, y a la hora ya no vale. La
 * dirección de vuelta no lleva la llave: pasa por otra empresa.
 */
interface LoQueEstaPagando {
  readonly llave: LaLlave;
  readonly datos: unknown;
  readonly como: 'recoge' | 'domicilio';
  readonly desde: number;
}
const UNA_HORA = 60 * 60_000;

/** Nula: ya no hace falta. */
export function guardarLoQuePaga(local: string, lo: Omit<LoQueEstaPagando, 'desde'> | null): void {
  try {
    if (lo === null) window.localStorage.removeItem(`${clave(local)}.pagando`);
    else {
      window.localStorage.setItem(
        `${clave(local)}.pagando`,
        JSON.stringify({ ...lo, desde: Date.now() }),
      );
    }
  } catch {
    // Sin sitio donde guardarlo: al volver, la página dice dónde mirar cómo va.
  }
}

export function leerLoQuePaga(local: string): LoQueEstaPagando | null {
  try {
    const lo = JSON.parse(
      window.localStorage.getItem(`${clave(local)}.pagando`) ?? 'null',
    ) as Partial<LoQueEstaPagando> | null;
    const llave = laLlaveDelEnlace(
      `#/mi-pedido?p=${lo?.llave?.id ?? ''}&c=${lo?.llave?.clave ?? ''}`,
    );
    const desde = lo?.desde;
    if (lo === null || llave === null || typeof desde !== 'number') return null;
    if (Date.now() - desde > UNA_HORA) {
      window.localStorage.removeItem(`${clave(local)}.pagando`);
      return null;
    }
    return {
      llave,
      datos: lo.datos ?? null,
      como: lo.como === 'domicilio' ? 'domicilio' : 'recoge',
      desde,
    };
  } catch {
    return null;
  }
}
