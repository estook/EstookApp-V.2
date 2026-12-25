/**
 * **Lo consumido en la mesa** (decisión 0220): lo que va debajo de un ticket que no dice platos, porque la
 * cuenta se paga a partes iguales, con un importe a cuenta o con lo que quedaba.
 *
 * **Es información, no es el ticket**: no cambia el total, el impuesto, el QR ni lo que va a Hacienda, y por
 * eso no va en las líneas del documento. Se guarda al cobrar, para que reimprimir diga siempre lo mismo.
 * Los tickets de antes no lo tienen, y salen como salieron.
 *
 * La misma cuenta en Estook y en el TPV sin internet. Cada plato va con el nombre y el precio de un ticket
 * normal (con sus suplementos dentro); lo quitado no llega aquí.
 */

/** Dónde se consumió: cambia el título. */
export type DondeSeConsumio = 'mesa' | 'barra' | 'para_llevar';

export interface PlatoConsumido {
  readonly cantidad: number;
  readonly nombre: string;
  readonly importeCentimos: number;
  /** Va dentro del menú de arriba: sin suplemento, sale sin importe. */
  readonly deMenu?: true;
}

export interface LoConsumido {
  readonly donde: DondeSeConsumio;
  readonly platos: readonly PlatoConsumido[];
  /** Hay platos que ya se pagaron aparte, y no están en la lista. */
  readonly pagadoAparte?: true;
}

/** Un plato de la cuenta, con las unidades que cuentan. */
export interface PlatoDeLaCuentaEntera {
  readonly id: string;
  readonly parteDe: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  readonly precioCentimos: number;
}

/** Más filas no caben en un papel con sentido, y la base no guarda más. */
export const TOPE_DE_LO_CONSUMIDO = 300;

const PRINCIPIO_SIN_PLATOS = 'Servicio de restauración · ';

/** **La línea de un cobro que no dice platos**: «Servicio de restauración · Mesa 12 · parte 1 de 4». */
export function laLineaSinPlatos(donde: string, que: string): string {
  return `${PRINCIPIO_SIN_PLATOS}${donde} · ${que}`;
}

/** Si un documento no dice platos: solo entonces se mira si lleva lo consumido. */
export function noDicePlatos(lineas: readonly { readonly nombre: string }[]): boolean {
  return lineas.length > 0 && lineas.every((l) => l.nombre.startsWith(PRINCIPIO_SIN_PLATOS));
}

/**
 * **La lista**, en el orden en que se pidió y con lo igual junto: «6 Cañas» y no seis líneas, que una mesa
 * larga no puede sacar un metro de papel. Los menús iguales también se juntan, con sus platos debajo. Lo que
 * se invitó (a cero) sale, con su 0,00. Nulo si no hay nada que decir.
 */
export function loConsumido(
  platos: readonly PlatoDeLaCuentaEntera[],
  como: { readonly donde: DondeSeConsumio; readonly pagadoAparte: boolean },
): LoConsumido | null {
  const vivos = platos.filter((p) => p.cantidad > 0);
  const ids = new Set(vivos.map((p) => p.id));
  const dentroDe = new Map<string, PlatoDeLaCuentaEntera[]>();
  for (const p of vivos) {
    if (p.parteDe === null || !ids.has(p.parteDe)) continue;
    dentroDe.set(p.parteDe, [...(dentroDe.get(p.parteDe) ?? []), p]);
  }
  const juntar = (
    en: Map<string, { cantidad: number; nombre: string; importeCentimos: number }>,
    p: PlatoDeLaCuentaEntera,
  ) => {
    const clave = `${p.nombre}|${String(p.precioCentimos)}`;
    const ya = en.get(clave) ?? { cantidad: 0, nombre: p.nombre, importeCentimos: 0 };
    en.set(clave, {
      ...ya,
      cantidad: ya.cantidad + p.cantidad,
      importeCentimos: ya.importeCentimos + p.precioCentimos * p.cantidad,
    });
  };

  const deArriba = new Map<string, { cantidad: number; nombre: string; importeCentimos: number }>();
  const deSusMenus = new Map<string, typeof deArriba>();
  for (const p of vivos) {
    if (p.parteDe !== null && ids.has(p.parteDe)) continue;
    juntar(deArriba, p);
    const dentro = dentroDe.get(p.id);
    if (dentro === undefined) continue;
    const clave = `${p.nombre}|${String(p.precioCentimos)}`;
    const suyos = deSusMenus.get(clave) ?? new Map<string, never>();
    for (const d of dentro) juntar(suyos, d);
    deSusMenus.set(clave, suyos);
  }

  const lista = [...deArriba].flatMap(([clave, p]): PlatoConsumido[] => [
    p,
    ...[...(deSusMenus.get(clave)?.values() ?? [])].map((d) => ({ ...d, deMenu: true as const })),
  ]);
  if (lista.length === 0 || lista.length > TOPE_DE_LO_CONSUMIDO) return null;
  return {
    donde: como.donde,
    platos: lista,
    ...(como.pagadoAparte ? { pagadoAparte: true as const } : {}),
  };
}

