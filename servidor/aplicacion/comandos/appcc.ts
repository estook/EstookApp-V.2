import { z } from 'zod';
import {
  CADA_CUANTO,
  DE_QUE_SE_ENCARGA,
  elAceiteEstaBien,
  elProblemaDelAceite,
  enGrados,
  enumerar,
  estaBien,
  esTardeParaAbrir,
  FORMAS_DEL_APPCC,
  LO_QUE_HACE_EL_LOCAL,
  LO_QUE_SE_GUARDA,
  loQueSeRevisa,
  losPeligros,
  masDias,
  MINUTOS_PARA_DECIR_TARDE,
  MINUTOS_PARA_VOLVER_A_MEDIR,
  NOMBRE_DE_LO_QUE_SE_HACE,
  pideMotivo,
  QUE_SE_HACE_CON_EL_ACEITE,
  QUE_SE_HACE_CON_LA_COMIDA,
  SITIOS_DEL_EQUIPO,
  type FechaOperativa,
} from '@estook/dominio';
import {
  claveDeLaFotoDelAppcc,
  TIPOS_DE_FOTO,
  TOPE_DE_LA_FOTO,
} from '../../infraestructura/almacen.ts';
import { elProductoBloqueado, loQueHay } from '../almacen.ts';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import {
  abrirProblema,
  anadirPaso,
  cuandoSeHizo,
  elPlanDe,
  elPlanOFallo,
  hayAppcc,
  lasLlegadas,
  loQuePuedeEnElAppcc,
  puedeDevolver,
  soloQuienApunta,
  type CuandoSeHizo,
  type ElPlan,
} from '../appcc.ts';
import { hayCocina } from '../appcc-cocina.ts';
import { haySanidad, loAprobado, loQueSabe } from '../appcc-sanidad.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { decodificar, esDeVerdadDeEseTipo } from '../ficheros.ts';
import { quienesPuedenRecibirConPermiso } from '../avisos.ts';
import { apuntarUnaMerma } from './merma.ts';
import { devolverAlProveedor } from './recibir.ts';

/**
 * Configurar y apuntar en el APPCC (0236, entrega 1).
 *
 * Todo lo que se apunta en la cocina lleva `sinConexion`: se guarda en el móvil y se sube con **la hora en
 * que se hizo**. Por eso el problema lo numera quien lo apunta: sin internet se puede seguir contando qué se
 * hizo con él.
 */

const uuid = z.string().uuid();
const grados = z.number().min(-60).max(120);
const texto = z.string().trim().min(1).max(400);
const dosGrados = (g: number) => Number(g.toFixed(1));

// ── Aprobar el plan ──────────────────────────────────────────────────────────

const unEquipo = z
  .object({
    /** El que ya existe. Sin él, es nuevo. */
    id: uuid.nullable().optional(),
    nombre: z.string().trim().min(1).max(60),
    sitio: z.enum(SITIOS_DEL_EQUIPO),
    guarda: z.array(z.enum(LO_QUE_SE_GUARDA)).max(LO_QUE_SE_GUARDA.length),
    limite: z.number().min(-40).max(30),
    motivo: z.string().trim().min(3).max(300).nullable().optional(),
  })
  .strict();

const unaZona = z
  .object({
    id: uuid.nullable().optional(),
    nombre: z.string().trim().min(1).max(60),
    con_que: z.string().trim().min(1).max(60).nullable().optional(),
    cada: z.enum(CADA_CUANTO),
    dia_de_la_semana: z.number().int().min(1).max(7).nullable().optional(),
    dia_del_mes: z.number().int().min(1).max(31).nullable().optional(),
    pasos: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
    persona_id: uuid.nullable().optional(),
  })
  .strict();

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora se escribe así: 08:40.');

export const entradaAprobarElAppcc = z
  .object({
    forma: z.enum(FORMAS_DEL_APPCC),
    apunta_temperaturas: z.boolean(),
    hace: z.array(z.enum(LO_QUE_HACE_EL_LOCAL)).max(LO_QUE_HACE_EL_LOCAL.length),
    abre_a: hora.nullable(),
    cierra_a: hora.nullable(),
    no_abre_los: z.array(z.number().int().min(1).max(7)).max(6),
    equipos: z.array(unEquipo).max(40),
    zonas: z.array(unaZona).max(60),
    encargados: z
      .array(z.object({ persona_id: uuid, que: z.enum(DE_QUE_SE_ENCARGA) }).strict())
      .max(160),
    /** Sin decirlo (una app de antes), se quedan como están. */
    freidoras: z
      .array(
        z
          .object({ id: uuid.nullable().optional(), nombre: z.string().trim().min(1).max(60) })
          .strict(),
      )
      .max(12)
      .optional(),
  })
  .strict();

type EntradaAprobarElAppcc = z.infer<typeof entradaAprobarElAppcc>;

/** La lista como la entiende la base: `{"a","b"}`, con sus comillas escapadas. */
const comoTextos = (valores: readonly (string | number)[]) =>
  `{${valores.map((v) => `"${String(v).replace(/[\\"]/g, '\\$&')}"`).join(',')}}`;

const mismos = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/**
 * Aprobar el plan: la primera vez o al cambiarlo.
 *
 * **Lo de antes no se toca**: cambiar el límite de una nevera o cada cuánto se limpia una zona cierra esa fila
 * y abre otra, y los días pasados se siguen leyendo con lo que había entonces. El nombre, el producto con que
 * se limpia o de quién es sí se cambian en su sitio: no dicen nada de si se hizo.
 */
