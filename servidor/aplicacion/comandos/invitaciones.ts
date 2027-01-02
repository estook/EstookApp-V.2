import { z } from 'zod';
import {
  INVITACION_POR_CORREO,
  PUESTOS_POR_CORREO,
  seEligenLosLocales,
  type PuestoPorCorreo,
} from '@estook/dominio';
import {
  derivarContrasena,
  huellaDeToken,
  porQueNoValeLaClave,
  tokenNuevo,
} from '../../dominio/secretos.ts';
import { publicar } from '../../eventos/bandeja.ts';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { correoDeInvitacion, correoDeOtroPropietario, enlaceDeAcceso } from '../correos.ts';
import { exigirQueMandeMas, exigirQueNoDeMasDeLoQueTiene } from '../jerarquia.ts';
import { apuntarQueLasAcepta, mandarDespues } from '../las-condiciones.ts';
import { enNombreDelSistema } from '../pago.ts';
import { ponerElMismoPin } from '../pines.ts';
import { comoEsaPersona, leCabeOtroCorreo, mandar } from '../sin-haber-entrado.ts';
import { abrirLaSesion, elAparato, type SalidaEntrar } from './entrar.ts';
import { cerrarElPuesto, type UnPuesto } from './retirar-acceso.ts';

/**
 * **Invitar por correo a quien lleva la empresa** (0284): otro propietario, un manager de varios locales o alguien
 * de la oficina. La plantilla sigue entrando con el PIN que se le da en mano (`invitar_persona`).
 *
 *   invitar_por_correo       a quién, con qué puesto y en qué locales; le llega un enlace que vale una semana
 *   reenviar_invitacion      otro enlace, y el de antes deja de valer
 *   anular_invitacion
 *   mirar_invitacion         desde el enlace: quién invita, a qué, y si ya tiene cuenta
 *   aceptar_invitacion       su contraseña, si no tenía una suya, y dentro
 *   crear_mi_pin             el mismo en todos sus locales, y se enseña una vez
 *
 * ── Lo que se cuida, y no se ve ──────────────────────────────────────────────
 *
 * 1. **Hasta que acepta no hay acceso**: un correo mal escrito no le da la empresa a otro.
 * 2. **El enlace solo viaja en el correo.** A quien invita no se le enseña: con él se pondría la contraseña de otro.
 * 3. **Quien ya tiene cuenta no cambia nada de ella**, ni entra por el enlace: entra con lo de siempre.
 * 4. **Si a quien invitó se le quita el acceso, sus invitaciones caen con él.**
 * 5. **Los demás propietarios se enteran** de que hay uno más.
 */

const elCorreo = z.string().trim().toLowerCase().check(z.email()).max(320);
const elEnlace = z.string().trim().min(20).max(200);
const losLocales = z.array(z.guid()).max(200);

/** El local o los locales que se le dan, si son de esta empresa y los lleva quien pregunta. */
async function susLocales(
  contexto: Contexto,
  organizacionId: string,
  pedidos: readonly string[],
): Promise<readonly { readonly id: string; readonly nombre: string }[]> {
  const filas = await contexto.sql<{ id: string; nombre: string }[]>`
    select l.id::text as id, l.nombre from estook.local l
     where l.organizacion_id = ${organizacionId}::uuid and l.activo
       and l.id in (select v.local_id from estook.locales_visibles() v)
       and l.id = any (${[...new Set(pedidos)]}::uuid[])
     order by l.nombre
  `;
  return filas;
}

/** Los puestos de empresa los da quien la lleva entera, y solo por debajo del suyo. */
async function exigirQuePuedaInvitar(
  contexto: Contexto,
  organizacionId: string,
  yoId: string,
  rol: string,
): Promise<void> {
  const [suya] = await contexto.sql<{ es: boolean }[]>`
    select estook.es_de_toda_la_organizacion(${organizacionId}::uuid) as es
  `;
  if (suya?.es !== true) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'A quien lleva la empresa lo invita quien la lleva entera.',
    });
  }
  await exigirQueNoDeMasDeLoQueTiene(contexto.sql, organizacionId, yoId, rol);
}

interface LaInvitacion {
  readonly id: string;
  readonly correo: string;
  readonly nombre: string;
  readonly rol: string;
  readonly locales: readonly string[];
}

