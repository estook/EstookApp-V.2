import { centimos, conSimbolo, porFraccion } from './dinero.ts';
import {
  DESCUENTO_DE_GRUPO,
  LOCALES_PARA_EL_DESCUENTO,
  planPorCodigo,
  type CodigoDePlan,
} from './registro.ts';
import { fechaEnLetra, plural } from './textos.ts';
import type { FechaOperativa } from './tiempo.ts';

/**
 * El pago y lo que deja hacer (entrega E2 · decisión 0048).
 *
 * «Sin pago no hay app» (Richi, 25-sep). Aquí vive **la regla**, sin leer nada: cómo
 * está una cuenta con lo que guarda su suscripción y la hora de ahora, y qué deja
 * hacer cada forma de estar. La cumple la API en cada petición (la quinta puerta del
 * despachador) y la pinta la app; ninguna de las dos la decide por su cuenta.
 */

/** Los estados que guarda la base (0018, 0038). */
export type EstadoDeSuscripcion =
  'prueba' | 'activa' | 'impago' | 'solo_lectura' | 'archivada' | 'pendiente_de_pago';

export type Intervalo = 'mes' | 'ano';

/** Los siete días de gracia desde el primer cobro fallido (Richi: «hay IA y gastos»). */
export const DIAS_DE_GRACIA = 7;

/**
 * Cuántos días antes de cobrar avisa la prueba. Siete: lo piden las normas de las
 * tarjetas para las pruebas gratis más largas de una semana, y es lo honrado.
 */
export const DIAS_DE_AVISO_ANTES_DE_COBRAR = 7;

/** Cómo está una cuenta, que es lo que decide qué se puede hacer. */
export type ComoEstaLaCuenta = 'al_dia' | 'prueba' | 'impago' | 'solo_lectura' | 'sin_pagar';

/** Lo que hace falta saber de la suscripción, como lo guarda la base. */
export interface LaSuscripcion {
  readonly estado: EstadoDeSuscripcion;
  readonly plan: CodigoDePlan | null;
  /** «2026-10-07». */
  readonly pruebaHasta: FechaOperativa | null;
  /** El primer cobro fallido sin resolver. */
  readonly impagoDesde: Date | null;
  readonly deLaCasa: boolean;
  readonly esEjemplo: boolean;
  /** Si Stripe lleva esta cuenta. Una prueba sin Stripe es de antes de la 0048. */
  readonly conStripe: boolean;
  /**
   * Pagó con una tarjeta de prueba y el cobro ya es de verdad (0222): eso no es pagar, así que elige
   * plan otra vez. Al revés no pasa: quien paga de verdad está al día aunque se vuelva a la de prueba.
   */
  readonly conTarjetaDePrueba: boolean;
}

export interface LaCuentaAhora {
  readonly como: ComoEstaLaCuenta;
  /** En impago, los días que quedan hasta solo lectura (7 el primer día, 1 el último). */
  readonly diasQuedan: number | null;
}

const UN_DIA = 86_400_000;

/**
 * Cómo está la cuenta ahora.
 *
 *   · **De la casa** (`ikatz`, los ejemplos): al día, siempre.
 *   · **Pagada con una tarjeta de prueba**, con el cobro de verdad puesto: sin pagar (0222).
 *   · **Pausa**: solo lectura, aunque el cobro esté al día (es lo que se paga).
 *   · **Impago**: los siete primeros días se trabaja con el aviso; del octavo, solo
 *     lectura. No hace falta que el reloj lo cambie: lo cuenta la hora.
 *   · **Una prueba sin Stripe que ya acabó** es de antes de la 0048 (`burger-king`):
 *     tiene que elegir plan. Con Stripe manda lo que diga Stripe, que al acabar la
 *     prueba cobra y avisa.
 */
