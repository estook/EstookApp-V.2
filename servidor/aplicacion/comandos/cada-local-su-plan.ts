import { z } from 'zod';
import {
  conOtroPlan,
  dondeEsta,
  empezandoPor,
  llevaEstookTpv,
  planPorCodigo,
  porQueNoSePausaEnLetra,
  porQueNoSePuedePausar,
  type CodigoDePlan,
  type CualDeLaCuota,
  type FechaOperativa,
  type UnoDeLaCuota,
} from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import {
  cambiarLaCuota,
  conUnoMas,
  laCuotaPorLocal,
  type LaCuotaPorLocal,
} from '../cada-local-su-plan.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { queAlliHayaTickets } from '../datos-fiscales.ts';
import { elDiaQueEmpezariaLaPausa, elMomentoQueSeVio, leFaltaElNif } from '../lo-que-se-paga.ts';
import { deUnoEnUno } from '../los-intentos.ts';
import { ponerLosPlanes, type FilaDeSuscripcion } from '../pago.ts';
import { laCobraStripe } from './cerrar-un-local.ts';
import {
  laMia,
  losDatosDeLaFactura,
  noSiEsProximamente,
  ponerLaFactura,
  suCodigoPostal,
  type LaFactura,
} from './pago.ts';

/**
 * **Cada local con su plan** (0286): cambiar el de uno, pausarlo solo a él, añadir otro pagando y elegir por cuál
 * se empieza. Todas piden «Plan y facturación» en toda la empresa, como lo demás del pago.
 */

/** La cuenta con Stripe, quieta: dos cambios a la vez van uno detrás de otro. */
export async function laCuentaQuieta(contexto: Contexto): Promise<{
  organizacionId: string;
  fila: FilaDeSuscripcion & { stripeSuscripcion: string };
}> {
  const { organizacionId } = await laMia(contexto);
  await deUnoEnUno(contexto, 'suscripcion', organizacionId);
  const { fila } = await laMia(contexto);
  if (!laCobraStripe(contexto, fila)) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Todavía no hay ningún plan pagado que cambiar.',
    });
  }
  return { organizacionId, fila };
}

const deQuien = (contexto: Contexto) => `persona:${contexto.personaId ?? ''}`;

const elNombreDelPlan = (plan: CodigoDePlan) => planPorCodigo(plan)?.nombre ?? plan;

/** La última Pausa que cuenta para un local: la suya o la de toda la empresa, la que empezó más tarde. */
function suUltimaPausa(
  fila: Pick<FilaDeSuscripcion, 'pausaEmpezo'>,
  suya: FechaOperativa | null,
): FechaOperativa | null {
  if (fila.pausaEmpezo === null || suya === null) return fila.pausaEmpezo ?? suya;
  return suya > fila.pausaEmpezo ? suya : fila.pausaEmpezo;
}

/** Por qué no puede pausar ese local, en una frase. Nulo: puede. */
export function porQueNoSePausaEse(
  contexto: Contexto,
  fila: FilaDeSuscripcion,
  { cuota, cada, pausas }: LaCuotaPorLocal,
  uno: UnoDeLaCuota,
): string | null {
  if (uno.localId === null) return 'Todavía no ha empezado: no hay nada que pausar.';
  const no = porQueNoSePuedePausar(
    {
      estado: fila.estado,
      plan: uno.hoy,
      alAnoConOtros:
        cada.hoy === 'ano' &&
        cuota.some((otro) => otro !== uno && otro.luego !== null && otro.luego !== 'pausa'),
    },
    suUltimaPausa(fila, pausas.get(uno.localId)?.empezo ?? null),
    elDiaQueEmpezariaLaPausa(fila, contexto.ahora),
  );
  if (no === null) return null;
  return no.porque === 'ya_en_pausa'
    ? 'Ese restaurante ya está en Pausa.'
    : porQueNoSePausaEnLetra(no);
}

export const entradaDelPlanDeUno = {
  /** El restaurante. Nulo, uno pagado y sin empezar: se dice cuál con `sin_empezar`. */
  local_id: z.guid().nullable(),
  sin_empezar: z.enum(['gestion', 'esencial', 'pro', 'pay']).optional(),
  plan: z.enum(['gestion', 'esencial', 'pro', 'pay', 'pausa']),
};

interface LoQuePideDeUno {
  readonly local_id: string | null;
  readonly sin_empezar?: CodigoDePlan | undefined;
  readonly plan: CodigoDePlan;
}

