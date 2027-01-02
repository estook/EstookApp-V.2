import {
  comoEscalones,
  conSuDescuento,
  elMesDelCliente,
  loQueDescuentaATodos,
  losDeCadaPlan,
  losEscalonesDelGeneral,
  losTramosDelPlan,
  type DescuentoGeneral,
  type EscalonDeOferta,
  type LoQuePaga,
  type PlanConOferta,
  type TipoDeCodigo,
} from '@estook/dominio';
import {
  loQueDescuentaElCupon,
  type CuponQueHaceFalta,
  type SuscripcionDeStripe,
} from '../infraestructura/stripe.ts';
import type { Contexto } from './contrato.ts';
import {
  conStripe,
  elCatalogo,
  enNombreDelSistema,
  hoyEnMadrid,
  loQuePagaEnStripe,
  losPagos,
  sigueViva,
} from './pago.ts';

/**
 * El descuento de cada cliente (0245, entrega 2; decisión 0247): el del código de su vendedor o el que hay
 * para todos. Se guarda entero al ir a pagar, y **es Estook quien cambia el cupón de Stripe en cada escalón**.
 *
 * Con las fases de Stripe no se puede: la bajada de plan ya usa su calendario (0229), y una suscripción solo
 * lleva uno (comprobado el 29-dic). Un cupón rebaja la próxima factura, así que hay un mes entero para
 * ponerlo: se hace al cobrarse cada mes, y el reloj lo repasa todos los días.
 */

/** Si la base conoce las ofertas (0206). La API puede desplegarse antes que la migración. */
export async function sabeDeOfertas(contexto: Pick<Contexto, 'sql'>): Promise<boolean> {
  const [base] = await contexto.sql<{ lista: boolean }[]>`
    select to_regclass('plataforma.oferta_del_cliente') is not null as lista
  `;
  return base?.lista === true;
}

// ── Las que puede elegir ─────────────────────────────────────────────────────

export interface OfertaQueSeVe {
  /** El código de su vendedor. Nulo: la de ahora, para todos. */
  readonly codigo: string | null;
  readonly tipo: TipoDeCodigo;
  readonly escalones: readonly EscalonDeOferta[];
  /** Los días gratis que tiene con ella, contando los que haya para todos. */
  readonly dias: number | null;
}

/** El descuento que hay encendido hoy para todos, o nulo. */
export async function elDescuentoGeneral(contexto: Contexto): Promise<DescuentoGeneral | null> {
  if (!(await sabeDeOfertas(contexto))) return null;
  const [fila] = await contexto.sql<
    { porcentaje: number; meses: number | null; planes: string[]; hasta: string | null }[]
  >`
    select porcentaje::float8 as porcentaje, meses, planes, to_char(hasta, 'YYYY-MM-DD') as hasta
      from plataforma.el_descuento_general(${hoyEnMadrid(contexto.ahora)}::date)
  `;
  return fila === undefined ? null : { ...fila, planes: fila.planes as PlanConOferta[] };
}

/** Lo que da un código, leído de su fila. Sin la 0206, el descuento del primer mes. */
export function laOfertaDeLaFila(
  fila: Record<string, unknown>,
): Pick<OfertaQueSeVe, 'tipo' | 'escalones' | 'dias'> {
  if (typeof fila['tipo'] === 'string') {
    return {
      tipo: fila['tipo'] as TipoDeCodigo,
      escalones: comoEscalones(fila['escalones']),
      dias: typeof fila['dias'] === 'number' ? fila['dias'] : null,
    };
  }
  const menos = Number(fila['descuento'] ?? 0);
  return menos <= 0
    ? { tipo: 'sin', escalones: [], dias: null }
    : {
        tipo: 'fijo',
        escalones: [
          { meses: 1, menos: { gestion: menos, esencial: menos, pro: menos, pay: menos } },
        ],
        dias: null,
      };
}

