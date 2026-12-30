import {
  elCambioDeTodos,
  type FormaEnLaPuerta,
  type LoQuePagaUnPedido,
  type MotivoDeNoEntregar,
} from '@estook/dominio';
import type { MiReparto, PedidoParaLlevar } from '../datos/tipos.ts';

/**
 * **Lo que ve quien reparte** (0255), sin pintar nada: lo que dijo Estook la última vez **más lo que ha hecho
 * él desde entonces**. En un ascensor no hay cobertura: lo marca, pasa al siguiente, y se manda solo al
 * volver. Hasta que llega, cuenta igual.
 */

/** Lo que hay que mandar a Estook, en su orden. */
export interface PorMandar {
  /** La clave de idempotencia: mandarlo dos veces no cobra dos veces. */
  readonly id: string;
  readonly cuentaId: string;
  readonly que:
    | { readonly tipo: 'entregado'; readonly forma: FormaEnLaPuerta; readonly cobroId: string }
    | { readonly tipo: 'de_vuelta'; readonly motivo: MotivoDeNoEntregar };
  /** Lo que se cobró, para sumarlo mientras no llegue. */
  readonly importe: number;
  readonly numero: number | null;
  readonly nombre: string | null;
  readonly hechoEn: number;
  /** Hasta entonces se puede deshacer, y no sale. */
  readonly saleEn: number;
}

/** Lo que se tarda en mandar: el rato de «Deshacer». */
export const PARA_DESHACER_MS = 6_000;

/** Lo que se cobra en su puerta: lo de su ticket. */
export function loQueCobra(p: PedidoParaLlevar): number {
  return p.reparto?.importeCentimos ?? p.pendienteCentimos;
}

/** Cómo se cobra: lo que diga él en la puerta, o lo que dijo el cliente. Sin decirlo, efectivo. */
export interface ComoPaga {
  readonly forma: FormaEnLaPuerta;
  /** Con cuánto, en céntimos; nulo: justo, o no se sabe. */
  readonly con: number | null;
}

export function comoPaga(
  p: PedidoParaLlevar,
  dicho: Readonly<Record<string, ComoPaga>> = {},
): ComoPaga {
  return (
    dicho[p.cuentaId] ?? {
      forma: p.formaPrevista ?? 'efectivo',
      con: (p.formaPrevista ?? 'efectivo') === 'efectivo' ? p.pagaCon : null,
    }
  );
}

/** En el orden que él haya puesto («Ir antes», «Lo intento luego»); lo demás, por su hora. */
export function enSuOrden(
  pedidos: readonly PedidoParaLlevar[],
  orden: readonly string[],
): readonly PedidoParaLlevar[] {
  const puesto = (p: PedidoParaLlevar) => {
    const i = orden.indexOf(p.cuentaId);
    return i === -1 ? orden.length : i;
  };
  return pedidos
    .map((p, i) => ({ p, i }))
    .sort((a, b) => puesto(a.p) - puesto(b.p) || a.i - b.i)
    .map(({ p }) => p);
}

export interface LoMio {
  readonly enLaCalle: readonly PedidoParaLlevar[];
  readonly devuelve: readonly {
    readonly p: PedidoParaLlevar;
    readonly motivo: MotivoDeNoEntregar;
  }[];
  /** El cambio que lleva, y cada pedido cobrado en efectivo. */
  readonly cambio: number;
  readonly cobrado: readonly {
    readonly cuentaId: string;
    readonly numero: number | null;
    readonly nombre: string | null;
    readonly importe: number;
  }[];
  readonly tieneQueEntregar: number;
}

export function loMio(
  leido: Pick<MiReparto, 'enLaCalle' | 'devuelve' | 'lleva'>,
  cola: readonly PorMandar[],
  orden: readonly string[],
): LoMio {
  const hecho = new Map(cola.map((c) => [c.cuentaId, c]));
  const cobrado = (leido.lleva?.cobrado ?? []).map((c) => ({
    cuentaId: c.cuentaId,
    numero: c.numero,
    nombre: c.nombre,
    importe: c.importeCentimos,
  }));
  // Lo que aún no ha llegado a Estook. Si ya llegó y se vuelve a leer, no se cuenta dos veces.
  for (const c of cola) {
    if (c.que.tipo !== 'entregado' || c.que.forma !== 'efectivo' || c.importe === 0) continue;
    if (cobrado.some((x) => x.cuentaId === c.cuentaId)) continue;
    cobrado.push({ cuentaId: c.cuentaId, numero: c.numero, nombre: c.nombre, importe: c.importe });
  }
  const cambio = leido.lleva?.cambio ?? 0;
  return {
    enLaCalle: enSuOrden(
      leido.enLaCalle.filter((p) => !hecho.has(p.cuentaId)),
      orden,
    ),
    devuelve: [
      ...leido.devuelve.map((p) => ({
        p,
        motivo: p.reparto?.noEntregado?.motivo ?? ('no_contesta' as const),
      })),
      ...leido.enLaCalle.flatMap((p) => {
        const c = hecho.get(p.cuentaId);
        return c?.que.tipo === 'de_vuelta' ? [{ p, motivo: c.que.motivo }] : [];
      }),
    ],
    cambio,
    cobrado,
    tieneQueEntregar: cambio + cobrado.reduce((s, c) => s + c.importe, 0),
  };
}

/** Lo que va de la barra o la nevera, que es lo que se olvida: «2 Coca-Cola (14)». */
export function loDeLaNevera(pedidos: readonly PedidoParaLlevar[]): readonly string[] {
  return pedidos.flatMap((p) =>
    p.platos
      .filter((x) => x.deLaBarra === true)
      .map(
        (x) =>
          `${String(x.cantidad)} ${x.nombre}${p.numero == null ? '' : ` (${String(p.numero)})`}`,
      ),
  );
}

/** La dirección para el mapa del teléfono: la calle y la población del local. El piso no ayuda a llegar. */
export function elMapa(p: PedidoParaLlevar, poblacion: string | null): string {
  const calle = p.direccion ?? '';
  const tieneCiudad =
    poblacion !== null && calle.toLocaleLowerCase('es').includes(poblacion.toLocaleLowerCase('es'));
  const donde = poblacion === null || tieneCiudad ? calle : `${calle}, ${poblacion}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(donde)}`;
}

/** «el 14», «el 14 y el 15», «el 14, el 15 y el 16». */
export function enPalabras(cosas: readonly string[]): string {
  if (cosas.length < 2) return cosas[0] ?? '';
  return `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1) ?? ''}`;
}

/** Lo que hace falta saber de un pedido para el cambio. */
export function loQuePaga(
  p: PedidoParaLlevar,
  dicho?: Readonly<Record<string, ComoPaga>>,
): LoQuePagaUnPedido {
  const { forma, con } = comoPaga(p, dicho);
  return { importe: loQueCobra(p), forma, pagaCon: con };
}

/** Lo que falta para devolver en todas las puertas, contando lo que ya lleva encima. */
export function loQueFaltaDeCambio(pedidos: readonly PedidoParaLlevar[], yaLleva: number): number {
  return Math.max(0, elCambioDeTodos(pedidos.map((p) => loQuePaga(p))) - yaLleva);
}