/** Un enlace nuevo para esa invitación, y su correo. El de antes deja de valer. */
async function mandarElEnlace(
  contexto: Contexto,
  organizacionId: string,
  invitacion: LaInvitacion,
): Promise<string> {
  const { sql, sesion, ahora } = contexto;
  if (sesion === null) throw new FalloDeAplicacion('sin_sesion');
  if (contexto.correo === null) throw new FalloDeAplicacion('correo_no_sale');
  if (!(await leCabeOtroCorreo(contexto, invitacion.correo))) {
    throw new FalloDeAplicacion('demasiados_enlaces', {
      porque: 'A ese correo ya le han llegado varios en la última hora. Espera un rato.',
    });
  }
  const token = tokenNuevo();
  const caduca = new Date(ahora.getTime() + INVITACION_POR_CORREO.dias * 86_400_000);
  await sql`
    update estook.invitacion
       set huella = ${await huellaDeToken(token)}, creada_por = ${sesion.personaId}::uuid,
           mandada_en = ${ahora.toISOString()}::timestamptz, caduca_en = ${caduca.toISOString()}::timestamptz
     where id = ${invitacion.id}::uuid
  `;
  const [de] = await sql<{ quien: string; negocio: string; puesto: string }[]>`
    select btrim(concat_ws(' ', p.nombre, p.apellidos)) as quien, o.nombre as negocio, r.nombre as puesto
      from estook.persona p, estook.organizacion o, estook.rol r
     where p.id = ${sesion.personaId}::uuid and o.id = ${organizacionId}::uuid and r.codigo = ${invitacion.rol}
  `;
  if (de === undefined) throw new FalloDeAplicacion('fallo_nuestro');
  const locales = (await susLocales(contexto, organizacionId, invitacion.locales)).map(
    (l) => l.nombre,
  );
  await mandar(
    contexto,
    correoDeInvitacion({
      para: invitacion.correo,
      nombre: invitacion.nombre,
      deQuien: de.quien,
      negocio: de.negocio,
      puesto: de.puesto,
      locales,
      enlace: enlaceDeAcceso('invitacion', token),
      dias: INVITACION_POR_CORREO.dias,
    }),
    'de la invitación',
  );
  return caduca.toISOString();
}

// ═══ Mandarla, reenviarla y anularla ══════════════════════════════════════════

const entradaInvitarPorCorreo = z
  .object({
    correo: elCorreo,
    nombre: z.string().trim().min(1).max(120),
    apellidos: z.string().trim().max(160).optional(),
    rol: z.enum(PUESTOS_POR_CORREO),
    /** En cuáles, si el puesto no es de toda la empresa. */
    locales: losLocales.optional(),
  })
  .strict();

export const invitarPorCorreo = comando<
  z.infer<typeof entradaInvitarPorCorreo>,
  { readonly id: string; readonly caducaEn: string }