export interface LaDelCodigo extends OfertaQueSeVe {
  readonly codigo: string;
  readonly codigoId: string;
}

/**
 * Las ofertas de quien todavía no ha pagado: la de su código, **aunque se haya cerrado después** (0076), y la
 * que hay para todos. No se suman: elige una (0245). Las lee el sistema, porque quien paga no ve nada de los
 * vendedores.
 */
export async function susOfertas(
  contexto: Contexto,
  organizacionId: string,
  diasDeTodos: number | null,
): Promise<{ readonly codigo: LaDelCodigo | null; readonly general: OfertaQueSeVe | null }> {
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; codigo: string; entero: Record<string, unknown> }[]>`
      select c.id, c.codigo, to_jsonb(c) as entero
        from plataforma.llegada l
        join plataforma.codigo_de_vendedor c on c.id = l.codigo_id
       where l.organizacion_id = ${organizacionId}
    `,
  );
  const deTodos = await elDescuentoGeneral(contexto);
  const suya = fila === undefined ? null : laOfertaDeLaFila(fila.entero);
  return {
    codigo:
      fila === undefined || suya === null
        ? null
        : { ...suya, dias: suya.dias ?? diasDeTodos, codigo: fila.codigo, codigoId: fila.id },
    general:
      deTodos === null
        ? null
        : {
            codigo: null,
            tipo: 'fijo',
            escalones: losEscalonesDelGeneral(deTodos),
            dias: diasDeTodos,
          },
  };
}

/**
 * La que se lleva al pagar. Un código sin descuento no quita la de todos (0245); con las dos, la que elija,
 * y si no dice nada, la de su código.
 */
export function laQueSeLleva(
  { codigo, general }: Awaited<ReturnType<typeof susOfertas>>,
  elige: 'codigo' | 'general' | undefined,
): LaDelCodigo | OfertaQueSeVe | null {
  if (codigo === null || codigo.tipo === 'sin') return general ?? codigo;
  return elige === 'general' && general !== null ? general : codigo;
}

// ── La que lleva ─────────────────────────────────────────────────────────────

/** Deja apuntada la oferta con la que va a pagar, o que va sin ninguna. */
export async function guardarSuOferta(
  contexto: Contexto,
  organizacionId: string,
  oferta: OfertaQueSeVe | LaDelCodigo | null,
  suscripcion: string | null = null,
): Promise<void> {
  if (!(await sabeDeOfertas(contexto))) return;
  const deSuCodigo = oferta !== null && 'codigoId' in oferta ? oferta : null;
  await enNombreDelSistema(contexto, async () => {
    if (oferta === null || oferta.escalones.length === 0) {
      await contexto.sql`
        delete from plataforma.oferta_del_cliente where organizacion_id = ${organizacionId}::uuid
      `;
      return;
    }
    await contexto.sql`
      insert into plataforma.oferta_del_cliente (organizacion_id, de, codigo_id, escalones, suscripcion)
      values (${organizacionId}::uuid, ${deSuCodigo === null ? 'general' : 'codigo'},
              ${deSuCodigo?.codigoId ?? null}::uuid, ${JSON.stringify(oferta.escalones)}::text::jsonb,
              ${suscripcion})
      on conflict (organizacion_id) do update
        set de = excluded.de, codigo_id = excluded.codigo_id, escalones = excluded.escalones,
            elegida_en = now(), suscripcion = excluded.suscripcion, primer_cobro = null
    `;
  });
}

export interface SuOferta {
  readonly codigo: string | null;
  readonly escalones: readonly EscalonDeOferta[];
  readonly suscripcion: string | null;
  readonly primerCobro: Date | null;
}

