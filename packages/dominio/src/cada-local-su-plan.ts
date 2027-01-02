import type { CodigoDePlan } from './registro.ts';
import {
  cuandoEntraElCambio,
  esMasPlan,
  loQueSePagaPor,
  unoPorUno,
  type Intervalo,
  type LoQuePaga,
} from './suscripcion.ts';

/**
 * **Cada local con su plan, en una sola factura** (decisión 0286, M37).
 *
 * Lo que se paga es una lista: un local por línea, con el plan que lleva hoy y el que llevará cuando acabe lo
 * pagado. Cualquier cambio —subir uno, pausar otro, cerrar el tercero— es tocar una línea y volver a sumar, así
 * que **lo de un local nunca toca lo pedido de otro**. Cuándo entra lo dice la regla de siempre (0227): lo que
 * sube, hoy; lo que baja, al acabar lo pagado.
 */
export interface UnoDeLaCuota {
  /** Nulo: pagado y todavía sin empezar. Su nombre llega al prepararlo. */
  readonly localId: string | null;
  readonly hoy: CodigoDePlan;
  /** Al acabar lo pagado. Nulo: ese día se cierra. */
  readonly luego: CodigoDePlan | null;
}

/** Un local, como lo guarda la base. Sin plan propio, el de la empresa. */
export interface ElPlanDeUnLocal {
  readonly id: string;
  readonly plan: CodigoDePlan | null;
  readonly pide: CodigoDePlan | null;
  readonly seCierra: boolean;
}

/** Quita de una lista de planes los que ya tienen su local. */
function losQueSobran(
  planes: readonly CodigoDePlan[],
  cogidos: readonly CodigoDePlan[],
): CodigoDePlan[] {
  const quedan = [...planes];
  for (const plan of cogidos) {
    const donde = quedan.indexOf(plan);
    if (donde >= 0) quedan.splice(donde, 1);
  }
  return quedan;
}

/** Todo lo que se paga, uno por uno: los locales que hay y los que están pagados y sin empezar. */
export function losDeLaCuota(
  paga: LoQuePaga,
  pide: LoQuePaga | null,
  locales: readonly ElPlanDeUnLocal[],
): readonly UnoDeLaCuota[] {
  // Si lo pedido es un solo plan, es para todos (0227).
  const elDeTodos = pide !== null && pide.porPlan == null ? pide.plan : null;
  const suyos = locales.map((l): UnoDeLaCuota => {
    const hoy = l.plan ?? paga.plan;
    return { localId: l.id, hoy, luego: l.seCierra ? null : (l.pide ?? elDeTodos ?? hoy) };
  });
  const deLuego = losQueSobran(
    unoPorUno(pide ?? paga),
    suyos.flatMap((s) => (s.luego === null ? [] : [s.luego])),
  );
  const sinEmpezar = losQueSobran(
    unoPorUno(paga),
    suyos.map((s) => s.hoy),
  ).map((hoy): UnoDeLaCuota => {
    const donde = deLuego.indexOf(hoy);
    const [luego = null] = deLuego.splice(Math.max(0, donde), 1);
    return { localId: null, hoy, luego };
  });
  return [...suyos, ...sinEmpezar];
}

/** Un local, o uno pagado y sin empezar con ese plan. */
export type CualDeLaCuota = { readonly localId: string } | { readonly sinEmpezar: CodigoDePlan };

/** Dónde está en la cuota. De los que no han empezado, antes uno que sigue que uno que se deja de pagar. */
export function dondeEsta(cuota: readonly UnoDeLaCuota[], cual: CualDeLaCuota): number {
  if ('localId' in cual) return cuota.findIndex((uno) => uno.localId === cual.localId);
  const vale = (uno: UnoDeLaCuota) => uno.localId === null && uno.hoy === cual.sinEmpezar;
  const sigue = cuota.findIndex((uno) => vale(uno) && uno.luego !== null);
  return sigue >= 0 ? sigue : cuota.findIndex(vale);
}

