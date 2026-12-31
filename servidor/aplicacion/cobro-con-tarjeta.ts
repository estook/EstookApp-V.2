import { variable } from '@estook/utiles';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import {
  CODIGO_DEL_CONTRATO,
  contratoDelAviso,
  laFirmaEsDeTapaya,
  TapayaNoContesta,
  TapayaNoLoAcepta,
  TapayaSinPreparar,
  type ElAltaEnTapaya,
  type EnQueVaElContrato,
  type LoQueFaltaDelAlta,
  type Tapaya,
} from '../infraestructura/tapaya.ts';
import { avisar, losQueLoQuieren, quienesPuedenRecibir } from './avisos.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { hayPagoOnlineEnLaBase } from './hay-pago-online.ts';
import { dejarElPagoPorAtender, elPedidoDelAviso } from './pagos-online.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **El alta del cobro con tarjeta** (Estook Pay · 2 · 1, decisión 0161): lo que comparten los
 * comandos de Ajustes y los avisos de Tapaya.
 *
 *   · `laTapaya`              el puerto, o «todavía no está abierto»
 *   · `ponerAlDia`            lo que dice su API, guardado; y si cambia, a la campana y al correo
 *   · `aplicarElAvisoDeTapaya` un aviso firmado: se apunta una vez y **se confirma en su API**
 *
 * Un aviso nunca decide nada por sí mismo (0161, 3.3): llegan desordenados y repetidos, así que
 * solo dicen «mira cómo va este comercio», y manda lo que conteste `onboarding/status`.
 */

/** El puerto, o el fallo que dice que el cobro con tarjeta todavía no está abierto. */
export function laTapaya(contexto: Contexto): Tapaya {
  const tapaya = contexto.cobroConTarjeta ?? null;
  if (tapaya === null) throw new FalloDeAplicacion('tarjeta_sin_abrir');
  return tapaya;
}

/**
 * Lo que no hizo Tapaya, en lo que se le dice al dueño. Tres casos, y cada uno con lo suyo:
 *
 *   · un dato suyo que no vale   `tarjeta_no_acepta`, con los campos para marcarlos en el formulario
 *   · algo de nuestro lado       `tarjeta_sin_preparar`: no es nada suyo; se apunta para soporte
 *   · no contesta                `tarjeta_no_contesta`: que reintente; se apunta para soporte
 *
 * Antes del 3-dic todo lo que no era un 422 salía como «no ha contestado», y el primer alta de
 * IKATZ (un 400 por la comisión) parecía una caída en vez de un ajuste que faltaba en Tapaya.
 */
export async function loQueNoHizoTapaya(
  contexto: Contexto,
  fallo: unknown,
  que: string,
): Promise<never> {
  if (fallo instanceof FalloDeAplicacion) throw fallo;
  if (fallo instanceof TapayaNoLoAcepta) {
    throw new FalloDeAplicacion('tarjeta_no_acepta', {
      campos: fallo.errores.map((e) => ({ paso: e.paso, campo: e.campo, mensaje: e.mensaje })),
    });
  }
  if (fallo instanceof TapayaSinPreparar) {
    await apuntarUnFallo(fallo, {
      mensaje: `Tapaya no acepta lo nuestro en el ${que}`,
      correlacionId: contexto.correlacionId,
    });
    throw new FalloDeAplicacion('tarjeta_sin_preparar', { estado: fallo.estado });
  }
  await apuntarUnFallo(fallo, {
    mensaje: `Tapaya no ha contestado al ${que}`,
    correlacionId: contexto.correlacionId,
  });
  throw new FalloDeAplicacion('tarjeta_no_contesta', {
    ...(fallo instanceof TapayaNoContesta && fallo.estado !== null ? { estado: fallo.estado } : {}),
  });
}

interface FilaDelCobro {
  local_id: string;
  organizacion_id: string;
  estado: string;
  lo_que_falta: unknown;
}

/** En qué va el contrato, si lo que falta es firmarlo; nulo si no. */
export function elContratoDe(loQueFalta: unknown): EnQueVaElContrato | null {
  if (!Array.isArray(loQueFalta)) return null;
  const linea = (loQueFalta as readonly Partial<LoQueFaltaDelAlta>[]).find(
    (f) => f.codigo === CODIGO_DEL_CONTRATO,
  );
  return linea === undefined ? null : (linea.contrato ?? 'por_llegar');
}