>({
  nombre: 'invitar_por_correo',
  entrada: entradaInvitarPorCorreo,
  exige: 'accion.invitar_personas',

  async ejecutar(contexto, entrada) {
    const { sql, sesion, ahora } = contexto;
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const rol: PuestoPorCorreo = entrada.rol;
    await exigirQuePuedaInvitar(contexto, organizacionId, sesion.personaId, rol);

    const locales = seEligenLosLocales(rol)
      ? (await susLocales(contexto, organizacionId, entrada.locales ?? [])).map((l) => l.id)
      : [];
    if (seEligenLosLocales(rol) && locales.length === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['locales'],
        porque: 'Elige al menos un restaurante.',
      });
    }

    // Quien ya tiene ese puesto no necesita otra invitación.
    const ya = await sql<{ locales: number; de_empresa: boolean }[]>`
      select count(m.local_id)::int as locales, bool_or(m.alcance = 'organizacion') as de_empresa
        from estook.membresia m
        join estook.persona_por_correo(${entrada.correo}) p on p.persona_id = m.persona_id
       where m.organizacion_id = ${organizacionId}::uuid and m.rol = ${rol}
         and m.desde <= current_date
         and (m.hasta is null or m.hasta >= current_date)
         and (m.revocada_en is null or m.revocada_en > now())
      having count(*) > 0
    `;
    if (ya[0] !== undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['correo'],
        porque: ya[0].de_empresa
          ? 'Ese correo ya tiene este puesto.'
          : 'Ese correo ya tiene este puesto. Para cambiarle los restaurantes, tócalo en la lista.',
      });
    }

    await sql`
      delete from estook.invitacion
       where organizacion_id = ${organizacionId}::uuid
         and caduca_en < ${new Date(ahora.getTime() - INVITACION_POR_CORREO.diasCaducada * 86_400_000).toISOString()}::timestamptz
    `;
    const [cuantas] = await sql<{ n: number }[]>`
      select count(*)::int as n from estook.invitacion where organizacion_id = ${organizacionId}::uuid
    `;
    if ((cuantas?.n ?? 0) >= INVITACION_POR_CORREO.pendientesComoMucho) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Hay demasiadas invitaciones esperando. Anula las que ya no hagan falta.',
      });
    }

    // Volver a invitar al mismo correo cambia la que había.
    const filas = await sql<{ id: string }[]>`
      insert into estook.invitacion
        (organizacion_id, correo, nombre, apellidos, rol, locales, huella, creada_por, caduca_en)
      values (
        ${organizacionId}::uuid, ${entrada.correo}, ${entrada.nombre}, ${entrada.apellidos ?? null},
        ${rol}, ${locales}::uuid[], ${await huellaDeToken(tokenNuevo())}, ${sesion.personaId}::uuid,
        ${ahora.toISOString()}::timestamptz
      )
      on conflict (organizacion_id, correo) do update
        set nombre = excluded.nombre, apellidos = excluded.apellidos, rol = excluded.rol,
            locales = excluded.locales
      returning id::text as id
    `;
    const id = filas[0]?.id;
    if (id === undefined) throw new FalloDeAplicacion('sin_permiso');
    await sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'invitar_por_correo', 'invitacion', ${id}, null, null,
        ${JSON.stringify({ rol, locales: locales.length })}::text::jsonb, null
      )
    `;
    const caducaEn = await mandarElEnlace(contexto, organizacionId, {
      id,
      correo: entrada.correo,
      nombre: entrada.nombre,
      rol,
      locales,
    });
    return { id, caducaEn };
  },
});

/** La de ese número, si es de esta empresa y quien pregunta puede dar ese puesto. */
async function laMia(
  contexto: Contexto,
  organizacionId: string,
  id: string,
): Promise<LaInvitacion> {
  const filas = await contexto.sql<LaInvitacion[]>`
    select id::text as id, correo, nombre, rol, locales::text[] as locales
      from estook.invitacion
     where id = ${id}::uuid and organizacion_id = ${organizacionId}::uuid
  `;
  const suya = filas[0];
  if (suya === undefined) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Esa invitación ya no está: la han aceptado o la han anulado.',
    });
  }
  return suya;
}

export const reenviarInvitacion = comando<{ invitacion_id: string }, { readonly caducaEn: string }>(
  {
    nombre: 'reenviar_invitacion',
    entrada: z.object({ invitacion_id: z.guid() }).strict(),
    exige: 'accion.invitar_personas',

    async ejecutar(contexto, entrada) {
      if (contexto.sesion === null) throw new FalloDeAplicacion('sin_sesion');
      const organizacionId = laOrganizacionDeLaSesion(contexto);
      const suya = await laMia(contexto, organizacionId, entrada.invitacion_id);
      await exigirQuePuedaInvitar(contexto, organizacionId, contexto.sesion.personaId, suya.rol);
      return { caducaEn: await mandarElEnlace(contexto, organizacionId, suya) };
    },
  },
);

export const anularInvitacion = comando<{ invitacion_id: string }, { readonly anulada: true }>({
  nombre: 'anular_invitacion',
  entrada: z.object({ invitacion_id: z.guid() }).strict(),
  exige: 'accion.invitar_personas',

  async ejecutar(contexto, entrada) {
    if (contexto.sesion === null) throw new FalloDeAplicacion('sin_sesion');
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const suya = await laMia(contexto, organizacionId, entrada.invitacion_id);
    await exigirQuePuedaInvitar(contexto, organizacionId, contexto.sesion.personaId, suya.rol);
    await contexto.sql`delete from estook.invitacion where id = ${suya.id}::uuid`;
    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'anular_invitacion', 'invitacion', ${suya.id}, null, null,
        ${JSON.stringify({ rol: suya.rol })}::text::jsonb, null
      )
    `;
    return { anulada: true };
  },
});

// ═══ Desde el enlace, sin haber entrado ═══════════════════════════════════════

const NO_VALE = {
  porque:
    'Esta invitación ya no vale: se ha usado, se ha anulado o ha caducado. Pide que te manden otra.',
} as const;

