import type { MotivoDeRechazoDeUber } from '@estook/dominio';
import { apuntarLaCancelacion, hayLoDeLasPlataformas } from './lo-de-las-plataformas.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import {
  UberNoContesta,
  UberNoLoAcepta,
  laTiendaDelLocal as laTiendaPropuesta,
  type AvisoDeUber,
  type PedidoDeUber,
  type TiendaDeUber,
  type Uber,
} from '../infraestructura/uber.ts';
import { tocarElServicio } from './al-segundo.ts';
import { apuntarQueHayQueDecir } from './por-decir-a-las-plataformas.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { yaNoTrabaja } from './cerrar-un-local.ts';
import { apuntarQueSeSolto } from './uber-soltado.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Uber Eats, los pedidos** (M29 · 1 · 2; decisiones 0180 y 0183). Lo que hacen los avisos, el reloj
 * y los comandos con Uber; lo de hablar con Uber, en `infraestructura/uber.ts`.
 *
 *   1. Llega un aviso firmado → se apunta una vez (`event_id`) y se contesta al momento.
 *   2. Justo después se atiende: se trae el pedido y entra en **Nuevos**. Si falla, el reloj de cada
 *      minuto lo vuelve a intentar.
 *   3. **Aceptarlo** abre una cuenta de tipo `reparto` y la manda a cocina; **rechazarlo** se le dice a
 *      Uber con su motivo. **Listo** (en el tablero o al tachar la cocina lo último) se le dice a Uber.
 *   4. Lo que cancela el cliente (`orders.failure`) se tacha y, si ya estaba aceptado, su cuenta se
 *      anula: la cocina la ve anulada.
 *
 * **Un pedido de Uber no saca ticket de Estook**: lo factura Uber en nombre del local (0183, 1).
 */

/** Cuánto vive una conexión a medias, con el token del dueño dentro. */
export const MINUTOS_DE_UNA_CONEXION = 15;

/** Uber cancela lo que nadie acepta en once minutos y medio (0180): después ya no sale en Nuevos. */
export const MINUTOS_PARA_DECIDIR = 12;

/** Lo que dice la cuenta de un pedido de Uber en la cocina y en Tickets. */
export const NOMBRE_DE_LA_LINEA_DEL_TOTAL = 'Pedido de Uber Eats';

/** El motivo con el que se anula la cuenta de lo que cancela el cliente. */
export const LO_CANCELO_EL_CLIENTE = 'Lo ha cancelado el cliente en Uber Eats.';

/** Uber Eats, o el aviso de que todavía no está abierto. */
export function elUber(contexto: Contexto): Uber {
  const uber = contexto.uber ?? null;
  if (uber === null) {
    throw new FalloDeAplicacion('uber_sin_abrir', {
      porque: 'Uber Eats todavía no está abierto en Estook.',
    });
  }
  return uber;
}

/** Lo que se estaba haciendo cuando Uber dijo que no: cada fallo habla de lo suyo (0189). */
const LO_QUE_SE_HACIA = {
  aceptar: ['aceptar este pedido', 'Puede que ya no esté en Uber: míralo en Uber Eats Orders.'],
  rechazar: ['rechazar este pedido', 'Puede que ya no esté en Uber: míralo en Uber Eats Orders.'],
  pausar: ['pausar la tienda', 'Míralo en Uber Eats Orders.'],
  abrir: ['volver a abrir la tienda', 'Míralo en Uber Eats Orders.'],
  retrasar: ['poner el retraso', 'Míralo en Uber Eats Orders.'],
  desconectar: ['desconectar la tienda', 'Míralo en Uber Eats Orders.'],
} as const;

/** «(403 · unauthorized: «…»)»: el código y el texto de Uber, tal cual, para saber qué pasa. */
export function loQueDiceUber(fallo: UberNoLoAcepta): string {
  const codigo = [String(fallo.estado), fallo.codigo].filter((c) => c !== null).join(' · ');
  const dice = fallo.porque.trim();
  return `(${codigo}${dice === '' ? '' : `: «${dice}»`})`;
}

/**
 * Lo que dice Uber, en cristiano para la sala, **con su código y su texto**, y apuntado en el
 * registro (0189: «Uber no deja pausar este pedido» no decía ni qué ni por qué). Lo demás sigue su
 * camino.
 */
