import { variable } from '@estook/utiles';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import {
  laFirmaEsDeTapaya,
  TapayaNoContesta,
  TapayaNoLoAcepta,
  TapayaSinPreparar,
  type ElAltaEnTapaya,
  type Tapaya,
} from '../infraestructura/tapaya.ts';
import { avisar, losQueLoQuieren, quienesPuedenRecibir } from './avisos.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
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
}

/** Lo que dice la campana en cada estado. «Revisando» no avisa: es lo que ya sabe el dueño. */
function loQueDice(estado: ElAltaEnTapaya['estado']): { titulo: string; detalle: string } | null {
  switch (estado) {
    case 'activado':
      return {
        titulo: 'Ya cobras con tarjeta',
        detalle: 'Vincula el teléfono o el TPV con el que vas a cobrar, en Ajustes.',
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
 * quien lleva la facturación. Devuelve si ha cambiado.
 */
export async function ponerAlDia(
  contexto: Contexto,
  comercio: string,
  alta: ElAltaEnTapaya,
): Promise<boolean> {
  const cambiada = await enNombreDelSistema(contexto, async () => {
    const [antes] = await contexto.sql<FilaDelCobro[]>`
      select local_id::text, organizacion_id::text, estado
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
    return antes.estado === alta.estado ? null : antes;
  });
  if (cambiada === null) return false;
  await avisarDelAlta(contexto, cambiada, alta.estado);
  return true;
}

/** A la campana y al correo. **Nunca rompe**: un aviso que no sale no deshace lo guardado. */
async function avisarDelAlta(
  contexto: Contexto,
  fila: FilaDelCobro,
  estado: ElAltaEnTapaya['estado'],
): Promise<void> {
  const dice = loQueDice(estado);
  if (dice === null) return;
  try {
    await avisar(
      contexto,
      {
        tipo: 'tarjeta.alta',
        organizacionId: fila.organizacion_id,
        localId: fila.local_id,
        // Uno por estado: si vuelve a faltar algo otro día, es otro aviso.
        clave: `${fila.local_id}:${estado}:${contexto.ahora.toISOString().slice(0, 10)}`,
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

/** El secreto con el que Tapaya firma sus avisos (`twhsec_…`). Sin él, no se acepta ninguno. */
export function elSecretoDeTapaya(): string {
  return variable('TAPAYA_SECRETO_DE_LOS_AVISOS')?.trim() ?? '';
}

/** Lo que se lee de un aviso: su identificador, su tipo y su comercio. Nada más. */
interface AvisoDeTapaya {
  readonly id: string;
  readonly tipo: string;
  readonly comercio: string | null;
}

export function leerElAvisoDeTapaya(cuerpo: string): AvisoDeTapaya | null {
  let leido: unknown;
  try {
    leido = JSON.parse(cuerpo);
  } catch {
    return null;
  }
  const a = (leido ?? {}) as { id?: unknown; type?: unknown; merchantId?: unknown };
  if (typeof a.id !== 'string' || a.id === '' || typeof a.type !== 'string') return null;
  return {
    id: a.id,
    tipo: a.type,
    comercio: typeof a.merchantId === 'string' && a.merchantId !== '' ? a.merchantId : null,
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
    const alta = await tapaya.elAlta(aviso.comercio);
    return { nuevo, cambiado: await ponerAlDia(contexto, aviso.comercio, alta) };
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'un aviso de Tapaya no se ha podido confirmar en su API',
      correlacionId: contexto.correlacionId,
    });
    return { nuevo, cambiado: false };
  }
}
