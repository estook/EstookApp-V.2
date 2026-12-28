import {
  LOCALES_PARA_EL_DESCUENTO,
  PLANES,
  losPlanesQueSeContratan,
  centimos,
  claveDelPrecio,
  porFraccion,
  comoEstaLaCuenta,
  dejaEscribir,
  dejaMirar,
  elEstadoDeStripe,
  elPrecioPorLocal,
  laCuotaSinIva,
  esDeGestion,
  llevaEstookTpv,
  type CodigoDePlan,
  type CodigoDeError,
  type EstadoDeSuscripcion,
  type FechaOperativa,
  type Intervalo,
  type LaCuentaAhora,
  type LaSuscripcion,
  type LoQuePaga,
} from '@estook/dominio';
import { variable } from '@estook/utiles';
import {
  AVISOS_QUE_SE_PIDEN,
  StripeNoContesta,
  traducirCobro,
  traducirDevolucion,
  type CatalogoDeStripe,
  type CobroDeStripe,
  type PrecioQueHaceFalta,
  type SuscripcionDeStripe,
} from '../infraestructura/stripe.ts';
import { FalloDeAplicacion, type Contexto, type Puertas } from './contrato.ts';
import { comoLista } from './listas.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';

/**
 * El pago (entrega E2 · decisión 0048): la puerta, el catálogo de Stripe y lo que
 * pasa cuando Stripe avisa. Las operaciones que lo usan están en `comandos/pago.ts`
 * y `consultas/suscripcion.ts`.
 */

// ── Dónde vive cada cosa ─────────────────────────────────────────────────────

/** La API, vista desde fuera: donde Stripe manda sus avisos. La sabe el código (0036). */
export function laApiPublica(): string {
  return (
    variable('API_PUBLICA') ?? 'https://efgtzujwjztihyiwgpwg.supabase.co/functions/v1/api'
  ).replace(/\/+$/, '');
}

/** La app, vista desde fuera: a donde vuelve quien paga. */
export function laAppPublica(): string {
  const url = variable('APP_URL') ?? 'https://estook.com/app/';
  return url.endsWith('/') ? url : `${url}/`;
}

/** El día de hoy en Madrid, que es el de las fechas de la suscripción. */
export function hoyEnMadrid(ahora: Date): FechaOperativa {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(
    ahora,
  ) as FechaOperativa;
}

// ── El sistema ───────────────────────────────────────────────────────────────

/**
 * Lo que hace Estook y no una persona: preparar Stripe, recibir sus avisos y el
 * reloj. Las tablas de `plataforma` que guardan lo de Stripe solo las lee quien lo
 * declara así (`estook.es_el_sistema()`, 0047), dentro de la misma transacción y
 * solo mientras dura esto.
 */
export async function enNombreDelSistema<T>(
  contexto: Contexto,
  hacer: () => Promise<T>,
): Promise<T> {
  // **Se puede anidar y se puede pedir a la vez** (0052, 0205): el reloj, ya como sistema, manda los
  // correos de los avisos, que también lo piden; y `la_caja` pide cinco cosas juntas. La base lleva la
  // cuenta de cuántos van dentro: el primero guarda cómo estaba y el último lo deja igual.
  //
  // **No se espera a que contesten** (0205): salen por la misma conexión, y Postgres los hace en orden.
  // Si fallaran, falla también lo de dentro o el final de la transacción, que se tira entera.
  void contexto.sql`
    select set_config('estook.sistema_antes',
                      case when x.van = 0 then x.sistema else x.antes end, true),
           set_config('estook.sistema_van', (x.van + 1)::text, true),
           set_config('estook.sistema', 'si', true)
      from (select coalesce(nullif(current_setting('estook.sistema_van', true), ''), '0')::integer as van,
                   coalesce(current_setting('estook.sistema_antes', true), '') as antes,
                   coalesce(current_setting('estook.sistema', true), '') as sistema
            offset 0) x
  `.catch(() => undefined);
  try {
    return await hacer();
  } finally {
    void contexto.sql`
      select set_config('estook.sistema_van', greatest(x.van - 1, 0)::text, true),
             set_config('estook.sistema',
                        case when x.van > 1 or x.antes = 'si' then 'si' else 'no' end, true)
        from (select coalesce(nullif(current_setting('estook.sistema_van', true), ''), '0')::integer as van,
                     coalesce(current_setting('estook.sistema_antes', true), '') as antes
              offset 0) x
    `.catch(() => undefined);
  }
}

// ── La suscripción de una organización ───────────────────────────────────────

export interface FilaDeSuscripcion {
  readonly estado: EstadoDeSuscripcion;
  readonly plan: CodigoDePlan | null;
  readonly intervalo: Intervalo | null;
  readonly localesPagados: number | null;
  /** Los que se pagan. Uno que se va a cerrar cuenta hasta su día (0234). */
  readonly localesActivos: number;
  /** Los que se quedan: los de arriba sin los que se van a cerrar. Lo rellena `conSusCierres`. */
  readonly localesQueSiguen: number;
  readonly pruebaHasta: FechaOperativa | null;
  readonly periodoHasta: string | null;
  readonly cancelaAlAcabar: boolean;
  readonly impagoDesde: Date | null;
  readonly diasDePrueba: number | null;
  readonly deLaCasa: boolean;
  readonly esEjemplo: boolean;
  readonly stripeModo: 'prueba' | 'real' | null;
  readonly stripeCliente: string | null;
  readonly stripeSuscripcion: string | null;
  readonly tarjeta: string | null;
  /** El día que empezó la última Pausa (0135): de él cuentan los seis y los doce meses. */
  readonly pausaEmpezo: FechaOperativa | null;
  /** En Pausa, el plan y el intervalo a los que vuelve. */
  readonly vuelveAPlan: CodigoDePlan | null;
  readonly vuelveAIntervalo: Intervalo | null;
  /** Pagó con una tarjeta de prueba y el cobro ya es de verdad (0222). */
  readonly conTarjetaDePrueba: boolean;
  /** Lo que ha pedido para cuando acabe lo pagado (0227), y cuándo entra. */
  readonly pide: (LoQuePaga & { readonly el: string }) | null;
  /** Hasta cuándo sigue Estook TPV al dejar Pro (0232). Nulo si lo lleva, o antes de la 0198. */
  readonly tpvHasta: Date | null;
}