export function enCristiano(
  contexto: Contexto,
  fallo: unknown,
  que: keyof typeof LO_QUE_SE_HACIA,
): never {
  const [accion, pista] = LO_QUE_SE_HACIA[que];
  if (fallo instanceof UberNoContesta || fallo instanceof UberNoLoAcepta) {
    // Sin esperar: avisar de un fallo no puede parar la respuesta a la sala.
    void apuntarUnFallo(fallo, {
      mensaje: `Uber no ha dejado ${accion}`,
      correlacionId: contexto.correlacionId,
    });
  }
  if (fallo instanceof UberNoContesta) {
    throw new FalloDeAplicacion('uber_no_contesta', {
      porque: `Uber no ha contestado al ${que}. Vuelve a probar en un minuto.`,
    });
  }
  if (fallo instanceof UberNoLoAcepta) {
    throw new FalloDeAplicacion('uber_no_acepta', {
      porque: `Uber no deja ${accion} ${loQueDiceUber(fallo)}. ${pista}`,
      ...(fallo.codigo === null ? {} : { codigoDeUber: fallo.codigo }),
    });
  }
  throw fallo;
}

/**
 * **Activar Estook en la tienda** (`POST …/pos_data`, con el token del dueño), y qué hacer si Uber
 * dice que no (0189):
 * - Si Estook **ya está integrado** en esa tienda (Uber puede dejarla así él mismo, como la tienda de
 *   prueba: «integrated with provided Client ID»), ya funciona: se da por conectada.
 * - Si no, el fallo **dice lo que contestó Uber** (su código y su porqué), y se apunta en el registro:
 *   «Uber no lo deja hacer» sin más no deja saber qué pasa.
 */
export async function activarEnUber(
  contexto: Contexto,
  uber: Uber,
  token: string,
  tiendaId: string,
  localId: string,
): Promise<void> {
  try {
    await uber.activar(token, tiendaId, localId);
    return;
  } catch (fallo) {
    if (fallo instanceof UberNoLoAcepta && (await yaEstaIntegrada(uber, tiendaId))) return;
    await apuntarUnFallo(fallo, {
      mensaje: 'Uber no ha dejado activar Estook en la tienda',
      correlacionId: contexto.correlacionId,
    });
    if (fallo instanceof UberNoContesta) {
      throw new FalloDeAplicacion('uber_no_contesta', {
        porque: 'Uber no ha contestado. Vuelve a pulsar «Conectar esta tienda» en un minuto.',
      });
    }
    if (fallo instanceof UberNoLoAcepta) {
      throw new FalloDeAplicacion('uber_no_acepta', {
        porque: `Uber no deja conectar esta tienda ${loQueDiceUber(fallo)}. Entra con la cuenta del dueño de la tienda en Uber Eats Manager.`,
        ...(fallo.codigo === null ? {} : { codigoDeUber: fallo.codigo }),
      });
    }
    throw fallo;
  }
}

async function yaEstaIntegrada(uber: Uber, tiendaId: string): Promise<boolean> {
  try {
    return await uber.yaEstaIntegrada(tiendaId);
  } catch {
    // Si tampoco se puede preguntar, cuenta el «no» del alta, que es el que se enseña.
    return false;
  }
}

/** Si la API ya tiene la 0161 en la base: desplegada antes de migrar, lo de Uber no existe aún. */
export async function hayUberEnLaBase(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.pedido_de_uber') is not null as si
  `;
  return fila?.si === true;
}

// ── El token de Estook ────────────────────────────────────────────────────────

/**
 * **El token de Estook en Uber** (credenciales de cliente), guardado: dura treinta días y Uber no da
 * más de cien por hora. Se pide otro el día antes de que caduque.
 */
export async function elTokenDeEstook(contexto: Contexto, uber: Uber): Promise<string> {
  const ahora = contexto.ahora.toISOString();
  const [guardado] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ token: string }[]>`
      select token from plataforma.token_de_uber
       where entorno = ${uber.entorno} and caduca_en > ${ahora}::timestamptz
    `,
  );
  if (guardado !== undefined) return guardado.token;
  const nuevo = await uber.tokenDeEstook();
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into plataforma.token_de_uber (entorno, token, caduca_en)
      values (${uber.entorno}, ${nuevo.token}, ${nuevo.caduca.toISOString()}::timestamptz)
      on conflict (entorno) do update set token = excluded.token, caduca_en = excluded.caduca_en
    `,
  );
  return nuevo.token;
}