/** La que lleva apuntada. Nula si no lleva ninguna. */
export async function laOfertaDe(
  contexto: Contexto,
  organizacionId: string,
): Promise<SuOferta | null> {
  if (!(await sabeDeOfertas(contexto))) return null;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        codigo: string | null;
        escalones: unknown;
        suscripcion: string | null;
        primer_cobro: string | null;
      }[]
    >`
      select c.codigo, o.escalones, o.suscripcion, o.primer_cobro::text as primer_cobro
        from plataforma.oferta_del_cliente o
        left join plataforma.codigo_de_vendedor c on c.id = o.codigo_id
       where o.organizacion_id = ${organizacionId}::uuid
    `,
  );
  return fila === undefined
    ? null
    : {
        codigo: fila.codigo,
        escalones: comoEscalones(fila.escalones),
        suscripcion: fila.suscripcion,
        primerCobro: fila.primer_cobro === null ? null : new Date(fila.primer_cobro),
      };
}

/** Los escalones de esta suscripción. Quien se fue y ha vuelto lleva otra, y va sin oferta. */
async function losDeEsta(
  contexto: Contexto,
  s: SuscripcionDeStripe,
): Promise<readonly EscalonDeOferta[] | null> {
  if (s.organizacionId === null) return null;
  const suya = await laOfertaDe(contexto, s.organizacionId);
  return suya === null || (suya.suscripcion !== null && suya.suscripcion !== s.id)
    ? null
    : suya.escalones;
}

/** Un cupón que alguien puso a mano en Stripe no se toca: lo suyo lo decide quien lo puso. */
const loHaPuestoAlguien = (s: SuscripcionDeStripe) =>
  s.cupones.some((c) => loQueDescuentaElCupon(c) === null);

/** Cuánto le descuenta su oferta en un cobro de ese día, en tanto por ciento. Sin oferta, nulo. */
export async function loQueLeDescuenta(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  de: LoQuePaga,
  dia: Date,
): Promise<number | null> {
  if (s.primerCobro === null || loHaPuestoAlguien(s)) return null;
  const escalones = await losDeEsta(contexto, s);
  return escalones === null
    ? null
    : loQueDescuentaATodos(escalones, de, elMesDelCliente(new Date(s.primerCobro), dia));
}

/**
 * El cupón de un cobro que se va a pedir ahora, para mandarlo **con el cambio**: el que lleva puesto la
 * suscripción es el del mes que viene. Vacío si no lleva oferta: se deja lo que haya.
 */
export async function elCuponDelCobro(
  contexto: Contexto,
  s: SuscripcionDeStripe,
  de: LoQuePaga,
  dia: Date,
): Promise<{ readonly cupon?: string | null }> {
  const menos = await loQueLeDescuenta(contexto, s, de, dia);
  if (menos === null) return {};
  return {
    cupon: menos === 0 ? null : await elCuponDe(contexto, { porcentaje: menos, dura: 'siempre' }),
  };
}

/**
 * Pone en Stripe el descuento de **la próxima factura**, si no es el que ya lleva. Se puede llamar siempre:
 * si está bien, no toca nada. Se llama con cada aviso de Stripe y una vez al día.
 */
