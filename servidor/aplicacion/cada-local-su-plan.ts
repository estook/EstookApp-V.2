import {
  enOtroPlan,
  esMasPlan,
  cuandoEntraElCambio,
  losDeLaCuota,
  sumaDeLaCuota,
  type CodigoDePlan,
  type FechaOperativa,
  type Intervalo,
  type LoQuePaga,
  type UnoDeLaCuota,
} from '@estook/dominio';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import {
  cambiarLoQueSePaga,
  loQueCostaria,
  type LoQueSeCobraAlCambiar,
  type LoQueSePagara,
} from './lo-que-se-paga.ts';
import { ponerLosPlanes, sabeDePlanesPorLocal, type FilaDeSuscripcion } from './pago.ts';

/**
 * **Cada local con su plan** (0286). Lo que se paga, local por local: se cambia el que toca, se vuelve a sumar y
 * va a Stripe por el único camino que hay (`cambiarLoQueSePaga`). Lo pedido para otro local no se toca.
 *
 * Las cuentas con todos en el mismo plan siguen por donde siempre: por aquí solo se pasa si ya van en planes
 * distintos, o si es justo lo que se está pidiendo.
 */

/** Si no van todos en el mismo plan, hoy o cuando acabe lo pagado. */
export const vanEnPlanesDistintos = (fila: Pick<FilaDeSuscripcion, 'porPlan' | 'pide'>): boolean =>
  fila.porPlan !== null || fila.pide?.porPlan != null;

export interface LaPausaDeUnLocal {
  readonly empezo: FechaOperativa | null;
  readonly vuelveA: CodigoDePlan | null;
}

export interface LaCuotaPorLocal {
  readonly cuota: readonly UnoDeLaCuota[];
  readonly cada: { readonly hoy: Intervalo; readonly luego: Intervalo };
  readonly enPrueba: boolean;
  /** Su última Pausa, si se pausó él solo. */
  readonly pausas: ReadonlyMap<string, LaPausaDeUnLocal>;
}

type LaFila = Pick<
  FilaDeSuscripcion,
  'plan' | 'intervalo' | 'localesActivos' | 'localesPagados' | 'porPlan' | 'pide' | 'estado'
>;

/** Lo que se paga hoy, según lo que se guardó de Stripe. Nunca por menos locales de los que hay. */
const loQuePagaHoy = (fila: LaFila, plan: CodigoDePlan): LoQuePaga => ({
  plan,
  intervalo: fila.intervalo ?? 'mes',
  locales: Math.max(1, fila.localesPagados ?? 1, fila.porPlan === null ? fila.localesActivos : 1),
  porPlan: fila.porPlan,
});

/** La cuota de una empresa, local por local. `fila`, con sus cierres ya contados. */
export async function laCuotaPorLocal(
  contexto: Contexto,
  organizacionId: string,
  fila: LaFila,
): Promise<LaCuotaPorLocal> {
  if (!(await sabeDePlanesPorLocal(contexto))) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Estook se está actualizando. Vuelve a probar en un rato.',
    });
  }
  const { plan, pide } = fila;
  if (plan === null) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Todavía no hay ningún plan pagado.' });
  }
  const locales = await contexto.sql<
    {
      id: string;
      plan: CodigoDePlan | null;
      pide_plan: CodigoDePlan | null;
      se_cierra: boolean;
      pausa_empezo: string | null;
      vuelve_a_plan: CodigoDePlan | null;
    }[]
  >`
    select id::text as id, plan, pide_plan, cierra_el is not null as se_cierra,
           to_char(pausa_empezo, 'YYYY-MM-DD') as pausa_empezo, vuelve_a_plan
      from estook.local
     where organizacion_id = ${organizacionId}::uuid and activo
       and (cierra_el is null or cierra_el > now())
     order by creado_en, id
  `;
  const hoy = loQuePagaHoy(fila, plan);
  return {
    cuota: losDeLaCuota(
      hoy,
      pide,
      locales.map((l) => ({
        id: l.id,
        plan: l.plan,
        pide: l.pide_plan,
        seCierra: l.se_cierra,
      })),
    ),
    cada: { hoy: hoy.intervalo, luego: pide?.intervalo ?? hoy.intervalo },
    enPrueba: fila.estado === 'prueba',
    pausas: new Map(
      locales.map((l) => [
        l.id,
        { empezo: l.pausa_empezo as FechaOperativa | null, vuelveA: l.vuelve_a_plan },
      ]),
    ),
  };
}