export interface LoDeLaInvitacion {
  readonly negocio: string;
  readonly deQuien: string;
  readonly nombre: string;
  readonly correo: string;
  readonly rol: string;
  readonly puesto: string;
  /** Vacío si es de toda la empresa. */
  readonly locales: readonly string[];
  /** Ya entra en Estook con su contraseña o con Google: no se le pide otra. */
  readonly conCuenta: boolean;
}

export const mirarInvitacion = comando<{ invitacion: string }, LoDeLaInvitacion>({
  nombre: 'mirar_invitacion',
  entrada: z.object({ invitacion: elEnlace }).strict(),
  sinSesion: true,
  // Solo mira: no hay nada que recordar si se repite.
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const huella = await huellaDeToken(entrada.invitacion);
    const filas = await enNombreDelSistema(
      contexto,
      () =>
        contexto.sql<
          {
            negocio: string;
            de_quien: string;
            nombre: string;
            correo: string;
            rol: string;
            puesto: string;
            locales: string[];
            con_cuenta: boolean;
          }[]
        >`select * from estook.la_invitacion(${huella})`,
    );
    const suya = filas[0];
    if (suya === undefined) throw new FalloDeAplicacion('no_existe', NO_VALE);
    return {
      negocio: suya.negocio,
      deQuien: suya.de_quien,
      nombre: suya.nombre,
      correo: suya.correo,
      rol: suya.rol,
      puesto: suya.puesto,
      locales: suya.locales,
      conCuenta: suya.con_cuenta,
    };
  },
});

const entradaAceptar = z
  .object({
    invitacion: elEnlace,
    /** La suya, si no tenía ninguna puesta por ella. */
    contrasena: z.string().min(1).max(512).optional(),
    aparato: elAparato.optional(),
  })
  .strict();

export interface InvitacionAceptada {
  readonly correo: string;
  readonly negocio: string;
  /** Con la sesión abierta. Nula a quien ya tenía cuenta: entra con lo de siempre. */
  readonly sesion: SalidaEntrar | null;
}

export const aceptarInvitacion = comando<z.infer<typeof entradaAceptar>, InvitacionAceptada>({
  nombre: 'aceptar_invitacion',
  entrada: entradaAceptar,
  sinSesion: true,
  // Devuelve el token: no se recuerda.
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    let derivada: string | null = null;
    if (entrada.contrasena !== undefined) {
      const porque = porQueNoValeLaClave(entrada.contrasena);
      if (porque !== null) {
        throw new FalloDeAplicacion('faltan_datos', { campos: ['contrasena'], porque });
      }
      derivada = await derivarContrasena(entrada.contrasena);
    }

    const huella = await huellaDeToken(entrada.invitacion);
    let aceptada;
    try {
      aceptada = await enNombreDelSistema(
        contexto,
        () =>
          contexto.sql<
            {
              persona_id: string;
              organizacion_id: string;
              rol: string;
              negocio: string;
              nombre: string;
              correo: string;
              con_cuenta: boolean;
            }[]
          >`select * from estook.aceptar_la_invitacion(${huella}, ${derivada})`,
      );
    } catch (fallo) {
      const mensaje = fallo instanceof Error ? fallo.message : '';
      if (mensaje.includes('invitacion_no_vale')) {
        throw new FalloDeAplicacion('no_existe', NO_VALE);
      }
      if (mensaje.includes('falta_la_contrasena')) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['contrasena'],
          porque: 'Ponte una contraseña para entrar.',
        });
      }
      throw fallo;
    }
    const suya = aceptada[0];
    if (suya === undefined) throw new FalloDeAplicacion('fallo_nuestro');

    await comoEsaPersona(contexto, suya.persona_id);
    await apuntarQueLasAcepta(contexto, suya.persona_id, null, 'al_unirse');
    await contexto.sql`
      select estook.anotar(
        ${suya.organizacion_id}::uuid, 'aceptar_invitacion', 'persona', ${suya.persona_id}, null, null,
        ${JSON.stringify({ rol: suya.rol, ya_tenia_cuenta: suya.con_cuenta })}::text::jsonb, null
      )
    `;
    await publicar(contexto.sql, {
      tipo: 'membresia.creada',
      organizacionId: suya.organizacion_id,
      localId: null,
      datos: { persona_id: suya.persona_id, rol: suya.rol },
      correlacionId: contexto.correlacionId,
    });
    if (suya.rol === 'direccion') await avisarALosDemas(contexto, suya);

    if (suya.con_cuenta) {
      await comoEsaPersona(contexto, null);
      return { correo: suya.correo, negocio: suya.negocio, sesion: null };
    }
    const sesion = await abrirLaSesion(
      contexto,
      { personaId: suya.persona_id, debeCambiarClave: false, localDelPin: null },
      'contrasena',
      entrada.aparato,
    );
    return { correo: suya.correo, negocio: suya.negocio, sesion };
  },
});