export const aprobarElAppcc = comando<EntradaAprobarElAppcc, { readonly version: number }>({
  nombre: 'aprobar_el_appcc',
  entrada: entradaAprobarElAppcc,
  exige: 'accion.configurar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    if (!(await hayAppcc(contexto))) {
      throw new FalloDeAplicacion('fallo_nuestro', {
        porque: 'El APPCC todavía no está listo en este local. Prueba dentro de un rato.',
      });
    }

    for (const e of entrada.equipos) {
      if (pideMotivo(e.guarda, e.limite) && (e.motivo ?? '').length < 3) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['equipos'],
          porque: `El límite de «${e.nombre}» es más alto que el de la ley: escribe por qué.`,
        });
      }
    }
    for (const z of entrada.zonas) {
      const bien =
        (z.cada === 'semana') === (typeof z.dia_de_la_semana === 'number') &&
        (z.cada === 'mes') === (typeof z.dia_del_mes === 'number');
      if (!bien) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['zonas'],
          porque: `Falta decir qué día se limpia «${z.nombre}».`,
        });
      }
    }

    // Solo gente que puede apuntar en este local: ni de otra empresa, ni quien ya no está.
    const nombradas = [
      ...new Set([
        ...entrada.encargados.map((e) => e.persona_id),
        ...entrada.zonas.flatMap((z) => (typeof z.persona_id === 'string' ? [z.persona_id] : [])),
      ]),
    ];
    if (nombradas.length > 0) {
      const pueden = new Set(
        (await quienesPuedenRecibirConPermiso(contexto, localId, 'accion.apuntar_appcc')).map(
          (q) => q.personaId,
        ),
      );
      if (nombradas.some((id) => !pueden.has(id))) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'Una de las personas elegidas no trabaja en este local.',
        });
      }
    }

    const conCocina = await hayCocina(contexto);

    // De uno en uno: dos personas aprobando a la vez no mezclan sus planes.
    await contexto.sql`select pg_advisory_xact_lock(hashtext(${`appcc:${localId}`}))`;

    const local = await contexto.sql<{ zona_horaria: string; corte: string }[]>`
      select zona_horaria, to_char(hora_de_corte, 'HH24:MI') as corte
        from estook.local where id = ${localId}::uuid
    `;
    const antes = await elPlanDe(contexto, localId);
    const { dia: hoy } = cuandoSeHizo(contexto, {
      zonaHoraria: local[0]?.zona_horaria ?? 'Europe/Madrid',
      corte: local[0]?.corte ?? '05:00',
    } as ElPlan);
    const version = (antes?.version ?? 0) + 1;
    const apunta = entrada.forma === 'completo' || entrada.apunta_temperaturas;
    const ahora = contexto.ahora.toISOString();

    await contexto.sql`
      insert into estook.appcc_plan (
        local_id, forma, apunta_temperaturas, hace, abre_a, cierra_a, no_abre_los, empezo_el, version,
        aprobado_por, aprobado_en
      ) values (
        ${localId}::uuid, ${entrada.forma}, ${apunta}, ${comoTextos(entrada.hace)}::text::text[],
        ${entrada.abre_a}::time, ${entrada.cierra_a}::time,
        ${comoTextos(entrada.no_abre_los)}::text::smallint[], ${hoy}::date, ${version},
        ${contexto.personaId}::uuid, ${ahora}::timestamptz
      )
      on conflict (local_id) do update set
        forma = excluded.forma, apunta_temperaturas = excluded.apunta_temperaturas,
        hace = excluded.hace, abre_a = excluded.abre_a, cierra_a = excluded.cierra_a,
        no_abre_los = excluded.no_abre_los, version = excluded.version,
        aprobado_por = excluded.aprobado_por, aprobado_en = excluded.aprobado_en
    `;

    // Lo que hoy ya se apuntó con lo de antes se queda con lo de antes: lo nuevo empieza mañana.
    const yaHoy = new Set(
      (
        await contexto.sql<{ id: string }[]>`
          select coalesce(equipo_id::text, zona_id::text, to_jsonb(r) ->> 'freidora_id') as id
            from estook.appcc_registro r
           where local_id = ${localId}::uuid and dia = ${hoy}::date
             and que in ('temperatura', 'limpieza', 'aceite')
        `
      ).map((f) => f.id),
    );
    const cambiaEl = (id: string): FechaOperativa => (yaHoy.has(id) ? masDias(hoy, 1) : hoy);

    const equiposVivos = (antes?.equipos ?? []).filter((e) => e.hasta === null);
    for (const e of equiposVivos.filter((x) => !entrada.equipos.some((y) => y.id === x.id))) {
      await contexto.sql`
        update estook.appcc_equipo set hasta = ${cambiaEl(e.id)}::date
         where id = ${e.id}::uuid and local_id = ${localId}::uuid
      `;
    }
    for (const [orden, e] of entrada.equipos.entries()) {
      const era = equiposVivos.find((x) => x.id === e.id);
      const limite = dosGrados(e.limite);
      const motivo = pideMotivo(e.guarda, limite) ? (e.motivo ?? null) : null;
      let desde = hoy;
      if (era !== undefined) {
        if (era.limite === limite && mismos(era.guarda, e.guarda)) {
          await contexto.sql`
            update estook.appcc_equipo
               set nombre = ${e.nombre}, sitio = ${e.sitio}, orden = ${orden}, motivo = ${motivo}
             where id = ${era.id}::uuid and local_id = ${localId}::uuid
          `;
          continue;
        }
        desde = cambiaEl(era.id);
        await contexto.sql`
          update estook.appcc_equipo set hasta = ${desde}::date
           where id = ${era.id}::uuid and local_id = ${localId}::uuid
        `;
      }
      await contexto.sql`
        insert into estook.appcc_equipo (local_id, nombre, sitio, guarda, limite, motivo, orden, desde)
        values (${localId}::uuid, ${e.nombre}, ${e.sitio}, ${comoTextos(e.guarda)}::text::text[],
                ${limite}::numeric, ${motivo}, ${orden}, ${desde}::date)
      `;
    }

    const zonasVivas = (antes?.zonas ?? []).filter((z) => z.hasta === null);
    for (const z of zonasVivas.filter((x) => !entrada.zonas.some((y) => y.id === x.id))) {
      await contexto.sql`
        update estook.appcc_zona set hasta = ${cambiaEl(z.id)}::date
         where id = ${z.id}::uuid and local_id = ${localId}::uuid
      `;
    }
    for (const [orden, z] of entrada.zonas.entries()) {
      const era = zonasVivas.find((x) => x.id === z.id);
      const semana = z.dia_de_la_semana ?? null;
      const mes = z.dia_del_mes ?? null;
      const pasos = comoTextos(z.pasos ?? []);
      let desde = hoy;
      if (era !== undefined) {
        if (era.cada === z.cada && era.diaDeLaSemana === semana && era.diaDelMes === mes) {
          await contexto.sql`
            update estook.appcc_zona
               set nombre = ${z.nombre}, con_que = ${z.con_que ?? null}, orden = ${orden},
                   pasos = ${pasos}::text::text[], persona_id = ${z.persona_id ?? null}::uuid
             where id = ${era.id}::uuid and local_id = ${localId}::uuid
          `;
          continue;
        }
        desde = cambiaEl(era.id);
        await contexto.sql`
          update estook.appcc_zona set hasta = ${desde}::date
           where id = ${era.id}::uuid and local_id = ${localId}::uuid
        `;
      }
      await contexto.sql`
        insert into estook.appcc_zona (
          local_id, nombre, con_que, cada, dia_de_la_semana, dia_del_mes, pasos, persona_id, orden, desde
        ) values (
          ${localId}::uuid, ${z.nombre}, ${z.con_que ?? null}, ${z.cada}, ${semana}, ${mes},
          ${pasos}::text::text[], ${z.persona_id ?? null}::uuid, ${orden}, ${desde}::date
        )
      `;
    }

    if (conCocina && entrada.freidoras !== undefined) {
      // Una freidora no tiene límite que cambiar: se pone, se le cambia el nombre o se quita.
      const vivas = (antes?.freidoras ?? []).filter((f) => f.hasta === null);
      for (const f of vivas.filter((x) => !entrada.freidoras?.some((y) => y.id === x.id))) {
        await contexto.sql`
          update estook.appcc_freidora set hasta = ${cambiaEl(f.id)}::date
           where id = ${f.id}::uuid and local_id = ${localId}::uuid
        `;
      }
      for (const [orden, f] of entrada.freidoras.entries()) {
        const era = vivas.find((x) => x.id === f.id);
        if (era === undefined) {
          await contexto.sql`
            insert into estook.appcc_freidora (local_id, nombre, orden, desde)
            values (${localId}::uuid, ${f.nombre}, ${orden}, ${hoy}::date)
          `;
        } else {
          await contexto.sql`
            update estook.appcc_freidora set nombre = ${f.nombre}, orden = ${orden}
             where id = ${era.id}::uuid and local_id = ${localId}::uuid
          `;
        }
      }
    }

    await contexto.sql`delete from estook.appcc_encargado where local_id = ${localId}::uuid`;
    for (const e of entrada.encargados) {
      // «La cocina» es de la 0201.
      if (e.que === 'cocina' && !conCocina) continue;
      await contexto.sql`
        insert into estook.appcc_encargado (local_id, persona_id, que)
        values (${localId}::uuid, ${e.persona_id}::uuid, ${e.que}) on conflict do nothing
      `;
    }

    const queda = await elPlanDe(contexto, localId);
    const contenido = {
      forma: entrada.forma,
      apuntaTemperaturas: apunta,
      hace: entrada.hace,
      abreA: entrada.abre_a,
      cierraA: entrada.cierra_a,
      noAbreLos: entrada.no_abre_los,
      equipos: (queda?.equipos ?? []).filter((e) => e.hasta === null),
      zonas: (queda?.zonas ?? []).filter((z) => z.hasta === null),
      encargados: queda?.encargados ?? [],
      freidoras: (queda?.freidoras ?? []).filter((f) => f.hasta === null),
      // Los peligros, con los platos de hoy: así se sabe después qué ha cambiado en la carta (0239).
      ...(queda === null ? {} : await losPeligrosDeHoy(contexto, localId, queda)),
    };
    await contexto.sql`
      insert into estook.appcc_plan_aprobado (local_id, version, contenido, aprobado_por, aprobado_en)
      values (${localId}::uuid, ${version}, ${JSON.stringify(contenido)}::text::jsonb,
              ${contexto.personaId}::uuid, ${ahora}::timestamptz)
    `;
    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, ${antes === null ? 'crear' : 'cambiar'}, 'appcc_plan', ${localId},
        ${localId}::uuid, ${antes === null ? null : JSON.stringify({ version: antes.version, forma: antes.forma })}::text::jsonb,
        ${JSON.stringify({ version, forma: entrada.forma, equipos: entrada.equipos.length, zonas: entrada.zonas.length })}::text::jsonb,
        null
      )
    `;
    return { version };
  },
});

/** Los peligros del plan que se aprueba, con lo que ya se dijo que un plato no lleva. */
async function losPeligrosDeHoy(contexto: Contexto, localId: string, plan: ElPlan) {
  if (!(await haySanidad(contexto))) return {};
  const antes = await loAprobado(contexto, localId);
  const sabe = await loQueSabe(contexto, localId, plan, antes?.noLlevan ?? []);
  return { peligros: losPeligros(sabe), noLlevan: sabe.noLlevan };
}

// ── Apuntar ──────────────────────────────────────────────────────────────────

const loQueSeApunta = z.discriminatedUnion('que', [
  z
    .object({
      que: z.literal('temperatura'),
      equipo_id: uuid,
      /** El número. Sin él, `bien` dice si estaba en su temperatura. */
      grados: grados.nullable().optional(),
      bien: z.boolean().optional(),
      problema_id: uuid.optional(),
    })
    .strict(),
  z
    .object({
      que: z.literal('vistazo'),
      bien: z.boolean(),
      titulo: z.string().trim().min(1).max(120).optional(),
      problema_id: uuid.optional(),
    })
    .strict(),
  z.object({ que: z.literal('limpieza'), zona_id: uuid }).strict(),
  z
    .object({
      que: z.literal('problema'),
      titulo: z.string().trim().min(1).max(120),
      problema_id: uuid,
      zona_id: uuid.optional(),
    })
    .strict(),
  z.object({ que: z.literal('no_se_abre') }).strict(),
  z
    .object({
      que: z.literal('aceite'),
      freidora_id: uuid,
      aceite: z.enum(QUE_SE_HACE_CON_EL_ACEITE),
      polares: z.number().min(0).max(100).optional(),
      problema_id: uuid.optional(),
    })
    .strict(),
]);

export const entradaApuntarEnElAppcc = z
  .object({ cosas: z.array(loQueSeApunta).min(1).max(60) })
  .strict();

type EntradaApuntarEnElAppcc = z.infer<typeof entradaApuntarEnElAppcc>;

async function apuntarRegistro(
  contexto: Contexto,
  localId: string,
  cuando: CuandoSeHizo,
  r: {
    readonly que: string;
    readonly equipoId?: string;
    readonly zonaId?: string;
    readonly albaranId?: string;
    readonly bien?: boolean;
    readonly grados?: number | null;
    readonly limite?: number | null;
    readonly nota?: string | null;
    readonly corrige?: string;
    readonly tarde?: boolean;
    readonly dia?: FechaOperativa;
  },
): Promise<string> {
  const filas = await contexto.sql<{ id: string }[]>`
    insert into estook.appcc_registro (
      local_id, dia, que, equipo_id, zona_id, albaran_id, bien, grados, limite, nota, corrige, tarde,
      persona_id, hecho_en
    ) values (
      ${localId}::uuid, ${r.dia ?? cuando.dia}::date, ${r.que}, ${r.equipoId ?? null}::uuid,
      ${r.zonaId ?? null}::uuid, ${r.albaranId ?? null}::uuid, ${r.bien ?? true},
      ${r.grados ?? null}::numeric, ${r.limite ?? null}::numeric, ${r.nota ?? null},
      ${r.corrige ?? null}::uuid, ${r.tarde ?? false}, ${contexto.personaId}::uuid,
      ${cuando.hechoEn.toISOString()}::timestamptz
    )
    returning id::text as id
  `;
  const id = filas[0]?.id;
  if (id === undefined) throw new FalloDeAplicacion('sin_permiso');
  return id;
}

/** Si ese día ya está apuntado: dos personas pulsan «Hecho» a la vez, y queda la primera. */
async function yaEsta(
  contexto: Contexto,
  localId: string,
  dia: FechaOperativa,
  que: 'vistazo' | 'limpieza',
  zonaId: string | null,
): Promise<boolean> {
  const filas = await contexto.sql<{ esta: boolean }[]>`
    select exists (
      select 1 from estook.appcc_registro r
       where r.local_id = ${localId}::uuid and r.dia = ${dia}::date and r.que = ${que}
         and r.zona_id is not distinct from ${zonaId}::uuid
         and not exists (select 1 from estook.appcc_registro c where c.corrige = r.id)
    ) as esta
  `;
  return filas[0]?.esta === true;
}

export interface SalidaApuntarEnElAppcc {
  readonly dia: string;
  readonly problemas: readonly string[];
}

export const apuntarEnElAppcc = comando<EntradaApuntarEnElAppcc, SalidaApuntarEnElAppcc>({
  nombre: 'apuntar_en_el_appcc',
  entrada: entradaApuntarEnElAppcc,
  exige: 'accion.apuntar_appcc',
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    const plan = await elPlanOFallo(contexto, localId);
    const cuando = cuandoSeHizo(contexto, plan);
    const deTarde = esTardeParaAbrir(cuando.minuto, plan.abreA, plan.corte);
    const problemas: string[] = [];
    const donde = { organizacionId, localId };

    for (const cosa of entrada.cosas) {
      if (cosa.que === 'temperatura') {
        const equipo = plan.equipos.find((e) => e.id === cosa.equipo_id);
        if (equipo === undefined) {
          throw new FalloDeAplicacion('no_existe', { porque: 'Ese equipo no es de este local.' });
        }
        const medidos = typeof cosa.grados === 'number' ? dosGrados(cosa.grados) : null;
        if (medidos === null && cosa.bien === undefined) {
          throw new FalloDeAplicacion('faltan_datos', {
            campos: ['grados'],
            porque: `Falta la temperatura de «${equipo.nombre}».`,
          });
        }
        // Con número manda el número: nadie puede apuntar 9 °C y decir que está bien.
        const bien = medidos === null ? cosa.bien === true : estaBien(medidos, equipo.limite);
        const registroId = await apuntarRegistro(contexto, localId, cuando, {
          que: 'temperatura',
          equipoId: equipo.id,
          bien,
          grados: medidos,
          limite: equipo.limite,
          tarde: deTarde,
        });
        if (!bien) {
          problemas.push(
            await abrirProblema(contexto, donde, cuando, {
              id: cosa.problema_id ?? crypto.randomUUID(),
              deQue: 'equipo',
              titulo:
                medidos === null
                  ? `${equipo.nombre}, fuera de su temperatura`
                  : `${equipo.nombre} a ${enGrados(medidos)}`,
              registroId,
              equipoId: equipo.id,
              grados: medidos,
              limite: equipo.limite,
            }),
          );
        }
      } else if (cosa.que === 'vistazo') {
        if (await yaEsta(contexto, localId, cuando.dia, 'vistazo', null)) {
          // Ya se miró, y ahora hay algo: el problema se apunta igual.
          if (cosa.bien) continue;
        }
        const registroId = await apuntarRegistro(contexto, localId, cuando, {
          que: 'vistazo',
          bien: cosa.bien,
          tarde: deTarde,
        });
        if (!cosa.bien) {
          problemas.push(
            await abrirProblema(contexto, donde, cuando, {
              id: cosa.problema_id ?? crypto.randomUUID(),
              deQue: 'limpieza',
              titulo: cosa.titulo ?? 'La cocina no está bien',
              registroId,
            }),
          );
        }
      } else if (cosa.que === 'limpieza') {
        const zona = plan.zonas.find((x) => x.id === cosa.zona_id);
        if (zona === undefined) {
          throw new FalloDeAplicacion('no_existe', { porque: 'Esa zona no es de este local.' });
        }
        if (await yaEsta(contexto, localId, cuando.dia, 'limpieza', zona.id)) continue;
        await apuntarRegistro(contexto, localId, cuando, { que: 'limpieza', zonaId: zona.id });
      } else if (cosa.que === 'problema') {
        problemas.push(
          await abrirProblema(contexto, donde, cuando, {
            id: cosa.problema_id,
            deQue: cosa.zona_id === undefined ? 'otro' : 'limpieza',
            titulo: cosa.titulo,
            zonaId: cosa.zona_id ?? null,
          }),
        );
      } else if (cosa.que === 'aceite') {
        const freidora = plan.freidoras.find((f) => f.id === cosa.freidora_id);
        if (freidora === undefined) {
          throw new FalloDeAplicacion('no_existe', { porque: 'Esa freidora no es de este local.' });
        }
        if ((cosa.aceite === 'medido') !== (cosa.polares !== undefined)) {
          throw new FalloDeAplicacion('faltan_datos', {
            campos: ['polares'],
            porque: 'Falta lo que marca la tira.',
          });
        }
        const polares = cosa.polares === undefined ? null : dosGrados(cosa.polares);
        const bien = polares === null || elAceiteEstaBien(polares);
        const filas = await contexto.sql<{ id: string }[]>`
          insert into estook.appcc_registro (
            local_id, dia, que, freidora_id, aceite, polares, bien, persona_id, hecho_en
          ) values (
            ${localId}::uuid, ${cuando.dia}::date, 'aceite', ${freidora.id}::uuid, ${cosa.aceite},
            ${polares}::numeric, ${bien}, ${contexto.personaId}::uuid,
            ${cuando.hechoEn.toISOString()}::timestamptz
          )
          returning id::text as id
        `;
        if (cosa.aceite === 'cambiado') {
          // Con aceite nuevo, el problema del viejo queda resuelto solo.
          const abiertos = await contexto.sql<{ id: string }[]>`
            select p.id::text as id
              from estook.appcc_problema p join estook.appcc_registro r on r.id = p.registro_id
             where p.local_id = ${localId}::uuid and p.de_que = 'aceite'
               and r.freidora_id = ${freidora.id}::uuid
               and not exists (select 1 from estook.appcc_paso s
                                where s.problema_id = p.id and s.que = 'resuelto')
          `;
          for (const p of abiertos) {
            await anadirPaso(contexto, localId, p.id, cuando.hechoEn, {
              que: 'resuelto',
              texto: 'Aceite cambiado',
            });
          }
        }
        if (!bien) {
          problemas.push(
            await abrirProblema(contexto, donde, cuando, {
              id: cosa.problema_id ?? crypto.randomUUID(),
              deQue: 'aceite',
              titulo: elProblemaDelAceite(freidora.nombre, polares),
              registroId: filas[0]?.id ?? null,
            }),
          );
        }
      } else {
        if (!(await loQuePuedeEnElAppcc(contexto, localId)).lleva) {
          throw new FalloDeAplicacion('sin_permiso', {
            porque: 'Que hoy no se abre lo dice quien lleva el APPCC.',
          });
        }
        await apuntarRegistro(contexto, localId, cuando, { que: 'no_se_abre' });
      }
    }
    return { dia: cuando.dia, problemas };
  },
});

// ── Corregir: se apunta otro, y los dos se ven ───────────────────────────────

export const entradaCorregirEnElAppcc = z
  .object({
    registro_id: uuid,
    grados: grados.nullable().optional(),
    bien: z.boolean().optional(),
    motivo: texto,
    problema_id: uuid.optional(),
  })
  .strict();

type EntradaCorregirEnElAppcc = z.infer<typeof entradaCorregirEnElAppcc>;

export const corregirEnElAppcc = comando<EntradaCorregirEnElAppcc, { readonly registroId: string }>(
  {
    nombre: 'corregir_en_el_appcc',
    entrada: entradaCorregirEnElAppcc,
    exige: 'accion.apuntar_appcc',

    async ejecutar(contexto, entrada) {
      const localId = elLocalDeLaSesion(contexto);
      const organizacionId = laOrganizacionDeLaSesion(contexto);
      await soloQuienApunta(contexto, localId);
      const plan = await elPlanOFallo(contexto, localId);
      const cuando = cuandoSeHizo(contexto, plan);
      const filas = await contexto.sql<
        {
          dia: FechaOperativa;
          que: string;
          equipo_id: string | null;
          zona_id: string | null;
          albaran_id: string | null;
          limite: string | null;
          tarde: boolean;
          persona_id: string | null;
          corregido: boolean;
          problema_id: string | null;
        }[]
      >`
        select r.dia::text as dia, r.que, r.equipo_id::text as equipo_id, r.zona_id::text as zona_id,
               r.albaran_id::text as albaran_id, r.limite::text as limite, r.tarde,
               r.persona_id::text as persona_id,
               exists (select 1 from estook.appcc_registro c where c.corrige = r.id) as corregido,
               (select p.id::text from estook.appcc_problema p
                 where p.registro_id = r.id
                   and not exists (select 1 from estook.appcc_paso s
                                    where s.problema_id = p.id and s.que = 'resuelto')
                 limit 1) as problema_id
          from estook.appcc_registro r
         where r.id = ${entrada.registro_id}::uuid and r.local_id = ${localId}::uuid
      `;
      const era = filas[0];
      if (era === undefined) throw new FalloDeAplicacion('no_existe');
      if (era.que !== 'temperatura' && era.que !== 'genero') {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Solo se corrige una temperatura apuntada mal.',
        });
      }
      if (era.corregido) {
        throw new FalloDeAplicacion('ya_hecho', {
          porque: 'Eso ya está corregido. Corrige el último.',
        });
      }
      const { lleva } = await loQuePuedeEnElAppcc(contexto, localId);
      if (!lleva && (era.persona_id !== contexto.personaId || era.dia !== cuando.dia)) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque: 'Cada uno corrige lo suyo del día. Lo demás, quien lleva el APPCC.',
        });
      }
      const limite = era.limite === null ? null : Number(era.limite);
      const medidos = typeof entrada.grados === 'number' ? dosGrados(entrada.grados) : null;
      const bien =
        medidos !== null && limite !== null ? estaBien(medidos, limite) : entrada.bien !== false;
      const registroId = await apuntarRegistro(contexto, localId, cuando, {
        que: era.que,
        ...(era.equipo_id === null ? {} : { equipoId: era.equipo_id }),
        ...(era.albaran_id === null ? {} : { albaranId: era.albaran_id }),
        bien,
        grados: medidos,
        limite,
        nota: entrada.motivo,
        corrige: entrada.registro_id,
        tarde: era.tarde,
        dia: era.dia,
      });
      if (bien && era.problema_id !== null) {
        await anadirPaso(contexto, localId, era.problema_id, cuando.hechoEn, {
          que: 'resuelto',
          texto: `Estaba apuntado mal: ${entrada.motivo}`,
          grados: medidos,
        });
      }
      if (!bien && era.problema_id === null) {
        const equipo = plan.equipos.find((e) => e.id === era.equipo_id);
        const que = equipo?.nombre ?? 'El género';
        await abrirProblema(contexto, { organizacionId, localId }, cuando, {
          id: entrada.problema_id ?? crypto.randomUUID(),
          deQue: era.que === 'genero' ? 'genero' : 'equipo',
          titulo:
            medidos === null ? `${que}, fuera de su temperatura` : `${que} a ${enGrados(medidos)}`,
          registroId,
          equipoId: era.equipo_id,
          albaranId: era.albaran_id,
          grados: medidos,
          limite,
        });
      }
      return { registroId };
    },
  },
);

// ── Algo va mal: qué ha pasado, qué se hace y volver a medir ─────────────────

async function elProblemaAbierto(
  contexto: Contexto,
  localId: string,
  problemaId: string,
): Promise<{ readonly titulo: string; readonly deQue: string; readonly limite: number | null }> {
  // Bloqueado contra otro que lo resuelva a la vez.
  await contexto.sql`select pg_advisory_xact_lock(hashtext(${`appcc-problema:${problemaId}`}))`;
  const filas = await contexto.sql<
    { titulo: string; de_que: string; limite: string | null; resuelto: boolean }[]
  >`
    select p.titulo, p.de_que, p.limite::text as limite,
           exists (select 1 from estook.appcc_paso s
                    where s.problema_id = p.id and s.que = 'resuelto') as resuelto
      from estook.appcc_problema p
     where p.id = ${problemaId}::uuid and p.local_id = ${localId}::uuid
  `;
  const problema = filas[0];
  if (problema === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese problema no es de este local.' });
  }
  if (problema.resuelto) {
    throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese problema ya está resuelto.' });
  }
  return {
    titulo: problema.titulo,
    deQue: problema.de_que,
    limite: problema.limite === null ? null : Number(problema.limite),
  };
}

export const entradaLoQueSeHizo = z
  .object({
    problema_id: uuid,
    causa: z.string().trim().min(1).max(120).optional(),
    nota: texto.optional(),
    comida: z.enum(QUE_SE_HACE_CON_LA_COMIDA).optional(),
    tirar: z
      .array(
        z.object({ producto_id: uuid, cuanto: z.number().positive().max(10_000_000) }).strict(),
      )
      .max(60)
      .optional(),
  })
  .strict();

type EntradaLoQueSeHizo = z.infer<typeof entradaLoQueSeHizo>;

/**
 * Lo que se tira baja del Almacén como merma. **Si ya no quedaba tanto, se tira lo que hay**: esto puede
 * llegar horas después, de un móvil sin internet, y perder el problema entero por eso sería peor.
 */
async function tirar(
  contexto: Contexto,
  localId: string,
  cosas: NonNullable<EntradaLoQueSeHizo['tirar']>,
  titulo: string,
): Promise<{ readonly nombres: readonly string[]; readonly centimos: number | null }> {
  const nombres: string[] = [];
  let centimos: number | null = 0;
  const juntas = new Map<string, number>();
  for (const c of cosas) juntas.set(c.producto_id, (juntas.get(c.producto_id) ?? 0) + c.cuanto);
  for (const [productoId, cuanto] of [...juntas].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const producto = await elProductoBloqueado(contexto, productoId);
    if (producto.localId !== localId) throw new FalloDeAplicacion('no_existe');
    nombres.push(producto.nombre);
    const hay = await loQueHay(contexto, producto.id);
    const seTira = Math.min(cuanto, Math.max(0, hay.cantidad));
    if (seTira <= 0) continue;
    const { valor, conPrecios } = await apuntarUnaMerma(contexto, producto, {
      cuanto: seTira,
      motivo: 'mal_estado',
      detalle: `APPCC: ${titulo}`,
      costeMilesimas: hay.coste,
      origen: 'a_mano',
    });
    if (!conPrecios) centimos = null;
    else if (centimos !== null) centimos += valor;
  }
  return { nombres, centimos };
}

export const loQueSeHizoEnElAppcc = comando<
  EntradaLoQueSeHizo,
  { readonly problemaId: string; readonly centimos: number | null }
>({
  nombre: 'lo_que_se_hizo_en_el_appcc',
  entrada: entradaLoQueSeHizo,
  exige: 'accion.apuntar_appcc',
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    const plan = await elPlanOFallo(contexto, localId);
    const { hechoEn } = cuandoSeHizo(contexto, plan);
    const problema = await elProblemaAbierto(contexto, localId, entrada.problema_id);
    if (entrada.causa !== undefined || entrada.nota !== undefined) {
      await anadirPaso(contexto, localId, entrada.problema_id, hechoEn, {
        que: 'causa',
        texto: [entrada.causa, entrada.nota].filter((t) => t !== undefined).join(' · '),
      });
    }
    let centimos: number | null = null;
    if (entrada.comida !== undefined) {
      const cosas = entrada.comida === 'tirar' ? (entrada.tirar ?? []) : [];
      const tirado =
        cosas.length > 0 ? await tirar(contexto, localId, cosas, problema.titulo) : null;
      centimos = tirado?.centimos ?? null;
      await anadirPaso(contexto, localId, entrada.problema_id, hechoEn, {
        que: 'comida',
        texto:
          tirado === null
            ? NOMBRE_DE_LO_QUE_SE_HACE[entrada.comida]
            : `A la basura: ${enumerar(tirado.nombres)}`,
        medirEn:
          problema.deQue === 'equipo'
            ? new Date(hechoEn.getTime() + MINUTOS_PARA_VOLVER_A_MEDIR * 60_000)
            : null,
        datos: { comida: entrada.comida, ...(cosas.length > 0 ? { tirado: cosas } : {}) },
      });
    }
    return { problemaId: entrada.problema_id, centimos };
  },
});

export const entradaMedirDeNuevo = z
  .object({ problema_id: uuid, grados: grados.nullable().optional(), bien: z.boolean().optional() })
  .strict();

type EntradaMedirDeNuevo = z.infer<typeof entradaMedirDeNuevo>;

/** Volver a medir. **Si está en su temperatura, el problema queda resuelto solo**; si no, sigue abierto. */
export const medirDeNuevo = comando<EntradaMedirDeNuevo, { readonly resuelto: boolean }>({
  nombre: 'medir_de_nuevo',
  entrada: entradaMedirDeNuevo,
  exige: 'accion.apuntar_appcc',
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    const plan = await elPlanOFallo(contexto, localId);
    const { hechoEn } = cuandoSeHizo(contexto, plan);
    const problema = await elProblemaAbierto(contexto, localId, entrada.problema_id);
    if (problema.deQue !== 'equipo') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Eso no se mide: se da por resuelto.',
      });
    }
    const medidos = typeof entrada.grados === 'number' ? dosGrados(entrada.grados) : null;
    if (medidos === null && entrada.bien === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['grados'],
        porque: 'Falta la temperatura.',
      });
    }
    const bien =
      medidos !== null && problema.limite !== null
        ? estaBien(medidos, problema.limite)
        : entrada.bien === true;
    await anadirPaso(contexto, localId, entrada.problema_id, hechoEn, {
      que: 'medida',
      texto:
        medidos === null
          ? bien
            ? 'En su temperatura'
            : 'Sigue fuera de su temperatura'
          : `${enGrados(medidos)}, ${bien ? 'en su temperatura' : 'sigue fuera'}`,
      grados: medidos,
      medirEn: bien ? null : new Date(hechoEn.getTime() + MINUTOS_PARA_VOLVER_A_MEDIR * 60_000),
    });
    if (bien) {
      await anadirPaso(contexto, localId, entrada.problema_id, hechoEn, {
        que: 'resuelto',
        texto: 'Medida de nuevo',
        grados: medidos,
      });
    }
    return { resuelto: bien };
  },
});

export const entradaResolverElProblema = z
  .object({ problema_id: uuid, que_se_hizo: texto })
  .strict();

type EntradaResolverElProblema = z.infer<typeof entradaResolverElProblema>;

export const resolverElProblema = comando<EntradaResolverElProblema, { readonly resuelto: true }>({
  nombre: 'resolver_el_problema',
  entrada: entradaResolverElProblema,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const { hechoEn } = cuandoSeHizo(contexto, plan);
    await elProblemaAbierto(contexto, localId, entrada.problema_id);
    await anadirPaso(contexto, localId, entrada.problema_id, hechoEn, {
      que: 'resuelto',
      texto: entrada.que_se_hizo,
    });
    return { resuelto: true };
  },
});

// ── La revisión del género ───────────────────────────────────────────────────

export const entradaRevisarElGenero = z
  .object({
    albaran_id: uuid,
    como: z.enum(['todo_bien', 'sin_revisar', 'mal']),
    grados: grados.nullable().optional(),
    /** Si algo va mal. */
    causa: z.string().trim().min(1).max(120).optional(),
    hacer: z.enum(['devolver', 'devolver_todo', 'apartar', 'quedarse']).optional(),
    productos: z.array(uuid).max(100).optional(),
    motivo: texto.optional(),
    problema_id: uuid.optional(),
  })
  .strict()
  .refine((e) => e.como !== 'mal' || e.hacer !== undefined, {
    message: 'Falta decir qué se hace.',
    path: ['hacer'],
  })
  .refine((e) => e.hacer !== 'quedarse' || e.motivo !== undefined, {
    message: 'Para quedárselo hay que decir por qué.',
    path: ['motivo'],
  })
  .refine((e) => e.hacer !== 'devolver' || (e.productos ?? []).length > 0, {
    message: 'Falta decir qué se devuelve.',
    path: ['productos'],
  });

type EntradaRevisarElGenero = z.infer<typeof entradaRevisarElGenero>;

/** Hasta cuántos días después de llegar se puede revisar un pedido. */
const DIAS_PARA_REVISAR = 2;

export const revisarElGenero = comando<
  EntradaRevisarElGenero,
  { readonly registroId: string; readonly devuelto: boolean; readonly problemaId: string | null }
>({
  nombre: 'revisar_el_genero',
  entrada: entradaRevisarElGenero,
  exige: 'accion.apuntar_appcc',
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    const plan = await elPlanOFallo(contexto, localId);
    const cuando = cuandoSeHizo(contexto, plan);
    const llegada = (
      await lasLlegadas(contexto, localId, masDias(cuando.dia, -DIAS_PARA_REVISAR), cuando.dia)
    ).find((l) => l.albaranId === entrada.albaran_id);
    if (llegada === undefined || llegada.llegoEn === null) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese pedido no está entre los de estos días de este local.',
      });
    }
    await contexto.sql`select pg_advisory_xact_lock(hashtext(${`appcc-genero:${entrada.albaran_id}`}))`;
    const antes = await contexto.sql<{ esta: boolean }[]>`
      select exists (
        select 1 from estook.appcc_registro r
         where r.albaran_id = ${entrada.albaran_id}::uuid and r.que = 'genero'
      ) as esta
    `;
    if (antes[0]?.esta === true) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese pedido ya está revisado.' });
    }
    if (entrada.como === 'sin_revisar') {
      const registroId = await apuntarRegistro(contexto, localId, cuando, {
        que: 'sin_revisar',
        albaranId: entrada.albaran_id,
      });
      return { registroId, devuelto: false, problemaId: null };
    }

    const mira = loQueSeRevisa(llegada.productos);
    const limite = mira.limite?.maximo ?? null;
    const medidos = typeof entrada.grados === 'number' ? dosGrados(entrada.grados) : null;
    const caliente = medidos !== null && limite !== null && !estaBien(medidos, limite);
    const bien = entrada.como === 'todo_bien' && !caliente;
    const registroId = await apuntarRegistro(contexto, localId, cuando, {
      que: 'genero',
      albaranId: entrada.albaran_id,
      bien,
      grados: medidos,
      limite,
      nota: `${llegada.proveedor}${entrada.causa === undefined ? '' : ` · ${entrada.causa}`}`,
      // Revisado mucho después de llegar, la temperatura ya no es la de la llegada: se dice.
      tarde:
        cuando.hechoEn.getTime() - Date.parse(llegada.llegoEn) > MINUTOS_PARA_DECIR_TARDE * 60_000,
    });
    if (bien) return { registroId, devuelto: false, problemaId: null };

    const elegidos = llegada.productos.filter((p) => (entrada.productos ?? []).includes(p.id));
    const deQue =
      elegidos.length > 0
        ? enumerar(elegidos.map((p) => p.nombre))
        : `Pedido de ${llegada.proveedor}`;
    const problemaId = await abrirProblema(contexto, { organizacionId, localId }, cuando, {
      id: entrada.problema_id ?? crypto.randomUUID(),
      deQue: 'genero',
      titulo:
        medidos === null
          ? `${deQue}: ${entrada.causa ?? 'llega mal'}`
          : `${deQue} a ${enGrados(medidos)}`,
      registroId,
      albaranId: entrada.albaran_id,
      grados: medidos,
      limite,
    });
    const paso = async (
      que: 'comida' | 'resuelto',
      dice: string,
      datos?: Record<string, unknown>,
    ) =>
      anadirPaso(contexto, localId, problemaId, cuando.hechoEn, {
        que,
        texto: dice,
        datos: datos ?? null,
      });

    let devuelto = false;
    if (entrada.hacer === 'devolver' || entrada.hacer === 'devolver_todo') {
      const lineas = await contexto.sql<
        { producto_id: string; proveedor_id: string; cantidad: string; importe: string | null }[]
      >`
        select la.producto_id::text as producto_id, a.proveedor_id::text as proveedor_id,
               sum(la.cantidad)::text as cantidad, sum(la.importe_centimos)::text as importe
          from estook.linea_de_albaran la
          join estook.albaran a on a.id = la.albaran_id
         where a.id = ${entrada.albaran_id}::uuid and a.local_id = ${localId}::uuid and la.cantidad > 0
         group by la.producto_id, a.proveedor_id
      `;
      const suyas = lineas.filter(
        (l) =>
          entrada.hacer === 'devolver_todo' || (entrada.productos ?? []).includes(l.producto_id),
      );
      const proveedorId = suyas[0]?.proveedor_id;
      if (proveedorId !== undefined && (await puedeDevolver(contexto, localId))) {
        const { albaranId } = await devolverAlProveedor.ejecutar(contexto, {
          proveedor_id: proveedorId,
          motivo: `APPCC: ${medidos === null ? (entrada.causa ?? 'llega mal') : `llega a ${enGrados(medidos)}`}`,
          lineas: suyas.map((l) => ({
            producto_id: l.producto_id,
            cantidad: Number(l.cantidad),
            importe_centimos: l.importe === null ? null : Number(l.importe),
          })),
        });
        devuelto = true;
        await paso('comida', `Devuelto a ${llegada.proveedor}`, { devolucion: albaranId });
        await paso('resuelto', 'Devuelto al proveedor');
      } else {
        await paso('comida', 'Apartado para devolverlo');
      }
    } else if (entrada.hacer === 'quedarse') {
      await paso('comida', `Se queda: ${entrada.motivo ?? ''}`);
      await paso('resuelto', 'Se queda, con su motivo');
    } else {
      await paso('comida', 'Apartado');
    }
    return { registroId, devuelto, problemaId };
  },
});

// ── Cerrar el día ────────────────────────────────────────────────────────────

export const entradaCerrarElAppcc = z
  .object({
    problemas: z.array(z.object({ problema_id: uuid, motivo: texto }).strict()).max(60),
  })
  .strict();

type EntradaCerrarElAppcc = z.infer<typeof entradaCerrarElAppcc>;

/**
 * Cerrar el APPCC del día. **El día se cierra siempre; el problema, no**: sigue abierto con su motivo y sale el
 * primero mañana. Lo que no se hizo queda «No registrado», y no se rellena después.
 */
export const cerrarElAppcc = comando<EntradaCerrarElAppcc, { readonly dia: string }>({
  nombre: 'cerrar_el_appcc',
  entrada: entradaCerrarElAppcc,
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const cuando = cuandoSeHizo(contexto, plan);
    const abiertos = await contexto.sql<{ id: string; titulo: string }[]>`
      select p.id::text as id, p.titulo from estook.appcc_problema p
       where p.local_id = ${localId}::uuid
         and not exists (select 1 from estook.appcc_paso s
                          where s.problema_id = p.id and s.que = 'resuelto')
    `;
    for (const abierto of abiertos) {
      const suyo = entrada.problemas.find((p) => p.problema_id === abierto.id);
      if (suyo === undefined) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['problemas'],
          porque: `Falta decir por qué se queda para mañana: ${abierto.titulo}.`,
        });
      }
      await anadirPaso(contexto, localId, abierto.id, cuando.hechoEn, {
        que: 'para_manana',
        texto: suyo.motivo,
      });
    }
    await apuntarRegistro(contexto, localId, cuando, { que: 'cierre' });
    return { dia: cuando.dia };
  },
});

// ── La foto ──────────────────────────────────────────────────────────────────

export const entradaPonerFotoDelAppcc = z
  .object({
    registro_id: uuid.optional(),
    problema_id: uuid.optional(),
    tipo: z.string().refine((t) => t in TIPOS_DE_FOTO, {
      message: 'Solo se admiten fotos en WebP o JPG.',
    }),
    foto: z
      .string()
      .min(1)
      .max(Math.ceil((TOPE_DE_LA_FOTO * 4) / 3) + 1024),
  })
  .strict()
  .refine((e) => (e.registro_id === undefined) !== (e.problema_id === undefined), {
    message: 'La foto es de un problema o de una revisión.',
  });

type EntradaPonerFotoDelAppcc = z.infer<typeof entradaPonerFotoDelAppcc>;

export const ponerFotoDelAppcc = comando<EntradaPonerFotoDelAppcc, { readonly puesta: true }>({
  nombre: 'poner_foto_del_appcc',
  entrada: entradaPonerFotoDelAppcc,
  exige: 'accion.apuntar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    const almacen = contexto.almacen;
    if (almacen === null) {
      throw new FalloDeAplicacion('fallo_nuestro', {
        porque: 'Todavía no hay dónde guardar las fotos. Lo demás está apuntado igual.',
      });
    }
    const suyo = entrada.registro_id ?? entrada.problema_id ?? '';
    const existe = await contexto.sql<{ hay: boolean }[]>`
      select exists (select 1 from estook.appcc_registro
                      where id = ${suyo}::uuid and local_id = ${localId}::uuid)
          or exists (select 1 from estook.appcc_problema
                      where id = ${suyo}::uuid and local_id = ${localId}::uuid) as hay
    `;
    if (existe[0]?.hay !== true) throw new FalloDeAplicacion('no_existe');

    const foto = decodificar(entrada.foto, 'foto');
    if (foto.byteLength > TOPE_DE_LA_FOTO || !esDeVerdadDeEseTipo(foto, entrada.tipo)) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['foto'],
        porque: 'Esa foto no se puede guardar. Prueba a hacerla otra vez.',
      });
    }
    const clave = claveDeLaFotoDelAppcc(
      localId,
      suyo,
      TIPOS_DE_FOTO[entrada.tipo] ?? 'jpg',
      contexto.ahora,
    );
    await almacen.guardar(clave, foto, entrada.tipo);
    try {
      await contexto.sql`
        insert into estook.appcc_foto (clave, local_id, registro_id, problema_id, persona_id)
        values (${clave}, ${localId}::uuid, ${entrada.registro_id ?? null}::uuid,
                ${entrada.problema_id ?? null}::uuid, ${contexto.personaId}::uuid)
      `;
    } catch (fallo) {
      await almacen.borrar(clave);
      throw fallo;
    }
    return { puesta: true };
  },
});
