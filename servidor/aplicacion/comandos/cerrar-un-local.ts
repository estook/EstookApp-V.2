import { z } from 'zod';
import {
  enUnoSinEmpezar,
  losLocalesAlCerrarUno,
  type CodigoDePlan,
  type LoQuePaga,
} from '@estook/dominio';
import {
  cerrarLosQueTocan,
  losLocalesDeLaCuenta,
  type UnLocalDeLaCuenta,
} from '../cerrar-un-local.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  cambiarLaCuota,
  conUnoMas,
  elPlanDeUnoNuevo,
  laCuotaPorLocal,
  sinEse,
  vanEnPlanesDistintos,
} from '../cada-local-su-plan.ts';
import { cambiarLoQueSePaga, elMomentoQueSeVio } from '../lo-que-se-paga.ts';
import { deUnoEnUno } from '../los-intentos.ts';
import { losPagos, type FilaDeSuscripcion } from '../pago.ts';
import { laCuotaSigueALosLocales, laMia, tieneStripe } from './pago.ts';

/**
 * Cerrar un local, echarse atrás y volver a abrirlo (decisión 0234; maqueta, la de la 0233).
 *
 * **Solo quien lleva la cuenta** (`dato.facturacion`, en toda la empresa). Lo mira el despachador, y otra
 * vez la base: esas columnas solo las cambia `estook.cambiar_el_cierre`.
 */

const unLocal = z.object({ local_id: z.guid() }).strict();

export const PORQUE_ES_EL_UNICO =
  'Es el único restaurante que te queda: cerrarlo es darte de baja. Si es lo que quieres, usa «Cancelar la suscripción».';
export const PORQUE_YA_SE_DA_DE_BAJA =
  'Ya has cancelado la suscripción, y ese día acaban todos. Si solo quieres cerrar este, pulsa antes «Seguir con la suscripción».';

/** Lo que cambia en la cuenta, mirado con la cuenta quieta: dos a la vez van uno detrás de otro. */
async function elLocalYLaCuenta(contexto: Contexto, localId: string) {
  const { organizacionId } = await laMia(contexto);
  await deUnoEnUno(contexto, 'suscripcion', organizacionId);
  const { fila } = await laMia(contexto);
  const locales = await losLocalesDeLaCuenta(contexto, organizacionId);
  if (locales === null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Estook se está actualizando. Vuelve a probar en un rato.',
    });
  }
  const local = locales.find((l) => l.id === localId);
  if (local === undefined) throw new FalloDeAplicacion('no_existe');
  return { organizacionId, fila, locales, local };
}

/** Si esa cuenta la cobra Stripe ahora mismo. Sin ello no hay nada pagado que esperar: se cierra hoy. */
export function laCobraStripe(
  contexto: Contexto,
  fila: FilaDeSuscripcion,
): fila is FilaDeSuscripcion & { stripeSuscripcion: string } {
  if (fila.deLaCasa || fila.esEjemplo || fila.stripeSuscripcion === null || fila.plan === null) {
    return false;
  }
  if (fila.conTarjetaDePrueba || !['activa', 'prueba', 'impago'].includes(fila.estado))
    return false;
  return tieneStripe(fila, losPagos(contexto).modo);
}

/** Lo que se pagará al cerrar uno: lo de hoy, o lo que ya estuviera pedido, con un local menos. */
export function loQueSePagaAlCerrar(
  fila: Pick<
    FilaDeSuscripcion,
    'plan' | 'intervalo' | 'localesActivos' | 'localesQueSiguen' | 'localesPagados' | 'pide'
  >,
): LoQuePaga {
  const { pide } = fila;
  return {
    plan: pide?.plan ?? fila.plan ?? 'pro',
    intervalo: pide?.intervalo ?? fila.intervalo ?? 'mes',
    locales: losLocalesAlCerrarUno({
      pagados: Math.max(1, fila.localesActivos, fila.localesPagados ?? 1),
      pedidos: pide?.locales ?? null,
      siguen: fila.localesQueSiguen,
    }),
  };
}

/** Por qué no se puede cerrar ese local, en una frase. Nulo: se puede. */
export function porQueNoSeCierra(
  local: UnLocalDeLaCuenta,
  fila: Pick<FilaDeSuscripcion, 'localesQueSiguen' | 'cancelaAlAcabar'>,
): string | null {
  if (local.como !== 'abierto') return 'Ese restaurante ya está cerrado, o se va a cerrar.';
  if (fila.localesQueSiguen <= 1) return PORQUE_ES_EL_UNICO;
  if (fila.cancelaAlAcabar) return PORQUE_YA_SE_DA_DE_BAJA;
  return null;
}

/**
 * **Cerrar un local**: la cuota baja al acabar lo pagado (0229) y ese día se cierra. En los días gratis, y
 * en una cuenta que no se cobra, no hay nada pagado que esperar: se cierra hoy.
 */
export const cerrarUnLocal = comando<
  z.infer<typeof unLocal>,
  { readonly dia: string | null; readonly cerrado: boolean }