/** A los demás propietarios: hay uno más. Si no lo esperaban, es lo primero que tienen que saber. */
async function avisarALosDemas(
  contexto: Contexto,
  nuevo: {
    readonly persona_id: string;
    readonly organizacion_id: string;
    readonly nombre: string;
    readonly correo: string;
    readonly negocio: string;
  },
): Promise<void> {
  const otros = await contexto.sql<{ correo: string; nombre: string }[]>`
    select p.correo, p.nombre from estook.membresia m join estook.persona p on p.id = m.persona_id
     where m.organizacion_id = ${nuevo.organizacion_id}::uuid and m.rol = 'direccion'
       and m.persona_id <> ${nuevo.persona_id}::uuid and p.activa and p.correo is not null
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
  `;
  mandarDespues(
    contexto.correlacionId,
    ...otros.map((o) => correoDeOtroPropietario(o.correo, o.nombre, nuevo)),
  );
}

// ═══ Su PIN ═══════════════════════════════════════════════════════════════════

export interface MiPinNuevo {
  /** **En claro y una sola vez.** */
  readonly pin: string;
  readonly locales: readonly string[];
}

/** El mismo en todos sus locales de esta empresa. El que tuviera en cada uno deja de valer. */
export const crearMiPin = comando<Record<string, never>, MiPinNuevo>({
  nombre: 'crear_mi_pin',
  entrada: z.object({}).strict(),
  conSecreto: true,

  async ejecutar(contexto) {
    const { sql, sesion } = contexto;
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const locales = await sql<{ id: string; nombre: string }[]>`
      select l.id::text as id, l.nombre from estook.local l
       where l.organizacion_id = ${organizacionId}::uuid and l.activo
         and l.id in (select v.local_id from estook.locales_visibles() v)
       order by l.nombre
    `;
    if (locales.length === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'El PIN es para los aparatos de un restaurante, y todavía no tienes ninguno.',
      });
    }
    const pin = await ponerElMismoPin(
      sql,
      sesion.personaId,
      locales.map((l) => l.id),
    );
    await yaLoHaVisto(contexto, organizacionId);
    await sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'regenerar_pin', 'pin', ${sesion.personaId}, null, null,
        ${JSON.stringify({ locales: locales.length })}::text::jsonb, null
      )
    `;
    return { pin, locales: locales.map((l) => l.nombre) };
  },
});

export const dejarMiPinParaLuego = comando<Record<string, never>, { readonly visto: true }>({
  nombre: 'dejar_mi_pin_para_luego',
  entrada: z.object({}).strict(),

  async ejecutar(contexto) {
    if (contexto.sesion === null) throw new FalloDeAplicacion('sin_sesion');
    await yaLoHaVisto(contexto, laOrganizacionDeLaSesion(contexto));
    return { visto: true };
  },
});

/** Sin la 0222 no hay nada que apuntar: el PIN se crea igual (lección 225). */
async function yaLoHaVisto(contexto: Contexto, organizacionId: string): Promise<void> {
  const [hay] = await contexto.sql<{ si: boolean }[]>`
    select to_regprocedure('estook.ya_ha_visto_lo_de_su_pin(uuid)') is not null as si
  `;
  if (hay?.si !== true) return;
  await contexto.sql`select estook.ya_ha_visto_lo_de_su_pin(${organizacionId}::uuid)`;
}

// ═══ Los que ya están ═════════════════════════════════════════════════════════

/** Sus puestos vivos en esta empresa, de los que se llevan desde aquí. */
async function susPuestosDeEmpresa(
  contexto: Contexto,
  organizacionId: string,
  personaId: string,
): Promise<readonly (UnPuesto & { readonly alcance: string })[]> {
  return contexto.sql<(UnPuesto & { alcance: string })[]>`
    select m.id::text as id, m.organizacion_id::text as organizacion_id, m.local_id::text as local_id,
           m.rol, m.alcance::text as alcance
      from estook.membresia m
     where m.persona_id = ${personaId}::uuid and m.organizacion_id = ${organizacionId}::uuid
       and (m.alcance <> 'local' or m.rol = 'area_manager')
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
  `;
}

/** Qué restaurantes lleva un manager: los que se le quitan se cierran al momento, y los nuevos los ve ya. */
export const cambiarLosLocalesDeUnManager = comando<
  { persona_id: string; locales: string[] },
  { readonly locales: number }
>({
  nombre: 'cambiar_los_locales_de_un_manager',
  entrada: z.object({ persona_id: z.guid(), locales: losLocales.min(1) }).strict(),
  exige: 'accion.invitar_personas',

  async ejecutar(contexto, entrada) {
    const { sql, sesion, correlacionId } = contexto;
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    await exigirQuePuedaInvitar(contexto, organizacionId, sesion.personaId, 'area_manager');
    await exigirQueMandeMas(
      sql,
      organizacionId,
      sesion.personaId,
      entrada.persona_id,
      'Cambiar los restaurantes',
    );
    const puestos = (
      await susPuestosDeEmpresa(contexto, organizacionId, entrada.persona_id)
    ).filter((p) => p.rol === 'area_manager');
    if (puestos.length === 0) throw new FalloDeAplicacion('no_existe');
    const locales = await susLocales(contexto, organizacionId, entrada.locales);
    if (locales.length === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['locales'],
        porque: 'Elige al menos un restaurante.',
      });
    }

    // Primero los nuevos: quien cambia de todos no se queda ni un momento sin ninguno, ni sin su sesión.
    const tenia = new Set(puestos.flatMap((p) => (p.local_id === null ? [] : [p.local_id])));
    for (const local of locales.filter((l) => !tenia.has(l.id))) {
      await sql`
        insert into estook.membresia (persona_id, organizacion_id, local_id, alcance, rol)
        values (${entrada.persona_id}::uuid, ${organizacionId}::uuid, ${local.id}::uuid, 'local', 'area_manager')
        on conflict do nothing
      `;
      await sql`
        update estook.membresia set hasta = null, revocada_en = null
         where persona_id = ${entrada.persona_id}::uuid and local_id = ${local.id}::uuid
           and rol = 'area_manager' and revocada_en is not null
      `;
      await publicar(sql, {
        tipo: 'membresia.creada',
        organizacionId,
        localId: local.id,
        datos: { persona_id: entrada.persona_id, rol: 'area_manager' },
        correlacionId,
      });
    }
    const siguen = new Set(locales.map((l) => l.id));
    for (const puesto of puestos) {
      if (puesto.local_id !== null && siguen.has(puesto.local_id)) continue;
      await cerrarElPuesto(contexto, entrada.persona_id, puesto, null);
    }
    await sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'cambiar', 'membresia', ${entrada.persona_id}, null, null,
        ${JSON.stringify({ rol: 'area_manager', locales: locales.length })}::text::jsonb, null
      )
    `;
    return { locales: locales.length };
  },
});

