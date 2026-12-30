import type { CategoriaFiscal, Regimen } from './vocabulario.ts';

/**
 * **El IVA de cada línea** (0185, la 1 · 2 · El IVA por modo).
 *
 * **El tipo no lo elige el camarero: lo decide cómo se vende.** En la mesa y en la barra es un
 * servicio de restauración, y todo va al mismo tipo (el 10 % en la península), salvo «Otro artículo»
 * (una camiseta, una taza), que es una entrega y va al general. **Para llevar y a domicilio** (el
 * mostrador, Glovo, Uber Eats) es una entrega de bienes, y cada línea va al suyo: la comida al 10 %, el
 * pan sin elaborar al 4 %, y el alcohol y los refrescos con azúcar o edulcorante al 21 % (lo investigado,
 * A11 y A28 a A31).
 *
 * **Un solo sitio** para el servidor al cobrar, el TPV y la caja sin internet: los tres llegan al mismo
 * tipo y al mismo céntimo. Aquí no hay porcentajes: los pone el motor fiscal con las reglas del
 * territorio del local (`losTiposParaHacienda` en el servidor). **Lo que no tiene regla no se inventa**:
 * en Canarias, Ceuta y Melilla las entregas aún no tienen (0014), y lo de llevar sigue con el tipo del
 * servicio de restauración, como hasta ahora.
 */

/** Cómo se vende lo de una cuenta: en el local (un servicio) o para llevar y a domicilio (entrega). */
export type ComoSeVende = 'en_el_local' | 'para_llevar';

/**
 * **El modo sale de la cuenta, no del camarero**: la mesa y la barra, en el local; lo de llevar y el
 * reparto (Glovo, Uber Eats), para llevar.
 */
export function comoSeVende(tipoDeCuenta: string): ComoSeVende {
  return tipoDeCuenta === 'para_llevar' || tipoDeCuenta === 'reparto'
    ? 'para_llevar'
    : 'en_el_local';
}

/** Lo que paga cada tipo para Hacienda en el local y para llevar, en fracción (0,10 es el 10 %). */
export type LosTiposPorCategoria = Readonly<
  Record<CategoriaFiscal, { readonly enElLocal: number | null; readonly paraLlevar: number | null }>
>;

/** **Los tipos del local**, como los pone el motor fiscal ese día. */
export interface LosTiposDelLocal {
  readonly regimen: Regimen;
  /** El del servicio de restauración: el de siempre, y el de lo que no tiene regla. */
  readonly restauracion: number;
  readonly porCategoria: LosTiposPorCategoria;
}

/**
 * **El tipo de una línea**. Sin categoría (la línea de un menú, que no es un plato), el del servicio de
 * restauración. **Sin regla** (las entregas en Canarias, Ceuta y Melilla), también: no se inventa.
 */
export function elTipoDeLaLinea(
  tipos: LosTiposDelLocal,
  como: ComoSeVende,
  categoria: CategoriaFiscal | null,
): number {
  if (categoria === null) return tipos.restauracion;
  const suyos = tipos.porCategoria[categoria];
  const tipo = como === 'en_el_local' ? suyos.enElLocal : suyos.paraLlevar;
  return tipo ?? tipos.restauracion;
}

// ── Las letras del ticket ──────────────────────────────────────────────────────────

const LETRAS = 'ABCDEFGHIJKL';

/**
 * **La letra de cada tipo** (la maqueta, «El ticket»): la A, el del servicio de restauración; después
 * los demás del local, de mayor a menor (en la península, B el 21 % y C el 4 %). **Siempre la misma
 * letra para el mismo tipo** en ese local, sea cual sea el ticket.
 */
export function lasLetrasDelLocal(tipos: LosTiposDelLocal): ReadonlyMap<number, string> {
  const otros = new Set<number>();
  for (const t of Object.values(tipos.porCategoria)) {
    if (t.enElLocal !== null) otros.add(t.enElLocal);
    if (t.paraLlevar !== null) otros.add(t.paraLlevar);
  }
  otros.delete(tipos.restauracion);
  const orden = [tipos.restauracion, ...[...otros].sort((a, b) => b - a)];
  return new Map(orden.map((tipo, i) => [tipo, LETRAS[i] ?? '?']));
}

/**
 * **Las letras de un ticket**: solo si lleva más de un tipo. Con uno solo (lo de la mesa), el ticket
 * sale como siempre, sin letras. Un tipo que no estuviera en el local, la siguiente letra libre.
 */
