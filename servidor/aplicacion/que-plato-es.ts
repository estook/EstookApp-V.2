import {
  centimos,
  esDeBebidas,
  esUnSuplementoDelPedido,
  porFraccion,
  repartirElTotalDelPedido,
  sinAcentos,
  type LineaCobrada,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { NOMBRE_DE_LA_LINEA_DE_GLOVO } from './glovo.ts';
import { comoLista } from './listas.ts';
import type { LineaVendida } from './lo-que-se-vende.ts';
import { NOMBRE_DE_LA_LINEA_DEL_TOTAL } from './uber-eats.ts';

/**
 * **Qué plato es cada venta** (0198; lección 343). Richi, 19-dic: «el chuletón se repite dos veces,
 * pero es el mismo plato». Una venta puede llegar sin decir de qué plato es:
 *
 *   · **la de una plataforma** (Uber Eats, Glovo): su línea de la cuenta lleva el nombre, a 0 €, y el
 *     dinero del pedido va en una línea aparte (0183). El plato lo sabe lo que bajó del almacén (0193)
 *   · **la que solo tiene el nombre**: la de un plato que la plataforma mandó sin decir cuál es, o un
 *     artículo escrito a mano
 *
 * Sin esto, lo vendido se partía en dos filas del mismo plato. Aquí se dice de quién es cada una, **al
 * leer**: no se escribe nada, así que ni lo vendido, ni el almacén, ni un ticket cambian, y vale
 * también para lo vendido antes. Por orden: el plato de la línea, el que bajó del almacén y, si no, el
 * que se llama igual en la carta, que es uno solo (dos platos no pueden llamarse igual en un local).
 */

/** Un plato de la carta, con lo que hace falta para reconocerlo y contarlo. */
export interface PlatoDeLaCarta {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly precioCentimos: number | null;
}

/** Lo que bajó del almacén por una línea de un pedido de una plataforma (0193). */
export interface LoQueBajo {
  readonly platoId: string | null;
  /** Su parte del total del pedido, con IVA. */
  readonly importeCentimos: number;
}

/** Una venta, con su plato puesto y lo que se cobró por ella. */
export interface VentaDeUnPlato extends LineaVendida {
  /** Su parte del total del pedido, con IVA; nula si no es de una plataforma (vale su precio). */
  readonly importeDelPedido: number | null;
}

/** Los platos de la carta del local, por su id y por su nombre. Los archivados también: se vendieron. */
export async function laCartaParaReconocer(
  contexto: Contexto,
  localId: string,
): Promise<readonly PlatoDeLaCarta[]> {
  const filas = await contexto.sql<
    { id: string; nombre: string; seccion: string | null; precio: number | null }[]
  >`
    select p.id::text as id, p.nombre, s.nombre as seccion, p.precio_centimos as precio
      from estook.plato p
      left join estook.seccion_de_carta s on s.id = p.seccion_id
     where p.local_id = ${localId}::uuid
  `;
  return filas.map((f) => ({
    id: f.id,
    nombre: f.nombre,
    seccion: f.seccion,
    precioCentimos: f.precio,
  }));
}

/** Quién es un plato: por su id, y si no, por su nombre (sin mirar tildes ni mayúsculas). */
export function comoReconocer(
  carta: readonly PlatoDeLaCarta[],
): (id: string | null, nombre: string) => PlatoDeLaCarta | null {
  const porId = new Map(carta.map((p) => [p.id, p]));
  const clave = (nombre: string) => sinAcentos(nombre).trim();
  const porNombre = new Map(carta.map((p) => [clave(p.nombre), p]));
  return (id, nombre) =>
    (id === null ? undefined : porId.get(id)) ?? porNombre.get(clave(nombre)) ?? null;
}

/** La línea de lo que pagó el cliente en un pedido de una plataforma: no se cocina ni es un plato. */
export function esLaLineaDelTotal(l: {
  readonly destino: string;
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly nombre: string;
}): boolean {
  return (
    l.destino === 'ninguno' &&
    l.platoId === null &&
    l.menuId === null &&
    (l.nombre.startsWith(NOMBRE_DE_LA_LINEA_DEL_TOTAL) ||
      l.nombre.startsWith(NOMBRE_DE_LA_LINEA_DE_GLOVO))
  );
}

/**
 * **Lo vendido, cada venta con su plato**, y el total de cada pedido de una plataforma en sus platos:
 * lo mismo que suma «Por producto» (0193). Lo que suman todas no cambia ni un céntimo.
 */
export function ponerSuPlato(
  vendidas: readonly LineaVendida[],
  carta: readonly PlatoDeLaCarta[],
  bajadas: ReadonlyMap<string, LoQueBajo>,
): VentaDeUnPlato[] {
  const quienEs = comoReconocer(carta);
  const totalDe = new Map<string, number>();
  for (const l of vendidas) {
    if (!esLaLineaDelTotal(l)) continue;
    totalDe.set(l.cuentaId, (totalDe.get(l.cuentaId) ?? 0) + l.precioCentimos * l.cantidad);
  }
  const platosDe = new Map<string, LineaVendida[]>();
  for (const l of vendidas) {
    if (!totalDe.has(l.cuentaId) || esLaLineaDelTotal(l)) continue;
    platosDe.set(l.cuentaId, [...(platosDe.get(l.cuentaId) ?? []), l]);
  }

  // Cada plato del pedido, con su parte: la que se guardó al aceptarlo. Si no está (un pedido de antes
  // de la 0169, o de Glovo, que aún no baja del almacén), la misma cuenta con los precios de la carta.
  const importeDe = new Map<string, number>();
  for (const [cuentaId, platos] of platosDe) {
    const total = totalDe.get(cuentaId) ?? 0;
    const guardadas = platos.map((l) => bajadas.get(l.lineaId)?.importeCentimos ?? 0);
    const partes =
      guardadas.reduce((s, i) => s + i, 0) === total
        ? guardadas
        : repartirElTotalDelPedido(
            total,
            platos.map(
              (l) =>
                (quienEs(bajadas.get(l.lineaId)?.platoId ?? null, l.nombre)?.precioCentimos ?? 0) *
                l.cantidad,
            ),
          );
    platos.forEach((l, i) => importeDe.set(l.lineaId, partes[i] ?? 0));
  }

  return vendidas.flatMap((l): VentaDeUnPlato[] => {
    // El total ya está en sus platos. Un pedido sin ningún plato se queda con su línea.
    if (esLaLineaDelTotal(l) && platosDe.has(l.cuentaId)) return [];
    const importeDelPedido = importeDe.get(l.lineaId) ?? null;
    if (l.platoId !== null || l.menuId !== null) return [{ ...l, importeDelPedido }];
    const suyo = quienEs(bajadas.get(l.lineaId)?.platoId ?? null, l.nombre);
    if (suyo === null) return [{ ...l, importeDelPedido }];
    return [
      {
        ...l,
        platoId: suyo.id,
        nombre: suyo.nombre,
        seccion: suyo.seccion,
        // Un pedido de una plataforma va entero a la cocina: lo que es una bebida lo dice su sección.
        destino:
          importeDelPedido !== null && suyo.seccion !== null && esDeBebidas(suyo.seccion)
            ? 'barra'
            : l.destino,
        importeDelPedido,
      },
    ];
  });
}

/**
 * Lo vendido en un local, cada venta con su plato. Si todas lo dicen ya, no se lee nada más. **Sin el envío a
 * domicilio** (0257): es una venta y suma en las ventas, pero no es un plato de la carta.
 */
export async function conSuPlato(
  contexto: Contexto,
  localId: string,
  todas: readonly LineaVendida[],
): Promise<VentaDeUnPlato[]> {
  const vendidas = todas.filter((l) => !esUnSuplementoDelPedido(l));
  const sinPlato = vendidas.filter((l) => l.platoId === null && l.menuId === null);
  if (sinPlato.length === 0) return vendidas.map((l) => ({ ...l, importeDelPedido: null }));
  const [carta, filas] = await Promise.all([
    laCartaParaReconocer(contexto, localId),
    contexto.sql<{ linea_id: string; plato_id: string | null; importe: number }[]>`
      select b.linea_id::text as linea_id, b.plato_id::text as plato_id,
             b.importe_centimos as importe
        from estook.linea_bajada b
       where b.local_id = ${localId}::uuid
         and b.linea_id = any (${comoLista(sinPlato.map((l) => l.lineaId))}::text::uuid[])
    `,
  ]);
  return ponerSuPlato(
    vendidas,
    carta,
    new Map(filas.map((f) => [f.linea_id, { platoId: f.plato_id, importeCentimos: f.importe }])),
  );
}

/**
 * **Lo mismo en «Por producto»**, que lee lo cobrado que bajó del almacén: la venta que se quedó solo
 * con el nombre, en la fila de su plato. Si no bajó nada (la plataforma no dijo de qué plato era), su
 * coste es el de las demás ventas de ese plato en esos días: es el mismo plato. Sin ninguna, no se sabe.
 */
export function loCobradoConSuPlato(
  lineas: readonly LineaCobrada[],
  carta: readonly PlatoDeLaCarta[],
): LineaCobrada[] {
  const quienEs = comoReconocer(carta);
  const costeDe = new Map<string, { milesimas: number; uds: number }>();
  for (const l of lineas) {
    if (l.platoId === null || l.estado !== 'bajada' || l.costeMilesimas === null) continue;
    const antes = costeDe.get(l.platoId) ?? { milesimas: 0, uds: 0 };
    costeDe.set(l.platoId, {
      milesimas: antes.milesimas + l.costeMilesimas,
      uds: antes.uds + l.cantidad,
    });
  }
  return lineas.map((l) => {
    if (l.platoId !== null || l.menuId !== null) return l;
    const suyo = quienEs(null, l.nombre);
    if (suyo === null) return l;
    const conPlato = { ...l, platoId: suyo.id, nombre: suyo.nombre, seccion: suyo.seccion };
    const deLosDemas = costeDe.get(suyo.id);
    if (l.estado !== 'sin_plato' || deLosDemas === undefined || deLosDemas.uds <= 0) {
      return conPlato;
    }
    return {
      ...conPlato,
      estado: 'bajada' as const,
      costeMilesimas: porFraccion(centimos(deLosDemas.milesimas), l.cantidad / deLosDemas.uds),
    };
  });
}
