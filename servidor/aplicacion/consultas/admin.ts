import { z } from 'zod';
import type { DescuentoGeneral, PlanConOferta } from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { sabeDeOfertas } from '../la-oferta.ts';
import { comoLista } from '../listas.ts';
import { hoyEnMadrid } from '../pago.ts';

/**
 * Lo que lee la puerta del admin (0041, entrega A1).
 *
 * Tres consultas: quién soy dentro del admin, quién más tiene acceso, y lo que se
 * ha hecho. De un restaurante solo se lee cómo se llama, para decir sobre quién fue.
 */

// ── Quién soy en el admin ────────────────────────────────────────────────────

export interface YoEnElAdmin {
  readonly personaId: string;
  readonly nombre: string;
  readonly correo: string;
  readonly nivel: 'total' | 'comercial' | 'soporte' | 'vendedor';
  /** Tiene el segundo factor montado. Sin él, solo puede montarlo. */
  readonly conDobleFactor: boolean;
  /** Lo tiene montado y en esta sesión todavía no ha escrito el código. */
  readonly faltaElCodigo: boolean;
  readonly debeCambiarClave: boolean;
  /** Cuándo se acaba la sesión, para decirlo antes de que eche a nadie. */
  readonly caducaEn: string;
}

/**
 * La primera que pregunta el admin, y la que decide qué pantalla toca: la
 * contraseña, el segundo factor o dentro.
 *
 * Se deja llamar **sin el segundo factor superado**, porque es justo lo que
 * necesita saber la pantalla para pedirlo. No enseña nada que no sea de quien
 * pregunta.
 */
export const yoEnElAdmin = consulta<Record<string, never>, YoEnElAdmin>({
  nombre: 'admin_quien_soy',
  entrada: z.object({}).strict(),
  soloAdmin: true,
  aunSinDobleFactor: true,
  // Y con la contraseña por cambiar: es lo que dice a la pantalla que la pida.
  aunConClavePorCambiar: true,

  async ejecutar({ sql, sesion }) {
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');

    const filas = await sql<
      {
        nombre: string;
        correo: string;
        nivel: YoEnElAdmin['nivel'];
        con_doble_factor: boolean;
        caduca_en: Date;
      }[]
    >`
      select p.nombre,
             p.correo,
             plataforma.nivel_de(p.id)::text as nivel,
             exists (
               select 1 from estook.doble_factor d
                where d.persona_id = p.id and d.confirmado_en is not null
             ) as con_doble_factor,
             s.caduca_en
        from estook.persona p
        join estook.sesion s on s.id = ${sesion.id}::uuid
       where p.id = ${sesion.personaId}::uuid
    `;
    const fila = filas[0];
    if (fila === undefined) throw new FalloDeAplicacion('sin_sesion');

    return {
      personaId: sesion.personaId,
      nombre: fila.nombre,
      correo: fila.correo,
      nivel: fila.nivel,
      conDobleFactor: fila.con_doble_factor,
      faltaElCodigo: fila.con_doble_factor && !sesion.dobleFactorSuperado,
      debeCambiarClave: sesion.debeCambiarClave,
      caducaEn: fila.caduca_en.toISOString(),
    };
  },
});

// ── Quién tiene acceso ───────────────────────────────────────────────────────

export interface AccesoAlAdmin {
  readonly personaId: string;
  readonly nombre: string;
  readonly correo: string;
  readonly nivel: YoEnElAdmin['nivel'];
  readonly dadoEn: string;
  /** Nulo si lo dio la consola: la primera cuenta no la da nadie. */
  readonly dadoPor: string | null;
  readonly quitadoEn: string | null;
  readonly quitadoPor: string | null;
  readonly motivoDeQuitar: string | null;
  readonly soyYo: boolean;
}

