import {
  aCentimos,
  convertir,
  enLaUnidadDelProducto,
  parteDelCoste,
  type ElaboracionDelEscandallo,
  type LineaDelEscandallo,
  type UnidadDelProducto,
} from './escandallo.ts';
import { centimos, porFraccion } from './dinero.ts';
import { sinElIva } from './lo-que-se-vende.ts';
import type { UnidadDeUso } from './referencia.ts';

/**
 * **Lo que resta del almacén un plato vendido** (M20 · 1, decisión 0149).
 *
 * Al cobrar una mesa en Estook TPV, cada plato resta lo que lleva su escandallo, sin que nadie
 * apunte nada. Aquí, sin base ni red, está la cuenta entera; el servidor solo lee, pregunta y apunta
 * (regla 6). Lo que entra en la cuenta:
 *
 *   · **La receta del plato**, de una ración o de una tanda (0092): vender una ración de un puchero
 *     escrito para 25 resta la veinticincoava parte.
 *   · **Lo de dentro de una elaboración**, por lo que rinde: 50 g de una salsa que rinde 2 l restan
 *     la cuarentava parte de lo que lleva.
 *   · **Lo que pide, sale** (0150): 100 g de atún en el escandallo son 100 g de atún del almacén. Lo
 *     que se tira al limpiar se apunta como merma, al recibirlo o al limpiarlo; aquí no se calcula.
 *   · **Lo elegido al pedirlo** (T3 · 2): «sin cebolla» no resta la cebolla de la receta; el «¿Con
 *     qué?» de la copa resta la tónica; cambiar el pan por uno sin gluten hace las dos cosas.
 *   · **Lo vendido a peso**: el escandallo de un plato a peso es el de un kilo, porque su precio es el
 *     del kilo; 150 g de jamón restan 0,15 de su receta.
 *
 * **Un plato sin escandallo no resta nada** y se dice (0095): cuenta en dinero, y en Escandallos sale
 * para crearlo. **Lo que no se puede pasar a la unidad del producto** (300 g de algo que se cuenta por
 * cajas sin decir cuánto trae) tampoco: se resta lo que se sabe y se cuenta lo que falta.
 */

/** Lo que hace falta de un producto para restarlo: su unidad (y lo que trae cada una). */
export interface ProductoQueBaja extends UnidadDelProducto {
  readonly id: string;
}

export interface LibroQueBaja {
  readonly productos: ReadonlyMap<string, ProductoQueBaja>;
  readonly elaboraciones: ReadonlyMap<string, ElaboracionDelEscandallo>;
}

/** Lo que una opción elegida al pedir añade o quita (congelado en la línea al pedirlo). */
export interface OpcionQueBaja {
  readonly anade: {
    readonly productoId: string;
    readonly cantidad: number;
    readonly unidad: UnidadDeUso;
  } | null;
  readonly quita: string | null;
}

export interface PlatoCobrado {
  /** Las unidades de la línea de la cuenta: «2 croquetas». */
  readonly cantidad: number;
  /** Su escandallo hoy. Nulo, o sin líneas: no tiene. */
  readonly receta: {
    readonly lineas: readonly LineaDelEscandallo[];
    /** Para cuántas raciones está escrita: 1, o una tanda. */
    readonly raciones: number | null;
  } | null;
  readonly aPeso: boolean;
  /** Lo que pesó, si se vende a peso. */
  readonly pesoGramos: number | null;
  readonly opciones: readonly OpcionQueBaja[];
}

export interface LoQueBaja {
  /** Cuánto sale de cada producto, en su unidad de uso, en positivo y con cuatro decimales. */
  readonly porProducto: ReadonlyMap<string, number>;
  /** Ingredientes que no se han podido restar: un producto o una elaboración que ya no está, o una unidad que no se convierte. */
  readonly faltan: number;
  /** No tiene escandallo: cuenta en dinero y no resta lo suyo (lo de sus opciones, sí). */
  readonly sinEscandallo: boolean;
}

/** Como el libro: cuatro decimales, que es lo que guarda `movimiento_de_stock.cantidad`. */
export function aCuatroDecimales(n: number): number {
  return Number(n.toFixed(4));
}

const PROFUNDIDAD_MAXIMA = 12;

