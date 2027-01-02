import {
  IVA_DE_LA_CUOTA,
  centimos,
  claveDelPrecio,
  conIva,
  conSuDescuento,
  cuandoEntraElCambio,
  laCuotaDe,
  loQueSePagaPor,
  losDeCadaPlan,
  masMeses,
  type CodigoDePlan,
  type FechaOperativa,
  type Intervalo,
  type LoQuePaga,
  type UnoDeLaCuota,
} from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import type {
  CambioDeLinea,
  LineaDeStripe,
  LoDeHoyEnStripe,
  SuscripcionDeStripe,
} from '../infraestructura/stripe.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { deUnoEnUno } from './los-intentos.ts';
import { suCuotaLlevaIva } from './datos-fiscales.ts';
import { elCuponDelCobro, loQueLeDescuenta } from './la-oferta.ts';
import {
  aplicarLoDeStripe,
  conStripe,
  delNombreDelPrecio,
  elCatalogo,
  hoyEnMadrid,
  loQuePagaEnStripe,
  losPagos,
  ponerLosPlanes,
  type FilaDeSuscripcion,
} from './pago.ts';

/**
 * **Cambiar lo que se paga** (0227): el plan, cada cuánto y por cuántos locales. Es el único camino, y lo
 * usan cambiar de plan, crear un local, «Solo tengo estos», volver de la Pausa y el reloj.
 *
 * **Lo que sube entra hoy** y se cobra hoy la diferencia. **Lo que baja espera a que acabe lo pagado**: lo
 * guarda Stripe en el calendario de la suscripción y lo hace él ese día, esté Estook en marcha o no. Así
 * nunca sobra dinero, y no hay saldo a favor. Qué es subir y qué es bajar lo dice el dominio
 * (`cuandoEntraElCambio`), mirando lo que paga **en Stripe** en ese momento.
 *
 * Siempre vale **lo último que se pide**: subir quita la bajada o la baja que hubiera pedidas, y pedir la
 * baja quita la bajada. La pantalla lo dice antes de confirmar.
 */

/** A qué se cambia. */
export interface LoQueSePagara extends LoQuePaga {
  /** El instante con el que se enseñó lo que se cobra. */
  readonly momento?: number;
  /** Un local más no quita lo que hubiera pedido para el final: lo deja con los locales nuevos. */
  readonly mantieneLoPedido?: boolean;
  /** Con cuántos locales se queda al acabar lo pagado, si alguno se va a cerrar (0234). */
  readonly quedan?: number;
  /**
   * **Lo que queda para cuando acabe lo pagado**, entero (0286): con cada local en su plan, subir uno hoy no
   * toca la bajada pedida de otro. Nulo, nada. Sin decirlo, lo de arriba.
   */
  readonly luego?: LoQuePaga | null;
  /** El plan de cada local con este cambio: se apunta cuando Stripe ha dicho que sí, y antes de mirar si cuadra. */
  readonly cuota?: readonly UnoDeLaCuota[];
}

/** Lo que paga hoy, dicho por Stripe. Nulo si su precio no es de los nuestros. */
const loDeHoy = (s: SuscripcionDeStripe): LoQuePaga | null => loQuePagaEnStripe(s.lineas);

/**
 * Los locales con los que va un cambio de plan: los que ya paga, y nunca menos de los que hay. Con menos
 * locales ya pedidos para el final, una bajada más va con ellos; una subida entra hoy y no los baja.
 */
export function losLocalesDelCambio(
  fila: Pick<
    FilaDeSuscripcion,
    | 'plan'
    | 'intervalo'
    | 'localesActivos'
    | 'localesQueSiguen'
    | 'localesPagados'
    | 'pide'
    | 'estado'
  >,
  a: Pick<LoQuePaga, 'plan' | 'intervalo'>,
): number {
  const locales = Math.max(1, fila.localesActivos, fila.localesPagados ?? 1);
  if (fila.pide === null || fila.plan === null) return locales;
  const de = { plan: fila.plan, intervalo: fila.intervalo ?? 'mes', locales };
  const cuando = cuandoEntraElCambio(de, { ...a, locales }, fila.estado === 'prueba');
  if (cuando === 'al_acabar') return Math.max(1, fila.localesQueSiguen, fila.pide.locales);
  // Quedarse como hoy quita lo pedido, menos los locales que se van a cerrar (0234).
  return cuando === 'igual' ? losQueQuedan(fila) : locales;
}