// ── La tienda del local ───────────────────────────────────────────────────────

export interface LaTiendaDeUber {
  readonly tiendaId: string;
  readonly entorno: 'pruebas' | 'real';
  readonly nombre: string;
  readonly aceptarSolos: boolean;
  readonly conectadaEn: string;
  readonly conectadaPor: string | null;
  readonly pausadaHasta: string | null;
  /** «Hasta que la abra yo» (0265): el reloj la renueva en Uber. */
  readonly pausadaSinFin: boolean;
  readonly retrasoMinutos: number | null;
  readonly retrasoHasta: string | null;
  readonly tiempoMandado: number | null;
}

/** La tienda de Uber del local, o nula. Con la API antes de migrar, nula. */
export async function laTiendaDeUber(
  contexto: Contexto,
  localId: string,
): Promise<LaTiendaDeUber | null> {
  if (!(await hayUberEnLaBase(contexto))) return null;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        tienda_id: string;
        entorno: 'pruebas' | 'real';
        nombre: string;
        aceptar_solos: boolean;
        conectada_en: string;
        conectada_por: string | null;
        pausada_hasta: string | null;
        pausada_sin_fin: boolean;
        retraso_minutos: number | null;
        retraso_hasta: string | null;
        tiempo_mandado: number | null;
      }[]
    >`
      select t.tienda_id, t.entorno, t.nombre, t.aceptar_solos,
             to_char(t.conectada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as conectada_en,
             p.nombre as conectada_por,
             to_char(t.pausada_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as pausada_hasta,
             -- De la fila entera: con la API antes que la 0215 no hay columna (lección 225).
             coalesce((to_jsonb(t) ->> 'pausada_sin_fin')::boolean, false) as pausada_sin_fin,
             t.retraso_minutos::int as retraso_minutos,
             to_char(t.retraso_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as retraso_hasta,
             t.tiempo_mandado::int as tiempo_mandado
        from estook.tienda_de_uber t
        left join estook.persona p on p.id = t.conectada_por
       where t.local_id = ${localId}::uuid
    `,
  );
  const t = filas[0];
  if (t === undefined) return null;
  return {
    tiendaId: t.tienda_id,
    entorno: t.entorno,
    nombre: t.nombre,
    aceptarSolos: t.aceptar_solos,
    conectadaEn: t.conectada_en,
    conectadaPor: t.conectada_por,
    pausadaHasta: t.pausada_hasta,
    // Volver a conectar quita la pausa, y con ella la marca.
    pausadaSinFin: t.pausada_sin_fin && t.pausada_hasta !== null,
    retrasoMinutos: t.retraso_minutos,
    retrasoHasta: t.retraso_hasta,
    tiempoMandado: t.tiempo_mandado,
  };
}

/** La tienda del local, o el aviso de que no hay ninguna conectada. */
export async function laTiendaConectada(
  contexto: Contexto,
  localId: string,
): Promise<LaTiendaDeUber> {
  const tienda = await laTiendaDeUber(contexto, localId);
  if (tienda === null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Este local no tiene Uber Eats conectado: conéctalo en Ajustes › Integraciones.',
    });
  }
  return tienda;
}

/**
 * **El tiempo de preparación, a Uber** (0180, 4.5): al conectar y al cambiarlo en Ajustes. Si Uber no
 * contesta, no para nada: se queda sin apuntar y se manda la próxima vez.
 */