export function comoEstaLaCuenta(
  s: LaSuscripcion,
  ahora: Date,
  hoy: FechaOperativa,
): LaCuentaAhora {
  if (s.deLaCasa || s.esEjemplo) return { como: 'al_dia', diasQuedan: null };
  if (s.conTarjetaDePrueba) return { como: 'sin_pagar', diasQuedan: null };

  switch (s.estado) {
    case 'activa':
      return { como: s.plan === 'pausa' ? 'solo_lectura' : 'al_dia', diasQuedan: null };
    case 'prueba':
      if (s.conStripe || (s.pruebaHasta !== null && s.pruebaHasta >= hoy)) {
        return { como: 'prueba', diasQuedan: null };
      }
      return { como: 'sin_pagar', diasQuedan: null };
    case 'impago': {
      const desde = s.impagoDesde ?? ahora;
      const pasados = Math.max(0, Math.floor((ahora.getTime() - desde.getTime()) / UN_DIA));
      const quedan = DIAS_DE_GRACIA - pasados;
      return quedan > 0
        ? { como: 'impago', diasQuedan: quedan }
        : { como: 'solo_lectura', diasQuedan: 0 };
    }
    case 'solo_lectura':
      return { como: 'solo_lectura', diasQuedan: null };
    case 'archivada':
    case 'pendiente_de_pago':
      return { como: 'sin_pagar', diasQuedan: null };
  }
}

/** Si se puede escribir: apuntar, crear, cambiar. */
export function dejaEscribir(como: ComoEstaLaCuenta): boolean {
  return como === 'al_dia' || como === 'prueba' || como === 'impago';
}

/** Si se puede mirar. En solo lectura, sí: los datos son suyos y se pueden llevar. */
export function dejaMirar(como: ComoEstaLaCuenta): boolean {
  return como !== 'sin_pagar';
}

/**
 * **Estook TPV es de Pro** (0120; Richi, 28-oct: «TPV es únicamente Pro»), y de Pay, que es Pro
 * con el cobro con tarjeta (0160). Durante la prueba vale el plan elegido. Esencial y Pausa, no.
 * La casa (IKATZ, «prueba en modo Pro») y los locales de ejemplo, donde se practica, lo tienen
 * todo. Lo mira la API en cada petición de un aparato; la pantalla solo lo pinta.
 */
export function llevaEstookTpv(s: Pick<LaSuscripcion, 'plan' | 'deLaCasa' | 'esEjemplo'>): boolean {
  if (s.deLaCasa || s.esEjemplo) return true;
  return s.plan === 'pro' || s.plan === 'pay';
}

/**
 * **El plan de gestión** (0231): sin Estook TPV, sin Jornadas, sin Negocio y sin la zona. La casa y los
 * locales de ejemplo lo tienen todo, también si alguien les pone este plan.
 */
export function esDeGestion(s: Pick<LaSuscripcion, 'plan' | 'deLaCasa' | 'esEjemplo'>): boolean {
  return s.plan === 'gestion' && !s.deLaCasa && !s.esEjemplo;
}

// ── El plan y lo que cuesta ──────────────────────────────────────────────────

/**
 * Si los locales llevan **el descuento de los grupos** (0160): desde tres, un 5 % menos cada
 * uno, en cualquier plan. El plan no cambia por los locales: cambia el precio de cada uno.
 */
export function llevaDescuentoDeGrupo(locales: number): boolean {
  return locales >= LOCALES_PARA_EL_DESCUENTO;
}

/** Lo que paga un local, con el descuento de los grupos si le toca. Céntimos sin IVA. */
export function elPrecioPorLocal(precioNormal: number, locales: number): number {
  if (!llevaDescuentoDeGrupo(locales)) return precioNormal;
  return porFraccion(centimos(precioNormal), (100 - DESCUENTO_DE_GRUPO) / 100);
}

/**
 * Por qué versión va el precio de cada plan. **Un precio de Stripe no se cambia, se
 * sustituye**: subir un plan es subirle aquí la versión, y el catálogo crea el precio
 * nuevo la primera vez que hace falta. Todos son **sin IVA**, con el IVA aparte
 * (`tax_behavior: exclusive`, 0135). Desde la 0160 (2-dic-2026) cada plan tiene **dos precios**,
 * el normal y el de grupo (desde tres locales, un 5 % menos), y estrenan versión: Esencial la 3,
 * Pro la 4, Pay la 1 y Pausa la 3. Quien pagaba con un precio de antes pasa al de hoy la próxima
 * vez que cambie su plan o sus locales; nadie paga todavía de verdad (solo hay pagos de prueba).
 */