/** Los locales que se pagarán cuando se cierren los pedidos, sin contar ningún otro cambio (0234). */
export function losQueQuedan(
  fila: Pick<FilaDeSuscripcion, 'localesActivos' | 'localesQueSiguen' | 'localesPagados'>,
): number {
  const locales = Math.max(1, fila.localesActivos, fila.localesPagados ?? 1);
  return Math.max(1, fila.localesQueSiguen, locales - losQueSeCierran(fila));
}

/** Si lo único que ha pedido para el final es cerrar locales: el plan no cambia, y no se «quita» (0234). */
export function soloPideCerrar(
  fila: Pick<
    FilaDeSuscripcion,
    'plan' | 'intervalo' | 'localesActivos' | 'localesQueSiguen' | 'localesPagados' | 'pide'
  >,
): boolean {
  const { pide } = fila;
  return (
    pide !== null &&
    losQueSeCierran(fila) > 0 &&
    pide.plan === fila.plan &&
    pide.intervalo === fila.intervalo &&
    pide.locales === losQueQuedan(fila)
  );
}

/** Cuántos hay pedidos por cerrar. */
export const losQueSeCierran = (
  fila: Pick<FilaDeSuscripcion, 'localesActivos' | 'localesQueSiguen'>,
): number => Math.max(0, fila.localesActivos - fila.localesQueSiguen);

/**
 * Pasar de mes a año empieza el año hoy, con todos los locales. Si uno se va a cerrar, se pagaría también
 * su año entero, y no se devuelve (0227): se dice antes, y no se cobra (0234).
 */
export function queNoPagueUnAnoDeMas(
  fila: Pick<
    FilaDeSuscripcion,
    'plan' | 'intervalo' | 'localesActivos' | 'localesQueSiguen' | 'estado'
  >,
  a: Pick<LoQuePaga, 'plan' | 'intervalo'>,
): void {
  if (losQueSeCierran(fila) === 0 || fila.plan === null || fila.plan === 'pausa') return;
  const de = { plan: fila.plan, intervalo: fila.intervalo ?? 'mes', locales: 1 };
  if (a.intervalo !== 'ano' || de.intervalo === 'ano') return;
  if (cuandoEntraElCambio(de, { ...a, locales: 1 }, fila.estado === 'prueba') !== 'hoy') return;
  throw new FalloDeAplicacion('faltan_datos', {
    porque:
      'Tienes un restaurante a punto de cerrar, y hoy pagarías también su año. Pasa a pagar al año cuando se haya cerrado, o déjalo abierto.',
  });
}

/** El día que empezaría la Pausa si se pide hoy: cuando acaba lo pagado. */
export function elDiaQueEmpezariaLaPausa(
  fila: Pick<FilaDeSuscripcion, 'periodoHasta'>,
  ahora: Date,
): FechaOperativa {
  return hoyEnMadrid(fila.periodoHasta === null ? ahora : new Date(fila.periodoHasta));
}

/** Lo que tiene programado, en lo nuestro. */
export function loQuePideDeStripe(
  s: SuscripcionDeStripe,
): (LoQuePaga & { readonly el: string }) | null {
  if (s.programado === null) return null;
  const viene = loQuePagaEnStripe(s.programado.lineas);
  return viene === null ? null : { ...viene, el: s.programado.el };
}

/** El precio de un plan, del catálogo de Stripe. `locales`, todos: el descuento de los grupos va por ellos. */
function elPrecioDelCatalogo(
  precios: Readonly<Record<string, string>>,
  plan: CodigoDePlan,
  { intervalo, locales }: Pick<LoQuePaga, 'intervalo' | 'locales'>,
): string {
  const precio = precios[claveDelPrecio(plan, intervalo, locales)];
  if (precio === undefined) throw new FalloDeAplicacion('faltan_datos', { campos: ['intervalo'] });
  return precio;
}

/** Las líneas de un pago nuevo: una por plan, con sus locales (0286). */
export async function lasLineasDe(
  contexto: Contexto,
  a: LoQuePaga,
): Promise<readonly { readonly precio: string; readonly cantidad: number }[]> {
  const { precios } = await elCatalogo(contexto);
  return losDeCadaPlan(a).map(({ plan, locales }) => ({
    precio: elPrecioDelCatalogo(precios, plan, a),
    cantidad: locales,
  }));
}

/** La línea de un plan en lo que paga hoy. */
const laDeEsePlan = (s: SuscripcionDeStripe, plan: CodigoDePlan): LineaDeStripe | undefined =>
  s.lineas.find((l) => delNombreDelPrecio(l.clave)?.plan === plan);

