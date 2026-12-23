import type { FormaDePago } from '@estook/dominio';
import type { CuentaEnElPlano, LaMesa } from '../datos/tipos.ts';
import type { Borrador } from '../logica/comanda.ts';
import { comoPlatoDeLaCuenta } from '../sinInternet/cobrarSinInternet.ts';
import type { PlatoGuardado } from '../sinInternet/laCola.ts';
import { NADA_COBRADO } from '../sinInternet/loGuardado.ts';

/**
 * **La venta rápida, por dentro** (el rediseño, 0148): lo que no se pinta.
 *
 * Mientras se tica no hay cuenta todavía: se abre al cobrar o al pasarla a una mesa, con lo elegido
 * (aquí o para llevar, y el nombre). La botonera necesita una «mesa» para saber si va por pases o
 * tiene alergias: esta es la de una venta sin mesa, sin comensales y todo junto.
 */
export function laVentaSinMesa(tipo: 'barra' | 'para_llevar'): LaMesa {
  return {
    cuentaId: '',
    titulo: 'Venta rápida',
    tipo,
    mesaId: null,
    personas: null,
    camarero: null,
    porPases: false,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    alergias: [],
    abierta: true,
    minutos: 0,
    totalCentimos: 0,
    platos: [],
    pases: [],
    loSiguiente: { que: 'pedir' },
  };
}

/**
 * **Lo ticado, como lo enseñará su cuenta** (0205), para cobrarlo mientras se abre: los mismos platos, con
 * los mismos números con que se piden, y sin nada cobrado.
 */
export function loTicadoComoCuenta(
  tipo: 'barra' | 'para_llevar',
  cuentaId: string,
  titulo: string,
  platos: readonly PlatoGuardado[],
): LaMesa {
  return {
    ...laVentaSinMesa(tipo),
    cuentaId,
    titulo,
    platos: platos.map(comoPlatoDeLaCuenta),
    totalCentimos: platos.reduce((s, p) => s + p.precioCentimos * p.cantidad, 0),
    cobrado: NADA_COBRADO,
  };
}

/** Los métodos de un toque: efectivo y tarjeta siempre; Bizum, si el local lo usa. El cheque, no. */
export const LOS_METODOS_DE_LA_RAPIDA: readonly FormaDePago[] = ['efectivo', 'tarjeta', 'bizum'];

/**
 * **La venta a medias** (la Ampliación, 0153, fallo 1). En cuanto la venta se abre y se manda, sus
 * platos ya son de esa cuenta: el ticket suelto se borra del aparato y se guarda la cuenta, para que
 * al volver (otra pantalla, atrás, recargar) se siga cobrando esa misma. Antes se volvía a abrir otra
 * con los mismos platos, que el servidor no duplicaba, y nacía a 0 €.
 */
const A_MEDIAS = 'estook.tpv.venta-rapida-a-medias-';

export function leerLaVentaAMedias(terminalId: string): string | null {
  try {
    return window.localStorage.getItem(`${A_MEDIAS}${terminalId}`);
  } catch {
    return null;
  }
}

export function guardarLaVentaAMedias(terminalId: string, cuentaId: string): void {
  try {
    window.localStorage.setItem(`${A_MEDIAS}${terminalId}`, cuentaId);
  } catch {
    // Sin poder guardar, sigue en memoria mientras no se recargue.
  }
}

export function olvidarLaVentaAMedias(terminalId: string): void {
  try {
    window.localStorage.removeItem(`${A_MEDIAS}${terminalId}`);
  } catch {
    // Nada que olvidar.
  }
}

/**
 * **El intento** (0199; Richi, 19-dic: se quedó cargando, recargó y ya no pudo cobrar). El número de la
 * cuenta de este ticket se guarda **antes** de mandar nada, y se repite siempre con el mismo hasta que
 * Estook contesta: si la respuesta se pierde, la segunda vez no abre otra cuenta ni pide dos veces. La
 * `firma` dice qué ticket era: si ha cambiado, el intento de antes se deshace y se empieza con otro.
 */
export interface ElIntento {
  readonly cuentaId: string;
  readonly firma: string;
}

const INTENTO = 'estook.tpv.venta-rapida-intento-';
const SOBRAN = 'estook.tpv.venta-rapida-sobran-';

function leerJson(donde: string): unknown {
  try {
    const guardado = window.localStorage.getItem(donde);
    return guardado === null ? null : (JSON.parse(guardado) as unknown);
  } catch {
    return null;
  }
}

function guardarJson(donde: string, que: unknown): void {
  try {
    if (que === null) window.localStorage.removeItem(donde);
    else window.localStorage.setItem(donde, JSON.stringify(que));
  } catch {
    // Sin poder guardar, vale mientras no se recargue.
  }
}

export function leerElIntento(clave: string): ElIntento | null {
  const leido = leerJson(`${INTENTO}${clave}`) as Partial<ElIntento> | null;
  return typeof leido?.cuentaId === 'string' && typeof leido.firma === 'string'
    ? { cuentaId: leido.cuentaId, firma: leido.firma }
    : null;
}

export function guardarElIntento(clave: string, intento: ElIntento | null): void {
  guardarJson(`${INTENTO}${clave}`, intento);
}

/** Las cuentas que se abrieron y ya no son de ningún ticket: se deshacen en cuanto se puede. */
export function leerLasQueSobran(clave: string): readonly string[] {
  const leido = leerJson(`${SOBRAN}${clave}`);
  return Array.isArray(leido) ? leido.filter((x): x is string => typeof x === 'string') : [];
}

export function guardarLasQueSobran(clave: string, sobran: readonly string[]): void {
  guardarJson(`${SOBRAN}${clave}`, sobran.length === 0 ? null : sobran);
}

/** Lo ticado, con números nuevos: sin internet no se puede saber si lo de antes llegó. */
export function conNumerosNuevos(borrador: Borrador): Borrador {
  const nuevos = new Map(borrador.map((l) => [l.id, crypto.randomUUID() as string]));
  return borrador.map((l) => ({
    ...l,
    id: nuevos.get(l.id) ?? l.id,
    parteDe: l.parteDe === null ? null : (nuevos.get(l.parteDe) ?? l.parteDe),
  }));
}

/**
 * **Una venta rápida abierta y sin nada dentro**: la que se quedó a medio abrir. La venta rápida es lo
 * único que abre cuentas de barra, y pide en el mismo momento: a los dos minutos, ya no va a pedir.
 */
export function esUnaVacia(
  cuenta: Pick<CuentaEnElPlano, 'tipo' | 'totalCentimos' | 'loSiguiente'>,
): boolean {
  return (
    cuenta.tipo === 'barra' && cuenta.totalCentimos === 0 && cuenta.loSiguiente.que === 'pedir'
  );
}

export const MINUTOS_PARA_DARLA_POR_VACIA = 2;