const VERSION_DEL_PRECIO: Readonly<Record<CodigoDePlan, number>> = {
  gestion: 1,
  esencial: 3,
  pro: 4,
  pay: 1,
  pausa: 3,
};

/**
 * El nombre del precio en Stripe: `estook-pro-mes-v4`, y con tres locales o más el de grupo,
 * `estook-pro-mes-grupo-v4`.
 */
export function claveDelPrecio(plan: CodigoDePlan, intervalo: Intervalo, locales = 1): string {
  const grupo = llevaDescuentoDeGrupo(locales) ? '-grupo' : '';
  return `estook-${plan}-${intervalo}${grupo}-v${String(VERSION_DEL_PRECIO[plan])}`;
}

/**
 * Lo que se paga por periodo, en céntimos y sin IVA: el precio de cada local por los locales,
 * con el descuento de los grupos desde tres. Nulo si ese plan no tiene ese intervalo.
 */
export function laCuota(plan: CodigoDePlan, intervalo: Intervalo, locales: number): number | null {
  return laCuotaDe({ plan, intervalo, locales });
}

/** La misma cuenta con **cada local en su plan** (0286). El descuento de los grupos lo dan todos juntos. */
export function laCuotaDe(p: LoQuePaga): number | null {
  const todos = Math.max(1, p.locales);
  let suma = 0;
  for (const { plan, locales } of losDeCadaPlan(p)) {
    const elPlan = planPorCodigo(plan);
    const porLocal = p.intervalo === 'mes' ? elPlan?.alMesPorLocal : elPlan?.alAnoPorLocal;
    if (porLocal == null) return null;
    suma += elPrecioPorLocal(porLocal, todos) * locales;
  }
  return suma;
}

// ── Subir y bajar, sin saldo a favor (0227) ──────────────────────────────────

/** Cuántos locales van en cada plan (0286). */
export type PorPlan = Readonly<Partial<Record<CodigoDePlan, number>>>;

/** Lo que se paga: qué plan, cada cuánto y por cuántos locales. */
export interface LoQuePaga {
  /** El de todos. Si cada local lleva el suyo (0286), el mayor de ellos. */
  readonly plan: CodigoDePlan;
  readonly intervalo: Intervalo;
  /** Todos los que se pagan, vayan en el plan que vayan. */
  readonly locales: number;
  /** Cuántos van en cada plan, **solo si no llevan todos el mismo** (0286). */
  readonly porPlan?: PorPlan | null | undefined;
}

/** De menos a más: lo que decide si un cambio de plan es subir o bajar. La Pausa, la primera. */
const DE_MENOS_A_MAS: readonly CodigoDePlan[] = ['pausa', 'gestion', 'esencial', 'pro', 'pay'];

/** Los locales de cada plan, del mayor al menor. Con todos en el mismo, uno solo. */
export function losDeCadaPlan(
  p: Pick<LoQuePaga, 'plan' | 'locales' | 'porPlan'>,
): readonly { readonly plan: CodigoDePlan; readonly locales: number }[] {
  const { porPlan } = p;
  if (porPlan == null) return [{ plan: p.plan, locales: Math.max(1, p.locales) }];
  return [...DE_MENOS_A_MAS].reverse().flatMap((plan) => {
    const locales = porPlan[plan] ?? 0;
    return locales > 0 ? [{ plan, locales }] : [];
  });
}

/** Lo que se paga por unos locales, cada uno con su plan. Nulo sin ninguno. */
export function loQueSePagaPor(
  planes: readonly CodigoDePlan[],
  intervalo: Intervalo,
): LoQuePaga | null {
  const porPlan: Partial<Record<CodigoDePlan, number>> = {};
  for (const plan of planes) porPlan[plan] = (porPlan[plan] ?? 0) + 1;
  const plan = losDeCadaPlan({ plan: 'pausa', locales: 1, porPlan })[0]?.plan;
  if (plan === undefined) return null;
  const todosElMismo = porPlan[plan] === planes.length;
  return { plan, intervalo, locales: planes.length, porPlan: todosElMismo ? null : porPlan };
}