/**
 * Uno pasa a otro plan. Hoy, si es mayor o si está en los días gratis; si es menor, al acabar lo pagado. Elegir
 * el que ya tiene quita lo que hubiera pedido.
 */
export function enOtroPlan(uno: UnoDeLaCuota, plan: CodigoDePlan, enPrueba: boolean): UnoDeLaCuota {
  return enPrueba || !esMasPlan(uno.hoy, plan)
    ? { ...uno, hoy: plan, luego: plan }
    : { ...uno, luego: plan };
}

export function conOtroPlan(
  cuota: readonly UnoDeLaCuota[],
  cual: CualDeLaCuota,
  plan: CodigoDePlan,
  enPrueba: boolean,
): readonly UnoDeLaCuota[] {
  const donde = dondeEsta(cuota, cual);
  return cuota.map((uno, i) => (i === donde ? enOtroPlan(uno, plan, enPrueba) : uno));
}

/** Lo que se paga hoy y lo que queda para cuando acabe lo pagado. `luego`, nulo si es lo mismo. */
export function sumaDeLaCuota(
  cuota: readonly UnoDeLaCuota[],
  intervalos: { readonly hoy: Intervalo; readonly luego: Intervalo },
): { readonly hoy: LoQuePaga; readonly luego: LoQuePaga | null } | null {
  const hoy = loQueSePagaPor(
    cuota.map((uno) => uno.hoy),
    intervalos.hoy,
  );
  if (hoy === null) return null;
  const luego = loQueSePagaPor(
    cuota.flatMap((uno) => (uno.luego === null ? [] : [uno.luego])),
    intervalos.luego,
  );
  return {
    hoy,
    luego: luego !== null && cuandoEntraElCambio(hoy, luego) === 'igual' ? null : luego,
  };
}

/** Los planes pagados y sin empezar, del mayor al menor. Nombre no tienen: llega al prepararlos. */
export function losSinEmpezar(cuota: readonly UnoDeLaCuota[]): readonly CodigoDePlan[] {
  return cuota.flatMap((uno) => (uno.localId === null && uno.luego !== null ? [uno.hoy] : []));
}

/**
 * Pone un local en un sitio pagado y sin empezar, con el plan que se diga o con el primero que haya. Nulo si no
 * queda ninguno: entonces es un local más, que se paga.
 */
export function enUnoSinEmpezar(
  cuota: readonly UnoDeLaCuota[],
  localId: string,
  plan: CodigoDePlan | null,
): readonly UnoDeLaCuota[] | null {
  const vale = (uno: UnoDeLaCuota) =>
    uno.localId === null && (plan === null || uno.hoy === plan) && uno.hoy !== 'pausa';
  // Antes uno que sigue que uno que se deja de pagar.
  let donde = cuota.findIndex((uno) => vale(uno) && uno.luego !== null);
  if (donde < 0) donde = cuota.findIndex(vale);
  const suyo = cuota[donde];
  if (suyo === undefined) return null;
  return cuota.map((uno, i) =>
    i === donde ? { localId, hoy: uno.hoy, luego: uno.luego ?? uno.hoy } : uno,
  );
}

/**
 * Cambia el plan de un local por el de uno pagado y sin empezar: «¿Por cuál empiezas?». Se paga lo mismo. Nulo si
 * no hay ninguno de ese plan.
 */
export function empezandoPor(
  cuota: readonly UnoDeLaCuota[],
  localId: string,
  plan: CodigoDePlan,
): readonly UnoDeLaCuota[] | null {
  const suyo = cuota.find((uno) => uno.localId === localId);
  if (suyo === undefined) return null;
  if (suyo.hoy === plan) return cuota;
  const otro = cuota.find((uno) => uno.localId === null && uno.hoy === plan);
  if (otro === undefined) return null;
  return cuota.map((uno) => {
    if (uno === suyo) return { ...otro, localId };
    return uno === otro ? { ...suyo, localId: null } : uno;
  });
}