/**
 * Lo que falta, con **en qué va el contrato** según su último aviso (`merchant.agreement.*`).
 * Su API solo dice que se espera la firma; si el contrato se rechazó o caducó lo cuentan sus
 * avisos, que se leen aquí. Solo se mira si su API dice que falta la firma, y un aviso **nunca
 * enciende el cobro** (0161, 3.3): como mucho, ya firmado, «falta algo» pasa a «revisando»,
 * porque al dueño ya no le queda nada que hacer (su API tarda un poco en ponerse al día).
 */
async function conElContrato(
  contexto: Contexto,
  comercio: string,
  alta: ElAltaEnTapaya,
): Promise<ElAltaEnTapaya> {
  if (!alta.loQueFalta.some((f) => f.codigo === CODIGO_DEL_CONTRATO)) return alta;
  const [ultimo] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ tipo: string }[]>`
      select tipo from plataforma.aviso_de_tapaya
       where comercio = ${comercio} and tipo like 'merchant.agreement.%'
       order by recibido_en desc, id desc
       limit 1
    `,
  );
  const contrato = (ultimo === undefined ? null : contratoDelAviso(ultimo.tipo)) ?? 'por_llegar';
  if (contrato === 'firmado') {
    const resto = alta.loQueFalta.filter((f) => f.codigo !== CODIGO_DEL_CONTRATO);
    return { ...alta, estado: resto.length === 0 ? 'revisando' : alta.estado, loQueFalta: resto };
  }
  return {
    ...alta,
    loQueFalta: alta.loQueFalta.map((f) =>
      f.codigo === CODIGO_DEL_CONTRATO ? { ...f, contrato } : f,
    ),
  };
}

/**
 * Lo que dice la campana en cada estado. «Revisando» no avisa: es lo que ya sabe el dueño. Con
 * el contrato, lo suyo: firmarlo, o que se rechazó o caducó y cómo se arregla.
 */
export function loQueDice(
  estado: ElAltaEnTapaya['estado'],
  contrato: EnQueVaElContrato | null = null,
): { titulo: string; detalle: string } | null {
  if (estado === 'falta_algo' && contrato !== null) {
    switch (contrato) {
      case 'firmado':
        return null;
      case 'rechazado':
        return {
          titulo: 'El contrato del cobro con tarjeta no se ha firmado',
          detalle: 'Se rechazó. Si fue sin querer, llámanos y te mandamos otro.',
        };
      case 'caducado':
        return {
          titulo: 'El contrato del cobro con tarjeta ha caducado',
          detalle: 'Se pasó el plazo sin firmarlo. Llámanos y te mandamos otro.',
        };
      default:
        return {
          titulo: 'Falta firmar el contrato del cobro con tarjeta',
          detalle: 'Ha llegado por correo a quien firma por el negocio. Firmado, lo activamos.',
        };
    }
  }
  switch (estado) {
    case 'activado':
      return {
        // Aún no se cobra con nada: falta vincular el teléfono (Richi, 3-dic).
        titulo: 'Cobro con tarjeta activado',
        detalle:
          'Falta vincular el teléfono con el que cobras: llega con la app de Estook TPV para Android.',
      };
    case 'falta_algo':
      return {
        titulo: 'Para activar el cobro con tarjeta falta algo',
        detalle: 'Mira en Ajustes qué piden y contéstalo desde ahí.',
      };
    case 'rechazado':
      return {
        titulo: 'El cobro con tarjeta no se ha podido activar',
        detalle: 'Mira en Ajustes el motivo y qué puedes hacer.',
      };
    default:
      return null;
  }
}

/**
 * Lo que dice la API de Tapaya, guardado en la fila del local. **Lo hace el sistema**: llega por
 * un aviso, que no trae persona, o por «Mirar cómo va». Si el estado cambia y es de los que
 * piden algo al dueño (activado, falta algo, rechazado), avisa en la campana y por correo a
 * quien lleva la facturación. Devuelve si ha cambiado y el estado guardado (que, con el
 * contrato ya firmado, puede ser «revisando» aunque su API aún diga que espera la firma).
 */
