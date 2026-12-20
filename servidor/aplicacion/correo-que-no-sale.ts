import { CorreoNoSale } from '../infraestructura/correo.ts';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Que se sepa si el correo deja de salir** (0200).
 *
 * Del 14 al 19-dic el servicio de correo rechazó todos los de Estook (el dominio dejó de
 * estar verificado) y nadie se enteró: el fallo estaba en el registro. Ahora se apunta
 * cuándo falló por última vez, y el reloj de cada hora avisa al móvil de quien administra
 * Estook, una vez al día mientras siga fallando.
 *
 * Solo lo de configuración, que es lo que no se arregla solo. Y sin decir a quién iba.
 */
export async function apuntarQueElCorreoNoSale(contexto: Contexto, fallo: unknown): Promise<void> {
  if (!(fallo instanceof CorreoNoSale) || !fallo.esDeConfiguracion) return;
  if (!(await hayDondeApuntarlo(contexto))) return;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into plataforma.correo_que_no_sale (unica, ultimo_fallo)
      values (true, ${contexto.ahora.toISOString()}::timestamptz)
      on conflict (unica) do update set ultimo_fallo = excluded.ultimo_fallo
    `,
  );
}

/** La API se despliega antes que la migración (lección 225). */
async function hayDondeApuntarlo(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('plataforma.correo_que_no_sale') is not null as si
  `;
  return filas[0]?.si === true;
}

/** Cuánto hace que falló para decir que sigue fallando: lo último, en el último día. */
const HORAS = 24;

/** Lo llama el reloj, ya como el sistema. Devuelve a cuántos móviles ha avisado. */
export async function avisarDeQueElCorreoNoSale(contexto: Contexto): Promise<number> {
  const movil = contexto.movil;
  if (movil === null || !(await hayDondeApuntarlo(contexto))) return 0;

  const haceUnDia = new Date(contexto.ahora.getTime() - HORAS * 3_600_000).toISOString();
  const toca = await contexto.sql<{ si: boolean }[]>`
    select true as si from plataforma.correo_que_no_sale
     where ultimo_fallo > ${haceUnDia}::timestamptz
       and (avisado_en is null
            or (avisado_en <= ${haceUnDia}::timestamptz and ultimo_fallo > avisado_en))
  `;
  if (toca.length === 0) return 0;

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
          {
            titulo: 'Los correos de Estook no salen',
            detalle:
              'El servicio de correo los está rechazando. Mira en Resend que estook.com siga verificado.',
            ir: null,
            etiqueta: 'estook-correo-que-no-sale',
            sinLeer: m.sin_leer,
          },
          { urgente: true, segundosQueVale: HORAS * 3_600 },
        )
        .catch(() => 'fallo' as const),
    ),
  );
  const entregados = resultados.filter((r) => r === 'entregado').length;
  if (entregados > 0) {
    await contexto.sql`
      update plataforma.correo_que_no_sale
         set avisado_en = ${contexto.ahora.toISOString()}::timestamptz where unica
    `;
  }
  return entregados;
}