>({
  nombre: 'cerrar_un_local',
  entrada: unLocal,
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const { organizacionId, fila, local } = await elLocalYLaCuenta(contexto, entrada.local_id);
    const no = porQueNoSeCierra(local, fila);
    if (no !== null) {
      throw new FalloDeAplicacion(local.como === 'abierto' ? 'faltan_datos' : 'ya_hecho', {
        porque: no,
      });
    }

    let el: string | null = null;
    if (laCobraStripe(contexto, fila)) {
      const quien = `persona:${contexto.personaId ?? ''}`;
      const cuando = vanEnPlanesDistintos(fila)
        ? await cerrarElSuyo(contexto, organizacionId, fila, local.id, quien)
        : await cambiarLoQueSePaga(
            contexto,
            organizacionId,
            fila.stripeSuscripcion,
            loQueSePagaAlCerrar(fila),
            quien,
            'cierra un local',
          );
      if (cuando !== 'hoy') {
        const { fila: queda } = await laMia(contexto);
        el = queda.pide?.el ?? queda.periodoHasta;
      }
    }
    await contexto.sql`
      select estook.cambiar_el_cierre(${local.id}::uuid, 'pedir', coalesce(${el}::timestamptz, now()))
    `;
    const cerrados = el === null ? await cerrarLosQueTocan(contexto, local.id) : 0;
    return { dia: el, cerrado: cerrados > 0 };
  },
});

/** Con cada local en su plan, el que se cierra es el suyo, y los demás siguen en el que tienen (0286). */
async function cerrarElSuyo(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion & { stripeSuscripcion: string },
  localId: string,
  quien: string,
): Promise<'hoy' | 'al_acabar' | 'igual'> {
  const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
  return cambiarLaCuota(
    contexto,
    organizacionId,
    fila.stripeSuscripcion,
    antes,
    { cuota: sinEse(antes, localId) },
    quien,
    'cierra un local',
  );
}

/** **No cerrarlo**: hasta ese día se puede echar atrás, y la cuota se queda como estaba. */
export const noCerrarUnLocal = comando<z.infer<typeof unLocal>, { readonly abierto: true }>({
  nombre: 'no_cerrar_un_local',
  entrada: unLocal,
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const { organizacionId, fila, local } = await elLocalYLaCuenta(contexto, entrada.local_id);
    if (local.como === 'abierto') return { abierto: true };
    if (local.como !== 'se_cierra') {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          'Ese restaurante ya ha llegado a su día. Cuando esté cerrado, puedes volver a abrirlo.',
      });
    }
    const { pide } = fila;
    if (laCobraStripe(contexto, fila) && vanEnPlanesDistintos(fila)) {
      const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
      await cambiarLaCuota(
        contexto,
        organizacionId,
        fila.stripeSuscripcion,
        antes,
        {
          cuota: antes.cuota.map((uno) =>
            uno.localId === local.id ? { ...uno, luego: uno.hoy } : uno,
          ),
        },
        `persona:${contexto.personaId ?? ''}`,
        'no cierra el local',
      );
    } else if (laCobraStripe(contexto, fila) && pide !== null) {
      await cambiarLoQueSePaga(
        contexto,
        organizacionId,
        fila.stripeSuscripcion,
        {
          plan: pide.plan,
          intervalo: pide.intervalo,
          // Nunca más de los que ya paga: echarse atrás no cobra nada.
          locales: Math.min(Math.max(1, fila.localesPagados ?? 1), pide.locales + 1),
        },
        `persona:${contexto.personaId ?? ''}`,
        'no cierra el local',
      );
    }
    await contexto.sql`select estook.cambiar_el_cierre(${local.id}::uuid, 'dejarlo')`;
    return { abierto: true };
  },
});

/**
 * La cuota al volver a abrir uno (0286): en un sitio ya pagado del plan que tenía, si lo hay; y si no, uno más, que
 * se cobra hoy. Lo usa también lo que se enseña antes de confirmar.
 */
export async function laCuotaAlVolverAAbrir(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion,
  localId: string,
) {
  const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
  const [suyo] = await contexto.sql<{ plan: CodigoDePlan | null }[]>`
    select case when plan = 'pausa' then vuelve_a_plan else plan end as plan
      from estook.local where id = ${localId}::uuid
  `;
  const plan = suyo?.plan ?? elPlanDeUnoNuevo(antes.cuota);
  return {
    antes,
    cuota: enUnoSinEmpezar(antes.cuota, localId, plan) ?? conUnoMas(antes, plan, localId),
  };
}

/**
 * **Volver a abrirlo**: un local más, que entra y se cobra hoy, con lo ya pagado descontado. Si la cuota ya
 * lo incluye, o en los días gratis, no se cobra nada.
 */
export const volverAAbrirUnLocal = comando<
  { local_id: string; momento?: number | undefined },
  { readonly abierto: true }
>({
  nombre: 'volver_a_abrir_un_local',
  entrada: unLocal.extend({ momento: z.number().int().positive().optional() }),
  exige: 'dato.facturacion',
  enUnLocalCerrado: true,

  async ejecutar(contexto, entrada) {
    const { organizacionId, local, fila } = await elLocalYLaCuenta(contexto, entrada.local_id);
    if (local.como !== 'cerrado') {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese restaurante ya está abierto.' });
    }
    if (laCobraStripe(contexto, fila) && vanEnPlanesDistintos(fila)) {
      const { antes, cuota } = await laCuotaAlVolverAAbrir(
        contexto,
        organizacionId,
        fila,
        local.id,
      );
      await contexto.sql`select estook.cambiar_el_cierre(${local.id}::uuid, 'abrir')`;
      await cambiarLaCuota(
        contexto,
        organizacionId,
        fila.stripeSuscripcion,
        antes,
        { cuota, mantieneLoPedido: true, ...elMomentoQueSeVio(contexto, entrada.momento) },
        `persona:${contexto.personaId ?? ''}`,
        'vuelve a abrir un local',
      );
      return { abierto: true };
    }
    await contexto.sql`select estook.cambiar_el_cierre(${local.id}::uuid, 'abrir')`;
    await laCuotaSigueALosLocales(
      contexto,
      organizacionId,
      entrada.momento === undefined ? {} : { momento: entrada.momento },
    );
    return { abierto: true };
  },
});