/**
 * Si los planes que ya tenía se quedan con el precio con el que entraron: un local más no cambia el de quien
 * entró con uno de antes, salvo que cruce el de grupo, desde tres (0160).
 */
const sigueConSuPrecio = (de: LoQuePaga | null, a: LoQuePaga): boolean =>
  de !== null &&
  de.intervalo === a.intervalo &&
  claveDelPrecio(a.plan, a.intervalo, a.locales) ===
    claveDelPrecio(a.plan, de.intervalo, de.locales);

/** Qué precio lleva cada plan en un cambio: el suyo si sigue con él, y si no, el de ahora. */
async function susPrecios(contexto: Contexto, s: SuscripcionDeStripe, a: LoQuePaga) {
  const { precios } = await elCatalogo(contexto);
  const sigue = sigueConSuPrecio(loDeHoy(s), a);
  return losDeCadaPlan(a).map(({ plan, locales }) => {
    const suya = laDeEsePlan(s, plan);
    const elSuyo = sigue ? (suya?.precio ?? null) : null;
    return {
      cantidad: locales,
      suya,
      conSuPrecio: elSuyo !== null,
      precio: elSuyo ?? elPrecioDelCatalogo(precios, plan, a),
    };
  });
}

/**
 * Lo que hay que cambiar en Stripe para pasar de lo de hoy a eso: una línea por plan (0286). La de un plan que
 * se deja sirve para el que llega, y así no se quita una y se pone otra.
 */
async function lasLineasQueCambian(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  a: LoQuePaga,
): Promise<readonly CambioDeLinea[]> {
  const cada = await susPrecios(contexto, s, a);
  const libres = s.lineas.filter((l) => !cada.some((c) => c.suya === l));
  const cambian = cada.flatMap(({ suya, conSuPrecio, precio, cantidad }): CambioDeLinea[] => {
    const linea = suya ?? libres.shift();
    if (linea === undefined) return [{ precio, cantidad }];
    if (!conSuPrecio) return [{ id: linea.id, precio, cantidad }];
    return linea.cantidad === cantidad ? [] : [{ id: linea.id, cantidad }];
  });
  return [...cambian, ...libres.map((l) => ({ id: l.id, quitar: true as const }))];
}

/** Si ninguna cambia de precio: entonces tampoco cambia el IVA con el que entró. */
const sinTocarLosPrecios = (lineas: readonly CambioDeLinea[]): boolean =>
  lineas.every((l) => !('precio' in l));

function cuandoEntra(s: SuscripcionDeStripe, a: LoQuePaga) {
  const de = loDeHoy(s);
  return de === null ? 'hoy' : cuandoEntraElCambio(de, a, s.estadoDeStripe === 'trialing');
}

/**
 * Lo pedido, con los locales de ahora: si pedía los mismos, los nuevos; si pedía menos, los que caben. Los
 * que se van a cerrar no cuentan (0234): sumar un local no deja sin efecto el cierre de otro.
 */
function loPedidoConLosLocales(
  pide: LoQuePaga,
  de: LoQuePaga,
  locales: number,
  quedan: number,
): LoQuePaga {
  const pedidos = pide.locales >= de.locales ? locales : Math.max(pide.locales, quedan);
  return { plan: pide.plan, intervalo: pide.intervalo, locales: pedidos };
}

/** El tipo de IVA que le toca a una suscripción (0281), por dónde está su empresa. */
async function suIva(
  contexto: Contexto,
  s: Pick<SuscripcionDeStripe, 'organizacionId'>,
  codigoPostal?: string,
): Promise<{ readonly lleva: boolean; readonly tipo: string }> {
  const catalogo = await elCatalogo(contexto);
  const lleva =
    s.organizacionId === null || (await suCuotaLlevaIva(contexto, s.organizacionId, codigoPostal));
  return { lleva, tipo: lleva ? catalogo.iva : catalogo.sinIva };
}

/**
 * Si hay que cambiarle el IVA al cobrar hoy. Con el precio con el que entró se queda el suyo, que puede ser uno
 * «incluido» de antes de la 0135, **salvo que haya pasado a llevarlo o a no llevarlo**.
 */
async function elIvaDeHoy(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  conSuPrecio: boolean,
  codigoPostal?: string,
): Promise<{ readonly iva?: string }> {
  const { tipo, lleva } = await suIva(contexto, s, codigoPostal);
  if (s.iva === tipo) return {};
  const { sinIva } = await elCatalogo(contexto);
  return conSuPrecio && lleva === (s.iva !== sinIva) ? {} : { iva: tipo };
}