export async function mandarElTiempoAUber(
  contexto: Contexto,
  localId: string,
  minutos: number,
): Promise<boolean> {
  const uber = contexto.uber ?? null;
  if (uber === null) return false;
  const tienda = await laTiendaDeUber(contexto, localId);
  if (tienda === null || tienda.tiempoMandado === minutos) return false;
  try {
    await uber.ponerElTiempo(await elTokenDeEstook(contexto, uber), tienda.tiendaId, minutos);
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'el tiempo de preparación no ha llegado a Uber',
      correlacionId: contexto.correlacionId,
    });
    return false;
  }
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.tienda_de_uber set tiempo_mandado = ${minutos}::smallint
       where local_id = ${localId}::uuid
    `,
  );
  return true;
}

// ── Conectar ──────────────────────────────────────────────────────────────────

export interface LaConexionAMedias {
  readonly tiendas: readonly TiendaDeUber[];
  readonly propuesta: string | null;
  readonly fallo: string | null;
}

/** La última conexión a medias de esta persona en este local, ya de vuelta de Uber, o nula. */
export async function laConexionAMedias(
  contexto: Contexto,
  localId: string,
): Promise<LaConexionAMedias | null> {
  if (!(await hayUberEnLaBase(contexto))) return null;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      { tiendas: TiendaDeUber[] | null; propuesta: string | null; fallo: string | null }[]
    >`
      select tiendas, propuesta, fallo from estook.conexion_con_uber
       where local_id = ${localId}::uuid and persona_id = ${contexto.personaId}::uuid
         and vuelta_en is not null
         and creada_en > ${contexto.ahora.toISOString()}::timestamptz
                         - make_interval(mins => ${MINUTOS_DE_UNA_CONEXION})
       order by vuelta_en desc
       limit 1
    `,
  );
  const f = filas[0];
  if (f === undefined) return null;
  return { tiendas: f.tiendas ?? [], propuesta: f.propuesta, fallo: f.fallo };
}

/** Un `state` al azar: 32 bytes en hexadecimal. */
export function unEstadoAlAzar(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Adónde se puede volver después de entrar en Uber: Estook y Estook TPV, nunca otra web. */
export function sePuedeVolverA(direccion: string): boolean {
  let url: URL;
  try {
    url = new URL(direccion);
  } catch {
    return false;
  }
  if (url.protocol === 'https:') {
    return url.hostname === 'estook.com' || url.hostname.endsWith('.estook.com');
  }
  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
}

/** La vuelta, con lo que pasó, en la parte de la dirección que lee la pantalla (`#…?uber=…`). */
function conLoQuePaso(volverA: string, que: 'elige' | 'fallo'): string {
  const url = new URL(volverA);
  const [ruta = '', consulta = ''] = url.hash.replace(/^#/, '').split('?');
  const parametros = new URLSearchParams(consulta);
  parametros.set('uber', que);
  url.hash = `${ruta}?${parametros.toString()}`;
  return url.toString();
}

/**
 * **La vuelta de Uber** (`GET /uber/vuelta`): el dueño dijo «sí» y llega su código. Se cambia por su
 * token, se leen sus tiendas y se propone la del local por su dirección (0180, 4.6). Devuelve adónde
 * se vuelve; nulo si el `state` no es de ninguna conexión viva.
 */
export async function laVueltaDeUber(
  contexto: Contexto,
  codigo: string | null,
  estado: string | null,
  falloDeUber: string | null,
): Promise<string | null> {
  if (estado === null || estado.length < 32 || estado.length > 80) return null;
  const [conexion] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ local_id: string; volver_a: string }[]>`
      select local_id::text as local_id, volver_a from estook.conexion_con_uber
       where estado = ${estado} and vuelta_en is null
         and creada_en > ${contexto.ahora.toISOString()}::timestamptz
                         - make_interval(mins => ${MINUTOS_DE_UNA_CONEXION})
    `,
  );
  if (conexion === undefined) return null;

  async function apuntar(datos: {
    tiendas?: readonly TiendaDeUber[];
    propuesta?: string | null;
    token?: string | null;
    fallo?: string | null;
  }) {
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.conexion_con_uber
           set vuelta_en = ${contexto.ahora.toISOString()}::timestamptz,
               tiendas = ${datos.tiendas === undefined ? null : JSON.stringify(datos.tiendas)}::text::jsonb,
               propuesta = ${datos.propuesta ?? null},
               token_del_dueno = ${datos.token ?? null},
               fallo = ${datos.fallo ?? null}
         where estado = ${estado}
      `,
    );
  }

  const uber = contexto.uber ?? null;
  if (uber === null || codigo === null || falloDeUber !== null) {
    await apuntar({
      fallo:
        falloDeUber === 'access_denied'
          ? 'No se dio permiso en Uber: vuelve a empezar si quieres conectarlo.'
          : 'Uber no ha devuelto el permiso. Vuelve a empezar.',
    });
    return conLoQuePaso(conexion.volver_a, 'fallo');
  }
  try {
    const token = await uber.tokenDelDueno(codigo, uber.vuelta);
    const tiendas = await uber.tiendasDelDueno(token);
    const [local] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ direccion: string | null; codigo_postal: string | null }[]>`
        select direccion, codigo_postal from estook.local where id = ${conexion.local_id}::uuid
      `,
    );
    await apuntar({
      tiendas,
      propuesta: laTiendaPropuesta(tiendas, {
        calle: local?.direccion ?? null,
        codigoPostal: local?.codigo_postal ?? null,
      }),
      token,
      fallo: tiendas.length === 0 ? SIN_TIENDAS : null,
    });
    return conLoQuePaso(conexion.volver_a, tiendas.length === 0 ? 'fallo' : 'elige');
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'la vuelta de Uber no ha podido leer las tiendas',
      correlacionId: contexto.correlacionId,
    });
    // Si Uber lo rechaza, no es que no conteste (0187): esa cuenta no puede ver tiendas.
    await apuntar({
      fallo:
        fallo instanceof UberNoLoAcepta
          ? `Uber no deja ver las tiendas de esa cuenta. ${CON_OTRA_CUENTA}`
          : 'Uber no ha contestado. Vuelve a empezar en un minuto.',
    });
    return conLoQuePaso(conexion.volver_a, 'fallo');
  }
}

/** Lo que se hace cuando la cuenta con la que se entró no trae la tienda (0187). */
const CON_OTRA_CUENTA =
  'Entra con la cuenta que lleva la tienda en Uber Eats Manager: la del dueño o la de un administrador.';

const SIN_TIENDAS = `Esa cuenta de Uber Eats no tiene ninguna tienda. ${CON_OTRA_CUENTA}`;

/** El token del dueño de la última conexión de esta persona, y sus tiendas; o el porqué de que no. */
export async function elTokenDelDueno(
  contexto: Contexto,
  localId: string,
): Promise<{ readonly token: string; readonly tiendas: readonly TiendaDeUber[] }> {
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ token_del_dueno: string | null; tiendas: TiendaDeUber[] | null }[]>`
      select token_del_dueno, tiendas from estook.conexion_con_uber
       where local_id = ${localId}::uuid and persona_id = ${contexto.personaId}::uuid
         and vuelta_en is not null and token_del_dueno is not null
         and creada_en > ${contexto.ahora.toISOString()}::timestamptz
                         - make_interval(mins => ${MINUTOS_DE_UNA_CONEXION})
       order by vuelta_en desc
       limit 1
    `,
  );
  if (fila?.token_del_dueno == null) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque: 'Han pasado más de quince minutos desde que entraste en Uber: vuelve a empezar.',
    });
  }
  return { token: fila.token_del_dueno, tiendas: fila.tiendas ?? [] };
}

/** Lo de conectar de este local, borrado: con el token del dueño dentro. */
export async function borrarLasConexiones(contexto: Contexto, localId: string): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`delete from estook.conexion_con_uber where local_id = ${localId}::uuid`,
  );
}

// ── Los avisos ────────────────────────────────────────────────────────────────

/** Un aviso firmado, apuntado una vez. Si ya estaba, no es nuevo y no se hace nada más. */
export async function apuntarElAvisoDeUber(
  contexto: Contexto,
  aviso: AvisoDeUber,
): Promise<boolean> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      insert into plataforma.aviso_de_uber (id, tipo, recurso, tienda, recibido_en, atendido_en)
      values (${aviso.id}, ${aviso.tipo.slice(0, 120)}, ${aviso.recurso}, ${aviso.tienda},
              ${contexto.ahora.toISOString()}::timestamptz,
              -- Lo que no se atiende queda atendido al llegar: el reloj no lo vuelve a mirar.
              ${aviso.seAtiende ? null : contexto.ahora.toISOString()}::timestamptz)
      on conflict (id) do nothing
      returning id
    `,
  );
  return filas.length > 0;
}