/**
 * Los que tienen acceso, y **los que lo tuvieron**: una fila cerrada es historia,
 * y saber que alguien tuvo acceso hasta marzo es lo que se pregunta cuando algo
 * no cuadra. Primero los vivos.
 *
 * No dice quién tiene montado el segundo factor: esa tabla solo deja ver el propio
 * (M4), y así se queda. Tampoco hace falta: sin él, no pasan de la puerta.
 */
export const accesosAlAdmin = consulta<Record<string, never>, readonly AccesoAlAdmin[]>({
  nombre: 'admin_administradores',
  entrada: z.object({}).strict(),
  soloAdmin: true,

  async ejecutar({ sql, sesion }) {
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');

    const filas = await sql<
      {
        persona_id: string;
        nombre: string;
        correo: string;
        nivel: YoEnElAdmin['nivel'];
        dado_en: Date;
        dado_por: string | null;
        quitado_en: Date | null;
        quitado_por: string | null;
        motivo_de_quitar: string | null;
      }[]
    >`
      select a.persona_id,
             p.nombre,
             p.correo,
             a.nivel::text as nivel,
             a.dado_en,
             dp.nombre as dado_por,
             a.quitado_en,
             qp.nombre as quitado_por,
             a.motivo_de_quitar
        from plataforma.administrador a
        join estook.persona p on p.id = a.persona_id
        left join estook.persona dp on dp.id = a.dado_por
        left join estook.persona qp on qp.id = a.quitado_por
       order by a.quitado_en is not null, a.dado_en desc
    `;

    return filas.map((f) => ({
      personaId: f.persona_id,
      nombre: f.nombre,
      correo: f.correo,
      nivel: f.nivel,
      dadoEn: f.dado_en.toISOString(),
      dadoPor: f.dado_por,
      quitadoEn: f.quitado_en?.toISOString() ?? null,
      quitadoPor: f.quitado_por,
      motivoDeQuitar: f.motivo_de_quitar,
      soyYo: f.persona_id === sesion.personaId,
    }));
  },
});

// ── Lo que se ha hecho ───────────────────────────────────────────────────────

/** De qué va cada línea: con qué color sale y en qué filtro cae (0245). */
export const TEMAS_DE_LA_AUDITORIA = ['dinero', 'clientes', 'vendedores', 'accesos'] as const;
export type TemaDeLaAuditoria = (typeof TEMAS_DE_LA_AUDITORIA)[number];

export interface LineaDelAdmin {
  readonly id: string;
  readonly ocurridoEn: string;
  /** Nulo cuando lo hizo la consola (`bd:dar-admin`). */
  readonly quien: string | null;
  readonly nivel: string | null;
  readonly accion: string;
  readonly entidad: string;
  readonly entidadId: string | null;
  readonly tema: TemaDeLaAuditoria;
  /** Cómo se llama la persona, el vendedor, el cliente, el local o la empresa. Nulo si ya no está. */
  readonly sobreQuien: string | null;
  readonly antes: Record<string, unknown> | null;
  readonly despues: Record<string, unknown> | null;
  readonly motivo: string | null;
  readonly ip: string | null;
}

const POR_TANDA = 50;

/**
 * La auditoría del admin, de la más nueva a la más vieja, **de cincuenta en
 * cincuenta**: crece cada vez que alguien entra, y una lista que crece a diario
 * no se trae entera (regla 51).
 */
export const auditoriaDelAdmin = consulta<
  { readonly antesDe?: string | undefined; readonly tema?: TemaDeLaAuditoria | undefined },
  {
    readonly lineas: readonly LineaDelAdmin[];
    readonly hayMas: boolean;
    /** El día de hoy, para decir «Hoy» y «Ayer»: lo da el servidor, como toda fecha (regla 10). */
    readonly hoy: string;
  }