/** El plan de cada local que se paga, del mayor al menor: lo contrario de `loQueSePagaPor`. */
export function unoPorUno(p: Pick<LoQuePaga, 'plan' | 'locales' | 'porPlan'>): CodigoDePlan[] {
  return losDeCadaPlan(p).flatMap(({ plan, locales }) =>
    Array.from({ length: locales }, () => plan),
  );
}

/** Si un plan es mayor que otro: cambiar a él entra hoy. */
export function esMasPlan(a: CodigoDePlan, que: CodigoDePlan): boolean {
  return DE_MENOS_A_MAS.indexOf(a) > DE_MENOS_A_MAS.indexOf(que);
}

/**
 * **Cuándo entra un cambio** (0227). Una sola regla, igual al mes que al año:
 *
 *   · **Lo que sube entra hoy** y se cobra hoy la diferencia: un plan mayor, un local más, de mes a año y
 *     volver de la Pausa.
 *   · **Lo que baja entra al acabar lo pagado**: un plan menor, un local menos, de año a mes y la Pausa.
 *     Así no sobra dinero, y no hay saldo que devolver ni que guardar.
 *   · **Lo que sube por un lado y baja por otro, espera**: de Gestión al año a Pro al mes dejaría un año
 *     a medias. Quien no quiera esperar sube dentro de su año.
 *   · **En los días gratis, todo entra hoy**: no se ha pagado nada.
 *
 * Con cada local en su plan (0286) es la misma regla: **sube** si en algún plan, o por encima de él, hay más
 * locales que antes, y **baja** si hay menos. Uno que sube y otro que baja, espera.
 */
export function cuandoEntraElCambio(
  de: LoQuePaga,
  a: LoQuePaga,
  enPrueba = false,
): 'hoy' | 'al_acabar' | 'igual' {
  const diferencias = DE_MENOS_A_MAS.map(
    (_, desde) => desdeEsePlan(a, desde) - desdeEsePlan(de, desde),
  );
  if (a.intervalo === de.intervalo && diferencias.every((d) => d === 0)) return 'igual';
  // Con todo en Pausa (`de.plan` es el mayor), volver entra hoy aunque vuelva con menos locales.
  if (enPrueba || (de.plan === 'pausa' && a.plan !== 'pausa')) return 'hoy';
  const baja = diferencias.some((d) => d < 0) || (de.intervalo === 'ano' && a.intervalo === 'mes');
  return baja ? 'al_acabar' : 'hoy';
}

/** Cuántos locales hay en ese plan o en uno mayor. */
function desdeEsePlan(p: LoQuePaga, desde: number): number {
  return losDeCadaPlan(p)
    .filter(({ plan }) => DE_MENOS_A_MAS.indexOf(plan) >= desde)
    .reduce((suma, { locales }) => suma + locales, 0);
}

/** «1 local en Pro y 1 en Gestión». Con todos en el mismo, «2 locales en Pro». */
export function cuantosDeCada(p: Pick<LoQuePaga, 'plan' | 'locales' | 'porPlan'>): string {
  const partes = losDeCadaPlan(p).map(({ plan, locales }, i) => {
    const nombre = planPorCodigo(plan)?.nombre ?? plan;
    return `${i === 0 ? plural(locales, 'local', 'locales') : String(locales)} en ${nombre}`;
  });
  const ultima = partes.pop() ?? '';
  return partes.length === 0 ? ultima : `${partes.join(', ')} y ${ultima}`;
}

/**
 * A qué se pasa, con lo que cambia y nada más: «pagar al mes», «pagar por 2 locales», «Esencial, al mes»,
 * «la Pausa». Lo dicen Suscripción y la ficha del cliente en el admin.
 */