/**
 * **La empresa se ha mudado** (0281): su cuota pasa a llevar IVA, o deja de llevarlo, desde la próxima factura. Lo
 * ya cobrado no se toca. Con una subida esperando al banco se espera: lo repite el siguiente aviso de Stripe.
 */
export async function ponerElIvaAlDia(
  contexto: Contexto,
  organizacionId: string,
  s: SuscripcionDeStripe,
): Promise<void> {
  if (s.cambioSinPagar || s.estadoDeStripe === 'canceled') return;
  const { iva } = await elIvaDeHoy(contexto, { ...s, organizacionId }, true);
  if (iva === undefined) return;
  const pagos = losPagos(contexto);
  // Con un calendario puesto, lo que manda es su fase: se suelta, se cambia y se vuelve a pedir lo que había.
  await deUnoEnUno(contexto, 'suscripcion', organizacionId);
  const ahora = await conStripe(contexto, () => pagos.leerSuscripcion(s.id));
  const pide = loQuePideDeStripe(ahora);
  await sinCalendario(contexto, ahora);
  const nueva = await conStripe(contexto, () => pagos.cambiarSuscripcion(s.id, { iva }));
  if (pide !== null) await programar(contexto, { ...nueva, organizacionId }, pide);
}

async function programar(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  a: LoQuePaga,
): Promise<SuscripcionDeStripe> {
  const pagos = losPagos(contexto);
  const { tipo: iva } = await suIva(contexto, s);
  const lineas = (await susPrecios(contexto, s, a)).map(({ precio, cantidad }) => ({
    precio,
    cantidad,
  }));
  // Ese día empieza otro mes de su oferta, y con el plan nuevo (0247).
  const cupon = await elCuponDelCobro(contexto, s, a, new Date(s.periodoHasta ?? contexto.ahora));
  return conStripe(contexto, () =>
    pagos.programar(s, {
      ...cupon,
      lineas,
      intervalo: a.intervalo === 'mes' ? 'month' : 'year',
      iva,
    }),
  );
}

/** Un cambio que esperaba al banco ya no se quiere: se quita, y su factura con él. */
async function sinLoQueEsperabaAlBanco(
  contexto: Contexto,
  s: SuscripcionDeStripe,
): Promise<SuscripcionDeStripe> {
  if (!s.cambioSinPagar) return s;
  return conStripe(contexto, () =>
    losPagos(contexto).cambiarSuscripcion(s.id, {
      lineas: s.lineas.flatMap(({ id, precio, cantidad }) =>
        precio === null ? [] : [{ id, precio, cantidad }],
      ),
      sinCobrar: true,
    }),
  );
}

/** Lo que baja: hoy no cambia nada, y entra al acabar lo pagado. */
async function dejarloParaElFinal(
  contexto: Contexto,
  actual: SuscripcionDeStripe,
  a: LoQuePaga,
): Promise<SuscripcionDeStripe> {
  const pagos = losPagos(contexto);
  let s = await sinLoQueEsperabaAlBanco(contexto, actual);
  if (s.cancelaAlAcabar) {
    s = await conStripe(contexto, () =>
      pagos.cambiarSuscripcion(s.id, { cancelarAlAcabar: false }),
    );
  }
  return programar(contexto, s, a);
}

/**
 * El cupón de lo que se cobra hoy: el del mes en que está, con el plan nuevo (0247). La suscripción lleva ya
 * puesto el del mes que viene, y sin decirlo se cobraría con ese. En los días gratis no se cobra nada.
 */
async function elCuponDeHoy(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  a: LoQueSePagara,
): Promise<{ readonly cupon?: string | null }> {
  if (s.estadoDeStripe === 'trialing') return {};
  const dia = a.momento === undefined ? contexto.ahora : new Date(a.momento * 1000);
  const suyo = await elCuponDelCobro(contexto, s, a, dia);
  // El que ya lleva no se manda otra vez.
  const lleva = s.cupones[0] ?? null;
  return suyo.cupon === lleva && s.cupones.length < 2 ? {} : suyo;
}