>({
  nombre: 'admin_auditoria',
  // Por la dirección todo llega como texto.
  entrada: z
    .object({
      antesDe: z
        .string()
        .regex(/^\d{1,18}$/)
        .optional(),
      tema: z.enum(TEMAS_DE_LA_AUDITORIA).optional(),
    })
    .strict(),
  soloAdmin: true,

  async ejecutar(contexto, entrada) {
    const { sql } = contexto;
    const filas = await sql<
      {
        id: string;
        ocurrido_en: Date;
        quien: string | null;
        nivel: string | null;
        accion: string;
        entidad: string;
        entidad_id: string | null;
        tema: TemaDeLaAuditoria;
        sobre_quien: string | null;
        antes: Record<string, unknown> | null;
        despues: Record<string, unknown> | null;
        motivo: string | null;
        ip: string | null;
      }[]
    >`
      select a.id::text as id,
             a.ocurrido_en,
             p.nombre as quien,
             a.nivel::text as nivel,
             a.accion,
             a.entidad,
             a.entidad_id,
             t.tema,
             coalesce(sp.nombre, v.nombre) as sobre_quien,
             a.antes,
             a.despues,
             a.motivo,
             a.ip
        from plataforma.auditoria a
        left join estook.persona p on p.id = a.persona_id
        cross join lateral (
          select case
                   when a.entidad in ('sesion', 'administrador') then 'accesos'
                   when a.entidad = 'vendedor' or a.accion = 'poner_el_vendedor' then 'vendedores'
                   when a.entidad in ('cliente', 'clientes', 'fogon') then 'clientes'
                   else 'dinero'
                 end as tema
        ) t
        -- El identificador se saca del texto antes de buscar por él (lección 366): buscándolo escrito,
        -- la base leía a las personas de todos los restaurantes por cada línea (0225).
        left join lateral (
          select case
                   when a.entidad in ('administrador', 'vendedor') and a.entidad_id ~ '^[0-9a-f-]{36}$'
                   then a.entidad_id::uuid
                 end as id offset 0
        ) de_quien on true
        left join estook.persona sp on a.entidad = 'administrador' and sp.id = de_quien.id
        left join plataforma.vendedor v on a.entidad = 'vendedor' and v.id = de_quien.id
       where (${entrada.antesDe ?? null}::bigint is null or a.id < ${entrada.antesDe ?? null}::bigint)
         and (${entrada.tema ?? null}::text is null or t.tema = ${entrada.tema ?? null}::text)
       order by a.id desc
       limit ${POR_TANDA + 1}
    `;

    const hayMas = filas.length > POR_TANDA;
    const tanda = filas.slice(0, POR_TANDA);
    const nombres = await comoSeLlaman(contexto, tanda);

    return {
      lineas: tanda.map((f) => ({
        id: f.id,
        ocurridoEn: f.ocurrido_en.toISOString(),
        quien: f.quien,
        nivel: f.nivel,
        accion: f.accion,
        entidad: f.entidad,
        entidadId: f.entidad_id,
        tema: f.tema,
        sobreQuien: f.sobre_quien ?? nombres.get(f.entidad_id ?? '') ?? null,
        antes: f.antes,
        despues: f.despues,
        motivo: f.motivo,
        ip: f.ip,
      })),
      hayMas,
      hoy: hoyEnMadrid(contexto.ahora),
    };
  },
});

/**
 * Cómo se llaman los clientes, los locales y las empresas de una tanda. Son de un restaurante, y el
 * admin no lee sus tablas: se piden a las funciones que ya usan Clientes y Facturación, y **solo si
 * en la tanda hay alguno**, que casi nunca lo hay de los dos últimos.
 */