export function conSusLetras<L extends { readonly tipo: number }>(
  lineas: readonly L[],
  letras: ReadonlyMap<number, string>,
): (L & { readonly letra?: string })[] {
  const distintos = [...new Set(lineas.map((l) => l.tipo))];
  if (distintos.length <= 1) return lineas.map((l) => ({ ...l }));
  const usadas = new Map(letras);
  for (const t of distintos) {
    if (!usadas.has(t)) usadas.set(t, LETRAS[usadas.size] ?? '?');
  }
  return lineas.map((l) => ({ ...l, letra: usadas.get(l.tipo) ?? '?' }));
}

// ── Repartir al céntimo ─────────────────────────────────────────────────────────────

/**
 * **Repartir unos céntimos en proporción a unos pesos**, cuadrando al céntimo: cada parte, su suelo, y
 * los céntimos que sobran a quien más resto tenga (a igual resto, a la primera). Sin pesos, todo a la
 * primera.
 */
export function repartirEnProporcion(total: number, pesos: readonly number[]): number[] {
  if (pesos.length === 0) return [];
  const suma = pesos.reduce((s, p) => s + Math.max(0, p), 0);
  if (suma <= 0) return pesos.map((_, i) => (i === 0 ? total : 0));
  const exactos = pesos.map((p) => (Math.max(0, p) * total) / suma);
  const partes = exactos.map((e) => Math.floor(e));
  let sobra = total - partes.reduce((s, p) => s + p, 0);
  const orden = exactos
    .map((e, i) => ({ i, resto: e - Math.floor(e) }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of orden) {
    if (sobra <= 0) break;
    partes[i] = (partes[i] ?? 0) + 1;
    sobra--;
  }
  return partes;
}

// ── Las líneas del cobro, con su tipo ───────────────────────────────────────────────

/** Un plato de la cuenta, con lo que cubre el cobro de él. */
export interface PlatoQueSeCobra {
  /** La línea de la cuenta. */
  readonly id: string;
  /** El menú del que es parte, si va dentro de uno. */
  readonly parteDe: string | null;
  readonly nombre: string;
  /** Las unidades que cubre este cobro. */
  readonly cantidad: number;
  /** Lo que se cobra por ellas, con el impuesto dentro. 0 en lo de dentro de un menú sin suplemento. */
  readonly importe: number;
  /** Lo que es para Hacienda, guardado al pedirlo. Nulo en la línea de un menú. */
  readonly categoria: CategoriaFiscal | null;
  /** Lo que vale una unidad en la carta: con él se reparte el menú para llevar (art. 79.Dos). */
  readonly precioDeCarta: number | null;
  /** El envío a domicilio (0257): no tiene tipo propio, va con lo que se envía. */
  readonly esElEnvio?: boolean;
}

/** Una parte de un menú repartido, para el papel: el menú arriba y sus platos debajo, con su letra. */
export interface DeUnMenu {
  readonly nombre: string;
  readonly cantidad: number;
  /** Para no juntar en el papel dos menús iguales seguidos. */
  readonly grupo: number;
}

export interface LineaConSuTipo {
  readonly nombre: string;
  readonly cantidad: number;
  /** Con el impuesto dentro. */
  readonly importe: number;
  readonly tipo: number;
  /** La línea de la cuenta de la que sale: con ella se sabe qué plato es al devolverlo. */
  readonly lineaId: string;
  readonly menu?: DeUnMenu;
}

/**
 * **Las líneas del cobro, cada una con su tipo** (0185, 1 · 2, puntos 1 y 3), en el orden de la cuenta.
 * Solo lo que lleva precio: lo de dentro de un menú va con su menú, como siempre.
 *
 * **El menú para llevar se reparte** (art. 79.Dos de la Ley del IVA; lo investigado, A31) si lo que lleva
 * no va todo al mismo tipo: su precio, en proporción al precio de carta de cada plato, cuadrando al
 * céntimo; cada plato, con su suplemento si lo tiene. **Si alguno no tiene precio de carta, no se puede
 * repartir**: el menú entero va al tipo más alto de lo que lleva, que si Estook se equivoca, sea a favor
 * de Hacienda (0185, apartado 3.3). En el local, el menú sigue siendo una línea, como siempre.
 *
 * **El envío va con lo que se envía** (0257; art. 78.Dos.1.º de la Ley del IVA: los portes son parte de la
 * base de lo que se entrega): si el pedido va todo a un tipo, a ese; si lleva comida y refrescos, repartido
 * entre los dos en proporción a lo que vale cada uno. Se mira **la cuenta entera** (`deLaCuenta`) y no solo
 * lo que cubre este cobro: pagado aparte, el envío sigue siendo el de todo el pedido.
 */
export function lasLineasConSuTipo(
  platos: readonly PlatoQueSeCobra[],
  como: ComoSeVende,
  tipos: LosTiposDelLocal,
  deLaCuenta: readonly PlatoQueSeCobra[] = platos,
): LineaConSuTipo[] {
  const tipoDe = (p: PlatoQueSeCobra) => elTipoDeLaLinea(tipos, como, p.categoria);
  const ids = new Set(platos.map((p) => p.id));
  const dentroDe = new Map<string, PlatoQueSeCobra[]>();
  for (const p of platos) {
    if (p.parteDe === null || !ids.has(p.parteDe)) continue;
    dentroDe.set(p.parteDe, [...(dentroDe.get(p.parteDe) ?? []), p]);
  }
  // Los menús que se reparten: para llevar, con lo de dentro a tipos distintos y todo con su precio.
  const repartidos = new Set<string>();
  const alMasAlto = new Map<string, number>();
  if (como === 'para_llevar') {
    for (const [menuId, dentro] of dentroDe) {
      const losTipos = new Set(dentro.map(tipoDe));
      if (losTipos.size === 1) alMasAlto.set(menuId, [...losTipos][0] ?? tipos.restauracion);
      else if (dentro.every((d) => (d.precioDeCarta ?? 0) > 0)) repartidos.add(menuId);
      else alMasAlto.set(menuId, Math.max(...losTipos));
    }
  }

  let grupo = 0;
  const lineas: LineaConSuTipo[] = [];
  for (const p of platos) {
    const dentroDeUnMenu = p.parteDe !== null && ids.has(p.parteDe);
    // Lo de un menú repartido sale con su menú, su parte y su suplemento juntos.
    if (dentroDeUnMenu && repartidos.has(p.parteDe)) continue;
    if (repartidos.has(p.id)) {
      const dentro = dentroDe.get(p.id) ?? [];
      const partes = repartirEnProporcion(
        p.importe,
        dentro.map((d) => (d.precioDeCarta ?? 0) * d.cantidad),
      );
      grupo++;
      dentro.forEach((d, i) => {
        const importe = (partes[i] ?? 0) + d.importe;
        if (importe <= 0) return;
        lineas.push({
          nombre: d.nombre,
          cantidad: d.cantidad,
          importe,
          tipo: tipoDe(d),
          lineaId: d.id,
          menu: { nombre: p.nombre, cantidad: p.cantidad, grupo },
        });
      });
      continue;
    }
    if (p.importe <= 0) continue;
    if (p.esElEnvio === true) {
      const loQueSeEnvia = deLaCuenta.filter((x) => x.esElEnvio !== true);
      for (const parte of repartirPorTipo(
        p.importe,
        lasLineasConSuTipo(loQueSeEnvia, como, tipos),
        tipos.restauracion,
      )) {
        lineas.push({ nombre: p.nombre, cantidad: p.cantidad, ...parte, lineaId: p.id });
      }
      continue;
    }
    lineas.push({
      nombre: p.nombre,
      cantidad: p.cantidad,
      importe: p.importe,
      tipo: alMasAlto.get(p.id) ?? tipoDe(p),
      lineaId: p.id,
    });
  }
  return lineas;
}

/**
 * **Lo que no son platos, por tipos** (0185, 1 · 2, punto 3): una parte igual, un importe a cuenta o
 * «el resto» se reparten entre los tipos de lo que lleva la cuenta, en proporción y cuadrando al
 * céntimo. En la mesa todo va al mismo tipo: una sola línea, como siempre. Sin nada en la cuenta, al
 * del servicio de restauración.
 */
export function repartirPorTipo(
  importe: number,
  deLaCuenta: readonly { readonly importe: number; readonly tipo: number }[],
  restauracion: number,
): { readonly tipo: number; readonly importe: number }[] {
  const porTipo = new Map<number, number>();
  for (const l of deLaCuenta) {
    if (l.importe <= 0) continue;
    porTipo.set(l.tipo, (porTipo.get(l.tipo) ?? 0) + l.importe);
  }
  if (porTipo.size <= 1) return [{ tipo: [...porTipo.keys()][0] ?? restauracion, importe }];
  const tiposEnOrden = [...porTipo.keys()];
  const partes = repartirEnProporcion(
    importe,
    tiposEnOrden.map((t) => porTipo.get(t) ?? 0),
  );
  return tiposEnOrden
    .map((tipo, i) => ({ tipo, importe: partes[i] ?? 0 }))
    .filter((p) => p.importe > 0);
}