export function aQuePasa(de: LoQuePaga, a: LoQuePaga): string {
  if (a.plan === 'pausa') return 'la Pausa';
  // Con cada local en su plan (0286), los que quedan en cada uno.
  if (de.porPlan != null || a.porPlan != null) {
    const cada =
      a.intervalo === de.intervalo ? '' : a.intervalo === 'ano' ? ', al año' : ', al mes';
    return `${cuantosDeCada(a)}${cada}`;
  }
  const cambian = [
    ...(a.intervalo === de.intervalo ? [] : [a.intervalo === 'ano' ? 'al año' : 'al mes']),
    ...(a.locales === de.locales ? [] : [`por ${plural(a.locales, 'local', 'locales')}`]),
  ].join(' y ');
  if (a.plan === de.plan) return `pagar ${cambian}`;
  const plan = planPorCodigo(a.plan)?.nombre ?? 'otro plan';
  return cambian === '' ? plan : `${plan}, ${cambian}`;
}

/** Los estados de Stripe, traducidos a los de Estook (tabla de la 0048). */
export function elEstadoDeStripe(status: string): EstadoDeSuscripcion {
  switch (status) {
    case 'trialing':
      return 'prueba';
    case 'active':
      return 'activa';
    case 'past_due':
    case 'unpaid':
      return 'impago';
    case 'canceled':
    case 'paused':
      return 'solo_lectura';
    default:
      // `incomplete` e `incomplete_expired`: el primer pago no se hizo.
      return 'pendiente_de_pago';
  }
}

// ── Los correos de la cuenta ─────────────────────────────────────────────────

export interface CorreoDeLaCuenta {
  /** Qué correo es, para no mandarlo dos veces el mismo día. */
  readonly tipo: 'impago' | 'solo_lectura' | 'fin_de_prueba' | 'fin_de_pausa' | 'sin_empezar';
  readonly clave: string;
  readonly asunto: string;
  /** Párrafos. El que manda el correo los pinta. */
  readonly parrafos: readonly string[];
}

export interface LoQueSabeElReloj {
  readonly nombre: string;
  readonly suscripcion: LaSuscripcion;
  /** Lo que se paga cada periodo, en céntimos y **sin IVA**. */
  readonly cuota: number | null;
  /** Si está en Pausa: cuándo empezó y a qué plan vuelve (0135). */
  readonly pausa?: LaPausa | null;
  /** Ha pedido la baja: ni se le cobra al acabar la prueba, ni vuelve de la Pausa (0227). */
  readonly cancelaAlAcabar?: boolean;
}

const A_SUSCRIPCION = 'Lo tienes todo en Estook, en Ajustes › Plan y locales.';

/**
 * El correo de hoy para esta cuenta, si le toca alguno. Lo llama el reloj una vez al
 * día; si ya se mandó (misma `tipo` y `clave`), no se vuelve a mandar.
 *
 *   · **Impago**: uno cada día de los siete, con los días que quedan y que no se
 *     pierde nada (Richi, 25-sep).
 *   · **Solo lectura**: el día que pasa, uno.
 *   · **Fin de la prueba**: siete días antes de cobrar, con la fecha y el importe.
 */
