/**
 * **El IVA de cada línea en el TPV** (0185, 1 · 2). La regla es la del dominio (`lasLineasConSuTipo`),
 * la misma con la que Estook hace el ticket: en el local todo va al tipo del servicio de restauración
 * («Otro artículo», al suyo) y para llevar o a domicilio cada plato con el suyo, con el menú repartido.
 * Aquí sirve para enseñarlo antes de cobrar y para el justificante sin internet: **el ticket lo hace
 * Estook**, y su tipo queda guardado en él.
 */
import {
  comoSeVende,
  conSusLetras,
  elDesglose,
  elTipoDeLaLinea,
  esUnSuplementoDelPedido,
  lasLetrasDelLocal,
  lasLineasConSuTipo,
  loQueProponeEstook,
  repartirPorTipo,
  type CategoriaFiscal,
  type LineaConSuTipo,
  type LosTiposDelLocal,
  type PlatoQueSeCobra,
} from '@estook/dominio';
import type { LaCartaDeLaSala } from '../datos/tipos.ts';
import type { PlatoGuardado } from '../sinInternet/laCola.ts';

/** Lo que es un plato para Hacienda y su precio de carta. */
export interface LoQueEsParaHacienda {
  readonly paraHacienda: CategoriaFiscal | null;
  readonly precioDeCartaCentimos: number | null;
}

/** Lo que es cada plato de la carta, por su id: los de la botonera y los de los menús. */
export function loQueEsCadaPlato(
  carta: LaCartaDeLaSala | undefined,
): ReadonlyMap<string, LoQueEsParaHacienda> {
  const deLaCarta = new Map<string, LoQueEsParaHacienda>();
  for (const pagina of carta?.paginas ?? []) {
    for (const p of pagina.platos) {
      if (p.paraHacienda === undefined) continue;
      deLaCarta.set(p.id, {
        paraHacienda: p.paraHacienda,
        precioDeCartaCentimos: p.precioCentimos,
      });
    }
  }
  for (const menu of carta?.menus ?? []) {
    for (const seccion of menu.secciones) {
      for (const p of seccion.platos) {
        if (p.paraHacienda === undefined || deLaCarta.has(p.platoId)) continue;
        deLaCarta.set(p.platoId, {
          paraHacienda: p.paraHacienda,
          precioDeCartaCentimos: p.precioDeCartaCentimos ?? null,
        });
      }
    }
  }
  return deLaCarta;
}

/** Una línea de la cuenta o del borrador, con lo que hace falta para ponerle su IVA. */
export interface LineaQueSeCobra {
  readonly id: string;
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly parteDe: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  /** La unidad, con IVA. */
  readonly precioCentimos: number;
  /** Lo que dice Estook; sin decirlo, lo de la carta o, si no, lo que propone su nombre. */
  readonly paraHacienda?: CategoriaFiscal | null;
  readonly precioDeCartaCentimos?: number | null;
}

/** **Una línea, como la cobra Estook**: la del menú no es un plato y va al tipo de lo que lleva. */
export function comoSeCobra(
  l: LineaQueSeCobra,
  deLaCarta?: ReadonlyMap<string, LoQueEsParaHacienda>,
): PlatoQueSeCobra {
  const suyo = l.platoId === null ? undefined : deLaCarta?.get(l.platoId);
  const esUnMenu = l.menuId !== null && l.platoId === null;
  const categoria =
    l.paraHacienda !== undefined
      ? l.paraHacienda
      : esUnMenu
        ? null
        : (suyo?.paraHacienda ??
          loQueProponeEstook({ nombre: l.nombre, seccion: null, delAlmacen: [] }).categoria);
  return {
    id: l.id,
    parteDe: l.parteDe,
    nombre: l.nombre,
    cantidad: l.cantidad,
    importe: l.precioCentimos * l.cantidad,
    categoria,
    precioDeCarta: l.precioDeCartaCentimos ?? suyo?.precioDeCartaCentimos ?? null,
    esElEnvio: esUnSuplementoDelPedido(l),
  };
}

export type LineaConSuIva = LineaConSuTipo & { readonly letra?: string };

/**
 * **Las líneas con su IVA y su letra**, como saldrán en el ticket. El envío va con lo que lleva la cuenta
 * entera (0257): si se cobra solo una parte, hay que decir cuál es toda (`deLaCuenta`).
 */
export function lasLineasConSuIva(
  tipoDeCuenta: string,
  lineas: readonly LineaQueSeCobra[],
  tipos: LosTiposDelLocal,
  deLaCarta?: ReadonlyMap<string, LoQueEsParaHacienda>,
  deLaCuenta: readonly LineaQueSeCobra[] = lineas,
): LineaConSuIva[] {
  return conSusLetras(
    lasLineasConSuTipo(
      lineas.map((l) => comoSeCobra(l, deLaCarta)),
      comoSeVende(tipoDeCuenta),
      tipos,
      deLaCuenta.map((l) => comoSeCobra(l, deLaCarta)),
    ),
    lasLetrasDelLocal(tipos),
  );
}

