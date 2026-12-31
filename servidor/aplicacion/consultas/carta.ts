import { z } from 'zod';
import {
  laQueSeEnsena,
  type ElLocalDeLaCartaOnline,
  type LaCartaOnlineQueSeEnsena,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  comoQuienLlevaLaCarta,
  elLocalDeLaDireccion,
  firmarLasPaginas,
  hayCartaOnlineEnLaBase,
  laCartaEntera,
  losAgotadosDeAhora,
  losAjustesDeLaCartaOnline,
  siEstaAbierto,
} from '../la-carta-online.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { siSePideOnline } from '../la-tienda-online.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elLocalDeLaWeb } from '../reservas-web.ts';
import { laDireccionDeAhora } from '../tu-enlace.ts';

/**
 * La carta de un local, **sin sesión** (entrega O, punto 20 · decisión 0047; M12, la 0194).
 *
 * Es lo que enseña `estook.com/carta/<dirección>` a quien escanea el QR de la mesa.
 * Quien escanea no ha entrado en ningún sitio, así que lo del local sale de
 * `estook.la_carta_publica`, que **solo devuelve lo que el local ya enseña al mundo**
 * —su nombre, dónde está, su teléfono y lo que dice su ficha de Google—.
 *
 * Desde M12, además, **la carta online** (`online`): los platos con su precio de sala, sus
 * alérgenos y lo agotado, en el diseño que eligió el local en Carta › Carta online. Se lee como
 * la leería quien lleva la carta (`la-carta-online.ts`) y solo sale lo que se enseña. Los
 * identificadores de los platos sí salen: con ellos la carta pregunta por lo agotado cada poco
 * (`los_agotados_de_la_carta`), y no abren nada. Sin la 0170, `online` es nulo y todo es como antes.
 */

export const entradaLaCarta = z
  .object({
    // La forma de la columna: minúsculas, números y guiones. Lo demás no existe,
    // y se contesta igual que si no existiera, sin preguntar a la base.
    direccion: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]([a-z0-9-]{0,78}[a-z0-9])?$/),
  })
  .strict();

export type EntradaLaCarta = z.infer<typeof entradaLaCarta>;

export interface LaCarta {
  readonly nombre: string;
  readonly direccion: string | null;
  readonly telefono: string | null;
  readonly web: string | null;
  /** El enlace de Google Maps, si el local está enlazado con Google (0040). */
  readonly mapa: string | null;
  readonly valoracion: number | null;
  readonly resenas: number | null;
  /** Las líneas del horario tal como las da Google: «lunes: 13:00–16:00». */
  readonly horario: readonly string[];
  readonly colorDeMarca: string | null;
  /** Firmado y caduco, como en la cabecera de la app. */
  readonly logo: string | null;
  /**
   * La carta que subió el local, página a página: enlaces firmados y caducos, en
   * su orden (repaso del 25-sep, 0049). Vacía si no ha subido ninguna.
   */
  readonly paginas: readonly string[];
  /** La carta online (M12): lo que eligió el local, ya aplicado. Nulo antes de la 0170. */
  readonly online: LaCartaOnlineQueSeEnsena | null;
  /**
   * Su enlace de ahora (`estook.com/carta/<esto>`). Si se llegó por uno de antes (0196), la carta pone
   * este en la barra del navegador.
   */
  readonly enlace: string;
}

/** Una hora, como el logo de la cabecera: el enlace se pide cada vez que se abre. */
const LO_QUE_DURA_EL_ENLACE = 3600;

/** Lo que el local enseña al mundo, de `la_carta_publica`, con el logo y las páginas firmados. */
export async function loQueEnsenaElLocal(
  contexto: Contexto,
  direccion: string,
): Promise<{
  readonly local: ElLocalDeLaCartaOnline;
  readonly paginas: readonly string[];
} | null> {
  const filas = await contexto.sql<
    {
      nombre: string;
      direccion: string | null;
      poblacion: string | null;
      telefono: string | null;
      web: string | null;
      mapa: string | null;
      valoracion: string | null;
      resenas: number | null;
      horario: unknown;
      color_de_marca: string | null;
      logo_clave: string | null;
      carta_paginas: string[] | null;
    }[]
  >`
    select nombre, direccion, poblacion, telefono, web, mapa, valoracion::text as valoracion,
           resenas, horario, color_de_marca, logo_clave, carta_paginas
      from estook.la_carta_publica(${direccion})
  `;
  const fila = filas[0];
  if (fila === undefined) return null;
  const logo = laFirmada(
    await firmarLasFotos(contexto, [fila.logo_clave], LO_QUE_DURA_EL_ENLACE),
    fila.logo_clave,
  );
  return {
    local: {
      nombre: fila.nombre,
      poblacion: fila.poblacion,
      direccion: fila.direccion,
      telefono: fila.telefono,
      web: fila.web,
      mapa: fila.mapa,
      valoracion: fila.valoracion === null ? null : Number(fila.valoracion),
      resenas: fila.resenas,
      horario: lasLineasDelHorario(fila.horario),
      abierto: null,
      colorDeMarca: fila.color_de_marca,
      logo,
      reservar: null,
      pedir: null,
    },
    paginas: await firmarLasPaginas(contexto, fila.carta_paginas ?? []),
  };
}

