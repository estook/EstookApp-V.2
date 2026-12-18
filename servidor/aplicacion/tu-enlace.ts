import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Tu enlace de la carta** (la 0196): el local puede elegir su enlace (`estook.com/carta/casa-pepe-sevilla`)
 * y **el de antes sigue llevando a su carta**, para que los QR ya impresos sigan valiendo.
 *
 * Lo leen todas las puertas que buscan un local por su enlace —la carta del QR, lo agotado de la carta y
 * la página de reservas—: con un enlace de antes, el de ahora.
 */

/** Si la 0171 está en la base. Sin ella, todo como antes (la API se puede desplegar antes, lección 225). */
export async function hayEnlacesDeAntesEnLaBase(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.direccion_antigua_de_la_carta') is not null as hay
  `;
  return filas[0]?.hay === true;
}

/**
 * **El enlace de ahora**: el mismo si es el de un local, el nuevo si es uno de antes. Se mira en todo
 * Estook (como el sistema), y no devuelve nada más que un enlace, que ya es público.
 */
export async function laDireccionDeAhora(contexto: Contexto, direccion: string): Promise<string> {
  const buscada = direccion.toLowerCase();
  return enNombreDelSistema(contexto, async () => {
    const [de] = await contexto.sql<{ hay: boolean; es_de_hoy: boolean }[]>`
      select to_regclass('estook.direccion_antigua_de_la_carta') is not null as hay,
             exists (select 1 from estook.local where direccion_de_la_carta = ${buscada}) as es_de_hoy
    `;
    if (de === undefined || de.es_de_hoy || !de.hay) return buscada;
    const filas = await contexto.sql<{ ahora: string }[]>`
      select l.direccion_de_la_carta as ahora
        from estook.direccion_antigua_de_la_carta a
        join estook.local l on l.id = a.local_id
       where a.direccion = ${buscada}
    `;
    return filas[0]?.ahora ?? buscada;
  });
}

/** Lo que pasa con un enlace en todo Estook, para quien lo quiere en el local `localId`. */
export type ComoEstaElEnlace = 'libre' | 'es_el_tuyo' | 'ocupado';

export async function comoEstaElEnlace(
  contexto: Contexto,
  localId: string,
  direccion: string,
): Promise<ComoEstaElEnlace> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ es_el_tuyo: boolean; de_otro: boolean }[]>`
      select exists (
               select 1 from estook.local
                where id = ${localId}::uuid and direccion_de_la_carta = ${direccion}
             ) as es_el_tuyo,
             exists (
               select 1 from estook.local
                where direccion_de_la_carta = ${direccion} and id <> ${localId}::uuid
             ) or exists (
               select 1 from estook.direccion_antigua_de_la_carta
                where direccion = ${direccion} and local_id <> ${localId}::uuid
             ) as de_otro
    `,
  );
  const f = filas[0];
  if (f?.es_el_tuyo === true) return 'es_el_tuyo';
  return f?.de_otro === true ? 'ocupado' : 'libre';
}