export async function ponerAlDia(
  contexto: Contexto,
  comercio: string,
  altaDeSuApi: ElAltaEnTapaya,
): Promise<{ readonly cambiado: boolean; readonly estado: ElAltaEnTapaya['estado'] }> {
  const alta = await conElContrato(contexto, comercio, altaDeSuApi);
  const contrato = elContratoDe(alta.loQueFalta);
  const cambiada = await enNombreDelSistema(contexto, async () => {
    const [antes] = await contexto.sql<FilaDelCobro[]>`
      select local_id::text, organizacion_id::text, estado, lo_que_falta
        from estook.cobro_con_tarjeta where tapaya_comercio = ${comercio}
    `;
    if (antes === undefined) return null;
    await contexto.sql`
      update estook.cobro_con_tarjeta
         set estado = ${alta.estado},
             motivo = ${alta.motivo},
             lo_que_falta = ${JSON.stringify(alta.loQueFalta)}::text::jsonb,
             activado_en = case when ${alta.estado} = 'activado'
                                then coalesce(activado_en, now()) end,
             rechazado_en = case when ${alta.estado} = 'rechazado'
                                 then coalesce(rechazado_en, now()) end
       where tapaya_comercio = ${comercio}
    `;
    // Lo de internet (0267), que se aprueba aparte. Con la API antes que la migración, no hay dónde.
    if (alta.internet !== undefined && (await hayPagoOnlineEnLaBase(contexto))) {
      await contexto.sql`
        update estook.cobro_con_tarjeta set internet = ${alta.internet}
         where tapaya_comercio = ${comercio}
      `;
    }
    // Cambia si cambia el estado, o el contrato dentro de «falta algo» (enviado → caducado).
    const igual = antes.estado === alta.estado && elContratoDe(antes.lo_que_falta) === contrato;
    return igual ? null : antes;
  });
  if (cambiada === null) return { cambiado: false, estado: alta.estado };
  await avisarDelAlta(contexto, cambiada, alta.estado, contrato);
  return { cambiado: true, estado: alta.estado };
}

/** A la campana y al correo. **Nunca rompe**: un aviso que no sale no deshace lo guardado. */
async function avisarDelAlta(
  contexto: Contexto,
  fila: FilaDelCobro,
  estado: ElAltaEnTapaya['estado'],
  contrato: EnQueVaElContrato | null,
): Promise<void> {
  const dice = loQueDice(estado, contrato);
  if (dice === null) return;
  try {
    await avisar(
      contexto,
      {
        tipo: 'tarjeta.alta',
        organizacionId: fila.organizacion_id,
        localId: fila.local_id,
        // Uno por estado: si vuelve a faltar algo otro día, es otro aviso.
        clave: `${fila.local_id}:${estado}:${contrato ?? ''}:${contexto.ahora.toISOString().slice(0, 10)}`,
        texto: () => dice,
        ir: '/ajustes/cobro-con-tarjeta',
        quien: null,
      },
      await losQueLoQuieren(
        contexto,
        'tarjeta.alta',
        await quienesPuedenRecibir(contexto, fila.local_id, 'tarjeta.alta'),
      ),
    );
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'no se ha podido avisar del alta del cobro con tarjeta',
      correlacionId: contexto.correlacionId,
    });
  }
}

// ── Los avisos de Tapaya ─────────────────────────────────────────────────────────

/** Lo que se espera a su API dentro de un aviso, que hay que contestar en menos de 10 s. */
export const ESPERA_EN_UN_AVISO_MS = 6_000;

/** El secreto con el que Tapaya firma sus avisos (`twhsec_…`). Sin él, no se acepta ninguno. */
export function elSecretoDeTapaya(): string {
  return variable('TAPAYA_SECRETO_DE_LOS_AVISOS')?.trim() ?? '';
}

/** Lo que se lee de un aviso: su identificador, su tipo y su comercio. Nada más. */
interface AvisoDeTapaya {
  readonly id: string;
  readonly tipo: string;
  readonly comercio: string | null;
  /** De un pago por internet (0267): su pedido y su pago. Solo dicen cuál mirar. */
  readonly pedido: string | null;
  readonly pago: string | null;
}

export function leerElAvisoDeTapaya(cuerpo: string): AvisoDeTapaya | null {
  let leido: unknown;
  try {
    leido = JSON.parse(cuerpo);
  } catch {
    return null;
  }
  const a = (leido ?? {}) as {
    id?: unknown;
    type?: unknown;
    merchantId?: unknown;
    data?: Record<string, Record<string, unknown> | null> | null;
  };
  if (typeof a.id !== 'string' || a.id === '' || typeof a.type !== 'string') return null;
  return {
    id: a.id,
    tipo: a.type,
    comercio: typeof a.merchantId === 'string' && a.merchantId !== '' ? a.merchantId : null,
    ...deQuePago(a.data ?? null),
  };
}