/** La dirección de su página de reservas, si el local reserva por internet (Pro y encendidas). */
export async function siReservaPorInternet(
  contexto: Contexto,
  direccion: string,
): Promise<string | null> {
  try {
    const web = await enNombreDelSistema(contexto, () => elLocalDeLaWeb(contexto, direccion));
    return web.direccion;
  } catch (fallo) {
    if (fallo instanceof FalloDeAplicacion) return null;
    throw fallo;
  }
}

export const laCarta = consulta<EntradaLaCarta, LaCarta>({
  nombre: 'la_carta',
  entrada: entradaLaCarta,
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    // Con un enlace de antes (0196), la carta de su local: los QR impresos siguen valiendo.
    const enlace = await laDireccionDeAhora(contexto, entrada.direccion);
    const ensena = await loQueEnsenaElLocal(contexto, enlace);
    if (ensena === null) throw new FalloDeAplicacion('no_existe');
    const { local, paginas } = ensena;
    return {
      nombre: local.nombre,
      direccion: local.direccion,
      telefono: local.telefono,
      web: local.web,
      mapa: local.mapa,
      valoracion: local.valoracion,
      resenas: local.resenas,
      horario: local.horario,
      colorDeMarca: local.colorDeMarca,
      logo: local.logo,
      paginas,
      online: await laCartaOnline(contexto, enlace, local, paginas),
      enlace,
    };
  },
});

/** La carta online de la dirección, o nulo (sin la 0170, o si no se ha podido leer). */
async function laCartaOnline(
  contexto: Contexto,
  direccion: string,
  local: ElLocalDeLaCartaOnline,
  paginas: readonly string[],
): Promise<LaCartaOnlineQueSeEnsena | null> {
  if (!(await hayCartaOnlineEnLaBase(contexto))) return null;
  const elLocal = await elLocalDeLaDireccion(contexto, direccion);
  if (elLocal === null) return null;
  const [ajustes, reservar, pedir] = await Promise.all([
    losAjustesDeLaCartaOnline(contexto, elLocal.id, paginas.length > 0),
    siReservaPorInternet(contexto, direccion),
    siSePideOnline(contexto, direccion),
  ]);
  const leida = await comoQuienLlevaLaCarta(contexto, elLocal, async (suyo) =>
    laCartaEntera(
      suyo,
      elLocal.id,
      { ...local, reservar, pedir, abierto: await siEstaAbierto(suyo, elLocal.id) },
      paginas,
    ),
  );
  return leida === null ? null : laQueSeEnsena(leida.entera, ajustes);
}

/**
 * **Lo agotado, al momento** (M12: «lo agotado se actualiza solo, en menos de 30 segundos»): la carta
 * abierta en el móvil pregunta cada poco qué platos están agotados ahora, sin volver a leerla entera.
 */
export const losAgotadosDeLaCarta = consulta<
  EntradaLaCarta,
  { readonly agotados: readonly string[] }
>({
  nombre: 'los_agotados_de_la_carta',
  entrada: entradaLaCarta,
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const local = await elLocalDeLaDireccion(
      contexto,
      await laDireccionDeAhora(contexto, entrada.direccion),
    );
    if (local === null) throw new FalloDeAplicacion('no_existe');
    const agotados = await comoQuienLlevaLaCarta(contexto, local, (suyo) =>
      losAgotadosDeAhora(suyo, local.id),
    );
    return { agotados: agotados ?? [] };
  },
});

/**
 * El horario de Google, en líneas: se guarda como una lista de textos (0040), igual
 * que lo lee `mi_local_en_google`. Lo que no tenga esa forma no se enseña, en vez de
 * enseñar algo raro en la carta de un restaurante.
 */
function lasLineasDelHorario(horario: unknown): readonly string[] {
  if (!Array.isArray(horario)) return [];
  return horario.filter((linea): linea is string => typeof linea === 'string').slice(0, 7);
}
