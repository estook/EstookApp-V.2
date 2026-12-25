import type { Contexto } from './contrato.ts';

/**
 * Un aviso al móvil de **quien administra Estook** (0200, 0221): lo que no es de ningún local y hay que
 * mirar. Lo llama el reloj, ya como el sistema. Devuelve a cuántos móviles ha llegado.
 */
export async function alMovilDeLosAdmins(
  contexto: Contexto,
  aviso: { readonly titulo: string; readonly detalle: string; readonly etiqueta: string },
): Promise<number> {
  const movil = contexto.movil;
  if (movil === null) return 0;
  const moviles = await contexto.sql<
    { direccion: string; p256dh: string; auth: string; sin_leer: number }[]
  >`
    select m.direccion, m.p256dh, m.auth,
           (select count(*)::int from estook.aviso v
             where v.persona_id = m.persona_id and v.leido_en is null) as sin_leer
      from estook.movil_suscrito m
     where m.persona_id in (
       select p.persona_id
         from plataforma.los_correos_de_los_admins() a
        cross join lateral estook.persona_por_correo(a.correo) p
     )
  `;
  const resultados = await Promise.all(
    moviles.map((m) =>
      movil
        .mandar(
          m,
          { ...aviso, ir: null, sinLeer: m.sin_leer },
          { urgente: true, segundosQueVale: 24 * 3_600 },
        )
        .catch(() => 'fallo' as const),
    ),
  );
  return resultados.filter((r) => r === 'entregado').length;
}
