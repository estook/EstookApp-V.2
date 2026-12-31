import {
  comoSeVende,
  conSusLetras,
  esUnSuplementoDelPedido,
  lasLetrasDelLocal,
  lasLineasConSuTipo,
  repartirPorTipo,
  fechaEnElLocal,
  type CategoriaFiscal,
  type LineaVendida,
  type LosTiposDelLocal,
  type PlatoQueSeCobra,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { elRelojYElFisco, losTiposParaCobrar } from './desviacion.ts';
import {
  loQueEsPorSuNombre,
  loQueSonLosPlatos,
  type LoQueSeSabeAlCobrar,
} from './que-es-cada-plato.ts';

/**
 * **El IVA de cada línea al cobrar, en Estook** (0185, 1 · 2). La regla es la del dominio
 * (`lasLineasConSuTipo`), la misma del TPV sin internet; aquí solo se lee lo que es cada plato y lo que
 * vale en la carta. **El tipo queda guardado en el documento**, que no cambia nunca: si el dueño cambia
 * luego qué es el plato, lo ya cobrado no cambia (CLAUDE.md, regla 1).
 */

/**
 * **Lo que es una línea para Hacienda**: lo del plato (lo que eligió el dueño o propone Estook); la línea
 * de un menú no es un plato (va al tipo de lo que lleva); y lo que no es de la carta, por su nombre.
 */
export function laCategoriaDeLaLinea(
  l: { readonly plato_id: string | null; readonly menu_id: string | null; readonly nombre: string },
  sonLos: ReadonlyMap<string, LoQueSeSabeAlCobrar>,
): CategoriaFiscal | null {
  if (l.menu_id !== null && l.plato_id === null) return null;
  return (
    (l.plato_id === null ? undefined : sonLos.get(l.plato_id))?.categoria ??
    loQueEsPorSuNombre(l.nombre)
  );
}

/** **Los tipos del local hoy**, para que el TPV ponga el IVA de cada línea, también sin internet. */
export async function losTiposDeHoy(
  contexto: Contexto,
  localId: string,
): Promise<LosTiposDelLocal | null> {
  const fisco = await elRelojYElFisco(contexto, localId);
  return losTiposParaCobrar(contexto, fisco, fechaEnElLocal(contexto.ahora, fisco.zonaHoraria));
}

/** Una línea de la cuenta, con lo que hace falta para ponerle su IVA. */
export interface LineaDeLaCuentaParaCobrar {
  readonly id: string;
  readonly plato_id: string | null;
  readonly menu_id: string | null;
  readonly parte_de: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  readonly precio_centimos: number;
}

export interface LasLineasDelTicket {
  /** Las del documento, cada una con su tipo y, si lleva más de uno, su letra. Sin el descuento. */
  readonly lineas: (LineaVendida & { readonly lineaId: string | null })[];
  /** Lo de llevar y el reparto: el documento dice que es una venta (0185, 1 · 2). */
  readonly paraLlevar: boolean;
}

/**
 * **Las líneas del ticket de un cobro**: los platos que cubre, cada uno con las unidades que cubre; o,
 * si el cobro no dice platos (una parte, a cuenta, el resto), una línea por cada tipo de lo que lleva
 * la cuenta, en proporción (`repartirPorTipo`).
 */
export async function lasLineasDelTicket(
  contexto: Contexto,
  localId: string,
  a: {
    readonly tipoDeCuenta: string;
    readonly tipos: LosTiposDelLocal;
    readonly platos: readonly {
      readonly linea: LineaDeLaCuentaParaCobrar;
      readonly unidades: number;
    }[];
    /** Lo que se cobra de la cuenta: con ello se reparte lo que no dice platos. */
    readonly deLaCuenta: readonly LineaDeLaCuentaParaCobrar[];
    /** Cuando el cobro no dice platos: cómo se llama su línea y cuánto es. */
    readonly sinPlatos: { readonly nombre: string; readonly importe: number } | null;
  },
): Promise<LasLineasDelTicket> {
  const como = comoSeVende(a.tipoDeCuenta);
  const sonLos = await loQueSonLosPlatos(contexto, localId, [
    ...a.platos.flatMap((p) => (p.linea.plato_id === null ? [] : [p.linea.plato_id])),
    ...a.deLaCuenta.flatMap((l) => (l.plato_id === null ? [] : [l.plato_id])),
  ]);
  const comoPlato = (l: LineaDeLaCuentaParaCobrar, unidades: number): PlatoQueSeCobra => {
    const suyo = l.plato_id === null ? undefined : sonLos.get(l.plato_id);
    return {
      id: l.id,
      parteDe: l.parte_de,
      nombre: l.nombre,
      cantidad: unidades,
      importe: l.precio_centimos * unidades,
      categoria: laCategoriaDeLaLinea(l, sonLos),
      precioDeCarta: suyo?.precioDeCarta ?? null,
      esElEnvio: esUnSuplementoDelPedido({
        platoId: l.plato_id,
        menuId: l.menu_id,
        nombre: l.nombre,
      }),
    };
  };
  const todaLaCuenta = a.deLaCuenta.map((l) => comoPlato(l, l.cantidad));
  const letras = lasLetrasDelLocal(a.tipos);
  const regimen = a.tipos.regimen;

  if (a.sinPlatos === null) {
    const conTipo = lasLineasConSuTipo(
      a.platos.map((p) => comoPlato(p.linea, p.unidades)),
      como,
      a.tipos,
      todaLaCuenta,
    );
    return {
      lineas: conSusLetras(conTipo, letras).map((l) => ({
        nombre: l.nombre,
        cantidad: l.cantidad,
        importe: l.importe,
        regimen,
        tipo: l.tipo,
        lineaId: l.lineaId,
        ...(l.letra === undefined ? {} : { letra: l.letra }),
        ...(l.menu === undefined ? {} : { menu: l.menu }),
      })),
      paraLlevar: como === 'para_llevar',
    };
  }

  // Una parte, a cuenta o el resto: entre los tipos de lo que lleva la cuenta, en proporción.
  const deLaCuenta = lasLineasConSuTipo(todaLaCuenta, como, a.tipos);
  const partes = repartirPorTipo(a.sinPlatos.importe, deLaCuenta, a.tipos.restauracion);
  return {
    lineas: conSusLetras(partes, letras).map((p) => ({
      nombre: a.sinPlatos?.nombre ?? '',
      cantidad: 1,
      importe: p.importe,
      regimen,
      tipo: p.tipo,
      lineaId: null,
      ...(p.letra === undefined ? {} : { letra: p.letra }),
    })),
    paraLlevar: como === 'para_llevar',
  };
}
