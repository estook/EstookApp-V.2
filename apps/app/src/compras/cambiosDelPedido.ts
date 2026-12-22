import type { LineaDelPedido, ProductoDelProveedor, UnPedido } from './contrato.ts';

/**
 * Lo que se cambia en un pedido mientras se guarda solo (0199, 24).
 *
 * En la pantalla se ve **lo último leído con lo tuyo encima**, y no una copia: si un cocinero lo
 * rellena a la vez que su jefe lo mira, lo de los dos se junta. De cada producto solo se apunta lo
 * que se ha tocado.
 */
export interface LineaEnPantalla {
  readonly productoId: string;
  readonly producto: string;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly hayAhora: number;
  /** En formatos. */
  readonly cantidad: number;
  readonly precioCentimos: number | null;
  readonly nota: string | null;
}

interface CambioDeLinea {
  /** El producto, por si todavía no estaba en el pedido. */
  readonly de: LineaEnPantalla;
  readonly cantidad?: number;
  readonly precioCentimos?: number | null;
}

export interface Cambios {
  readonly lineas: Readonly<Record<string, CambioDeLinea>>;
  readonly llegaEl?: string | null;
  readonly notas?: string | null;
}

export const SIN_CAMBIOS: Cambios = { lineas: {} };

export function hayCambios(c: Cambios): boolean {
  return Object.keys(c.lineas).length > 0 || c.llegaEl !== undefined || c.notas !== undefined;
}

export function comoLinea(l: LineaDelPedido): LineaEnPantalla {
  return { ...sinCantidad(l), cantidad: l.cantidad, nota: l.nota };
}

export function sinCantidad(p: ProductoDelProveedor): LineaEnPantalla {
  return {
    productoId: p.productoId,
    producto: p.producto,
    formato: p.formato,
    factor: p.factor,
    unidadDeUso: p.unidadDeUso,
    hayAhora: p.hayAhora,
    cantidad: 0,
    precioCentimos: p.precioCentimos ?? null,
    nota: null,
  };
}

/** Lo leído con los cambios encima. Lo que se queda a cero sale del pedido. */
export function componer(
  leidas: readonly LineaDelPedido[],
  cambios: Cambios,
): readonly LineaEnPantalla[] {
  const estan = new Set(leidas.map((l) => l.productoId));
  const nuevas = Object.values(cambios.lineas)
    .filter((c) => !estan.has(c.de.productoId))
    .map((c) => c.de);
  return [...leidas.map(comoLinea), ...nuevas]
    .map((l) => {
      const c = cambios.lineas[l.productoId];
      return c === undefined
        ? l
        : {
            ...l,
            cantidad: c.cantidad ?? l.cantidad,
            precioCentimos: c.precioCentimos === undefined ? l.precioCentimos : c.precioCentimos,
          };
    })
    .filter((l) => l.cantidad > 0);
}

/** Un cambio más de un producto, encima de los que ya tenía. */
export function conLaLinea(
  cambios: Cambios,
  de: LineaEnPantalla,
  que: Pick<CambioDeLinea, 'cantidad' | 'precioCentimos'>,
): Cambios {
  return {
    ...cambios,
    lineas: {
      ...cambios.lineas,
      [de.productoId]: { ...cambios.lineas[de.productoId], de, ...que },
    },
  };
}

/** Lo que falta por guardar: lo que ha cambiado desde que salió lo que se ha guardado. */
export function loQueQueda(ahora: Cambios, guardado: Cambios): Cambios {
  const lineas = Object.fromEntries(
    Object.entries(ahora.lineas).filter(([id, c]) => guardado.lineas[id] !== c),
  );
  return {
    lineas,
    ...(ahora.llegaEl === undefined || ahora.llegaEl === guardado.llegaEl
      ? {}
      : { llegaEl: ahora.llegaEl }),
    ...(ahora.notas === undefined || ahora.notas === guardado.notas ? {} : { notas: ahora.notas }),
  };
}

/** El pedido entero, como lo pide `cambiar_pedido`. El precio, solo el que se ha escrito aquí. */
export function comoSeManda(datos: UnPedido, cambios: Cambios) {
  return {
    pedido_id: datos.pedido.id,
    lineas: componer(datos.lineas, cambios).map((l) => {
      const precio = cambios.lineas[l.productoId]?.precioCentimos;
      return {
        producto_id: l.productoId,
        cantidad: l.cantidad,
        nota: l.nota,
        ...(precio === undefined ? {} : { precio_centimos: precio }),
      };
    }),
    ...(cambios.llegaEl === undefined ? {} : { llega_el: cambios.llegaEl }),
    ...(cambios.notas === undefined ? {} : { notas: cambios.notas }),
    // Una API de antes no la trae, y no la entiende.
    ...(datos.pedido.version === undefined ? {} : { version: datos.pedido.version }),
  };
}

/** Lo leído, ya con lo que se acaba de guardar: así no hace falta volver a leerlo a cada toque. */
export function yaGuardado(
  datos: UnPedido,
  cambios: Cambios,
  version: string | undefined,
): UnPedido {
  const deAntes = new Map(datos.lineas.map((l) => [l.productoId, l] as const));
  return {
    ...datos,
    pedido: {
      ...datos.pedido,
      ...(version === undefined ? {} : { version }),
      ...(cambios.llegaEl === undefined ? {} : { llegaEl: cambios.llegaEl }),
      ...(cambios.notas === undefined ? {} : { notas: cambios.notas }),
    },
    lineas: componer(datos.lineas, cambios).map((l) => ({
      id: l.productoId,
      pesoVariable: false,
      comoSePide: '',
      ...deAntes.get(l.productoId),
      ...l,
    })),
  };
}