export function elCorreoDeHoy(
  cuenta: LoQueSabeElReloj,
  ahora: Date,
  hoy: FechaOperativa,
): CorreoDeLaCuenta | null {
  const { suscripcion: s, nombre } = cuenta;
  // Con una tarjeta de prueba no hay nada que cobrar, así que no se le escribe (0222).
  if (s.deLaCasa || s.esEjemplo || s.conTarjetaDePrueba) return null;
  const ahoraEsta = comoEstaLaCuenta(s, ahora, hoy);

  if (s.estado === 'impago' && ahoraEsta.como === 'impago') {
    const quedan = ahoraEsta.diasQuedan ?? DIAS_DE_GRACIA;
    return {
      tipo: 'impago',
      clave: hoy,
      asunto:
        quedan === 1
          ? `${nombre}: hoy es el último día para pagar tu suscripción`
          : `${nombre}: no hemos podido cobrar tu suscripción · te quedan ${String(quedan)} días`,
      parrafos: [
        'No hemos podido cobrar la cuota de Estook con tu tarjeta. Puede que haya caducado, que no tenga saldo o que el banco la haya parado.',
        `Te ${quedan === 1 ? 'queda 1 día' : `quedan ${plural(quedan, 'día', 'días')}`} para arreglarlo. Si no, tu cuenta pasará a solo lectura: podrás verlo todo y llevarte tus datos, pero no apuntar nada. **No se pierde nada**, y en cuanto se cobre vuelve todo como estaba.`,
        `Para pagar o cambiar la tarjeta: ${A_SUSCRIPCION}`,
      ],
    };
  }

  if (s.estado === 'impago' && ahoraEsta.como === 'solo_lectura') {
    return {
      tipo: 'solo_lectura',
      clave: s.impagoDesde?.toISOString().slice(0, 10) ?? hoy,
      asunto: `${nombre}: tu cuenta está en solo lectura`,
      parrafos: [
        'Han pasado siete días sin poder cobrar la cuota, así que tu cuenta está en solo lectura: puedes verlo todo y llevarte tus datos, pero no apuntar nada.',
        '**No se ha perdido nada.** En cuanto pagues, vuelve todo tal cual estaba.',
        `Para pagar o cambiar la tarjeta: ${A_SUSCRIPCION}`,
      ],
    };
  }

  // Lo que queda avisa de un cobro que viene. A quien ha pedido la baja no le viene ninguno.
  if (cuenta.cancelaAlAcabar === true) return null;

  if (s.estado === 'prueba' && s.conStripe && s.pruebaHasta !== null) {
    const faltan = diasEntre(hoy, s.pruebaHasta);
    if (faltan >= 1 && faltan <= DIAS_DE_AVISO_ANTES_DE_COBRAR) {
      const cuanto =
        cuenta.cuota === null
          ? 'la cuota de tu plan'
          : `${conSimbolo(centimos(cuenta.cuota))} más IVA`;
      return {
        tipo: 'fin_de_prueba',
        clave: s.pruebaHasta,
        asunto: `${nombre}: tu prueba de Estook acaba el ${fechaEnLetra(s.pruebaHasta)}`,
        parrafos: [
          `Tu prueba acaba el ${fechaEnLetra(s.pruebaHasta)}. Ese día se cobrará ${cuanto} en tu tarjeta y la suscripción seguirá sola.`,
          'Si no quieres seguir, cancélala antes de esa fecha y **no se te cobrará nada**.',
          A_SUSCRIPCION,
        ],
      };
    }
  }

  const pausa = cuenta.pausa ?? null;
  return s.plan === 'pausa' && pausa !== null ? elCorreoDeFinDePausa(nombre, pausa, hoy) : null;
}

/** Siete días antes de que una Pausa llegue a sus seis meses. De toda la cuenta, o de un solo local (0286). */
export function elCorreoDeFinDePausa(
  nombre: string,
  pausa: LaPausa,
  hoy: FechaOperativa,
  deUnLocal = false,
): CorreoDeLaCuenta | null {
  const acaba = cuandoAcabaLaPausa(pausa.empezo);
  const faltan = diasEntre(hoy, acaba);
  if (faltan < 1 || faltan > DIAS_DE_AVISO_ANTES_DE_VOLVER) return null;
  const vuelveA = planPorCodigo(pausa.vuelveA)?.nombre ?? 'tu plan';
  const dia = fechaEnLetra(acaba);
  if (deUnLocal) {
    return {
      tipo: 'fin_de_pausa',
      clave: `${acaba} ${nombre}`,
      asunto: `${nombre}: su Pausa acaba el ${dia}`,
      parrafos: [
        `La Pausa de ${nombre} llega a los seis meses el ${dia}. Ese día vuelve solo a ${vuelveA}, como tenía antes, y se abre otra vez para apuntar. Tus otros restaurantes siguen igual.`,
        'Si lo reabres antes, vuelve cuando quieras desde Ajustes › Plan y locales: se cobra solo la diferencia de lo que quede del mes.',
        'Si no vas a seguir con él, ciérralo antes de esa fecha y no se te cobrará más.',
      ],
    };
  }
  return {
    tipo: 'fin_de_pausa',
    clave: acaba,
    asunto: `${nombre}: tu Pausa acaba el ${dia}`,
    parrafos: [
      `Tu Pausa llega a los seis meses el ${dia}. Ese día vuelves solo a ${vuelveA}, como tenías antes, y todo se abre otra vez para apuntar.`,
      'Si reabres antes, vuelve cuando quieras desde Ajustes › Plan y locales: se cobra solo la diferencia de lo que quede del mes.',
      'Si no vas a seguir, cancela antes de esa fecha y no se te cobrará nada más.',
    ],
  };
}