/** Lo pedido, como lo guarda la base. Leído de la fila entera: la API puede ir antes que la 0195. */
function loPedido(fila: Record<string, unknown>): FilaDeSuscripcion['pide'] {
  const { pide_plan: plan, pide_intervalo: intervalo, pide_locales: locales, pide_el: el } = fila;
  if (typeof plan !== 'string' || typeof el !== 'string') return null;
  return {
    plan: plan as CodigoDePlan,
    intervalo: intervalo as Intervalo,
    locales: Number(locales),
    el: new Date(el).toISOString(),
  };
}

/**
 * Si su suscripción es de prueba y la clave puesta, la de verdad (0222): Stripe no la conoce ni la va a
 * cobrar nunca. Sin esto, esa cuenta se quedaba al día para siempre sin pagar.
 */
export function pagoConTarjetaDePrueba(
  contexto: Pick<Contexto, 'pagos'>,
  suya: { readonly modo: string | null; readonly suscripcion: string | null },
): boolean {
  return contexto.pagos?.modo === 'real' && suya.modo === 'prueba' && suya.suscripcion !== null;
}

/** La lee quien ve la organización (la política de la 0018). */
export async function laSuscripcionDe(
  contexto: Contexto,
  organizacionId: string,
): Promise<FilaDeSuscripcion | null> {
  const filas = await contexto.sql<
    {
      estado: string;
      plan: string | null;
      intervalo: string | null;
      locales_pagados: number | null;
      locales_activos: number;
      prueba_hasta: string | null;
      periodo_hasta: string | null;
      cancela_al_acabar: boolean;
      impago_desde: string | null;
      dias_de_prueba: number | null;
      de_la_casa: boolean;
      es_ejemplo: boolean;
      stripe_modo: string | null;
      stripe_cliente: string | null;
      stripe_suscripcion: string | null;
      tarjeta: string | null;
      pausa_empezo: string | null;
      vuelve_a_plan: string | null;
      vuelve_a_intervalo: string | null;
      entera: Record<string, unknown>;
    }[]
  >`
    select s.estado::text as estado, s.plan, s.intervalo, s.locales_pagados,
           (select count(*)::int from estook.local l where l.organizacion_id = o.id and l.activo) as locales_activos,
           to_char(s.prueba_hasta, 'YYYY-MM-DD') as prueba_hasta,
           s.periodo_hasta::text as periodo_hasta, s.cancela_al_acabar,
           s.impago_desde::text as impago_desde, s.dias_de_prueba, s.de_la_casa, o.es_ejemplo,
           s.stripe_modo, s.stripe_cliente, s.stripe_suscripcion, s.tarjeta,
           to_char(s.pausa_empezo, 'YYYY-MM-DD') as pausa_empezo, s.vuelve_a_plan, s.vuelve_a_intervalo,
           to_jsonb(s) as entera
      from estook.suscripcion s
      join estook.organizacion o on o.id = s.organizacion_id
     where s.organizacion_id = ${organizacionId}
  `;
  const f = filas[0];
  if (f === undefined) return null;
  return {
    estado: f.estado as EstadoDeSuscripcion,
    plan: f.plan as CodigoDePlan | null,
    intervalo: f.intervalo as Intervalo | null,
    localesPagados: f.locales_pagados,
    localesActivos: f.locales_activos,
    localesQueSiguen: f.locales_activos,
    pruebaHasta: f.prueba_hasta as FechaOperativa | null,
    periodoHasta: f.periodo_hasta === null ? null : new Date(f.periodo_hasta).toISOString(),
    cancelaAlAcabar: f.cancela_al_acabar,
    impagoDesde: f.impago_desde === null ? null : new Date(f.impago_desde),
    diasDePrueba: f.dias_de_prueba,
    deLaCasa: f.de_la_casa,
    esEjemplo: f.es_ejemplo,
    stripeModo: f.stripe_modo as 'prueba' | 'real' | null,
    stripeCliente: f.stripe_cliente,
    stripeSuscripcion: f.stripe_suscripcion,
    tarjeta: f.tarjeta,
    pausaEmpezo: f.pausa_empezo as FechaOperativa | null,
    vuelveAPlan: f.vuelve_a_plan as CodigoDePlan | null,
    vuelveAIntervalo: f.vuelve_a_intervalo as Intervalo | null,
    conTarjetaDePrueba: pagoConTarjetaDePrueba(contexto, {
      modo: f.stripe_modo,
      suscripcion: f.stripe_suscripcion,
    }),
    pide: loPedido(f.entera),
    tpvHasta: typeof f.entera['tpv_hasta'] === 'string' ? new Date(f.entera['tpv_hasta']) : null,
  };
}

/** Si la base sabe cerrar un local (0199). La API puede desplegarse antes que la migración. */
export async function sabeCerrarLocales(contexto: Pick<Contexto, 'sql'>): Promise<boolean> {
  const [base] = await contexto.sql<{ lista: boolean }[]>`
    select to_regprocedure('estook.cambiar_el_cierre(uuid, text, timestamptz)') is not null as lista
  `;
  return base?.lista === true;
}