/** Lo que se pide a Stripe para quedarse con esa cuota. */
export function loQueSePide(
  cuota: readonly UnoDeLaCuota[],
  cada: LaCuotaPorLocal['cada'],
): LoQueSePagara {
  const suma = sumaDeLaCuota(cuota, cada);
  if (suma === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Tiene que quedar un restaurante. Si es lo que quieres, cancela la suscripción.',
    });
  }
  const { hoy, luego } = suma;
  const conPausa = [hoy, luego].some(
    (p) => p?.intervalo === 'ano' && cuota.some((u) => u.hoy === 'pausa' || u.luego === 'pausa'),
  );
  if (conPausa) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque:
        'La Pausa se paga al mes, y todos tus restaurantes van en una sola factura. Vuelve de la Pausa antes de pasar a pagar al año.',
    });
  }
  return { ...hoy, luego };
}

const esLoMismo = (a: LoQuePaga | null | undefined, b: LoQuePaga | null | undefined): boolean =>
  a == null || b == null ? a == b : cuandoEntraElCambio(a, b) === 'igual';

/**
 * Cambia la cuota y apunta el plan de cada local. Si se paga lo mismo que antes —solo cambia quién lleva qué—, a
 * Stripe no se le pregunta nada.
 */
export async function cambiarLaCuota(
  contexto: Contexto,
  organizacionId: string,
  id: string,
  antes: LaCuotaPorLocal,
  despues: {
    readonly cuota: readonly UnoDeLaCuota[];
    readonly cada?: LaCuotaPorLocal['cada'];
    readonly momento?: number;
    /** Un local más no deshace la baja que hubiera pedida. */
    readonly mantieneLoPedido?: boolean;
  },
  quien: string,
  porque: string,
): Promise<'hoy' | 'al_acabar' | 'igual'> {
  const { cuota, cada = antes.cada, ...resto } = despues;
  const pide = loQueSePide(cuota, cada);
  const habia = sumaDeLaCuota(antes.cuota, antes.cada);
  if (habia !== null && esLoMismo(habia.hoy, pide) && esLoMismo(habia.luego, pide.luego)) {
    // Con todos en el mismo plan no hay nada que apuntar en cada uno.
    if (pide.porPlan != null || pide.luego?.porPlan != null) {
      await ponerLosPlanes(contexto, organizacionId, cuota);
    }
    return 'igual';
  }
  return cambiarLoQueSePaga(
    contexto,
    organizacionId,
    id,
    { ...pide, cuota, ...resto },
    quien,
    porque,
  );
}

/** Lo que costaría, sin hacerlo. Nulo si se paga lo mismo. */
export async function loQueCostariaLaCuota(
  contexto: Contexto,
  id: string,
  antes: LaCuotaPorLocal,
  despues: {
    readonly cuota: readonly UnoDeLaCuota[];
    readonly cada?: LaCuotaPorLocal['cada'];
    readonly mantieneLoPedido?: boolean;
  },
  codigoPostal?: string,
): Promise<LoQueSeCobraAlCambiar | null> {
  const { cuota, cada = antes.cada, ...resto } = despues;
  return loQueCostaria(contexto, id, { ...loQueSePide(cuota, cada), ...resto }, codigoPostal);
}

/** Con un local más, que se paga desde hoy. Sin local, queda pagado y sin empezar. */
export const conUnoMas = (
  { cuota }: Pick<LaCuotaPorLocal, 'cuota'>,
  plan: CodigoDePlan,
  localId: string | null = null,
): readonly UnoDeLaCuota[] => [...cuota, { localId, hoy: plan, luego: plan }];