/** Los avisos que quedan por atender (los últimos de un día, con menos de diez intentos). */
export async function losAvisosSinAtender(contexto: Contexto): Promise<string[]> {
  if (!(await hayUberEnLaBase(contexto))) return [];
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select id from plataforma.aviso_de_uber
       where atendido_en is null and intentos < 10
         and recibido_en > ${contexto.ahora.toISOString()}::timestamptz - interval '1 day'
       order by recibido_en
       limit 20
    `,
  );
  return filas.map((f) => f.id);
}

/** Un intento que falló: se cuenta y se apunta el porqué, para el reloj y para soporte. */
export async function apuntarElFalloDelAviso(
  contexto: Contexto,
  avisoId: string,
  porque: string,
): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update plataforma.aviso_de_uber
         set intentos = intentos + 1, fallo = ${porque.slice(0, 300)}
       where id = ${avisoId}
    `,
  );
}

async function elLocalDeLaTienda(
  contexto: Contexto,
  uber: Uber,
  tiendaId: string | null,
): Promise<string | null> {
  if (tiendaId === null) return null;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ local_id: string }[]>`
      select local_id::text as local_id from estook.tienda_de_uber
       where tienda_id = ${tiendaId} and entorno = ${uber.entorno}
    `,
  );
  return fila?.local_id ?? null;
}

