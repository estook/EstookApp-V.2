import {
  loQueQuedaEnLetra,
  quedaAlgoAbierto,
  sePuedeCerrarYa,
  type CodigoDeError,
  type ComoEstaElLocal,
  type LoQueQuedaAbierto,
} from '@estook/dominio';
import type { SesionViva } from '../infraestructura/postgres.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { tocarElServicio } from './al-segundo.ts';
import type { Contexto, Puertas } from './contrato.ts';
import { enNombreDelSistema, sabeCerrarLocales, seHizoAntesDe } from './pago.ts';

/**
 * Cerrar un local (decisión 0234): la puerta, los locales de la cuenta y lo que pasa el día que toca. Los
 * comandos están en `comandos/cerrar-un-local.ts`.
 *
 * **No se borra nada y no se corta un servicio.** Al acabar lo pagado, el local espera a la última mesa, a
 * la última caja y a que salga el último; desde el final de ese día de servicio no se abre nada nuevo. Ya
 * cerrado, solo lo mira quien lleva la empresa, y lo cobrado antes sin internet entra aunque suba después.
 */

// ── La puerta ────────────────────────────────────────────────────────────────

/**
 * Si no pasa por estar su local cerrado o terminando. Lo que enseña cada uno en uno cerrado lo decide la
 * base (0199); aquí se dice con palabras, y se deja entrar lo que se hizo a tiempo.
 */
export function porQueNoPasaElLocalCerrado(
  contexto: Contexto,
  puertas: Puertas,
  para: 'consultar' | 'ejecutar',
): CodigoDeError | null {
  const cierre = contexto.sesion?.cierre ?? null;
  if (contexto.sesion === null || cierre === null) return null;
  if (!cierre.cerrado) {
    const acabado = cierre.sirveHasta !== null && !seHizoAntesDe(contexto, cierre.sirveHasta);
    // Lo hecho sin internet entra siempre mientras no esté cerrado: el aparato no lo sabía, y detrás de esa
    // mesa puede venir un cobro con su ticket ya dado.
    const sinInternet = (contexto.hechoHaceMs ?? null) !== null;
    return puertas.empiezaServicio === true && acabado && !sinInternet ? 'local_se_cierra' : null;
  }
  if (entraLoDeAntes(contexto, contexto.sesion)) return null;
  // Un aparato del local ya no trabaja: ni mira.
  if ((contexto.sesion.aparato ?? null) !== null) return 'local_cerrado';
  if (para === 'consultar') return null;
  return puertas.sinPagar === true ||
    puertas.enUnLocalCerrado === true ||
    puertas.deUnaVentaHecha === true
    ? null
    : 'local_cerrado';
}

/** Lo hecho sin internet antes de que se cerrara, que sube ahora. */
function entraLoDeAntes(contexto: Contexto, sesion: SesionViva): boolean {
  const { cierre } = sesion;
  return (
    cierre?.cerrado === true &&
    (sesion.aparato ?? null) !== null &&
    (contexto.hechoHaceMs ?? null) !== null &&
    cierre.sirveHasta !== null &&
    seHizoAntesDe(contexto, cierre.sirveHasta)
  );
}

/**
 * A la base se le dice que esto es de cuando estaba abierto: sin ello, un local cerrado no se escribe. Lo
 * cobrado sin internet, y lo de una venta ya hecha, que pide desde Estook quien lleva la empresa.
 */
export async function siEsDeCuandoEstabaAbierto(
  contexto: Contexto,
  puertas: Puertas,
): Promise<void> {
  const { sesion } = contexto;
  if (sesion?.cierre?.cerrado !== true) return;
  const deUnaVentaHecha = puertas.deUnaVentaHecha === true && (sesion.aparato ?? null) === null;
  if (deUnaVentaHecha || entraLoDeAntes(contexto, sesion)) {
    await subeLoDelCerrado(contexto, sesion.localId ?? '');
  }
}

export async function subeLoDelCerrado(contexto: Contexto, localId: string): Promise<void> {
  await contexto.sql`select set_config('estook.sube_lo_del_cerrado', ${localId}, true)`;
}

/** Si ya no trabaja: cerrado, o terminado ese día de servicio. Un pedido de fuera no entra. */
export async function yaNoTrabaja(contexto: Contexto, localId: string): Promise<boolean> {
  if (!(await sabeCerrarLocales(contexto))) return false;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ no: boolean }[]>`
      select not activo or coalesce(estook.hasta_cuando_sirve(id) <= now(), false) as no
        from estook.local where id = ${localId}::uuid
    `,
  );
  return fila?.no === true;
}

// ── Los locales de la cuenta ─────────────────────────────────────────────────

export interface UnLocalDeLaCuenta {
  readonly id: string;
  readonly nombre: string;
  readonly como: ComoEstaElLocal;
  /** Cuándo se cierra, o cuándo se cerró. */
  readonly dia: string | null;
  /** «Quedan 2 mesas y la Caja 1 sin cerrar», si le ha llegado el día y falta algo. */
  readonly queda: string | null;
  /** Las reservas desde el día que se cierra, o desde el que se cerraría. */
  readonly reservas: number;
}