/** Lo que se paga y no ha empezado, en quien paga dos locales o más (0286). */
export interface LoPagadoSinEmpezar {
  readonly nombre: string;
  /** El día del siguiente cobro. */
  readonly cobroEl: FechaOperativa;
  /** Los pagados que no tienen ni nombre todavía. */
  readonly sinCrear: number;
  /** Los que tienen el alta a medias, por su nombre. */
  readonly aMedias: readonly string[];
}

/**
 * **Una semana antes de volver a cobrar**, si paga un local que no ha empezado (Richi, 2-ene): para que lo prepare,
 * o para que deje de pagarlo. Uno por cobro.
 */
export function elCorreoDeLosSinEmpezar(
  { nombre, cobroEl, sinCrear, aMedias }: LoPagadoSinEmpezar,
  hoy: FechaOperativa,
): CorreoDeLaCuenta | null {
  const faltan = diasEntre(hoy, cobroEl);
  const cuantos = sinCrear + aMedias.length;
  if (cuantos === 0 || faltan < 1 || faltan > DIAS_DE_AVISO_ANTES_DE_COBRAR) return null;
  const [primero] = aMedias;
  const uno = cuantos === 1;
  const que =
    uno && primero !== undefined
      ? `${primero} sigue a medias`
      : uno
        ? 'Tienes un restaurante pagado y sin empezar'
        : `Tienes ${String(cuantos)} restaurantes pagados y sin empezar`;
  return {
    tipo: 'sin_empezar',
    clave: cobroEl,
    asunto: `${nombre}: ${que.charAt(0).toLowerCase() === 't' ? que.replace('Tienes', 'tienes') : que}`,
    parrafos: [
      `${que}, y el ${fechaEnLetra(cobroEl)} se renueva tu suscripción con ${uno ? 'él' : 'ellos'}.`,
      `Prepararlo son unos minutos: lo buscas en Google y **puedes copiar la carta y los productos** del que ya tienes. Entra en el Centro de control y pulsa «${primero === undefined ? 'Empezar' : 'Seguir'}».`,
      `Si al final no lo vas a abrir, díselo a Estook antes de ese día en Ajustes › Plan y locales y **no se te cobrará más**.`,
    ],
  };
}

// ── La Pausa (0135) ──────────────────────────────────────────────────────────

/**
 * La Pausa, con las reglas que dijo Richi (0130 y 6-nov-2026, 0135): para el chiringuito
 * que cierra en invierno o el local en obras. **La cuenta queda en solo lectura por 9 € al
 * mes**, empieza **al acabar lo que ya está pagado** (0227; antes, al instante), se vuelve **cuando se
 * quiera y sin penalización** —se cobra solo la diferencia de lo que queda— y **dura hasta seis meses**: si
 * llega, vuelve sola al plan de antes, con un correo siete días antes. **Una vez cada doce
 * meses**, contados desde que empezó la anterior. No se elige cuándo se vuelve: «que vuelva
 * cuando pueda volver, más libre y justo» (Richi).
 */
export const MESES_DE_PAUSA = 6;
export const MESES_ENTRE_PAUSAS = 12;
export const DIAS_DE_AVISO_ANTES_DE_VOLVER = 7;

export interface LaPausa {
  /** El día que empezó, en Madrid. */
  readonly empezo: FechaOperativa;
  /** El plan al que vuelve: el que tenía al pausar. */
  readonly vuelveA: CodigoDePlan;
}