export async function ponerLaOfertaAlDia(
  contexto: Contexto,
  organizacionId: string,
  s: SuscripcionDeStripe,
): Promise<boolean> {
  if (!sigueViva(s)) return false;
  const suya = await laOfertaDe(contexto, organizacionId);
  const de = loQuePagaEnStripe(s.lineas);
  if (
    suya === null ||
    de === null ||
    s.primerCobro === null ||
    s.periodoHasta === null ||
    (suya.suscripcion !== null && suya.suscripcion !== s.id)
  ) {
    return false;
  }
  const primerCobro = new Date(s.primerCobro);
  // De qué suscripción es, y desde cuándo cuentan sus meses.
  if (suya.suscripcion === null || suya.primerCobro?.getTime() !== primerCobro.getTime()) {
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update plataforma.oferta_del_cliente
           set suscripcion = ${s.id}, primer_cobro = ${primerCobro.toISOString()}::timestamptz
         where organizacion_id = ${organizacionId}::uuid
      `,
    );
  }
  if (loHaPuestoAlguien(s)) return false;

  const pagos = losPagos(contexto);
  const mes = elMesDelCliente(primerCobro, new Date(s.periodoHasta));
  const menos = loQueDescuentaATodos(suya.escalones, de, mes);
  // Lo que se le va a cobrar, para el admin y sus correos (0077): sin esto decía el precio sin rebajar.
  if (s.importe !== null) {
    await contexto.sql`
      select plataforma.apuntar_la_cuota_de_stripe(
        ${organizacionId}::uuid, ${conSuDescuento(s.importe, menos)}::integer, ${pagos.modo}
      )
    `;
  }
  // Con un cambio esperando al banco no se toca: Stripe lo anularía (comprobado el 29-dic). Y con uno
  // programado, la próxima factura ya es la suya, y lleva su cupón desde que se pidió.
  if (s.cambioSinPagar || s.programado !== null) return false;
  const [puesto] = s.cupones;
  const lleva = puesto === undefined ? 0 : (loQueDescuentaElCupon(puesto) ?? 0);
  if (lleva === menos && s.cupones.length < 2) return false;

  const cupon =
    menos === 0 ? null : await elCuponDe(contexto, { porcentaje: menos, dura: 'siempre' });
  await conStripe(contexto, async () => {
    // El calendario de una bajada que ya entró sigue puesto un periodo más, y ya no hace nada.
    if (s.calendario !== null) await pagos.soltar(s.calendario);
    await pagos.cambiarSuscripcion(s.id, { cupon });
  });
  return true;
}

// ── Los cupones ──────────────────────────────────────────────────────────────

/** El cupón de Stripe de un descuento: el guardado, o se crea y se guarda. Uno por modo, para todos. */
export async function elCuponDe(contexto: Contexto, cupon: CuponQueHaceFalta): Promise<string> {
  const pagos = losPagos(contexto);
  const clave = `${String(cupon.porcentaje)}-${String(cupon.dura)}`;
  // La fila de este modo tiene que existir para guardar el cupón en ella.
  await elCatalogo(contexto);
  return enNombreDelSistema(contexto, async () => {
    const filas = await contexto.sql<{ cupon: string | null }[]>`
      select cupones ->> ${clave} as cupon from plataforma.stripe where modo = ${pagos.modo}
    `;
    const guardado = filas[0]?.cupon ?? null;
    if (guardado !== null) return guardado;
    const creado = await conStripe(contexto, () => pagos.prepararElCupon(cupon));
    await contexto.sql`
      update plataforma.stripe
         set cupones = cupones || jsonb_build_object(${clave}::text, ${creado}::text)
       where modo = ${pagos.modo}
    `;
    return creado;
  });
}

/**
 * El cupón que se enseña en la página de pago de Stripe, si ella sabe contarlo: una vez, unos meses o
 * siempre. Con días gratis delante solo sabe el de siempre —los meses los contaría desde hoy—, y el resto lo
 * dice el texto de la página y se pone al volver.
 */
export async function elCuponDeLaPagina(
  contexto: Contexto,
  escalones: readonly EscalonDeOferta[],
  de: LoQuePaga,
  conPrueba: boolean,
): Promise<string | null> {
  const porcentaje = loQueDescuentaATodos(escalones, de, 1);
  if (porcentaje === 0) return null;
  // Con cada local en su plan (0286), hasta el primero en que a alguno le cambia.
  const hasta = losDeCadaPlan(de).map(({ plan }) => losTramosDelPlan(escalones, plan)[0].a);
  const acaban = hasta.flatMap((mes) => (mes === null ? [] : [mes]));
  const a = acaban.length === 0 ? null : Math.min(...acaban);
  if (a !== null && conPrueba) return null;
  const unPeriodo = de.intervalo === 'ano' ? 12 : 1;
  return elCuponDe(contexto, {
    porcentaje,
    dura: a === null ? 'siempre' : a === unPeriodo ? 'una_vez' : a,
  });
}