/** Nulo si la base todavía no sabe cerrar un local: la pantalla enseña lo de siempre. */
export async function losLocalesDeLaCuenta(
  contexto: Contexto,
  organizacionId: string,
): Promise<readonly UnLocalDeLaCuenta[] | null> {
  if (!(await sabeCerrarLocales(contexto))) return null;
  const filas = await contexto.sql<
    (LoQueQuedaAbierto & {
      id: string;
      nombre: string;
      como: ComoEstaElLocal;
      dia: string | null;
      reservas: number;
    })[]
  >`
    select id::text as id, nombre,
           case when not activo then 'cerrado'
                when cierra_el is null then 'abierto'
                when cierra_el > now() then 'se_cierra'
                else 'terminando' end as como,
           to_char(coalesce(cerrado_en, cierra_el) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as dia,
           mesas, cuentas, cajas, fichados, reservas
      from estook.los_locales_de_la_cuenta(${organizacionId}::uuid)
  `;
  return filas.map((f) => ({
    id: f.id,
    nombre: f.nombre,
    como: f.como,
    dia: f.dia,
    queda: f.como === 'terminando' && quedaAlgoAbierto(f) ? loQueQuedaEnLetra(f) : null,
    reservas: f.reservas,
  }));
}

// ── El día que toca ──────────────────────────────────────────────────────────

interface UnoQueTocaCerrar extends LoQueQuedaAbierto {
  readonly local_id: string;
  readonly cierra_el: string;
}

/**
 * **Cierra los locales a los que les ha llegado el día y ya han terminado.** Lo llama el reloj cada hora, y
 * el despachador después de cada cosa que se hace en uno que está terminando: así se cierra con la última
 * mesa y la última caja, y no una hora después. Repetirlo no hace nada.
 */
export async function cerrarLosQueTocan(contexto: Contexto, soloEste?: string): Promise<number> {
  if (!(await sabeCerrarLocales(contexto))) return 0;
  return enNombreDelSistema(contexto, async () => {
    const tocan = await contexto.sql<UnoQueTocaCerrar[]>`
      select local_id::text as local_id,
             to_char(cierra_el at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cierra_el,
             mesas, cuentas, cajas, fichados
        from estook.los_que_toca_cerrar()
       where ${soloEste ?? null}::uuid is null or local_id = ${soloEste ?? null}::uuid
    `;
    let cerrados = 0;
    for (const local of tocan) {
      if (!sePuedeCerrarYa(local, new Date(local.cierra_el), contexto.ahora)) continue;
      const [hecho] = await contexto.sql<{ si: boolean }[]>`
        select estook.cambiar_el_cierre(${local.local_id}::uuid, 'cerrar') as si
      `;
      if (hecho?.si !== true) continue;
      cerrados += 1;
      // Las cajas y los comanderos lo saben al momento, y no en su siguiente latido.
      await tocarElServicio(contexto, local.local_id);
    }
    return cerrados;
  });
}

/**
 * Las tiendas de Uber Eats y de Glovo de los cerrados, sueltas: dejan de mandar pedidos. A Uber hay que
 * decírselo; si no contesta, se queda para el latido siguiente.
 */
export async function soltarSusPlataformas(contexto: Contexto): Promise<number> {
  if (!(await sabeCerrarLocales(contexto))) return 0;
  const [hay] = await contexto.sql<{ tiendas: boolean }[]>`
    select to_regclass('estook.tienda_de_uber') is not null
       and to_regclass('estook.tienda_de_glovo') is not null as tiendas
  `;
  if (hay?.tiendas !== true) return 0;
  return enNombreDelSistema(contexto, async () => {
    const suyas = await contexto.sql<
      { local_id: string; uber: string | null; uber_entorno: string | null; con_glovo: boolean }[]
    >`
      select local_id::text as local_id, uber, uber_entorno, con_glovo
        from estook.las_plataformas_de_los_cerrados()
    `;
    let sueltas = 0;
    for (const una of suyas) {
      if (una.con_glovo) {
        await contexto.sql`delete from estook.tienda_de_glovo where local_id = ${una.local_id}::uuid`;
        sueltas += 1;
      }
      const uber = contexto.uber ?? null;
      if (una.uber === null || uber === null || uber.entorno !== una.uber_entorno) continue;
      try {
        await uber.desactivar(una.uber);
      } catch (fallo) {
        // Si Uber ya no la tenía, ya está suelta: aquí se suelta igual.
        if (!(fallo instanceof Error && fallo.name === 'UberNoLoAcepta')) {
          await apuntarUnFallo(fallo, {
            mensaje: 'no se ha podido soltar en Uber Eats la tienda de un local cerrado',
            correlacionId: contexto.correlacionId,
          });
          continue;
        }
      }
      await contexto.sql`delete from estook.tienda_de_uber where local_id = ${una.local_id}::uuid`;
      sueltas += 1;
    }
    return sueltas;
  });
}