/** Un día y unos meses más tarde; si ese mes es más corto, su último día (31-ago + 6 = 28-feb). */
export function masMeses(fecha: FechaOperativa, meses: number): FechaOperativa {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const total = anio * 12 + (mes - 1) + meses;
  const nuevoAnio = Math.floor(total / 12);
  const nuevoMes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(nuevoAnio, nuevoMes, 0)).getUTCDate();
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${String(nuevoAnio)}-${dos(nuevoMes)}-${dos(Math.min(dia, ultimo))}` as FechaOperativa;
}

/** El día que la Pausa llega a los seis meses: ese día vuelve sola. */
export function cuandoAcabaLaPausa(empezo: FechaOperativa): FechaOperativa {
  return masMeses(empezo, MESES_DE_PAUSA);
}

/** Desde qué día se puede volver a pausar: doce meses después de la anterior. */
export function cuandoSePuedeOtraPausa(empezoLaAnterior: FechaOperativa): FechaOperativa {
  return masMeses(empezoLaAnterior, MESES_ENTRE_PAUSAS);
}

/** Si toca volver hoy al plan de antes: la Pausa ha llegado a sus seis meses. */
export function tocaVolverDeLaPausa(empezo: FechaOperativa, hoy: FechaOperativa): boolean {
  return hoy >= cuandoAcabaLaPausa(empezo);
}

export type PorQueNoSePausa =
  'gestion_no_la_lleva' | 'ya_en_pausa' | 'en_prueba' | 'sin_pagar' | 'una_al_ano' | 'paga_al_ano';

/**
 * Si se puede pausar, o por qué no. `hoy` es **el día que empezaría**: al acabar lo pagado (0227). La
 * pantalla lo enseña y la API lo cumple.
 *
 *   · **Gestión no la lleva** (0227): cuesta poco más que ella. Se cancela y se vuelve.
 *   · **En la prueba no hace falta**: no se paga nada, y quien cierra cancela.
 *   · **Con un cobro pendiente o en solo lectura, no**: primero se paga lo que se debe.
 *   · **Una al año**: doce meses desde que empezó la anterior.
 *   · **Un local suelto, pagando al año, no** (0286): la Pausa se paga al mes, y todo va en una factura.
 */
export function porQueNoSePuedePausar(
  s: {
    readonly estado: EstadoDeSuscripcion;
    readonly plan: CodigoDePlan | null;
    /** Se pausa uno y los demás siguen, pagando al año (0286). */
    readonly alAnoConOtros?: boolean;
  },
  ultimaPausa: FechaOperativa | null,
  hoy: FechaOperativa,
): { readonly porque: PorQueNoSePausa; readonly desde: FechaOperativa | null } | null {
  if (s.plan === 'pausa') return { porque: 'ya_en_pausa', desde: null };
  if (s.plan === 'gestion') return { porque: 'gestion_no_la_lleva', desde: null };
  if (s.estado === 'prueba') return { porque: 'en_prueba', desde: null };
  if (s.estado !== 'activa' || s.plan === null) return { porque: 'sin_pagar', desde: null };
  if (s.alAnoConOtros === true) return { porque: 'paga_al_ano', desde: null };
  if (ultimaPausa !== null) {
    const desde = cuandoSePuedeOtraPausa(ultimaPausa);
    if (hoy < desde) return { porque: 'una_al_ano', desde };
  }
  return null;
}

/** Lo que se le dice a quien no puede pausar. Corto, y con qué hacer. */
export function porQueNoSePausaEnLetra(no: {
  readonly porque: PorQueNoSePausa;
  readonly desde: FechaOperativa | null;
}): string {
  switch (no.porque) {
    case 'gestion_no_la_lleva':
      return 'Gestión no tiene Pausa: cancela cuando cierres y vuelve cuando quieras.';
    case 'ya_en_pausa':
      return 'Tu cuenta ya está en Pausa.';
    case 'en_prueba':
      return 'En la prueba no se paga nada: si cierras, cancela y no se te cobrará.';
    case 'sin_pagar':
      return 'Para pausar, la suscripción tiene que estar al día.';
    case 'paga_al_ano':
      return 'Pagas al año, y la Pausa va al mes: para pausar solo un restaurante, pasa antes a pagar al mes.';
    case 'una_al_ano':
      return `La Pausa se puede una vez al año: la siguiente, desde el ${fechaEnLetra(no.desde ?? ('' as FechaOperativa))}.`;
  }
}

/** Días de calendario de una fecha a otra (las dos, «2026-09-25»). */
function diasEntre(desde: FechaOperativa, hasta: FechaOperativa): number {
  // Las dos a mediodía en UTC: la resta es siempre un múltiplo exacto de un día.
  return (Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / UN_DIA;
}
