import { z } from 'zod';
import { PUESTOS_POR_CORREO } from '@estook/dominio';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { estaPorEncima, rolesQuePuedeDar, suAmplitud } from '../jerarquia.ts';
import { comoSeLaVe, losQueNoHanEntrado } from '../ya-tenia-cuenta.ts';

/**
 * **Quién lleva la empresa** (0284): propietarios, managers de varios locales y oficina, con las invitaciones que
 * esperan. Es la hoja de Ajustes › Empresa y seguridad › Propietarios y managers. La plantilla de cada local está
 * en Equipo › Personas.
 */
export interface QuienLlevaLaEmpresa {
  readonly personas: readonly {
    readonly personaId: string;
    readonly nombre: string;
    readonly apellidos: string | null;
    readonly foto: string | null;
    readonly rol: string;
    readonly puesto: string;
    /** Los restaurantes que lleva. Vacío: todos, también los que se abran. */
    readonly locales: readonly { readonly id: string; readonly nombre: string }[];
    readonly esYo: boolean;
    readonly puedoGestionar: boolean;
  }[];
  readonly invitaciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly correo: string;
    readonly rol: string;
    readonly puesto: string;
    readonly locales: readonly { readonly id: string; readonly nombre: string }[];
    readonly caducaEn: string;
    readonly caducada: boolean;
  }[];
  /** Los puestos que puedo dar por correo, en el orden en que se ofrecen. */
  readonly puedoDar: readonly { readonly rol: string; readonly puesto: string }[];
  /** Los restaurantes abiertos de la empresa, para elegir. */
  readonly locales: readonly { readonly id: string; readonly nombre: string }[];
}

export const quienLlevaLaEmpresa = consulta<Record<string, never>, QuienLlevaLaEmpresa>({
  nombre: 'quien_lleva_la_empresa',
  entrada: z.object({}).strict(),
  exige: 'accion.invitar_personas',

  async ejecutar(contexto) {
    const { sql, personaId, ahora } = contexto;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const [suya] = await sql<{ es: boolean }[]>`
      select estook.es_de_toda_la_organizacion(${organizacionId}::uuid) as es
    `;
    if (suya?.es !== true) throw new FalloDeAplicacion('sin_permiso');

    const filas = await sql<
      {
        persona_id: string;
        nombre: string;
        apellidos: string | null;
        foto_clave: string | null;
        rol: string;
        puesto: string;
        amplitud: number;
        locales: string[] | null;
      }[]
    >`
      select p.id::text as persona_id, p.nombre, p.apellidos, p.foto_clave,
             r.codigo as rol, r.nombre as puesto, r.amplitud::int as amplitud,
             case when r.alcance = 'organizacion' then null
                  else array_agg(distinct l.id::text) filter (where l.id is not null) end as locales
        from estook.membresia m
        join estook.persona p on p.id = m.persona_id and p.activa
        join estook.rol r on r.codigo = m.rol
        left join estook.local l on l.organizacion_id = m.organizacion_id and l.activo
         and ((m.alcance = 'area' and l.area_id = m.area_id) or (m.alcance = 'local' and l.id = m.local_id))
       where m.organizacion_id = ${organizacionId}::uuid
         and (m.alcance <> 'local' or m.rol = 'area_manager')
         and m.desde <= current_date
         and (m.hasta is null or m.hasta >= current_date)
         and (m.revocada_en is null or m.revocada_en > now())
       group by p.id, p.nombre, p.apellidos, p.foto_clave, r.codigo, r.nombre, r.amplitud, r.alcance
       order by r.amplitud desc, p.nombre
    `;
    const losQueHay = await sql<{ id: string; nombre: string }[]>`
      select id::text as id, nombre from estook.local
       where organizacion_id = ${organizacionId}::uuid and activo order by nombre
    `;
    const deLaLista = (ids: readonly string[] | null) =>
      losQueHay.filter((l) => ids?.includes(l.id) === true);

    const sinEntrar = await losQueNoHanEntrado(contexto);
    const personas = filas.map((f) => comoSeLaVe(f, f.persona_id, sinEntrar));
    const firmadas = await firmarLasFotos(
      contexto,
      personas.map((f) => f.foto_clave),
    );
    const mia = await suAmplitud(sql, organizacionId, personaId);
    const puedo = new Set(await rolesQuePuedeDar(sql, organizacionId, personaId));
    const nombres = new Map(
      (await sql<{ codigo: string; nombre: string }[]>`select codigo, nombre from estook.rol`).map(
        (r) => [r.codigo, r.nombre],
      ),
    );

    return {
      personas: personas.map((f) => ({
        personaId: f.persona_id,
        nombre: f.nombre,
        apellidos: f.apellidos,
        foto: laFirmada(firmadas, f.foto_clave),
        rol: f.rol,
        puesto: f.puesto,
        locales: deLaLista(f.locales),
        esYo: f.persona_id === personaId,
        puedoGestionar: f.persona_id !== personaId && estaPorEncima(mia, f.amplitud),
      })),
      invitaciones: (await lasQueEsperan(contexto, organizacionId)).map((i) => ({
        id: i.id,
        nombre: [i.nombre, i.apellidos].filter((n) => n !== null && n !== '').join(' '),
        correo: i.correo,
        rol: i.rol,
        puesto: i.puesto,
        locales: deLaLista(i.locales),
        caducaEn: i.caduca_en.toISOString(),
        caducada: i.caduca_en <= ahora,
      })),
      puedoDar: PUESTOS_POR_CORREO.filter((rol) => puedo.has(rol)).map((rol) => ({
        rol,
        puesto: nombres.get(rol) ?? rol,
      })),
      locales: losQueHay,
    };
  },
});

/** Sin la 0222 no hay ninguna (lección 225). */
async function lasQueEsperan(contexto: Contexto, organizacionId: string) {
  const [hay] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.invitacion') is not null as si
  `;
  if (hay?.si !== true) return [];
  return contexto.sql<
    {
      id: string;
      nombre: string;
      apellidos: string | null;
      correo: string;
      rol: string;
      puesto: string;
      locales: string[];
      caduca_en: Date;
    }[]
  >`
    select i.id::text as id, i.nombre, i.apellidos, i.correo, i.rol, r.nombre as puesto,
           i.locales::text[] as locales, i.caduca_en
      from estook.invitacion i join estook.rol r on r.codigo = i.rol
     where i.organizacion_id = ${organizacionId}::uuid
     order by i.creada_en desc
  `;
}