interface FilaDelPedido {
  id: string;
  local_id: string;
  cuenta_id: string | null;
  estado: 'nuevo' | 'aceptado' | 'rechazado' | 'cancelado';
  programado: boolean;
  reaceptado_en: string | null;
  recogido_en: string | null;
}

async function elPedidoGuardado(contexto: Contexto, pedidoId: string) {
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<FilaDelPedido[]>`
      select id, local_id::text as local_id, cuenta_id::text as cuenta_id, estado, programado,
             reaceptado_en::text as reaceptado_en, recogido_en::text as recogido_en
        from estook.pedido_de_uber where id = ${pedidoId}
    `,
  );
  return fila ?? null;
}

async function guardarElPedido(
  contexto: Contexto,
  localId: string,
  pedido: PedidoDeUber,
): Promise<void> {
  const fallido = pedido.estado === 'FAILED';
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.pedido_de_uber
        (id, local_id, codigo, estado, programado, para_cuando, entrega, cliente, platos, notas,
         total_centimos, llego_en, cancelado_en, por_que_fallo)
      values (
        ${pedido.id}, ${localId}::uuid, ${pedido.codigo}, ${fallido ? 'cancelado' : 'nuevo'},
        ${pedido.programado}, ${pedido.paraCuando?.toISOString() ?? null}::timestamptz,
        ${pedido.entrega}, ${pedido.cliente},
        ${JSON.stringify(pedido.platos)}::text::jsonb, ${pedido.notas},
        ${pedido.totalCentimos}, ${contexto.ahora.toISOString()}::timestamptz,
        ${fallido ? contexto.ahora.toISOString() : null}::timestamptz, ${pedido.porQueFallo}
      )
      on conflict (id) do nothing
    `,
  );
  // Sin impuestos, aparte: sin la 0169 la columna no existe (lección 225).
  if (pedido.sinIvaCentimos !== null && (await hayLoDeLasPlataformas(contexto))) {
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.pedido_de_uber set sin_iva_centimos = ${pedido.sinIvaCentimos}
         where id = ${pedido.id} and local_id = ${localId}::uuid and sin_iva_centimos is null
      `,
    );
  }
}

/**
 * **Atender un aviso**: traer el pedido nuevo, aceptar otra vez un programado, tachar lo que cancela
 * el cliente o soltar la tienda que se desconecta en Uber. Si Uber no contesta, lanza: el aviso se
 * queda sin atender y el reloj lo vuelve a intentar.
 */