/** Quitarle los puestos de empresa. Si además trabaja en un local, ahí sigue. */
export const quitarDeLaEmpresa = comando<{ persona_id: string }, { readonly quitados: number }>({
  nombre: 'quitar_de_la_empresa',
  entrada: z.object({ persona_id: z.guid() }).strict(),
  exige: 'accion.invitar_personas',

  async ejecutar(contexto, entrada) {
    const { sql, sesion } = contexto;
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const puestos = await susPuestosDeEmpresa(contexto, organizacionId, entrada.persona_id);
    if (puestos.length === 0) throw new FalloDeAplicacion('no_existe');
    // Que no se vaya el último que puede administrar, como al retirar el acceso (M4).
    const [foto] = await sql<{ con: boolean; sin: boolean }[]>`
      select estook.tiene_como_volver_a_entrar(${organizacionId}::uuid, null) as con,
             estook.tiene_como_volver_a_entrar(${organizacionId}::uuid, ${entrada.persona_id}::uuid) as sin
    `;
    if (foto?.con === true && !foto.sin) throw new FalloDeAplicacion('se_queda_sin_administrador');
    await exigirQueMandeMas(
      sql,
      organizacionId,
      sesion.personaId,
      entrada.persona_id,
      'Quitar el acceso',
    );
    for (const puesto of puestos) await cerrarElPuesto(contexto, entrada.persona_id, puesto, null);
    return { quitados: puestos.length };
  },
});