/** Lo que suma la lista: lo de toda la mesa, no lo que paga ese ticket. */
export function loQueSumaLoConsumido(lo: LoConsumido): number {
  return lo.platos.reduce((s, p) => s + p.importeCentimos, 0);
}

/** Cómo se dice, igual en el papel, en la pantalla y en el PDF. */
export function comoSeDiceLoConsumido(
  lo: LoConsumido,
  conDescuento: boolean,
): { readonly titulo: string; readonly aviso: string; readonly suma: string } {
  const [titulo, deQuien, suma] = {
    mesa: ['Lo consumido en la mesa', 'Es lo de toda la mesa', 'Toda la mesa'],
    barra: ['Lo consumido en la cuenta', 'Es lo de toda la cuenta', 'Toda la cuenta'],
    para_llevar: ['Lo que lleva el pedido', 'Es el pedido entero', 'Todo el pedido'],
  }[lo.donde] as [string, string, string];
  return {
    titulo,
    aviso: [
      `${deQuien}, solo como información: este ticket cobra el TOTAL de arriba.`,
      ...(conDescuento ? ['A precio de carta, sin el descuento.'] : []),
      ...(lo.pagadoAparte === true ? ['Sin los platos que ya se pagaron aparte.'] : []),
    ].join(' '),
    suma,
  };
}

/** Lo que llega de la base o de otro aparato, mirado antes de imprimirlo. */
export function esLoConsumido(valor: unknown): valor is LoConsumido {
  if (typeof valor !== 'object' || valor === null) return false;
  const v = valor as Record<string, unknown>;
  const platos = v['platos'];
  return (
    (v['donde'] === 'mesa' || v['donde'] === 'barra' || v['donde'] === 'para_llevar') &&
    (v['pagadoAparte'] === undefined || v['pagadoAparte'] === true) &&
    Array.isArray(platos) &&
    platos.length >= 1 &&
    platos.length <= TOPE_DE_LO_CONSUMIDO &&
    platos.every((x: unknown) => {
      if (typeof x !== 'object' || x === null) return false;
      const p = x as Record<string, unknown>;
      return (
        typeof p['nombre'] === 'string' &&
        p['nombre'].length > 0 &&
        p['nombre'].length <= 200 &&
        Number.isInteger(p['cantidad']) &&
        (p['cantidad'] as number) >= 1 &&
        Number.isInteger(p['importeCentimos']) &&
        (p['importeCentimos'] as number) >= 0 &&
        (p['deMenu'] === undefined || p['deMenu'] === true)
      );
    })
  );
}

/** La cuenta de una mesa, de la barra o para llevar. Lo que no sea una de las tres, como la barra. */
export function dondeSeConsumio(tipoDeCuenta: string): DondeSeConsumio {
  return tipoDeCuenta === 'mesa' || tipoDeCuenta === 'para_llevar' ? tipoDeCuenta : 'barra';
}