/** Lo que sube: se cobra hoy, y si el banco no lo aprueba no cambia nada, tampoco lo que hubiera pedido. */
async function cambiarloHoy(
  contexto: Contexto,
  actual: SuscripcionDeStripe,
  a: LoQueSePagara,
  delReloj: boolean,
): Promise<SuscripcionDeStripe> {
  const pagos = losPagos(contexto);
  const de = loDeHoy(actual);
  const pide = loQuePideDeStripe(actual);
  const lineas = await lasLineasQueCambian(contexto, actual, a);
  const quitaLaBaja = actual.cancelaAlAcabar && a.mantieneLoPedido !== true;
  const siNoPasa = delReloj
    ? ({ siNoPasa: 'impago' } as const)
    : actual.calendario !== null || quitaLaBaja
      ? ({ siNoPasa: 'nada' } as const)
      : {};
  const cupon = await elCuponDeHoy(contexto, actual, a);
  const iva = await elIvaDeHoy(contexto, actual, sinTocarLosPrecios(lineas));
  const nueva = await conStripe(contexto, () =>
    pagos.cambiarSuscripcion(actual.id, {
      ...cupon,
      lineas,
      ...siNoPasa,
      ...(actual.estadoDeStripe === 'trialing' ? { sinCobrar: true } : {}),
      ...(a.momento === undefined ? {} : { momento: a.momento }),
      ...iva,
      ...(quitaLaBaja ? { cancelarAlAcabar: false } : {}),
    }),
  );
  if (nueva.cambioSinPagar) throw new FalloDeAplicacion('pago_no_pasa');

  // Ya está cobrado: si ahora fallara lo de detrás, el cambio vale igual. Se enseña lo que diga Stripe y
  // se avisa a Estook, en vez de decirle a quien ha pagado que no ha pasado nada.
  try {
    // Con la baja pedida no queda nada para después: ese día se acaba.
    const sigue = nueva.cancelaAlAcabar ? null : loQueQuedaPedido(a, de, pide);
    return sigue !== null && cuandoEntra(nueva, sigue) === 'al_acabar'
      ? await programar(contexto, nueva, sigue)
      : await sinCalendario(contexto, nueva);
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'se ha cobrado una subida y lo que había pedido para el final sigue programado',
      correlacionId: contexto.correlacionId,
      extra: { suscripcion: actual.id },
    });
    return nueva;
  }
}

/** Lo que sigue pedido para cuando acabe lo pagado, después de una subida. */
function loQueQuedaPedido(
  a: LoQueSePagara,
  de: LoQuePaga | null,
  pide: LoQuePaga | null,
): LoQuePaga | null {
  if (a.luego !== undefined) return a.luego;
  const quedan = a.quedan ?? a.locales;
  if (a.mantieneLoPedido === true && pide !== null && de !== null) {
    return loPedidoConLosLocales(pide, de, a.locales, quedan);
  }
  // Ha subido de plan con un local por cerrar: ese día se queda con el plan nuevo y uno menos.
  return quedan < a.locales ? { plan: a.plan, intervalo: a.intervalo, locales: quedan } : null;
}

async function sinCalendario(
  contexto: Contexto,
  s: SuscripcionDeStripe,
): Promise<SuscripcionDeStripe> {
  const { calendario } = s;
  if (calendario === null) return s;
  await conStripe(contexto, () => losPagos(contexto).soltar(calendario));
  return { ...s, calendario: null, programado: null };
}

/** Cambia lo que se paga, hoy o al acabar lo pagado. Dice cuándo ha entrado. */
export async function cambiarLoQueSePaga(
  contexto: Contexto,
  organizacionId: string,
  id: string,
  a: LoQueSePagara,
  quien: string,
  porque: string,
): Promise<'hoy' | 'al_acabar' | 'igual'> {
  const pagos = losPagos(contexto);
  // Dos cambios a la vez de la misma cuenta, uno detrás de otro: el segundo decide con lo que dejó el
  // primero, y no se cobra dos veces ni se queda programado lo que no toca.
  await deUnoEnUno(contexto, 'suscripcion', organizacionId);
  const actual = await conStripe(contexto, () => pagos.leerSuscripcion(id));
  const entra = cuandoEntra(actual, a);
  // Hoy no cambia nada, y queda algo para el final (0286).
  const paraLuego =
    entra === 'igual' && a.luego != null && cuandoEntra(actual, a.luego) === 'al_acabar'
      ? a.luego
      : null;
  const cuando = paraLuego === null ? entra : 'al_acabar';
  let nueva: SuscripcionDeStripe;
  if (cuando === 'al_acabar') {
    nueva = await dejarloParaElFinal(contexto, actual, paraLuego ?? a);
  } else if (cuando === 'hoy') {
    nueva = await cambiarloHoy(contexto, actual, a, quien === 'reloj');
  } else {
    // Quedarse como está: se quita lo que hubiera pedido.
    nueva = await sinCalendario(contexto, await sinLoQueEsperabaAlBanco(contexto, actual));
  }
  if (a.cuota !== undefined) await ponerLosPlanes(contexto, organizacionId, a.cuota);
  await aplicarLoDeStripe(contexto, organizacionId, nueva, pagos.modo, quien, porque);
  return cuando;
}