/**
 * La suscripción con los locales bien contados cuando hay alguno por cerrar (0234). Va aparte de
 * `laSuscripcionDe`, que se lee en cada petición y no lo necesita: solo hace falta para cobrar.
 */
export async function conSusCierres<F extends Pick<FilaDeSuscripcion, 'localesActivos'>>(
  contexto: Contexto,
  organizacionId: string,
  fila: F,
): Promise<F & { readonly localesQueSiguen: number }> {
  if (!(await sabeCerrarLocales(contexto))) {
    return { ...fila, localesQueSiguen: fila.localesActivos };
  }
  const [cuantos] = await contexto.sql<{ se_pagan: number; siguen: number }[]>`
    select count(*) filter (where cierra_el is null or cierra_el > now())::int as se_pagan,
           count(*) filter (where cierra_el is null)::int as siguen
      from estook.local where organizacion_id = ${organizacionId}::uuid and activo
  `;
  return {
    ...fila,
    localesActivos: cuantos?.se_pagan ?? fila.localesActivos,
    localesQueSiguen: cuantos?.siguen ?? fila.localesActivos,
  };
}

export function paraElDominio(f: FilaDeSuscripcion): LaSuscripcion {
  return {
    estado: f.estado,
    plan: f.plan,
    pruebaHasta: f.pruebaHasta,
    impagoDesde: f.impagoDesde,
    deLaCasa: f.deLaCasa,
    esEjemplo: f.esEjemplo,
    conStripe: f.stripeSuscripcion !== null,
    conTarjetaDePrueba: f.conTarjetaDePrueba,
  };
}

export function comoEstaAhora(f: FilaDeSuscripcion, ahora: Date): LaCuentaAhora {
  return comoEstaLaCuenta(paraElDominio(f), ahora, hoyEnMadrid(ahora));
}

// ── La quinta puerta ─────────────────────────────────────────────────────────

/**
 * La puerta del pago, detrás de las de la sesión y la del admin (0048).
 *
 * «Sin pago no hay app»: sin pagar no pasa nada, en solo lectura no pasa ningún
 * comando, y lo que tiene que pasar para pagar o irse lo declara la operación
 * (`sinPagar`). Se mira **en la base y en cada petición**, con la organización de
 * la sesión: la pantalla no puede saltársela, y llamar a la API a pelo tampoco.
 *
 * No aplica sin sesión (entrar, la carta), a las sesiones del admin ni a las
 * visitas de demostración, que ya no escriben.
 */
export async function porQueNoPasaElPago(
  contexto: Contexto,
  puertas: Puertas,
  para: 'consultar' | 'ejecutar',
): Promise<CodigoDeError | null> {
  const { sesion } = contexto;
  if (sesion === null || sesion.paraAdmin || sesion.esDemostracion || puertas.sinPagar) return null;
  if (sesion.organizacionId === null) return null;

  const fila = await laSuscripcionDe(contexto, sesion.organizacionId);
  // Sin fila no hay de qué juzgar: la 0018 le pone una a toda organización al nacer.
  if (fila === null) return null;

  const { como } = comoEstaAhora(fila, contexto.ahora);
  if (!dejaMirar(como)) return 'cuenta_sin_pagar';
  // **El servicio de ese día se acaba** (0232): el plan cambia a la hora en que se contrató, también con el
  // comedor lleno. Y lo cobrado antes sin internet entra aunque suba después.
  if (enElTpvDelLocal(sesion) && fila.tpvHasta !== null && seHizoAntesDe(contexto, fila.tpvHasta)) {
    return null;
  }
  if (para === 'ejecutar' && !dejaEscribir(como)) return 'cuenta_en_solo_lectura';
  // **Estook TPV es de Pro** (0120): lo que se hace en un aparato tras teclear el PIN. Fichar
  // es de Horarios, no del TPV.
  if (enElTpvDelLocal(sesion) && !llevaEstookTpv(paraElDominio(fila))) {
    return 'estook_tpv_es_de_pro';
  }
  // Y lo de Estook TPV que se hace desde Estook, con la sesión de una persona (S1, 0147).
  if (puertas.deEstookTpv && !llevaEstookTpv(paraElDominio(fila))) return 'estook_tpv_es_de_pro';
  if (puertas.noEnGestion && esDeGestion(paraElDominio(fila))) return 'gestion_no_lo_lleva';
  return null;
}

/** Con el PIN en un aparato de Estook TPV. Fichar es de Horarios: no cuenta. */
const enElTpvDelLocal = (sesion: NonNullable<Contexto['sesion']>): boolean =>
  (sesion.aparato ?? null) !== null && sesion.aparato?.funcion !== 'fichar';

/** Si se hizo antes de esa hora, aunque suba ahora. Por la caja, `ahora` ya es cuando se hizo (0123). */
export function seHizoAntesDe(contexto: Contexto, hasta: Date): boolean {
  const hace = contexto.porLaCaja === true ? 0 : (contexto.hechoHaceMs ?? 0);
  return contexto.ahora.getTime() - hace <= hasta.getTime();
}

/**
 * **Estook TPV es de Pro** (0120), para lo que entra con la llave del aparato y sin sesión
 * —el latido, el PIN, la pantalla de cocina— y para vincular uno nuevo. Fichar es de
 * Horarios y la tablet del APPCC va en todos los planes (0236): no se cierran.
 */
export async function queLleveEstookTpv(
  contexto: Contexto,
  organizacionId: string,
  funcion: string,
): Promise<void> {
  if (funcion === 'fichar' || funcion === 'appcc') return;
  if (!(await laOrganizacionLlevaEstookTpv(contexto, organizacionId))) {
    throw new FalloDeAplicacion('estook_tpv_es_de_pro');
  }
}