/**
 * La cuota con ese local en otro plan, **mirado todo lo que se mira**: lo usan el comando y lo que se enseña
 * antes de confirmar, para que digan lo mismo.
 */
export async function laCuotaConUnoCambiado(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion,
  entrada: LoQuePideDeUno,
  codigoPostal?: string,
): Promise<{
  antes: LaCuotaPorLocal;
  cuota: readonly UnoDeLaCuota[];
  cada: LaCuotaPorLocal['cada'];
  /** De la Pausa se vuelve sin volver a pedir nada. */
  deLaPausa: boolean;
}> {
  const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
  const cual: CualDeLaCuota =
    entrada.local_id === null
      ? { sinEmpezar: entrada.sin_empezar ?? 'pro' }
      : { localId: entrada.local_id };
  const uno = antes.cuota[dondeEsta(antes.cuota, cual)];
  if (uno === undefined) throw new FalloDeAplicacion('no_existe');
  if (uno.localId !== null && uno.luego === null) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque:
        'Ese restaurante se va a cerrar. Si quieres seguir con él, pulsa antes «No cerrarlo».',
    });
  }
  const { plan } = entrada;
  if (plan === 'pausa') {
    const no = porQueNoSePausaEse(contexto, fila, antes, uno);
    if (no !== null) throw new FalloDeAplicacion('faltan_datos', { porque: no });
  } else {
    // El que ya tiene alguno de los suyos no es nuevo: se puede poner en otro.
    const vuelve = uno.localId === null ? null : antes.pausas.get(uno.localId)?.vuelveA;
    const yaLoTiene = antes.cuota.some((u) => u.hoy === plan) || vuelve === plan;
    await noSiEsProximamente(contexto, plan, yaLoTiene ? plan : null);
    const conTickets = (p: CodigoDePlan) =>
      llevaEstookTpv({ plan: p, deLaCasa: false, esEjemplo: false });
    if (conTickets(plan) && !conTickets(uno.hoy) && uno.hoy !== 'pausa') {
      await queAlliHayaTickets(contexto, organizacionId, plan, codigoPostal);
    }
  }
  const cuota = conOtroPlan(antes.cuota, cual, plan, antes.enPrueba);
  // Con todos en Pausa ya no se paga al año: la Pausa va al mes.
  const todosEnPausa = cuota.every((u) => u.luego === null || u.luego === 'pausa');
  return {
    antes,
    cuota,
    cada: todosEnPausa ? { ...antes.cada, luego: 'mes' } : antes.cada,
    deLaPausa: uno.hoy === 'pausa',
  };
}

/** El NIF que en Gestión era opcional, y con Estook TPV hace falta (0231). */
async function conSuNif(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion,
  plan: CodigoDePlan,
  factura: LaFactura | undefined,
): Promise<void> {
  if (factura !== undefined && fila.stripeCliente !== null) {
    await ponerLaFactura(contexto, organizacionId, fila.stripeCliente, factura);
  } else if (await leFaltaElNif(contexto, fila, plan)) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['nif'],
      porque: 'Con este plan emites tickets, y Hacienda pide tu NIF. Escríbelo para seguir.',
    });
  }
}

// ── Cambiar el plan de uno ───────────────────────────────────────────────────

const entradaCambiarElDeUno = z
  .object({
    ...entradaDelPlanDeUno,
    factura: losDatosDeLaFactura.optional(),
    /** El de `cuanto_se_cobra`: se cobra lo mismo que se enseñó (0223). */
    momento: z.number().int().positive().optional(),
  })
  .strict();

/**
 * **El plan de un restaurante**, y los demás siguen igual. Subir entra hoy y se cobra la diferencia; bajar y
 * pausar entran al acabar lo pagado, y hasta ese día se quita eligiendo el que tiene.
 */
export const cambiarElPlanDeUnLocal = comando<
  z.infer<typeof entradaCambiarElDeUno>,
  { plan: CodigoDePlan; cuando: 'hoy' | 'al_acabar' | 'igual' }
>({
  nombre: 'cambiar_el_plan_de_un_local',
  entrada: entradaCambiarElDeUno,
  exige: 'dato.facturacion',
  sinPagar: true,

  async ejecutar(contexto, entrada) {
    const { organizacionId, fila } = await laCuentaQuieta(contexto);
    const { plan } = entrada;
    const { antes, cuota, cada, deLaPausa } = await laCuotaConUnoCambiado(
      contexto,
      organizacionId,
      fila,
      entrada,
      suCodigoPostal(entrada.factura),
    );
    if (!deLaPausa) await conSuNif(contexto, organizacionId, fila, plan, entrada.factura);
    const cuando = await cambiarLaCuota(
      contexto,
      organizacionId,
      fila.stripeSuscripcion,
      antes,
      { cuota, cada, ...elMomentoQueSeVio(contexto, entrada.momento) },
      deQuien(contexto),
      plan === 'pausa' ? 'pide la Pausa de un local' : `un local pasa a ${plan}`,
    );
    return { plan, cuando };
  },
});