/** Deja la bajada pedida sin efecto, si todavía no ha llegado el día. */
export async function quitarLoPedido(
  contexto: Contexto,
  organizacionId: string,
  id: string,
  quien: string,
): Promise<void> {
  const pagos = losPagos(contexto);
  await deUnoEnUno(contexto, 'suscripcion', organizacionId);
  const actual = await conStripe(contexto, () => pagos.leerSuscripcion(id));
  const nueva = actual.programado === null ? actual : await sinCalendario(contexto, actual);
  await aplicarLoDeStripe(
    contexto,
    organizacionId,
    nueva,
    pagos.modo,
    quien,
    'quita lo que había pedido',
  );
}

/**
 * Los locales, después de crear uno o de decir «Solo tengo estos». Un local más se cobra hoy y **no quita
 * lo que hubiera pedido**: solo le pone los locales que hay ahora.
 */
export async function losLocalesQueSePagan(
  contexto: Contexto,
  organizacionId: string,
  fila: Pick<
    FilaDeSuscripcion,
    'plan' | 'intervalo' | 'localesActivos' | 'localesQueSiguen' | 'localesPagados' | 'pide'
  > & {
    readonly stripeSuscripcion: string;
  },
  bajar: boolean,
  quien: string,
  porque: string,
  momento: { readonly momento?: number } = {},
): Promise<void> {
  if (fila.plan === null || fila.plan === 'pausa') return;
  const activos = Math.max(1, fila.localesActivos);
  const siguen = Math.max(1, fila.localesQueSiguen);
  const pagados = Math.max(1, fila.localesPagados ?? 1);
  const hoy: LoQuePaga = {
    plan: fila.plan,
    intervalo: fila.intervalo ?? 'mes',
    locales: pagados,
  };
  const cambiar = (a: LoQueSePagara) =>
    cambiarLoQueSePaga(contexto, organizacionId, fila.stripeSuscripcion, a, quien, porque);

  if (activos > pagados) {
    await cambiar({ ...hoy, locales: activos, quedan: siguen, mantieneLoPedido: true, ...momento });
    return;
  }
  const { pide } = fila;
  if (bajar) {
    // Con otra bajada ya pedida, los locales van con ella.
    if (activos < pagados) await cambiar({ ...(pide ?? hoy), locales: siguen });
    return;
  }
  // El local nuevo ya estaba pagado, pero lo pedido para el final contaba con uno menos.
  if (pide !== null && pide.locales < siguen) {
    await cambiar({ plan: pide.plan, intervalo: pide.intervalo, locales: siguen });
  }
}

/** Darse de baja al acabar lo pagado, o seguir. Quita la bajada que hubiera pedida: vale lo último. */
export async function pedirLaBaja(
  contexto: Contexto,
  organizacionId: string,
  id: string,
  baja: boolean,
  quien: string,
  porque: string,
): Promise<SuscripcionDeStripe> {
  const pagos = losPagos(contexto);
  await deUnoEnUno(contexto, 'suscripcion', organizacionId);
  const actual = await conStripe(contexto, () => pagos.leerSuscripcion(id));
  // Seguir cuando no había baja no toca nada, tampoco una bajada que estuviera pedida.
  if (!baja && !actual.cancelaAlAcabar) {
    await aplicarLoDeStripe(contexto, organizacionId, actual, pagos.modo, quien, porque);
    return actual;
  }
  const pide = loQuePideDeStripe(actual);
  const suelta = await sinCalendario(contexto, await sinLoQueEsperabaAlBanco(contexto, actual));
  try {
    const nueva = await conStripe(contexto, () =>
      pagos.cambiarSuscripcion(id, { cancelarAlAcabar: baja }),
    );
    await aplicarLoDeStripe(contexto, organizacionId, nueva, pagos.modo, quien, porque);
    return nueva;
  } catch (fallo) {
    // No se ha podido: lo que tenía pedido vuelve a su sitio.
    if (pide !== null) await programar(contexto, suelta, pide).catch(() => undefined);
    throw fallo;
  }
}

// ── Lo que se enseña antes de confirmar ──────────────────────────────────────