/** Lo que resta un plato vendido, con todo lo de arriba. */
export function loQueBajaUnPlato(plato: PlatoCobrado, libro: LibroQueBaja): LoQueBaja {
  const porProducto = new Map<string, number>();
  let faltan = 0;

  const sumar = (productoId: string, cuanto: number) => {
    porProducto.set(productoId, (porProducto.get(productoId) ?? 0) + cuanto);
  };

  /** Un producto en una cantidad de receta, a lo que sale del almacén, en la unidad del producto. */
  const unProducto = (productoId: string, cantidad: number, unidad: UnidadDeUso, veces: number) => {
    const producto = libro.productos.get(productoId);
    const enSuUnidad =
      producto === undefined ? null : enLaUnidadDelProducto(cantidad, unidad, producto);
    if (producto === undefined || enSuUnidad === null) {
      faltan += 1;
      return;
    }
    sumar(productoId, enSuUnidad * veces);
  };

  const bajar = (
    lineas: readonly LineaDelEscandallo[],
    veces: number,
    camino: readonly string[],
  ) => {
    for (const linea of lineas) {
      if (linea.productoId !== null) {
        unProducto(linea.productoId, linea.cantidad, linea.unidad, veces);
        continue;
      }
      const id = linea.elaboracionId ?? '';
      const elaboracion = libro.elaboraciones.get(id);
      if (elaboracion === undefined || camino.includes(id) || camino.length >= PROFUNDIDAD_MAXIMA) {
        faltan += 1;
        continue;
      }
      const cuanto = convertir(linea.cantidad, linea.unidad, elaboracion.rindeUnidad);
      if (cuanto === null || !(elaboracion.rindeCantidad > 0)) {
        faltan += 1;
        continue;
      }
      bajar(elaboracion.lineas, (veces * cuanto) / elaboracion.rindeCantidad, [...camino, id]);
    }
  };

  const unidades = Math.max(plato.cantidad, 0);
  const lineas = plato.receta?.lineas ?? [];
  const sinEscandallo = lineas.length === 0;

  if (!sinEscandallo) {
    // «Sin cebolla»: la cebolla de la receta del plato no sale. Solo la de la receta del plato:
    // lo que va dentro de una salsa ya está hecho cuando se pide.
    const quitados = new Set(plato.opciones.flatMap((o) => (o.quita === null ? [] : [o.quita])));
    const lasQueQuedan = lineas.filter((l) => l.productoId === null || !quitados.has(l.productoId));
    const delPeso =
      plato.aPeso && plato.pesoGramos !== null && plato.pesoGramos > 0
        ? plato.pesoGramos / 1000
        : 1;
    const raciones = Math.max(plato.receta?.raciones ?? 1, 1);
    bajar(lasQueQuedan, (unidades * delPeso) / raciones, []);
  }

  // Lo que añade una opción, una vez por cada unidad pedida: dos copas, dos tónicas.
  for (const opcion of plato.opciones) {
    if (opcion.anade === null) continue;
    unProducto(opcion.anade.productoId, opcion.anade.cantidad, opcion.anade.unidad, unidades);
  }

  const redondeado = new Map<string, number>();
  for (const [id, cuanto] of porProducto) {
    const r = aCuatroDecimales(cuanto);
    if (r > 0) redondeado.set(id, r);
  }
  return { porProducto: redondeado, faltan, sinEscandallo };
}

/**
 * **Lo que vuelve de una devolución por «Se cobró de más»** (0149): de lo que restó cada plato, la
 * parte devuelta. Dos de tres cañas devueltas son dos tercios de lo que restaron las tres.
 */
export function loQueVuelve(restado: number, devueltas: number, dePlatos: number): number {
  if (!(dePlatos > 0) || !(devueltas > 0)) return 0;
  return aCuatroDecimales(restado * Math.min(devueltas / dePlatos, 1));
}

/** El motivo de devolución con el que el género vuelve al almacén: el único que no llegó a salir. */
export const VUELVE_AL_ALMACEN_CON = 'de_mas' as const;

// ═══ Lo vendido, plato a plato (Negocio › Ventas › Por producto) ═══════════════════

/**
 * **Lo que se corrigió de un plato después de cobrarlo** (la Auditoría 3, 16.1): «Por producto»
 * contaba lo que bajó del almacén, y una caña devuelta seguía saliendo como vendida.
 */
export interface LoCorregidoDeUnaLinea {
  /** Su ticket se anuló: nunca debió existir (Anexo 4.5). */
  readonly anulada: boolean;
  /** Unidades devueltas, con cualquier motivo. */
  readonly devueltas: number;
  /** De ellas, las que volvieron al almacén: solo con «Se cobró de más» (0149). */
  readonly alAlmacen: number;
  /** Lo devuelto, con IVA, en céntimos. */
  readonly devuelto: number;
}