export async function atenderElAvisoDeUber(contexto: Contexto, avisoId: string): Promise<void> {
  const uber = contexto.uber ?? null;
  if (uber === null) return;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        id: string;
        tipo: string;
        recurso: string | null;
        tienda: string | null;
        atendido_en: string | null;
      }[]
    >`
      select id, tipo, recurso, tienda, atendido_en::text as atendido_en
        from plataforma.aviso_de_uber where id = ${avisoId}
    `,
  );
  if (fila === undefined || fila.atendido_en !== null) return;

  await atenderUnoDeUber(contexto, uber, fila);
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update plataforma.aviso_de_uber
         set atendido_en = ${contexto.ahora.toISOString()}::timestamptz, intentos = intentos + 1,
             fallo = null
       where id = ${avisoId}
    `,
  );
}

async function atenderUnoDeUber(
  contexto: Contexto,
  uber: Uber,
  aviso: {
    readonly tipo: string;
    readonly recurso: string | null;
    /** `meta.user_id`: la tienda de Uber, que dice de qué local es. */
    readonly tienda: string | null;
  },
): Promise<void> {
  const tiendaDelAviso = aviso.tienda;

  if (aviso.tipo === 'store.deprovisioned') {
    // Otro programa se ha quedado la tienda, o la quitaron en Uber: deja de estar conectada.
    if (tiendaDelAviso !== null) {
      const soltadas = await enNombreDelSistema(
        contexto,
        () => contexto.sql<{ local_id: string; nombre: string }[]>`
          delete from estook.tienda_de_uber
           where tienda_id = ${tiendaDelAviso} and entorno = ${uber.entorno}
          returning local_id::text as local_id, nombre
        `,
      );
      for (const s of soltadas) {
        await apuntarQueSeSolto(contexto, s.local_id, s.nombre);
        await tocarElServicio(contexto, s.local_id);
      }
    }
    return;
  }
  if (aviso.recurso === null) return;

  if (aviso.tipo === 'orders.failure') {
    await cancelarElPedido(contexto, aviso.recurso);
    return;
  }
  if (aviso.tipo !== 'orders.notification' && aviso.tipo !== 'orders.scheduled.notification') {
    return;
  }

  const guardado = await elPedidoGuardado(contexto, aviso.recurso);
  if (guardado !== null) {
    // **Un programado se acepta dos veces** (0183): la segunda, al llegar su aviso de pedido.
    if (
      aviso.tipo === 'orders.notification' &&
      guardado.programado &&
      guardado.estado === 'aceptado' &&
      guardado.reaceptado_en === null &&
      guardado.cuenta_id !== null
    ) {
      await uber.aceptar(
        await elTokenDeEstook(contexto, uber),
        guardado.id,
        guardado.cuenta_id,
        'Estook',
      );
      await enNombreDelSistema(
        contexto,
        () => contexto.sql`
          update estook.pedido_de_uber set reaceptado_en = ${contexto.ahora.toISOString()}::timestamptz
           where id = ${guardado.id}
        `,
      );
    }
    return;
  }

  const token = await elTokenDeEstook(contexto, uber);
  const pedido = await uber.traerPedido(token, aviso.recurso);
  const localId =
    (await elLocalDeLaTienda(contexto, uber, tiendaDelAviso)) ??
    (await elLocalDeLaTienda(contexto, uber, pedido.tienda));
  // De una tienda que ya no está conectada: no es de nadie en Estook.
  if (localId === null) return;
  // El local ya se ha cerrado en Estook (0234) y Uber todavía no lo sabe: se le dice que no, y el cliente
  // no se queda esperando.
  if (await yaNoTrabaja(contexto, localId)) {
    await uber.rechazar(token, pedido.id, 'vamos_a_cerrar');
    return;
  }
  await guardarElPedido(contexto, localId, pedido);
  await tocarElServicio(contexto, localId);
}

/**
 * **Lo que cancela el cliente** (`orders.failure`): sin aceptar, se tacha en Nuevos; aceptado, su
 * cuenta se anula con su motivo y la cocina la ve anulada (0180, 7.3). Lo ya recogido no se toca.
 */
export async function cancelarElPedido(contexto: Contexto, pedidoId: string): Promise<void> {
  const pedido = await elPedidoGuardado(contexto, pedidoId);
  if (pedido === null || pedido.estado === 'cancelado' || pedido.estado === 'rechazado') return;
  const ahora = contexto.ahora.toISOString();
  await enNombreDelSistema(contexto, async () => {
    const [cancelado] = await contexto.sql<{ codigo: string }[]>`
      update estook.pedido_de_uber set estado = 'cancelado', cancelado_en = ${ahora}::timestamptz
       where id = ${pedidoId}
      returning codigo
    `;
    if (pedido.cuenta_id !== null && pedido.recogido_en === null) {
      const anuladas = await contexto.sql`
        update estook.cuenta
           set anulada_en = ${ahora}::timestamptz, motivo_de_anular = ${LO_CANCELO_EL_CLIENTE}
         where id = ${pedido.cuenta_id}::uuid and tipo = 'reparto'
           and anulada_en is null and liberada_en is null
        returning id
      `;
      // La cocina lo sigue viendo hasta su «OK», y la caja dirá qué se hizo (0193).
      if (anuladas.length > 0) {
        await apuntarLaCancelacion(
          contexto,
          pedido.local_id,
          'uber_eats',
          pedido.cuenta_id,
          cancelado?.codigo ?? pedidoId.slice(0, 5),
        );
      }
    }
  });
  await tocarElServicio(contexto, pedido.local_id);
}

// ── Listo ─────────────────────────────────────────────────────────────────────

/**
 * **Listo, apuntado**: desde el tablero o al tachar la cocina lo último. A Uber se le dice aparte
 * (`decirLosListos`), para que la cocina no espere a Uber.
 */
export async function apuntarElListo(contexto: Contexto, cuentaId: string): Promise<boolean> {
  if (!(await hayUberEnLaBase(contexto))) return false;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      update estook.pedido_de_uber
         set listo_en = ${contexto.ahora.toISOString()}::timestamptz
       where cuenta_id = ${cuentaId}::uuid and estado = 'aceptado' and listo_en is null
      returning id
    `,
  );
  // Se le dice a Uber nada más guardar (`por-decir-a-las-plataformas.ts`), no con el reloj.
  if (filas.length > 0) apuntarQueHayQueDecir(contexto.correlacionId);
  return filas.length > 0;
}