/** Dónde pone cada aviso el pedido y el pago: en el pago, en la devolución o en la página. */
function deQuePago(datos: Record<string, Record<string, unknown> | null> | null): {
  readonly pedido: string | null;
  readonly pago: string | null;
} {
  const cosas = [datos?.payment, datos?.session, datos?.checkoutSession, datos?.refund];
  const texto = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null);
  const primero = (claves: readonly string[]) => {
    for (const cosa of cosas) {
      for (const clave of claves) {
        const v = texto(cosa?.[clave]);
        if (v !== null) return v;
      }
    }
    return null;
  };
  return {
    pedido: primero(['merchantOrderId']),
    pago: texto(datos?.payment?.id) ?? primero(['paymentId']),
  };
}

export interface LoQueHizoElAviso {
  readonly firmaValida: boolean;
  /** Si era nuevo (un reintento con el mismo identificador no hace nada). */
  readonly nuevo?: boolean;
  /** Si ha cambiado el estado de algún local. */
  readonly cambiado?: boolean;
}

/** Firmado como dice Tapaya, con cinco minutos de margen. */
export async function esDeTapaya(
  cuerpo: string,
  firma: string | null,
  ahora: Date,
): Promise<boolean> {
  return laFirmaEsDeTapaya(cuerpo, firma, elSecretoDeTapaya(), Math.floor(ahora.getTime() / 1000));
}

/**
 * Un aviso de Tapaya, **con la firma ya comprobada**: se apunta una vez por su identificador
 * («Retries keep the same id») y, si es del alta de un comercio nuestro, se pregunta a su API
 * cómo va. Si su API no contesta, el aviso queda apuntado igualmente y «Mirar cómo va» lo
 * recoge después: Tapaya no tiene por qué reintentar lo que ya recibimos.
 */
export async function aplicarElAvisoDeTapaya(
  contexto: Contexto,
  aviso: AvisoDeTapaya,
): Promise<{ readonly nuevo: boolean; readonly cambiado: boolean }> {
  const nuevo = await enNombreDelSistema(contexto, async () => {
    const filas = await contexto.sql<{ id: string }[]>`
      insert into plataforma.aviso_de_tapaya (id, tipo, comercio)
      values (${aviso.id}, ${aviso.tipo.slice(0, 120)}, ${aviso.comercio})
      on conflict (id) do nothing
      returning id
    `;
    return filas.length > 0;
  });
  // Lo de un pago por internet (0267): qué pedido hay que mirar. Lo mira su API, no el aviso.
  if (nuevo && (aviso.tipo.startsWith('payment.online.') || aviso.tipo.startsWith('checkout.'))) {
    const pedido = await elPedidoDelAviso(contexto, aviso);
    if (pedido !== null) dejarElPagoPorAtender(contexto.correlacionId, pedido);
    return { nuevo, cambiado: pedido !== null };
  }
  if (!nuevo || aviso.comercio === null || !aviso.tipo.startsWith('merchant.')) {
    return { nuevo, cambiado: false };
  }
  const tapaya = contexto.cobroConTarjeta ?? null;
  if (tapaya === null) return { nuevo, cambiado: false };
  const nuestro = await enNombreDelSistema(contexto, async () => {
    const filas = await contexto.sql<{ local_id: string }[]>`
      select local_id::text from estook.cobro_con_tarjeta
       where tapaya_comercio = ${aviso.comercio} and entorno = ${tapaya.entorno}
    `;
    return filas.length > 0;
  });
  if (!nuestro) return { nuevo, cambiado: false };
  try {
    // Tapaya quiere su 2xx en menos de 10 segundos («answer 2xx within 10 seconds»): su API
    // tiene 6, y si no contesta, el aviso queda apuntado y «Mirar cómo va» lo recoge.
    const alta = await tapaya.elAlta(aviso.comercio, ESPERA_EN_UN_AVISO_MS);
    return { nuevo, cambiado: (await ponerAlDia(contexto, aviso.comercio, alta)).cambiado };
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'un aviso de Tapaya no se ha podido confirmar en su API',
      correlacionId: contexto.correlacionId,
    });
    return { nuevo, cambiado: false };
  }
}
