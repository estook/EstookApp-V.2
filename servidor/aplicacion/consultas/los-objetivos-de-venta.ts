import { z } from 'zod';
import {
  PERIODOS_DEL_OBJETIVO,
  elPeriodoDeNegocio,
  jornadaDe,
  type ObjetivoDeVenta,
  type PeriodoDelObjetivo,
} from '@estook/dominio';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elIvaDeLoVendido, elRelojYElFisco } from '../desviacion.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { enNombreDelSistema } from '../pago.ts';
import { sinIva } from '../lo-que-se-vende.ts';
import {
  elObjetivoDe,
  loQueVendeCadaUno,
  losObjetivosDelLocal,
  type ElObjetivoDeTodos,
} from '../lo-que-vende-cada-uno.ts';

/**
 * **Los objetivos de venta** (0142, 0143 y 0241): se ponen en Equipo › Personas, persona a persona.
 *
 *   los_objetivos_del_equipo     el de todos y a quién se le puede poner uno, para la lista de Personas
 *   el_objetivo_de_alguien       lo de la ventana: lo que lleva, lo que vendió antes y su objetivo
 *   poner_el_objetivo_de_todos   el de quien no tiene uno suyo
 *   poner_el_objetivo_de_alguien el de una persona: la cifra, unos platos si se quiere, y si lo ve
 *   mi_objetivo                  el de quien pregunta, para su Panel. Lo de los demás, nunca
 */

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver sus objetivos. Elige uno primero.',
    });
  }
  return localId;
}