// ── Uno más, pagando ─────────────────────────────────────────────────────────

const entradaAnadir = z
  .object({
    plan: z.enum(['gestion', 'esencial', 'pro', 'pay']),
    factura: losDatosDeLaFactura.optional(),
    momento: z.number().int().positive().optional(),
  })
  .strict();

/** La cuota con uno más, y lo que se mira antes. También lo usa lo que se enseña antes de confirmar. */
export async function laCuotaConUnoMas(
  contexto: Contexto,
  organizacionId: string,
  fila: FilaDeSuscripcion,
  plan: CodigoDePlan,
  codigoPostal?: string,
): Promise<{ antes: LaCuotaPorLocal; cuota: readonly UnoDeLaCuota[] }> {
  const antes = await laCuotaPorLocal(contexto, organizacionId, fila);
  const yaLoTiene = antes.cuota.some((u) => u.hoy === plan);
  await noSiEsProximamente(contexto, plan, yaLoTiene ? plan : null);
  await queAlliHayaTickets(contexto, organizacionId, plan, codigoPostal);
  return { antes, cuota: conUnoMas(antes, plan) };
}

/**
 * **Añadir un local**: se paga hoy lo que queda hasta la renovación, y queda pagado y sin empezar. Su nombre
 * llega después, al buscarlo en Google. Lo que hubiera pedido para otro, o la baja, sigue pedido.
 */
export const anadirUnLocal = comando<z.infer<typeof entradaAnadir>, { plan: CodigoDePlan }>({
  nombre: 'anadir_un_local',
  entrada: entradaAnadir,
  exige: 'dato.facturacion',

  async ejecutar(contexto, entrada) {
    const { organizacionId, fila } = await laCuentaQuieta(contexto);
    const { plan } = entrada;
    const codigoPostal = suCodigoPostal(entrada.factura);
    const { antes, cuota } = await laCuotaConUnoMas(
      contexto,
      organizacionId,
      fila,
      plan,
      codigoPostal,
    );
    await conSuNif(contexto, organizacionId, fila, plan, entrada.factura);
    await cambiarLaCuota(
      contexto,
      organizacionId,
      fila.stripeSuscripcion,
      antes,
      { cuota, mantieneLoPedido: true, ...elMomentoQueSeVio(contexto, entrada.momento) },
      deQuien(contexto),
      `un local más, en ${plan}`,
    );
    return { plan };
  },
});

// ── ¿Por cuál empiezas? ──────────────────────────────────────────────────────

/**
 * Recién pagados dos con planes distintos, **con cuál se empieza**: el local que se está montando se queda con ese
 * plan, y el otro espera, ya pagado. Se paga lo mismo, así que Stripe no se entera.
 */
export const empezarPorEstePlan = comando<
  { plan: 'gestion' | 'esencial' | 'pro' | 'pay' },
  { plan: CodigoDePlan }
>({
  nombre: 'empezar_por_este_plan',
  entrada: z.object({ plan: z.enum(['gestion', 'esencial', 'pro', 'pay']) }).strict(),
  exige: 'dato.facturacion',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const { organizacionId, fila } = await laCuentaQuieta(contexto);
    const [local] = await contexto.sql<{ terminado: boolean }[]>`
      select onboarding_terminado as terminado from estook.local where id = ${localId}::uuid
    `;
    if (local === undefined) throw new FalloDeAplicacion('no_existe');
    if (local.terminado) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          'Este restaurante ya está en marcha. Su plan se cambia en Ajustes › Plan y locales.',
      });
    }
    const { cuota } = await laCuotaPorLocal(contexto, organizacionId, fila);
    const queda = empezandoPor(cuota, localId, entrada.plan);
    if (queda === null) {
      throw new FalloDeAplicacion('no_existe', {
        porque: `No has pagado ningún restaurante en ${elNombreDelPlan(entrada.plan)}.`,
      });
    }
    if (queda !== cuota) await ponerLosPlanes(contexto, organizacionId, queda);
    return { plan: entrada.plan };
  },
});