/**
 * Si la organización lleva Estook TPV (0120), para lo que una operación solo **enseña** según el
 * plan: «Hacer una factura» en la lista de tickets sale solo con Pro (S1, 0147). Sin fila, como
 * si lo llevara: no se esconde lo que hay por un dato que falta.
 */
export async function laOrganizacionLlevaEstookTpv(
  contexto: Contexto,
  organizacionId: string,
): Promise<boolean> {
  // Por la 0094: sin sesión, la suscripción no se ve, y leída a pelo llegaba vacía. `tpv_hasta` es de la 0198.
  const filas = await contexto.sql<
    { plan: string | null; de_la_casa: boolean; es_ejemplo: boolean; tpv_hasta?: string | null }[]
  >`select * from estook.el_plan_de(${organizacionId}::uuid)`;
  const fila = filas[0];
  if (fila === undefined) return true;
  const hasta = fila.tpv_hasta ?? null;
  return (
    llevaEstookTpv({
      plan: fila.plan as CodigoDePlan | null,
      deLaCasa: fila.de_la_casa,
      esEjemplo: fila.es_ejemplo,
    }) ||
    (hasta !== null && seHizoAntesDe(contexto, new Date(hasta)))
  );
}

/**
 * Si la organización está en el plan de gestión (0231), para lo que una consulta **enseña** de otra manera:
 * sin ventas al momento, lo que manda es el total de cada día. Quien lo niega es `noEnGestion`.
 */
export async function laOrganizacionEsDeGestion(
  contexto: Contexto,
  organizacionId: string,
): Promise<boolean> {
  const [fila] = await contexto.sql<
    { plan: string | null; de_la_casa: boolean; es_ejemplo: boolean }[]
  >`select plan, de_la_casa, es_ejemplo from estook.el_plan_de(${organizacionId}::uuid)`;
  return (
    fila !== undefined &&
    esDeGestion({
      plan: fila.plan as CodigoDePlan | null,
      deLaCasa: fila.de_la_casa,
      esEjemplo: fila.es_ejemplo,
    })
  );
}

/**
 * **Los planes que se pueden contratar ahora mismo**, sin la Pausa (0232). La app y la web se publican solas
 * al fusionar, y la API puede desplegarse antes que la migración: por eso lo dice el servidor, y Gestión no
 * se abre hasta que la base sabe llevar su cuenta (0197). Lo enseñan Elegir plan, Suscripción y la web.
 */
export async function losPlanesAbiertos(contexto: Contexto): Promise<readonly CodigoDePlan[]> {
  const [base] = await contexto.sql<{ lista: boolean }[]>`
    select to_regprocedure('estook.lo_gastado_en_gestion(uuid)') is not null as lista
  `;
  return losPlanesQueSeContratan()
    .map((p) => p.codigo)
    .filter((codigo) => codigo !== 'gestion' || base?.lista === true);
}

// ── El catálogo de Stripe ────────────────────────────────────────────────────

/**
 * Lo que Estook vende, sacado de `PLANES`: por plan y por intervalo, **dos precios**, el normal y
 * el de grupo, un 5 % menos para tres locales o más (0160).
 */
export function losPreciosDeEstook(): readonly PrecioQueHaceFalta[] {
  const intervalos = [
    { intervalo: 'mes', deStripe: 'month' },
    { intervalo: 'ano', deStripe: 'year' },
  ] as const;
  return PLANES.flatMap((plan) =>
    intervalos.flatMap(({ intervalo, deStripe }) => {
      const normal = intervalo === 'mes' ? plan.alMesPorLocal : plan.alAnoPorLocal;
      if (normal === null) return [];
      return [1, LOCALES_PARA_EL_DESCUENTO].map((locales) => ({
        clave: claveDelPrecio(plan.codigo, intervalo, locales),
        producto: `estook-${plan.codigo}`,
        nombreDelProducto: `Estook ${plan.nombre}`,
        centimos: elPrecioPorLocal(normal, locales),
        intervalo: deStripe,
      }));
    }),
  );
}

export function lasDirecciones() {
  return {
    aviso: `${laApiPublica()}/stripe/aviso`,
    privacidad: 'https://estook.com/privacidad/',
    condiciones: 'https://estook.com/condiciones/',
    vuelta: `${laAppPublica()}#/ajustes/suscripcion`,
  };
}

/** Los pagos, o que no están abiertos. */
export function losPagos(contexto: Contexto) {
  if (contexto.pagos === null) throw new FalloDeAplicacion('pago_sin_abrir');
  return contexto.pagos;
}

/** Stripe se traduce a una frase nuestra: lo que contestó va al registro, no a la pantalla. */
export async function conStripe<T>(contexto: Contexto, hacer: () => Promise<T>): Promise<T> {
  try {
    return await hacer();
  } catch (fallo) {
    if (fallo instanceof StripeNoContesta) {
      await apuntarUnFallo(new Error(fallo.motivo), {
        mensaje: 'Stripe no ha contestado bien',
        correlacionId: contexto.correlacionId,
        extra: { estado: fallo.estado },
      });
      // 402: el banco ha dicho que no (0223). Stripe contestó, y no ha cambiado nada.
      throw new FalloDeAplicacion(fallo.estado === 402 ? 'pago_no_pasa' : 'pago_no_disponible');
    }
    throw fallo;
  }
}

/**
 * El catálogo de Stripe de este modo: lo guardado, completado con lo que falte.
 * Se prepara la primera vez que hace falta y se reutiliza siempre.
 */