/** Si la base ya tiene la 0203. La API puede ir antes que la migración (lección 225). */
async function hayObjetivosDePlatos(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.objetivo_de_platos') is not null as si
  `;
  return fila?.si === true;
}

/**
 * A quién se le pone: a quien atiende en este local. La cocina también puede tomar nota (0119), pero su
 * trabajo no es vender en mesa: a un cocinero no se le pide un objetivo de ventas.
 */
async function quienesVenden(contexto: Contexto, localId: string): Promise<readonly string[]> {
  const filas = await contexto.sql<{ id: string }[]>`
    select p::text as id from estook.quien_lleva_el_servicio(${localId}::uuid) as p
     where estook.nivel_de_permiso(p, ${localId}::uuid, 'accion.tomar_nota') = 'ver_y_editar'
       and exists (
         select 1 from estook.membresia m
           join estook.local l on l.id = ${localId}::uuid and l.organizacion_id = m.organizacion_id
          where m.persona_id = p and m.revocada_en is null
            and m.rol::text not in ('cocinero', 'jefe_de_cocina')
            and (m.alcance = 'organizacion'
                 or (m.alcance = 'area' and l.area_id = m.area_id)
                 or (m.alcance = 'local' and l.id = m.local_id))
       )
  `;
  return filas.map((f) => f.id);
}

// ── La lista ─────────────────────────────────────────────────────────────────

export interface LosObjetivosDelEquipo {
  readonly deTodos: ElObjetivoDeTodos | null;
  /** A quién se le puede poner. */
  readonly personas: readonly string[];
}

export const losObjetivosDelEquipo = consulta<Record<string, never>, LosObjetivosDelEquipo>({
  nombre: 'los_objetivos_del_equipo',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'accion.poner_objetivos',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const [objetivos, personas] = await Promise.all([
      losObjetivosDelLocal(contexto, localId),
      quienesVenden(contexto, localId),
    ]);
    return { deTodos: objetivos.deTodos, personas };
  },
});

// ── La ventana ───────────────────────────────────────────────────────────────

export interface UnPeriodoDeLaVentana {
  readonly desde: string;
  readonly hasta: string;
  /** Lo vendido hasta hoy, sin IVA. El de todos, la media de cada uno. */
  readonly lleva: number;
  readonly antesDesde: string;
  /** Lo del periodo de antes, entero. Nulo si no vendió nada: no hay de dónde proponer. */
  readonly antes: number | null;
}

export interface ElObjetivoDePlatos {
  readonly platoId: string | null;
  readonly seccionId: string | null;
  readonly nombre: string;
  readonly foto: string | null;
  readonly unidades: number;
  readonly periodo: PeriodoDelObjetivo;
  readonly lleva: number;
}

export interface ElObjetivoDeAlguienEnSuVentana {
  readonly hoy: string;
  readonly deTodos: ElObjetivoDeTodos | null;
  /** De una persona; en el de todos, nulo. */
  readonly suyo: ObjetivoDeVenta | null;
  readonly loVe: boolean;
  readonly mes: UnPeriodoDeLaVentana;
  readonly semana: UnPeriodoDeLaVentana;
  readonly platos: ElObjetivoDePlatos | null;
  /** De qué se puede poner uno: las secciones de la carta y sus platos. */
  readonly carta: {
    readonly secciones: readonly { readonly id: string; readonly nombre: string }[];
    readonly platos: readonly {
      readonly id: string;
      readonly nombre: string;
      readonly seccionId: string | null;
    }[];
  };
}

export const elObjetivoDeAlguien = consulta<
  { persona_id?: string | undefined },
  ElObjetivoDeAlguienEnSuVentana
>({
  nombre: 'el_objetivo_de_alguien',
  noEnGestion: true,
  /** Sin nadie, el de todos. */
  entrada: z.object({ persona_id: z.string().uuid().optional() }).strict(),
  exige: 'accion.poner_objetivos',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const personaId = entrada.persona_id ?? null;
    if (personaId !== null) await queSeaDeAqui(contexto, localId, personaId);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const veVentas = (await loQuePuede(contexto, localId, ['dato.ventas'])).ver('dato.ventas');

    const delPeriodo = async (tipo: PeriodoDelObjetivo): Promise<UnPeriodoDeLaVentana> => {
      const p = elPeriodoDeNegocio(tipo, null, hoy);
      const deAntes = elPeriodoDeNegocio(tipo, p.anteriorDel, hoy);
      const vendidoEn = async (desde: string, hasta: string) => {
        if (!veVentas) return 0;
        const [{ personas }, iva] = await Promise.all([
          loQueVendeCadaUno(contexto, localId, desde, hasta),
          elIvaDeLoVendido(contexto, localId, local, desde, hasta),
        ]);
        const suyas = personas.filter((x) => personaId === null || x.personaId === personaId);
        const total = sinIva(
          suyas.reduce((s, x) => s + x.conIva, 0),
          iva.delPeriodo,
        );
        return personaId === null && suyas.length > 0 ? Math.trunc(total / suyas.length) : total;
      };
      const [lleva, antes] = await Promise.all([
        vendidoEn(p.desde, p.hastaHoy),
        vendidoEn(deAntes.desde, deAntes.hasta),
      ]);
      return {
        desde: p.desde,
        hasta: p.hasta,
        lleva,
        antesDesde: deAntes.desde,
        antes: antes > 0 ? antes : null,
      };
    };

    const [objetivos, mes, semana, secciones, platos] = await Promise.all([
      losObjetivosDelLocal(contexto, localId),
      delPeriodo('mes'),
      delPeriodo('semana'),
      contexto.sql<{ id: string; nombre: string }[]>`
        select id::text as id, nombre from estook.seccion_de_carta
         where local_id = ${localId}::uuid order by orden, nombre
      `,
      contexto.sql<{ id: string; nombre: string; seccion_id: string | null }[]>`
        select id::text as id, nombre, seccion_id::text as seccion_id from estook.plato
         where local_id = ${localId}::uuid and activo order by nombre
      `,
    ]);
    const suyo = objetivos.deCadaUno.find((d) => d.personaId === personaId);
    return {
      hoy,
      deTodos: objetivos.deTodos,
      suyo: suyo?.suyo ?? null,
      loVe: suyo?.loVe ?? objetivos.deTodos?.cadaUnoLoVe ?? true,
      mes,
      semana,
      platos: personaId === null ? null : await susPlatos(contexto, localId, personaId, hoy),
      carta: {
        secciones,
        platos: platos.map((p) => ({ id: p.id, nombre: p.nombre, seccionId: p.seccion_id })),
      },
    };
  },
});

/** El objetivo de platos de alguien, con los que lleva. */
async function susPlatos(
  contexto: Contexto,
  localId: string,
  personaId: string,
  hoy: string,
): Promise<ElObjetivoDePlatos | null> {
  if (!(await hayObjetivosDePlatos(contexto))) return null;
  const [fila] = await contexto.sql<
    {
      plato_id: string | null;
      seccion_id: string | null;
      nombre: string;
      foto: string | null;
      unidades: number;
      periodo: PeriodoDelObjetivo;
    }[]
  >`
    select o.plato_id::text as plato_id, o.seccion_id::text as seccion_id,
           coalesce(p.nombre, s.nombre) as nombre, coalesce(p.miniatura_clave, p.foto_clave) as foto,
           o.unidades, o.periodo
      from estook.objetivo_de_platos o
      left join estook.plato p on p.id = o.plato_id
      left join estook.seccion_de_carta s on s.id = o.seccion_id
     where o.local_id = ${localId}::uuid and o.persona_id = ${personaId}::uuid
       and coalesce(p.nombre, s.nombre) is not null
  `;
  if (fila === undefined) return null;
  const p = elPeriodoDeNegocio(fila.periodo, null, hoy);
  // La función mira quién pregunta y de quién son. Como el sistema, solo por lo devuelto de una factura que
  // sustituye a un ticket, que lo lee quien ve las ventas y el camarero no.
  const [cuantos] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ uds: number | null }[]>`
      select estook.los_platos_de_alguien(${localId}::uuid, ${personaId}::uuid, ${p.desde}::date,
               ${p.hastaHoy}::date, ${fila.plato_id}::uuid, ${fila.seccion_id}::uuid) as uds
    `,
  );
  const foto =
    fila.foto === null ? null : laFirmada(await firmarLasFotos(contexto, [fila.foto]), fila.foto);
  return {
    platoId: fila.plato_id,
    seccionId: fila.seccion_id,
    nombre: fila.nombre,
    foto,
    unidades: fila.unidades,
    periodo: fila.periodo,
    lleva: cuantos?.uds ?? 0,
  };
}

/** Solo a gente de este local: otra persona no se puede ni nombrar (la base lo vuelve a mirar). */
async function queSeaDeAqui(contexto: Contexto, localId: string, personaId: string): Promise<void> {
  if ((await quienesVenden(contexto, localId)).includes(personaId)) return;
  throw new FalloDeAplicacion('no_existe', {
    porque: 'Esa persona no atiende en este local: no se le puede poner un objetivo aquí.',
  });
}

// ── Ponerlos ─────────────────────────────────────────────────────────────────

/** En céntimos, sin IVA: de 1 € a 1.000.000 €. */
const importe = z.number().int().min(100).max(100_000_000);
const periodo = z.enum(PERIODOS_DEL_OBJETIVO);

export const entradaDelObjetivoDeTodos = z
  .object({ periodo, centimos: importe, cada_uno_lo_ve: z.boolean() })
  .strict();

export const ponerElObjetivoDeTodos = comando<
  z.infer<typeof entradaDelObjetivoDeTodos>,
  { puesto: true }
>({
  nombre: 'poner_el_objetivo_de_todos',
  noEnGestion: true,
  entrada: entradaDelObjetivoDeTodos,
  exige: 'accion.poner_objetivos',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    await contexto.sql`
      insert into estook.objetivo_de_venta
        (local_id, persona_id, periodo, centimos, cada_uno_lo_ve, cambiado_por)
      values (${localId}::uuid, null, ${entrada.periodo}, ${entrada.centimos},
              ${entrada.cada_uno_lo_ve}, ${contexto.personaId}::uuid)
      on conflict (local_id, persona_id) do update
        set periodo = excluded.periodo, centimos = excluded.centimos,
            cada_uno_lo_ve = excluded.cada_uno_lo_ve,
            cambiado_en = now(), cambiado_por = excluded.cambiado_por
    `;
    await anotarlo(contexto, localId, entrada);
    return { puesto: true };
  },
});

export const entradaDelObjetivoDeAlguien = z
  .object({
    persona_id: z.string().uuid(),
    /** Nulo: vuelve al de todos. */
    suyo: z.object({ periodo, centimos: importe }).strict().nullable(),
    lo_ve: z.boolean(),
    /** Nulo: sin objetivo de platos. De un plato o de una sección, uno de los dos. */
    platos: z
      .object({
        plato_id: z.string().uuid().nullable(),
        seccion_id: z.string().uuid().nullable(),
        unidades: z.number().int().min(1).max(100_000),
        periodo,
      })
      .strict()
      .refine((p) => (p.plato_id === null) !== (p.seccion_id === null), {
        message: 'Elige un plato o una sección.',
      })
      .nullable(),
  })
  .strict();

export const ponerElObjetivoDeAlguien = comando<
  z.infer<typeof entradaDelObjetivoDeAlguien>,
  { puesto: true }
>({
  nombre: 'poner_el_objetivo_de_alguien',
  noEnGestion: true,
  entrada: entradaDelObjetivoDeAlguien,
  exige: 'accion.poner_objetivos',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const quien = contexto.personaId;
    await queSeaDeAqui(contexto, localId, entrada.persona_id);
    const { deTodos } = await losObjetivosDelLocal(contexto, localId);
    // Lo que dice el de todos no se copia: si mañana cambia, cambia para todos menos para quien se separó.
    const loVe = entrada.lo_ve === (deTodos?.cadaUnoLoVe ?? true) ? null : entrada.lo_ve;
    if (entrada.suyo === null && loVe === null) {
      await contexto.sql`
        delete from estook.objetivo_de_venta
         where local_id = ${localId}::uuid and persona_id = ${entrada.persona_id}::uuid
      `;
    } else {
      await contexto.sql`
        insert into estook.objetivo_de_venta
          (local_id, persona_id, periodo, centimos, cada_uno_lo_ve, cambiado_por)
        values (${localId}::uuid, ${entrada.persona_id}::uuid, ${entrada.suyo?.periodo ?? null}::text,
                ${entrada.suyo?.centimos ?? null}::integer, ${loVe}::boolean, ${quien}::uuid)
        on conflict (local_id, persona_id) do update
          set periodo = excluded.periodo, centimos = excluded.centimos,
              cada_uno_lo_ve = excluded.cada_uno_lo_ve,
              cambiado_en = now(), cambiado_por = excluded.cambiado_por
      `;
    }
    const conPlatos = await hayObjetivosDePlatos(contexto);
    if (entrada.platos === null) {
      if (conPlatos) {
        await contexto.sql`
          delete from estook.objetivo_de_platos
           where local_id = ${localId}::uuid and persona_id = ${entrada.persona_id}::uuid
        `;
      }
    } else {
      await queEsteEnLaCarta(contexto, localId, entrada.platos);
      await contexto.sql`
        insert into estook.objetivo_de_platos
          (local_id, persona_id, plato_id, seccion_id, unidades, periodo, cambiado_por)
        values (${localId}::uuid, ${entrada.persona_id}::uuid, ${entrada.platos.plato_id}::uuid,
                ${entrada.platos.seccion_id}::uuid, ${entrada.platos.unidades}, ${entrada.platos.periodo},
                ${quien}::uuid)
        on conflict (local_id, persona_id) do update
          set plato_id = excluded.plato_id, seccion_id = excluded.seccion_id,
              unidades = excluded.unidades, periodo = excluded.periodo,
              cambiado_en = now(), cambiado_por = excluded.cambiado_por
      `;
    }
    await anotarlo(contexto, localId, entrada);
    return { puesto: true };
  },
});

async function queEsteEnLaCarta(
  contexto: Contexto,
  localId: string,
  platos: { readonly plato_id: string | null; readonly seccion_id: string | null },
): Promise<void> {
  const [fila] = await contexto.sql<{ esta: boolean }[]>`
    select exists (select 1 from estook.plato
                    where id = ${platos.plato_id}::uuid and local_id = ${localId}::uuid)
        or exists (select 1 from estook.seccion_de_carta
                    where id = ${platos.seccion_id}::uuid and local_id = ${localId}::uuid) as esta
  `;
  if (fila?.esta === true) return;
  throw new FalloDeAplicacion('no_existe', {
    porque: 'Eso ya no está en la carta de este local. Elige otro plato u otra sección.',
  });
}

async function anotarlo(contexto: Contexto, localId: string, entrada: unknown): Promise<void> {
  await contexto.sql`
    select estook.anotar(l.organizacion_id, 'cambiar', 'objetivo_de_venta', ${localId}, l.id, null,
                         ${JSON.stringify(entrada)}::text::jsonb, null)
      from estook.local l where l.id = ${localId}::uuid
  `;
}

// ── El de quien pregunta ─────────────────────────────────────────────────────

export interface MiObjetivo {
  /** Falso: el local ha decidido no enseñarlo, o no hay ninguno puesto. */
  readonly hay: boolean;
  readonly hoy: string;
  readonly objetivo: (ObjetivoDeVenta & { readonly desde: string; readonly hasta: string }) | null;
  readonly lleva: number;
  /** Lo que tocaría llevar hoy. */
  readonly tocaLlevar: number | null;
  readonly platos: ElObjetivoDePlatos | null;
}

export const miObjetivo = consulta<Record<string, never>, MiObjetivo>({
  nombre: 'mi_objetivo',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'app.servicio',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const personaId = contexto.personaId;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const nada: MiObjetivo = {
      hay: false,
      hoy,
      objetivo: null,
      lleva: 0,
      tocaLlevar: null,
      platos: null,
    };
    const objetivos = await losObjetivosDelLocal(contexto, localId);
    const cual = elObjetivoDe(objetivos, personaId, { desde: hoy, hasta: hoy }, hoy).objetivo;
    const p = elPeriodoDeNegocio(cual?.periodo ?? 'mes', null, hoy);
    // La base dice si lo ve: lo suyo sumado, y nada más.
    const [vendido] = await contexto.sql<{ se_ve: boolean; centimos_con_iva: string }[]>`
      select se_ve, centimos_con_iva::text as centimos_con_iva
        from estook.lo_que_he_vendido(${localId}::uuid, ${p.desde}::date, ${p.hastaHoy}::date)
    `;
    if (vendido?.se_ve !== true) return nada;
    const platos = await susPlatos(contexto, localId, personaId, hoy);
    if (cual === null && platos === null) return nada;
    const iva = await elIvaDeLoVendido(contexto, localId, local, p.desde, p.hastaHoy);
    return {
      hay: true,
      hoy,
      objetivo: cual === null ? null : { ...cual, desde: p.desde, hasta: p.hasta },
      lleva: sinIva(Number(vendido.centimos_con_iva), iva.delPeriodo),
      tocaLlevar: elObjetivoDe(objetivos, personaId, p, hoy).metaHastaHoy,
      platos,
    };
  },
});