async function comoSeLlaman(
  { sql }: Contexto,
  tanda: readonly { readonly entidad: string; readonly entidad_id: string | null }[],
): Promise<ReadonlyMap<string, string>> {
  const deUna = (entidad: string) => [
    ...new Set(
      tanda
        .filter((f) => f.entidad === entidad && ES_UN_ID.test(f.entidad_id ?? ''))
        .map((f) => f.entidad_id ?? ''),
    ),
  ];
  const clientes = deUna('cliente');
  const locales = deUna('local');
  const empresas = deUna('empresa');
  const filas = [
    ...(clientes.length === 0
      ? []
      : await sql<{ id: string; nombre: string }[]>`
          select organizacion_id::text as id, nombre from estook.los_clientes()
           where organizacion_id = any (${comoLista(clientes)}::text::uuid[])
        `),
    ...(locales.length === 0
      ? []
      : await sql<{ id: string; nombre: string }[]>`
          select local_id::text as id, local as nombre from plataforma.los_locales_de_la_casa()
           where local_id = any (${comoLista(locales)}::text::uuid[])
        `),
    ...(empresas.length === 0
      ? []
      : await sql<{ id: string; nombre: string }[]>`
          select empresa_id::text as id, nombre from plataforma.las_empresas()
           where empresa_id = any (${comoLista(empresas)}::text::uuid[])
        `),
  ];
  return new Map(filas.map((f) => [f.id, f.nombre]));
}

const ES_UN_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// ── La oferta de prueba (0042) ───────────────────────────────────────────────

export interface OfertaEnElAdmin {
  readonly activa: boolean;
  readonly dias: number;
  readonly cambiadaEn: string;
  /** Nulo si no la ha cambiado nadie desde que existe. */
  readonly cambiadaPor: string | null;
  /** Hoy, en Madrid: el admin no se fía del reloj de quien lo mira. */
  readonly hoy: string;
  /** El descuento para todos (0247), encendido o no. Nulo si la base todavía no lo conoce. */
  readonly descuento: DescuentoEnElAdmin | null;
}

export interface DescuentoEnElAdmin extends DescuentoGeneral {
  readonly activo: boolean;
  /** El día que dejó de ofrecerse la última vez. Antes de treinta días, el admin avisa (0245). */
  readonly acaboEl: string | null;
}

async function elDescuentoEnElAdmin(contexto: Contexto): Promise<DescuentoEnElAdmin | null> {
  if (!(await sabeDeOfertas(contexto))) return null;
  const [g] = await contexto.sql<
    {
      activo: boolean;
      porcentaje: number;
      meses: number | null;
      planes: string[];
      hasta: string | null;
      apagado_en: string | null;
    }[]
  >`
    select activo, porcentaje::float8 as porcentaje, meses, planes,
           to_char(hasta, 'YYYY-MM-DD') as hasta, apagado_en::text as apagado_en
      from plataforma.descuento_general where unica
  `;
  if (g === undefined) return null;
  // El que acababa un día y ya ha pasado está apagado, aunque nadie lo apagara.
  const haPasado = g.activo && g.hasta !== null && g.hasta < hoyEnMadrid(contexto.ahora);
  return {
    activo: g.activo && !haPasado,
    porcentaje: g.porcentaje,
    meses: g.meses,
    planes: g.planes as PlanConOferta[],
    hasta: g.hasta,
    acaboEl: haPasado
      ? g.hasta
      : g.apagado_en === null
        ? null
        : hoyEnMadrid(new Date(g.apagado_en)),
  };
}

export const ofertaEnElAdmin = consulta<Record<string, never>, OfertaEnElAdmin>({
  nombre: 'admin_oferta',
  entrada: z.object({}).strict(),
  soloAdmin: true,

  async ejecutar(contexto) {
    const filas = await contexto.sql<
      { activa: boolean; dias: number; cambiada_en: Date; cambiada_por: string | null }[]
    >`
      select o.activa, o.dias, o.cambiada_en, p.nombre as cambiada_por
        from plataforma.oferta_de_prueba o
        left join estook.persona p on p.id = o.cambiada_por
       where o.unica
    `;
    const fila = filas[0];
    if (fila === undefined) throw new FalloDeAplicacion('fallo_nuestro');
    return {
      activa: fila.activa,
      dias: fila.dias,
      cambiadaEn: fila.cambiada_en.toISOString(),
      cambiadaPor: fila.cambiada_por,
      hoy: hoyEnMadrid(contexto.ahora),
      descuento: await elDescuentoEnElAdmin(contexto),
    };
  },
});