/**
 * **La cocina lo ha sacado todo** (o la barra, si solo lleva bebidas, 0217): si es un pedido de Uber, está listo. Lo llaman tachar y «Todo
 * fuera», también desde la pantalla de cocina, que no tiene sesión.
 */
export async function siLaCocinaAcaboUnPedidoDeUber(
  contexto: Contexto,
  cuentaId: string,
): Promise<void> {
  if (!(await hayUberEnLaBase(contexto))) return;
  const [cuenta] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ acabado: boolean }[]>`
      select not exists (
               select 1 from estook.linea_de_cuenta l
                where l.cuenta_id = c.id and l.quitada_en is null and l.salio_en is null
                  and (l.destino = 'cocina' or (l.destino = 'barra' and not exists (
                        select 1 from estook.linea_de_cuenta k
                         where k.cuenta_id = c.id and k.destino = 'cocina' and k.quitada_en is null
                      )))
             ) as acabado
        from estook.cuenta c
       where c.id = ${cuentaId}::uuid and c.tipo = 'reparto'
    `,
  );
  if (cuenta?.acabado === true) await apuntarElListo(contexto, cuentaId);
}

/** Les dice a Uber los «listo» que aún no sabe. Lo que no contesta se queda para el reloj. */
export async function decirLosListos(contexto: Contexto, cuentaId?: string): Promise<number> {
  const uber = contexto.uber ?? null;
  if (uber === null || !(await hayUberEnLaBase(contexto))) return 0;
  const pendientes = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select id from estook.pedido_de_uber
       where listo_en is not null and listo_dicho_en is null and estado = 'aceptado'
         and listo_en > ${contexto.ahora.toISOString()}::timestamptz - interval '1 day'
         and (${cuentaId ?? null}::uuid is null or cuenta_id = ${cuentaId ?? null}::uuid)
       limit 20
    `,
  );
  let dichos = 0;
  for (const p of pendientes) {
    try {
      await uber.listo(await elTokenDeEstook(contexto, uber), p.id);
    } catch (fallo) {
      // Uber dice que no (ya salió, o se canceló): no se le vuelve a decir.
      if (!(fallo instanceof UberNoLoAcepta)) {
        await apuntarUnFallo(fallo, {
          mensaje: 'un «listo» no ha llegado a Uber: lo vuelve a intentar el reloj',
          correlacionId: contexto.correlacionId,
        });
        continue;
      }
    }
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.pedido_de_uber set listo_dicho_en = ${contexto.ahora.toISOString()}::timestamptz
         where id = ${p.id}
      `,
    );
    dichos += 1;
  }
  return dichos;
}

// ── Lo que se borra ───────────────────────────────────────────────────────────

/**
 * Cada hora: las conexiones a medias de más de quince minutos (con el token del dueño), los avisos de
 * más de treinta días y, a los ocho meses, el nombre del cliente y las notas de los pedidos.
 */
export async function limpiarLoDeUber(contexto: Contexto, meses: number): Promise<void> {
  if (!(await hayUberEnLaBase(contexto))) return;
  await contexto.sql`
    delete from estook.conexion_con_uber
     where creada_en < now() - make_interval(mins => ${MINUTOS_DE_UNA_CONEXION})
  `;
  await contexto.sql`
    delete from plataforma.aviso_de_uber where recibido_en < now() - interval '30 days'
  `;
  await contexto.sql`
    update estook.pedido_de_uber
       set cliente = null, notas = null,
           platos = (select coalesce(jsonb_agg(p - 'nota' - 'alergia'), '[]'::jsonb)
                       from jsonb_array_elements(platos) p),
           datos_borrados_en = now()
     where datos_borrados_en is null and llego_en < now() - make_interval(months => ${meses})
  `;
}

export type { MotivoDeRechazoDeUber };