export interface LoQueSeCobraAlCambiar {
  /** Si entra al confirmar o espera a que acabe lo pagado. */
  readonly cuando: 'hoy' | 'al_acabar';
  /** En Canarias, Ceuta y Melilla no lo lleva (0281): las cifras van sin él. */
  readonly llevaIva: boolean;
  /** Lo que se cobra hoy, en céntimos y con el IVA. */
  readonly hoy: number;
  /** De dónde sale, sin IVA (0232): lo nuevo, lo ya pagado que se descuenta y el IVA. */
  readonly desglose: LoDeHoyEnStripe['desglose'];
  /** El siguiente cobro, con el IVA, y su día. Nulo si no va a haberlo: ha pedido la baja. */
  readonly siguiente: { readonly importe: number; readonly dia: string | null } | null;
  /** Cada cuánto se paga desde ese cobro. */
  readonly cada: Intervalo;
  /** Lo que deja sin efecto: la bajada o la baja que tenía pedidas. */
  readonly quita: 'lo_pedido' | 'la_baja' | null;
  /** Se manda de vuelta al confirmar, para cobrar lo mismo que se ha enseñado. */
  readonly momento: number;
}

/** La cuota de un periodo, sin IVA. Con el precio con el que entró, la que le dice Stripe. */
export function laCuotaSinIvaDe(s: SuscripcionDeStripe, a: LoQuePaga): number | null {
  const sigue = sigueConSuPrecio(loDeHoy(s), a);
  const todos = laCuotaDe(a);
  if (todos === null) return null;
  // De cada plan que sigue con el precio con el que entró, lo que dice Stripe; del resto, el de ahora.
  return losDeCadaPlan(a).reduce((suma, { plan, locales }) => {
    const suya = sigue ? laDeEsePlan(s, plan) : undefined;
    if (suya === undefined || suya.importe === null) return suma;
    const elDeAhora = laCuotaDe({ ...a, porPlan: { [plan]: locales } }) ?? 0;
    return suma - elDeAhora + (suya.importe / Math.max(1, suya.cantidad)) * locales;
  }, todos);
}

/** Esa cuota, con lo que le descuente su oferta en un cobro de ese día (0247). */
export async function laCuotaConSuOferta(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  a: LoQuePaga,
  dia: Date,
): Promise<number | null> {
  const suya = laCuotaSinIvaDe(s, a);
  if (suya === null) return null;
  return conSuDescuento(suya, (await loQueLeDescuenta(contexto, s, a, dia)) ?? 0);
}

async function laCuotaConIva(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  a: LoQuePaga,
  dia: Date,
  llevaIva: boolean,
): Promise<number> {
  const suya = await laCuotaConSuOferta(contexto, s, a, dia);
  if (suya === null) return 0;
  return llevaIva ? conIva(centimos(suya), IVA_DE_LA_CUOTA) : suya;
}

/** Lo que costaría ese cambio, sin hacerlo: lo de hoy lo dice Stripe. */
export async function loQueCostaria(
  contexto: Contexto,
  id: string,
  a: LoQueSePagara,
  // El del domicilio que se está escribiendo, todavía sin guardar (0281).
  codigoPostal?: string,
): Promise<LoQueSeCobraAlCambiar | null> {
  const pagos = losPagos(contexto);
  const momento = Math.floor(contexto.ahora.getTime() / 1000);
  const actual = await conStripe(contexto, () => pagos.leerSuscripcion(id));
  const entra = cuandoEntra(actual, a);
  const paraLuego =
    entra === 'igual' && a.luego != null && cuandoEntra(actual, a.luego) === 'al_acabar'
      ? a.luego
      : null;
  if (entra === 'igual' && paraLuego === null) return null;
  const cuando = entra === 'hoy' ? 'hoy' : 'al_acabar';

  const de = loDeHoy(actual);
  const pide = loQuePideDeStripe(actual);
  const acaba = actual.pruebaHasta ?? actual.periodoHasta;
  const alAcabar = new Date(actual.periodoHasta ?? contexto.ahora);
  const quita =
    a.mantieneLoPedido === true || (a.luego !== undefined && !actual.cancelaAlAcabar)
      ? null
      : actual.cancelaAlAcabar
        ? 'la_baja'
        : pide !== null
          ? 'lo_pedido'
          : null;

  const { lleva: llevaIva } = await suIva(contexto, actual, codigoPostal);
  if (cuando === 'al_acabar') {
    return {
      cuando,
      llevaIva,
      hoy: 0,
      desglose: null,
      siguiente: {
        importe: await laCuotaConIva(contexto, actual, paraLuego ?? a, alAcabar, llevaIva),
        dia: acaba,
      },
      cada: (paraLuego ?? a).intervalo,
      quita,
      momento,
    };
  }

  const enPrueba = actual.estadoDeStripe === 'trialing';
  const lineas = await lasLineasQueCambian(contexto, actual, a);
  const cupon = await elCuponDeHoy(contexto, actual, { ...a, momento });
  const iva = await elIvaDeHoy(contexto, actual, sinTocarLosPrecios(lineas), codigoPostal);
  const deHoy = enPrueba
    ? { total: 0, desglose: null }
    : await conStripe(contexto, () =>
        pagos.loQueSeCobraria(id, {
          ...cupon,
          ...iva,
          lineas,
          momento,
        }),
      );
  // Al cambiar de cada cuánto se paga, el periodo empieza hoy.
  const empiezaHoy = !enPrueba && de !== null && de.intervalo !== a.intervalo;
  const dia = empiezaHoy
    ? masMeses(hoyEnMadrid(contexto.ahora), a.intervalo === 'ano' ? 12 : 1)
    : acaba;
  const despues = loQueQuedaPedido(a, de, pide) ?? a;
  const seAcaba = actual.cancelaAlAcabar && a.mantieneLoPedido === true;
  return {
    cuando,
    llevaIva,
    hoy: deHoy.total,
    desglose: deHoy.desglose,
    siguiente: seAcaba
      ? null
      : {
          importe: await laCuotaConIva(
            contexto,
            actual,
            despues,
            empiezaHoy ? new Date(`${dia ?? ''}T12:00:00Z`) : alAcabar,
            llevaIva,
          ),
          dia,
        },
    cada: despues.intervalo,
    quita,
    momento,
  };
}