/**
 * **Lo cobrado, menos lo que se anuló y lo que se devolvió.** El ticket anulado sale entero; lo
 * devuelto resta sus unidades y su dinero; **el coste solo baja con lo que volvió al almacén**: un
 * plato «mal hecho» se cocinó y se gastó, aunque se devolviera el dinero. Los platos de un menú van
 * con su menú, en la misma proporción. **Un plato devuelto de un menú repartido para llevar** (0185,
 * 1 · 2: el ticket lo lleva con su parte del precio) resta su dinero del menú, que es donde está.
 */
export function sinLoCorregido(
  lineas: readonly LineaCobrada[],
  corregido: ReadonlyMap<string, LoCorregidoDeUnaLinea>,
): LineaCobrada[] {
  const deLaLinea = new Map(lineas.map((l) => [l.lineaId, l]));
  const parte = (de: number, sobre: number) =>
    sobre > 0 ? Math.min(1, Math.max(0, de / sobre)) : 0;
  // Lo devuelto de un plato de un menú que su línea no tiene (va en el menú): se resta del menú.
  const delMenu = new Map<string, number>();
  for (const l of lineas) {
    const propia = corregido.get(l.lineaId);
    if (l.menuDe === null || propia === undefined || propia.anulada) continue;
    const deMas = propia.devuelto - l.importeCentimos;
    if (deMas > 0) delMenu.set(l.menuDe, (delMenu.get(l.menuDe) ?? 0) + deMas);
  }
  const salida: LineaCobrada[] = [];
  for (const l of lineas) {
    const propia = corregido.get(l.lineaId);
    const padre = l.menuDe === null ? undefined : deLaLinea.get(l.menuDe);
    const delPadre = padre === undefined ? undefined : corregido.get(padre.lineaId);
    if (propia?.anulada === true || delPadre?.anulada === true) continue;
    if (propia !== undefined && (propia.devueltas > 0 || propia.devuelto > 0)) {
      const vuelve = parte(propia.alAlmacen, l.cantidad);
      salida.push({
        ...l,
        cantidad: Math.max(0, l.cantidad - propia.devueltas),
        importeCentimos: Math.max(0, l.importeCentimos - propia.devuelto),
        costeMilesimas:
          l.costeMilesimas === null ? null : porFraccion(centimos(l.costeMilesimas), 1 - vuelve),
      });
    } else if (
      padre !== undefined &&
      delPadre !== undefined &&
      (delPadre.devueltas > 0 || delPadre.devuelto > 0)
    ) {
      const devueltas = parte(delPadre.devueltas, padre.cantidad);
      const vuelve = parte(delPadre.alAlmacen, padre.cantidad);
      const dinero = parte(delPadre.devuelto, padre.importeCentimos);
      salida.push({
        ...l,
        // Las unidades, al entero más cercano (no es dinero); el dinero y el coste, con su motor.
        cantidad: Math.floor(l.cantidad * (1 - devueltas) + 0.5),
        importeCentimos: porFraccion(centimos(l.importeCentimos), 1 - dinero),
        costeMilesimas:
          l.costeMilesimas === null ? null : porFraccion(centimos(l.costeMilesimas), 1 - vuelve),
      });
    } else salida.push(l);
  }
  return salida.map((l) => {
    const deSusPlatos = delMenu.get(l.lineaId);
    return deSusPlatos === undefined
      ? l
      : { ...l, importeCentimos: Math.max(0, l.importeCentimos - deSusPlatos) };
  });
}

/** Un plato cobrado, como lo guardó `linea_bajada`. */
export interface LineaCobrada {
  readonly lineaId: string;
  readonly platoId: string | null;
  readonly menuId: string | null;
  /** La línea del menú, si es un plato elegido dentro de un menú. */
  readonly menuDe: string | null;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly cantidad: number;
  /** Lo cobrado, con IVA, en céntimos. */
  readonly importeCentimos: number;
  readonly estado: 'bajada' | 'sin_escandallo' | 'sin_plato';
  /** Lo que costó lo que salió, en milésimas de céntimo. Nulo si no se sabe. */
  readonly costeMilesimas: number | null;
}

export interface ProductoVendido {
  /** El plato, `menu:<id>` o `libre:<nombre>`. */
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly uds: number;
  /** Sin IVA, en céntimos. */
  readonly ventas: number;
  /** Lo que costó lo que salió, en céntimos. Nulo si falta algo (sin escandallo, sin precio). */
  readonly coste: number | null;
  /** El coste sobre lo vendido sin IVA, con un decimal. */
  readonly foodCost: number | null;
  readonly sinEscandallo: boolean;
}

export interface LoVendidoPorProducto {
  readonly productos: readonly ProductoVendido[];
  /** La suma de las ventas de cada fila: la tabla suma exactamente esto. */
  readonly ventas: number;
  /** La suma del coste de las filas que lo saben. */
  readonly coste: number;
  /** Lo vendido de esas mismas filas: el food cost se calcula solo con ellas. */
  readonly ventasConCoste: number;
  readonly foodCost: number | null;
  /** Platos (distintos) vendidos sin escandallo. */
  readonly sinEscandallo: number;
}