/** Un local que se cierra: se paga hasta su día. En los días gratis no hay nada pagado, y se va hoy. */
export const sinEse = (
  { cuota, enPrueba }: Pick<LaCuotaPorLocal, 'cuota' | 'enPrueba'>,
  localId: string,
): readonly UnoDeLaCuota[] =>
  enPrueba
    ? cuota.filter((uno) => uno.localId !== localId)
    : cuota.map((uno) => (uno.localId === localId ? { ...uno, luego: null } : uno));

/** «Solo tengo estos»: los pagados y sin empezar se dejan de pagar, cada uno cuando toca. */
export const sinLosQueNoHaEmpezado = ({
  cuota,
  enPrueba,
}: Pick<LaCuotaPorLocal, 'cuota' | 'enPrueba'>): readonly UnoDeLaCuota[] =>
  enPrueba
    ? cuota.filter((uno) => uno.localId !== null)
    : cuota.map((uno) => (uno.localId === null ? { ...uno, luego: null } : uno));

/** Sin lo que hubiera pedido, menos los que se van a cerrar: esos siguen (0234). */
export const sinLoPedido = ({ cuota }: Pick<LaCuotaPorLocal, 'cuota'>): readonly UnoDeLaCuota[] =>
  cuota.map((uno) =>
    uno.luego === null && uno.localId !== null ? uno : { ...uno, luego: uno.hoy },
  );

/** Todos al mismo plan, cada uno cuando le toca: el que sube, hoy; el que baja, al acabar lo pagado. */
export const todosA = (
  { cuota, enPrueba }: Pick<LaCuotaPorLocal, 'cuota' | 'enPrueba'>,
  plan: CodigoDePlan,
): readonly UnoDeLaCuota[] =>
  cuota.map((uno) =>
    uno.luego === null && uno.localId !== null ? uno : enOtroPlan(uno, plan, enPrueba),
  );

/**
 * De la Pausa de todos, cada local al plan que tenía: el suyo si se pausó él solo, y si no, el de la empresa.
 * Los que no llegaron a empezar, y los que se cierran, no vuelven: no se paga por ellos.
 */
export const alVolverDeLaPausa = (
  { cuota, pausas }: Pick<LaCuotaPorLocal, 'cuota' | 'pausas'>,
  elDeTodos: CodigoDePlan,
): readonly UnoDeLaCuota[] =>
  cuota.flatMap(({ localId, luego }) => {
    if (localId === null || luego === null) return [];
    const plan = pausas.get(localId)?.vuelveA ?? elDeTodos;
    return [{ localId, hoy: plan, luego: plan }];
  });

/** El plan con el que se cuenta un local nuevo si no se dice: el mayor de los que se pagan, sin la Pausa. */
export const elPlanDeUnoNuevo = (cuota: readonly UnoDeLaCuota[]): CodigoDePlan =>
  cuota.reduce<CodigoDePlan>(
    (mayor, uno) => (uno.hoy !== 'pausa' && esMasPlan(uno.hoy, mayor) ? uno.hoy : mayor),
    'gestion',
  );

/** Lo mismo, leído de la base. Nulo si ninguno se pausó por separado: vuelven todos al de la empresa. */
export async function cadaUnoAlQueTenia(
  contexto: Contexto,
  organizacionId: string,
  fila: LaFila & Pick<FilaDeSuscripcion, 'vuelveAPlan'>,
): Promise<readonly UnoDeLaCuota[] | null> {
  if (!(await sabeDePlanesPorLocal(contexto))) return null;
  const todo = await laCuotaPorLocal(contexto, organizacionId, fila);
  if ([...todo.pausas.values()].every((p) => p.vuelveA === null)) return null;
  return alVolverDeLaPausa(todo, fila.vuelveAPlan ?? 'pro');
}