/**
 * Si para pasar a ese plan falta el NIF (0231): quien paga Gestión con recibo no lo ha puesto, y los demás
 * planes emiten tickets o conectan una caja que los emite. En la Pausa no se emite nada.
 */
export async function leFaltaElNif(
  contexto: Contexto,
  fila: Pick<FilaDeSuscripcion, 'plan' | 'stripeCliente'>,
  plan: CodigoDePlan,
): Promise<boolean> {
  if (fila.plan !== 'gestion' || plan === 'gestion' || plan === 'pausa') return false;
  const cliente = fila.stripeCliente;
  if (cliente === null) return true;
  const pagos = losPagos(contexto);
  return !(await conStripe(contexto, () => pagos.tieneNif(cliente)));
}

/** El instante que manda la pantalla vale una hora: después, se cuenta desde ahora. */
export function elMomentoQueSeVio(contexto: Contexto, momento: number | undefined) {
  const ahora = Math.floor(contexto.ahora.getTime() / 1000);
  return momento !== undefined && momento <= ahora && ahora - momento < 3600 ? { momento } : {};
}

// ── Volver de la Pausa (0135) ────────────────────────────────────────────────

/**
 * De la Pausa al plan que tenía antes, con los locales de hoy. Entra al momento y se cobra la diferencia
 * de lo que quede del mes. Lo llaman «Volver» en Ajustes → Suscripción y el reloj el día que la Pausa
 * llega a sus seis meses.
 */
export async function volverDeLaPausa(
  contexto: Contexto,
  organizacionId: string,
  // Con los que siguen: si había alguno por cerrar, se cierra ese día y no se paga (0234).
  fila: Pick<FilaDeSuscripcion, 'vuelveAPlan' | 'vuelveAIntervalo' | 'localesQueSiguen'> & {
    readonly stripeSuscripcion: string;
  },
  quien: string,
  porque: string,
  momento: { readonly momento?: number } = {},
  /** Con cada uno al suyo, si se pausaron por separado (0286). */
  cuota: readonly UnoDeLaCuota[] | null = null,
): Promise<CodigoDePlan> {
  const plan = fila.vuelveAPlan ?? 'pro';
  const cada = loQueSePagaPor(cuota?.map((u) => u.hoy) ?? [], fila.vuelveAIntervalo ?? 'mes');
  if (cuota !== null && cada !== null) {
    const a = { ...cada, luego: null, cuota, ...momento };
    await cambiarLoQueSePaga(contexto, organizacionId, fila.stripeSuscripcion, a, quien, porque);
    return cada.plan;
  }
  await cambiarLoQueSePaga(
    contexto,
    organizacionId,
    fila.stripeSuscripcion,
    {
      plan,
      intervalo: fila.vuelveAIntervalo ?? 'mes',
      locales: Math.max(1, fila.localesQueSiguen),
      ...momento,
    },
    quien,
    porque,
  );
  return plan;
}