/**
 * El coste sobre lo vendido, en puntos y con un decimal: 29,0 %. Es la misma cuenta que «la carne es
 * el 62 %» de Escandallos (`parteDelCoste`): un solo sitio redondea.
 */
export function elFoodCost(coste: number, ventas: number): number | null {
  return parteDelCoste(coste, ventas);
}

/**
 * **Lo cobrado, junto por plato** (0149). Un menú es una fila, con lo que cuestan los platos que se
 * eligieron dentro y lo que cobraron de suplemento; el plato de dentro no sale aparte (ya lo cuenta su
 * menú). Lo que no se sabe lo que costó —sin escandallo, sin precio, un artículo libre— va sin coste y
 * no entra en el food cost: **no se da un coste falso** (Plan, M9).
 *
 * Las ventas de cada fila se pasan a sin IVA una vez, sobre su total, y el total es **la suma de las
 * filas**: la tabla y su total cuadran al céntimo.
 */
export function loVendidoPorProducto(
  lineas: readonly LineaCobrada[],
  iva: number | null,
): LoVendidoPorProducto {
  const deLaLinea = new Map(lineas.map((l) => [l.lineaId, l]));
  const clave = (l: LineaCobrada): string => {
    if (l.menuDe !== null) {
      const menu = deLaLinea.get(l.menuDe);
      if (menu !== undefined && menu.menuDe === null) return clave(menu);
    }
    if (l.platoId !== null) return l.platoId;
    if (l.menuId !== null) return `menu:${l.menuId}`;
    return `libre:${l.nombre}`;
  };
  const juntos = new Map<
    string,
    {
      nombre: string;
      seccion: string | null;
      uds: number;
      conIva: number;
      milesimas: number;
      completo: boolean;
      sinEscandallo: boolean;
    }
  >();
  for (const l of lineas) {
    const id = clave(l);
    const fila = juntos.get(id) ?? {
      nombre: l.nombre,
      seccion: l.menuId !== null && l.platoId === null ? 'Menús' : l.seccion,
      uds: 0,
      conIva: 0,
      milesimas: 0,
      completo: true,
      sinEscandallo: false,
    };
    const dentroDeOtro = l.menuDe !== null && id !== (l.platoId ?? '');
    if (!dentroDeOtro) {
      fila.uds += l.cantidad;
      // La fila se llama como su línea principal, y va en su sección, no en la de un plato de dentro.
      if (l.menuDe === null) {
        fila.nombre = l.nombre;
        fila.seccion = l.menuId !== null && l.platoId === null ? 'Menús' : l.seccion;
      }
    }
    fila.conIva += l.importeCentimos;
    if (l.estado === 'bajada') {
      if (l.costeMilesimas === null) fila.completo = false;
      else fila.milesimas += l.costeMilesimas;
    } else if (l.estado === 'sin_escandallo') {
      fila.completo = false;
      fila.sinEscandallo = true;
    } else if (l.menuId === null) {
      // Un artículo libre: no se sabe qué lleva.
      fila.completo = false;
    }
    juntos.set(id, fila);
  }

  const productos: ProductoVendido[] = [...juntos.entries()]
    // Lo devuelto entero, sin coste que contar, ya no se vendió.
    .filter(([, f]) => f.uds > 0 || f.conIva > 0 || f.milesimas > 0 || !f.completo)
    .map(([id, f]) => {
      const ventas = sinElIva(f.conIva, iva);
      const coste = f.completo ? Number(aCentimos(f.milesimas)) : null;
      return {
        id,
        nombre: f.nombre,
        seccion: f.seccion,
        uds: f.uds,
        ventas,
        coste,
        foodCost: coste === null ? null : elFoodCost(coste, ventas),
        sinEscandallo: f.sinEscandallo,
      };
    });
  productos.sort(
    (a, b) => b.ventas - a.ventas || b.uds - a.uds || a.nombre.localeCompare(b.nombre),
  );

  const conCoste = productos.filter((p) => p.coste !== null);
  const coste = conCoste.reduce((s, p) => s + (p.coste ?? 0), 0);
  const ventasConCoste = conCoste.reduce((s, p) => s + p.ventas, 0);
  return {
    productos,
    ventas: productos.reduce((s, p) => s + p.ventas, 0),
    coste,
    ventasConCoste,
    foodCost: elFoodCost(coste, ventasConCoste),
    sinEscandallo: productos.filter((p) => p.sinEscandallo).length,
  };
}