export async function elCatalogo(contexto: Contexto): Promise<CatalogoDeStripe> {
  const pagos = losPagos(contexto);
  return enNombreDelSistema(contexto, async () => {
    const filas = await contexto.sql<
      {
        precios: Record<string, string>;
        iva: string | null;
        portal: string | null;
        aviso: string | null;
        aviso_secreto: string | null;
        avisos: string[];
      }[]
    >`
      select precios, iva, portal, aviso, aviso_secreto, avisos from plataforma.stripe
       where modo = ${pagos.modo}
      for update
    `;
    const hay = filas[0];
    const preciosQueHacenFalta = losPreciosDeEstook();
    // Los avisos pedidos, también (0076): si el código pide uno más, se vuelve a
    // preparar, y preparar le cambia los avisos al de Stripe sin hacer otro.
    const completo =
      hay !== undefined &&
      hay.iva !== null &&
      hay.portal !== null &&
      hay.aviso !== null &&
      hay.aviso_secreto !== null &&
      preciosQueHacenFalta.every((p) => hay.precios[p.clave] !== undefined) &&
      AVISOS_QUE_SE_PIDEN.every((uno) => hay.avisos.includes(uno));
    if (completo) {
      return {
        precios: hay.precios,
        iva: hay.iva ?? '',
        portal: hay.portal ?? '',
        aviso: hay.aviso ?? '',
        avisoSecreto: hay.aviso_secreto ?? '',
      };
    }

    const catalogo = await conStripe(contexto, () =>
      pagos.prepararCatalogo(
        hay === undefined
          ? null
          : {
              precios: hay.precios,
              ...(hay.iva === null ? {} : { iva: hay.iva }),
              ...(hay.portal === null ? {} : { portal: hay.portal }),
              ...(hay.aviso === null ? {} : { aviso: hay.aviso }),
              ...(hay.aviso_secreto === null ? {} : { avisoSecreto: hay.aviso_secreto }),
            },
        lasDirecciones(),
        preciosQueHacenFalta,
      ),
    );
    await contexto.sql`
      insert into plataforma.stripe (
        modo, precios, iva, portal, aviso, aviso_secreto, avisos, preparado_en
      )
      values (${pagos.modo}, ${JSON.stringify(catalogo.precios)}::text::jsonb, ${catalogo.iva},
              ${catalogo.portal}, ${catalogo.aviso}, ${catalogo.avisoSecreto},
              ${comoLista([...AVISOS_QUE_SE_PIDEN])}::text::text[], now())
      on conflict (modo) do update
         set precios = excluded.precios, iva = excluded.iva, portal = excluded.portal,
             aviso = excluded.aviso, aviso_secreto = excluded.aviso_secreto,
             avisos = excluded.avisos, preparado_en = excluded.preparado_en
    `;
    return catalogo;
  });
}

// ── El descuento del primer mes (A3 · 0076) ──────────────────────────────────

/**
 * El cupón de Stripe de un tanto por ciento: el guardado, o se crea y se guarda. Uno
 * por tanto por ciento y modo, para todos los códigos que den lo mismo.
 */
export async function elCuponDe(contexto: Contexto, porcentaje: number): Promise<string> {
  const pagos = losPagos(contexto);
  // La fila de este modo tiene que existir para guardar el cupón en ella.
  await elCatalogo(contexto);
  return enNombreDelSistema(contexto, async () => {
    const filas = await contexto.sql<{ cupon: string | null }[]>`
      select cupones ->> ${String(porcentaje)} as cupon from plataforma.stripe
       where modo = ${pagos.modo}
    `;
    const guardado = filas[0]?.cupon ?? null;
    if (guardado !== null) return guardado;
    const cupon = await conStripe(contexto, () => pagos.prepararElCupon(porcentaje));
    await contexto.sql`
      update plataforma.stripe
         set cupones = cupones || jsonb_build_object(${String(porcentaje)}::text, ${cupon}::text)
       where modo = ${pagos.modo}
    `;
    return cupon;
  });
}

export interface DescuentoDeLaLlegada {
  /** El código con que llegó. */
  readonly codigo: string;
  /** El tanto por ciento del primer cobro mensual. */
  readonly porcentaje: number;
  /** Si ya se puso en Stripe, al acabar la prueba. */
  readonly puestoEn: string | null;
}

/**
 * El descuento del código con que llegó una organización, si lo hay. **Aunque el
 * código se haya cerrado después**: lo prometido a quien se registró con él se
 * cumple (0076). Lo lee el sistema: quien paga no ve nada de los vendedores.
 */
export async function elDescuentoDe(
  contexto: Contexto,
  organizacionId: string,
): Promise<DescuentoDeLaLlegada | null> {
  return enNombreDelSistema(contexto, async () => {
    const filas = await contexto.sql<
      { codigo: string; descuento: number; puesto_en: string | null }[]
    >`
      select c.codigo, c.descuento, l.descuento_puesto_en::text as puesto_en
        from plataforma.llegada l
        join plataforma.codigo_de_vendedor c on c.id = l.codigo_id
       where l.organizacion_id = ${organizacionId} and c.descuento > 0
    `;
    const fila = filas[0];
    return fila === undefined
      ? null
      : { codigo: fila.codigo, porcentaje: fila.descuento, puestoEn: fila.puesto_en };
  });
}