/**
 * **El IVA de un plato de Glovo o de Uber**, en la hoja del pedido (0185, 1 · 2, punto 6): es reparto,
 * cada plato con el suyo. Aún no enlazan con la carta (Glovo · 2 y M29 · 2): lo que es, por su nombre.
 * También el que vale 0 € (un regalo de la plataforma): su tipo es el de lo que es.
 */
export function elIvaDeUnPlatoDeFuera(
  nombre: string,
  tipos: LosTiposDelLocal,
): { readonly tipo: number; readonly color: string } {
  const categoria = loQueProponeEstook({ nombre, seccion: null, delAlmacen: [] }).categoria;
  return {
    tipo: elTipoDeLaLinea(tipos, comoSeVende('reparto'), categoria),
    color: elColorDeLaCategoria(categoria),
  };
}

/**
 * El color de un tipo, el de lo que suele ir a él (maqueta 1 de la 0185): el del servicio, el de la
 * comida; uno más alto, el de las bebidas con alcohol; uno más bajo, el del pan y los básicos.
 */
export function elColorDelTipo(tipo: number, tipos: LosTiposDelLocal): string {
  if (tipo > tipos.restauracion) return 'var(--t-alc)';
  if (tipo < tipos.restauracion) return 'var(--t-pan)';
  return 'var(--t-comida)';
}

const EL_COLOR_DE_LA_CATEGORIA: Readonly<Record<CategoriaFiscal, string>> = {
  alimento: 'var(--t-comida)',
  alimento_basico: 'var(--t-pan)',
  bebida_refrescante: 'var(--t-sin)',
  bebida_refrescante_azucarada: 'var(--t-ref)',
  bebida_alcoholica: 'var(--t-alc)',
  otros: 'var(--t-otro)',
};

/** El color de lo que es para Hacienda, el mismo que en la Carta (0185); la línea de un menú, la comida. */
export function elColorDeLaCategoria(categoria: CategoriaFiscal | null): string {
  return EL_COLOR_DE_LA_CATEGORIA[categoria ?? 'alimento'];
}

/** Lo de un tipo en el IVA plegado: «A · IVA 10 % de 4,64 €», y su cuota. */
export interface IvaDeUnTipo {
  readonly letra: string | null;
  readonly tipo: number;
  readonly base: number;
  readonly cuota: number;
}

export interface ElIvaPlegado {
  /** Lo que vale sin IVA. */
  readonly base: number;
  readonly tipos: readonly IvaDeUnTipo[];
}

/**
 * **El IVA plegado** (maqueta 1 de la 0185): la base y lo de cada tipo, con su letra, como el desglose
 * del ticket (`elDesglose`: el impuesto sobre el total de cada tipo, cuadrando al céntimo).
 */
export function elIvaPlegado(
  lineas: readonly LineaConSuIva[],
  tipos: LosTiposDelLocal,
): ElIvaPlegado {
  const desglose = elDesglose(
    lineas.map((l) => ({
      nombre: l.nombre,
      cantidad: l.cantidad,
      importe: l.importe,
      regimen: tipos.regimen,
      tipo: l.tipo,
    })),
  );
  const letraDe = new Map(lineas.map((l) => [l.tipo, l.letra ?? null]));
  const deCadaTipo = desglose.lineas.map((g) => ({
    letra: letraDe.get(g.tipo) ?? null,
    tipo: g.tipo,
    base: g.base,
    cuota: g.cuota,
  }));
  return {
    base: desglose.base,
    tipos: [...deCadaTipo].sort((a, b) => (a.letra ?? '').localeCompare(b.letra ?? '')),
  };
}

/**
 * **El IVA plegado de un pedido de Glovo** (0185, 1 · 2, punto 6): el total que da la plataforma (con
 * su descuento, si lo hay), entre los tipos de sus platos en proporción a lo que vale cada uno, como se
 * reparten los descuentos (punto 3). Sin precios de los platos, no se sabe repartir: nada.
 */
export function elIvaDeUnPedidoDeFuera(
  total: number,
  lineas: readonly LineaQueSeCobra[],
  tipos: LosTiposDelLocal,
): ElIvaPlegado | null {
  const conSuIva = lasLineasConSuIva('reparto', lineas, tipos);
  if (total <= 0 || conSuIva.length === 0) return null;
  const porTipo = repartirPorTipo(total, conSuIva, tipos.restauracion).map((t) => ({
    nombre: '',
    cantidad: 1,
    importe: t.importe,
    tipo: t.tipo,
    lineaId: '',
  }));
  return elIvaPlegado(conSusLetras(porTipo, lasLetrasDelLocal(tipos)), tipos);
}

/** **Un plato pedido sin internet**, con lo que es para Hacienda: su IVA en el justificante. */
export function comoSeGuarda(
  l: Omit<LineaQueSeCobra, 'paraHacienda' | 'precioDeCartaCentimos'>,
  deLaCarta: ReadonlyMap<string, LoQueEsParaHacienda>,
): PlatoGuardado {
  const suyo = l.platoId === null ? undefined : deLaCarta.get(l.platoId);
  return {
    id: l.id,
    parteDe: l.parteDe,
    nombre: l.nombre,
    cantidad: l.cantidad,
    precioCentimos: l.precioCentimos,
    platoId: l.platoId,
    menuId: l.menuId,
    ...(suyo === undefined ? {} : suyo),
  };
}