/** El descuento que se gastó en un cobro de prueba no se gastó (0222): vuelve a valer. */
export async function olvidarElDescuentoDePrueba(
  contexto: Contexto,
  organizacionId: string,
): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update plataforma.llegada set descuento_puesto_en = null
       where organizacion_id = ${organizacionId}::uuid
    `,
  );
}

/**
 * Con prueba, el descuento se pone **cuando Stripe avisa de que la prueba acaba**:
 * así cae en el primer cobro de verdad y no en la factura de cero euros del principio,
 * que se lo gastaría. Una sola vez, y solo en el pago mensual: alargar la prueba
 * después no lo pone dos veces.
 */
async function ponerElDescuentoAlAcabarLaPrueba(
  contexto: Contexto,
  organizacionId: string,
  suscripcion: SuscripcionDeStripe,
): Promise<boolean> {
  if (suscripcion.estadoDeStripe !== 'trialing') return false;
  if (delNombreDelPrecio(suscripcion.clave)?.intervalo !== 'mes') return false;
  const descuento = await elDescuentoDe(contexto, organizacionId);
  if (descuento === null || descuento.puestoEn !== null) return false;

  const pagos = losPagos(contexto);
  const cupon = await elCuponDe(contexto, descuento.porcentaje);
  await conStripe(contexto, () =>
    pagos.cambiarSuscripcion(suscripcion.id, { linea: suscripcion.linea, cupon }),
  );
  await contexto.sql`
    update plataforma.llegada set descuento_puesto_en = now()
     where organizacion_id = ${organizacionId}
  `;
  return true;
}

// ── Lo que dice Stripe, guardado ─────────────────────────────────────────────

/** Los planes salen de la lista: uno nuevo que faltara aquí se pagaría y no se abriría (0231). */
const NOMBRE_DEL_PRECIO = new RegExp(
  `^estook-(${PLANES.map((p) => p.codigo).join('|')}|cadena)-(mes|ano)(?:-grupo)?-v\\d+$`,
);

/**
 * El plan y el intervalo, de su nombre en Stripe (`estook-pro-mes-v4`, `estook-pro-mes-grupo-v4`).
 * **Cadena ya no es un plan** (0160): un precio de Cadena que quede en Stripe se lee como Pro, que
 * es lo que era.
 */
export function delNombreDelPrecio(
  clave: string | null,
): { plan: CodigoDePlan; intervalo: Intervalo } | null {
  const partes = NOMBRE_DEL_PRECIO.exec(clave ?? '');
  if (partes === null) return null;
  const plan = partes[1] === 'cadena' ? 'pro' : (partes[1] as CodigoDePlan);
  return { plan, intervalo: partes[2] as Intervalo };
}

interface LoQueHabia {
  readonly estado: string;
  readonly plan: string | null;
  readonly intervalo: string | null;
  readonly stripe_modo: string | null;
  readonly stripe_suscripcion: string | null;
}

/** Cómo estaba la cuenta. Como el sistema: el aviso llega sin sesión, y leída a pelo sale vacía. */
async function comoEstaba(
  contexto: Contexto,
  organizacionId: string,
): Promise<LoQueHabia | undefined> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<LoQueHabia[]>`
      select estado, plan, intervalo, stripe_modo, stripe_suscripcion from estook.los_clientes()
       where organizacion_id = ${organizacionId}::uuid
    `,
  );
  return filas[0];
}

/**
 * La Pausa **empieza cuando Stripe la pone**, al acabar lo pagado (0227), y no cuando se pide: ese día se
 * apunta cuándo empezó, de donde salen los seis y los doce meses, y a qué plan vuelve. Un aviso repetido
 * no la vuelve a empezar, porque la cuenta ya está en Pausa.
 */
function laPausaQueEmpiezaOAcaba(
  contexto: Contexto,
  habia: LoQueHabia | undefined,
  plan: CodigoDePlan,
): Record<string, unknown> {
  const estaba = habia?.plan === 'pausa';
  if (plan === 'pausa' && !estaba) {
    return {
      pausa_empezo: hoyEnMadrid(contexto.ahora),
      vuelve_a_plan: habia?.plan ?? 'pro',
      vuelve_a_intervalo: habia?.intervalo ?? 'mes',
    };
  }
  if (plan !== 'pausa' && estaba) return { vuelve_a_plan: null, vuelve_a_intervalo: null };
  return {};
}

const SIGUE_VIVA: readonly EstadoDeSuscripcion[] = ['activa', 'prueba', 'impago'];

/**
 * **Si esta suscripción ya no es la de la cuenta** (0212). Quien se fue y volvió tiene dos en Stripe: la
 * de antes, acabada, y la de ahora. Un aviso de la de antes que llega tarde (Stripe lo reintenta tres
 * días) ponía la cuenta en solo lectura estando pagada. Una acabada nunca pisa a otra; y si la de la
 * cuenta parece viva, **se le pregunta a Stripe** antes de cambiarla: si lo está, se queda la que había.
 *
 * Dos vivas a la vez es cobrar dos veces al mismo cliente: se avisa a quien lleva Estook, y no se cancela
 * nada solo.
 */
async function laLlevaOtraSuscripcion(
  contexto: Contexto,
  organizacionId: string,
  s: SuscripcionDeStripe,
  modo: 'prueba' | 'real',
  porque: string,
  fila: LoQueHabia | undefined,
): Promise<boolean> {
  const suya = fila?.stripe_suscripcion ?? null;
  if (fila === undefined || suya === null || suya === s.id) return false;
  // Quien paga de verdad no pasa a una de prueba, aunque se haya vuelto a la clave de prueba (0222).
  if (fila.stripe_modo !== modo) return fila.stripe_modo === 'real';
  const estaViva = SIGUE_VIVA.includes(elEstadoDeStripe(s.estadoDeStripe));
  if (!estaViva) return true;
  if (!SIGUE_VIVA.includes(fila.estado as EstadoDeSuscripcion)) return false;
  const deAhora = await conStripe(contexto, () => losPagos(contexto).leerSuscripcion(suya));
  if (!SIGUE_VIVA.includes(elEstadoDeStripe(deAhora.estadoDeStripe))) return false;
  await apuntarUnFallo(new Error('Una cuenta tiene dos suscripciones vivas en Stripe'), {
    mensaje: 'a este cliente se le cobra dos veces: hay que cancelar una en Stripe',
    correlacionId: contexto.correlacionId,
    extra: { organizacion: organizacionId, la_de_la_cuenta: suya, la_otra: s.id, porque },
  });
  return true;
}

/**
 * Guarda en la suscripción lo que dice Stripe, **leído de Stripe** y no del aviso.
 * El estado lo traduce el dominio; el impago cuenta desde el primer fallo.
 */
export async function aplicarLoDeStripe(
  contexto: Contexto,
  organizacionId: string,
  s: SuscripcionDeStripe,
  modo: 'prueba' | 'real',
  quien: string,
  porque: string,
): Promise<void> {
  const habia = await comoEstaba(contexto, organizacionId);
  if (await laLlevaOtraSuscripcion(contexto, organizacionId, s, modo, porque, habia)) return;
  const estado = elEstadoDeStripe(s.estadoDeStripe);
  const delPrecio = delNombreDelPrecio(s.clave);
  // Lo programado para cuando acabe lo pagado (0227). Una base sin la 0195 no conoce estos cuatro, y los
  // deja pasar.
  const viene = delNombreDelPrecio(s.programado?.clave ?? null);
  const pide = viene === null ? null : s.programado;
  const cambios = {
    estado,
    ...(delPrecio === null
      ? {}
      : {
          plan: delPrecio.plan,
          intervalo: delPrecio.intervalo,
          ...laPausaQueEmpiezaOAcaba(contexto, habia, delPrecio.plan),
        }),
    pide_plan: pide === null ? null : (viene?.plan ?? null),
    pide_intervalo: pide === null ? null : (viene?.intervalo ?? null),
    pide_locales: pide === null ? null : Math.max(1, pide.cantidad),
    pide_el: pide?.el ?? null,
    locales_pagados: Math.max(1, s.cantidad),
    prueba_hasta: s.pruebaHasta,
    periodo_hasta: s.periodoHasta,
    cancela_al_acabar: s.cancelaAlAcabar,
    impago: estado === 'impago',
    stripe_modo: modo,
    stripe_cliente: s.cliente,
    stripe_suscripcion: s.id,
    tarjeta: s.tarjeta,
  };
  await contexto.sql`
    select estook.cambiar_la_suscripcion(
      ${organizacionId}::uuid, ${JSON.stringify(cambios)}::text::jsonb, ${quien}, ${porque}
    )
  `;
  // Los locales que se van a cerrar, el mismo día que lo pedido (0234). Da igual que el aviso venga
  // repetido o tarde: se mira lo que ha dicho Stripe ahora.
  if (await sabeCerrarLocales(contexto)) {
    await contexto.sql`select estook.poner_los_cierres_al_dia(${organizacionId}::uuid)`;
  }
  // Y lo que le cobra de verdad, sin IVA (0135), con el precio con el que se apuntó
  // (A4 · 0077): quien entró con un precio de antes sigue con él hasta que cambie de plan.
  if (s.importe !== null) {
    await contexto.sql`
      select plataforma.apuntar_la_cuota_de_stripe(${organizacionId}::uuid, ${s.importe}::integer, ${modo})
    `;
  }
}

// ── Lo cobrado y lo devuelto (A4 · 0077) ─────────────────────────────────────

/** De quién es un cliente de Stripe. Nulo si no es de nadie que conozcamos. */
async function laOrganizacionDelCliente(
  contexto: Contexto,
  cliente: string,
): Promise<string | null> {
  const filas = await contexto.sql<{ organizacion_id: string }[]>`
    select organizacion_id from estook.los_clientes() where stripe_cliente = ${cliente} limit 1
  `;
  return filas[0]?.organizacion_id ?? null;
}

/**
 * Lo que es sin IVA de lo cobrado, como lo dice la factura. Lo normal es que se pague
 * entera; si no (un descuento que Estook le puso a mano en Stripe), la parte que le toca.
 */
export function loCobradoSinIva(cobro: CobroDeStripe): number {
  const sinIva =
    cobro.total === cobro.importe || cobro.total <= 0
      ? cobro.totalSinIva
      : porFraccion(centimos(cobro.totalSinIva), cobro.importe / cobro.total);
  return Math.min(Math.max(0, sinIva), cobro.importe);
}

/**
 * Apunta un cobro, **una vez** (la factura es la clave). Ya dentro del sistema.
 * Devuelve si era nuevo.
 */
export async function apuntarElCobro(
  contexto: Contexto,
  cobro: CobroDeStripe,
  modo: 'prueba' | 'real',
): Promise<boolean> {
  const organizacionId = await laOrganizacionDelCliente(contexto, cobro.cliente);
  if (organizacionId === null) return false;
  const nuevo = await contexto.sql<{ id: string }[]>`
    insert into plataforma.cobro (id, organizacion_id, modo, cobrado_en, importe, sin_iva, motivo)
    values (${cobro.id}, ${organizacionId}::uuid, ${modo}, ${cobro.cobradoEn}::timestamptz,
            ${cobro.importe}, ${loCobradoSinIva(cobro)}, ${cobro.motivo})
    on conflict (id) do nothing
    returning id
  `;
  return nuevo.length > 0;
}

/**
 * Apunta lo devuelto de un cargo **desde la última vez**: Stripe dice lo devuelto en
 * total, y aquí se resta lo que ya estaba. Repetir el aviso no suma nada.
 */
export async function apuntarLaDevolucion(
  contexto: Contexto,
  devolucion: { readonly cargo: string; readonly cliente: string; readonly devuelto: number },
  modo: 'prueba' | 'real',
): Promise<boolean> {
  const organizacionId = await laOrganizacionDelCliente(contexto, devolucion.cliente);
  if (organizacionId === null) return false;
  const [ya] = await contexto.sql<{ suma: number }[]>`
    select coalesce(sum(importe), 0)::integer as suma from plataforma.devolucion where cargo = ${devolucion.cargo}
  `;
  const ahora = devolucion.devuelto - (ya?.suma ?? 0);
  if (ahora <= 0) return false;
  await contexto.sql`
    insert into plataforma.devolucion (cargo, organizacion_id, modo, devuelto_en, importe, sin_iva)
    values (${devolucion.cargo}, ${organizacionId}::uuid, ${modo}, ${contexto.ahora.toISOString()}::timestamptz,
            ${ahora}, ${laCuotaSinIva(ahora)})
  `;
  return true;
}

// ── Lo que cambia el código ──────────────────────────────────────────────────

/** Cambia la suscripción con lo que diga el código (no Stripe): el cliente nuevo, los días de prueba. */
export async function cambiarLaSuscripcion(
  contexto: Contexto,
  organizacionId: string,
  cambios: Record<string, unknown>,
  quien: string,
  porque: string,
): Promise<void> {
  await contexto.sql`
    select estook.cambiar_la_suscripcion(
      ${organizacionId}::uuid, ${JSON.stringify(cambios)}::text::jsonb, ${quien}, ${porque}
    )
  `;
}

/** Si esa cuenta sigue en Estook. Lo que venga escrito en Stripe puede no ser ni un identificador. */
async function existeLaCuenta(contexto: Contexto, organizacionId: string): Promise<boolean> {
  const filas = await contexto.sql<{ organizacion_id: string }[]>`
    select organizacion_id from estook.los_clientes() where organizacion_id::text = ${organizacionId}
  `;
  return filas.length > 0;
}

// ── El aviso de Stripe ───────────────────────────────────────────────────────

/** De qué suscripción habla un aviso, sea cual sea su tipo. */
export function laSuscripcionDelAviso(objeto: Record<string, unknown>): string | null {
  if (objeto['object'] === 'subscription')
    return typeof objeto['id'] === 'string' ? objeto['id'] : null;
  if (typeof objeto['subscription'] === 'string') return objeto['subscription'];
  // Desde 2025, la factura dice su suscripción dentro de `parent`.
  const padre = objeto['parent'] as
    { subscription_details?: { subscription?: unknown } } | undefined;
  const suya = padre?.subscription_details?.subscription;
  return typeof suya === 'string' ? suya : null;
}

/**
 * Un aviso de Stripe, ya con la firma comprobada: se apunta una vez, se vuelve a
 * leer la suscripción a Stripe y se guarda. Devuelve qué ha hecho, para el registro.
 */
export async function aplicarElAviso(
  contexto: Contexto,
  evento: {
    readonly id: string;
    readonly type: string;
    readonly data: { readonly object: Record<string, unknown> };
  },
): Promise<'repetido' | 'aplicado' | 'sin_suscripcion' | 'sin_organizacion'> {
  const pagos = losPagos(contexto);
  return enNombreDelSistema(contexto, async () => {
    const nuevo = await contexto.sql<{ id: string }[]>`
      insert into plataforma.aviso_de_stripe (id, tipo) values (${evento.id}, ${evento.type})
      on conflict (id) do nothing
      returning id
    `;
    if (nuevo.length === 0) return 'repetido';

    // Lo devuelto (A4 · 0077) no habla de ninguna suscripción: es de un cargo.
    if (evento.type === 'charge.refunded') {
      const devolucion = traducirDevolucion(evento.data.object);
      if (devolucion === null) return 'sin_organizacion';
      return (await apuntarLaDevolucion(contexto, devolucion, pagos.modo))
        ? 'aplicado'
        : 'sin_organizacion';
    }
    // Lo cobrado (A4 · 0077), con lo que dice la factura firmada; y después, como
    // siempre, el estado de la suscripción leído de Stripe.
    if (evento.type === 'invoice.paid') {
      const cobro = traducirCobro(evento.data.object);
      if (cobro !== null) await apuntarElCobro(contexto, cobro, pagos.modo);
    }

    const id = laSuscripcionDelAviso(evento.data.object);
    if (id === null) return 'sin_suscripcion';

    const suscripcion = await conStripe(contexto, () => pagos.leerSuscripcion(id));
    const organizacionId =
      suscripcion.organizacionId ??
      (typeof evento.data.object['client_reference_id'] === 'string'
        ? evento.data.object['client_reference_id']
        : null);
    if (organizacionId === null) return 'sin_organizacion';
    if (!(await existeLaCuenta(contexto, organizacionId))) {
      // Contestar con un error haría que Stripe lo repitiera días, y la cuenta no va a volver. Pero si
      // su suscripción sigue viva se le está cobrando a alguien que ya no está: se avisa a Estook.
      if (SIGUE_VIVA.includes(elEstadoDeStripe(suscripcion.estadoDeStripe))) {
        await apuntarUnFallo(new Error('Stripe cobra a una cuenta que ya no existe'), {
          mensaje: 'hay que cancelar su suscripción en Stripe',
          correlacionId: contexto.correlacionId,
          extra: { organizacion: organizacionId, suscripcion: id },
        });
      }
      return 'sin_organizacion';
    }

    await aplicarLoDeStripe(
      contexto,
      organizacionId,
      suscripcion,
      pagos.modo,
      'stripe',
      evento.type,
    );
    if (evento.type === 'customer.subscription.trial_will_end') {
      await ponerElDescuentoAlAcabarLaPrueba(contexto, organizacionId, suscripcion);
    }
    return 'aplicado';
  });
}
