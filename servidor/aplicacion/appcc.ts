import {
  avisoDeAppccSinResolver,
  avisoDeProblemaDelAppcc,
  comoQuedaElDia,
  diaDeLaSemana,
  elGrupoDeLaCategoria,
  fechaOperativa,
  horaDeCorte,
  HORAS_PARA_AVISAR_AL_GERENTE,
  horaEnElLocal,
  jornadaDe,
  laHoraDeLoHecho,
  loQueToca,
  losQueCuentan,
  masDias,
  MINUTOS_PARA_VOLVER_A_MEDIR,
  type DeQueEsElProblema,
  type DeQueSeEncarga,
  type EquipoDelAppcc,
  type EstadoDelDia,
  type FechaOperativa,
  type FormaDelAppcc,
  type FreidoraDelAppcc,
  type LoQueSeGuarda,
  type QueSeHaceConElAceite,
  type RegistroDelAppcc,
  type ZonaDelAppcc,
} from '@estook/dominio';
import { lasFreidorasDe } from './appcc-cocina.ts';
import { avisar, quienesPuedenRecibir } from './avisos.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/**
 * Lo que comparten las lecturas y los comandos del APPCC (0236, entrega 1).
 *
 * **La API puede ir antes que la migración 0200**: `hayAppcc` lo mira, y sin las tablas el APPCC no existe
 * y lo demás sigue igual (lección 225).
 */

/** Una zona de cada mes puede venir de hace 31 días: con esto se sabe si ya se hizo. */
const DIAS_DE_ANTES = 45;

export async function hayAppcc(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.appcc_plan') is not null as hay
  `;
  return filas[0]?.hay === true;
}

export interface LoQuePuedeEnElAppcc {
  readonly apunta: boolean;
  /** Lo ve y lo hace todo, y no solo lo suyo. */
  readonly lleva: boolean;
  readonly configura: boolean;
}

export async function loQuePuedeEnElAppcc(
  contexto: Contexto,
  localId: string,
): Promise<LoQuePuedeEnElAppcc> {
  const filas = await contexto.sql<{ apunta: boolean; lleva: boolean; configura: boolean }[]>`
    select estook.apunta_en_el_appcc(${localId}::uuid) as apunta,
           estook.puede_ver('accion.llevar_appcc', ${localId}::uuid) as lleva,
           estook.puede_editar('accion.configurar_appcc', ${localId}::uuid) as configura
  `;
  return filas[0] ?? { apunta: false, lleva: false, configura: false };
}

export async function soloQuienApunta(contexto: Contexto, localId: string): Promise<void> {
  const puede = await loQuePuedeEnElAppcc(contexto, localId);
  if (!puede.apunta) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'No tienes ningún control del APPCC asignado en este local.',
    });
  }
}

// ── El plan ──────────────────────────────────────────────────────────────────

export interface EquipoConLoSuyo extends EquipoDelAppcc {
  readonly motivo: string | null;
}

export interface ZonaConLoSuyo extends ZonaDelAppcc {
  readonly conQue: string | null;
  readonly pasos: readonly string[];
  readonly personaId: string | null;
}

export interface UnEncargado {
  readonly personaId: string;
  readonly que: DeQueSeEncarga;
}

export interface ElPlan {
  readonly forma: FormaDelAppcc;
  readonly apuntaTemperaturas: boolean;
  readonly hace: readonly string[];
  readonly abreA: string | null;
  readonly cierraA: string | null;
  readonly noAbreLos: readonly number[];
  readonly empezoEl: FechaOperativa;
  readonly version: number;
  readonly equipos: readonly EquipoConLoSuyo[];
  readonly zonas: readonly ZonaConLoSuyo[];
  readonly encargados: readonly UnEncargado[];
  /** Vacío mientras la base no las tiene (la migración 0201). */
  readonly freidoras: readonly FreidoraDelAppcc[];
  readonly zonaHoraria: string;
  readonly corte: string;
}

/** El plan con **todo lo que ha tenido**, también lo quitado: los días de antes se leen con lo de entonces. */
export async function elPlanDe(contexto: Contexto, localId: string): Promise<ElPlan | null> {
  return (await losPlanesDe(contexto, [localId])).get(localId) ?? null;
}

/** Los de varios locales, de una pregunta: el Centro de control los lee juntos (0239). */
export async function losPlanesDe(
  contexto: Contexto,
  locales: readonly string[],
): Promise<ReadonlyMap<string, ElPlan>> {
  const filas = await contexto.sql<
    {
      local_id: string;
      forma: FormaDelAppcc;
      apunta: boolean;
      hace: string;
      abre_a: string | null;
      cierra_a: string | null;
      no_abre: string;
      empezo: string;
      version: number;
      zona_horaria: string;
      corte: string;
    }[]
  >`
    select p.local_id::text as local_id, p.forma, p.apunta_temperaturas as apunta, to_json(p.hace)::text as hace,
           to_char(p.abre_a, 'HH24:MI') as abre_a, to_char(p.cierra_a, 'HH24:MI') as cierra_a,
           to_json(p.no_abre_los)::text as no_abre, p.empezo_el::text as empezo, p.version,
           l.zona_horaria, to_char(l.hora_de_corte, 'HH24:MI') as corte
      from estook.appcc_plan p
      join estook.local l on l.id = p.local_id
     where p.local_id = any (${comoLista(locales)}::text::uuid[])
  `;
  if (filas.length === 0) return new Map();
  const conPlan = comoLista(filas.map((f) => f.local_id));

  const todosLosEquipos = await contexto.sql<
    {
      local_id: string;
      id: string;
      nombre: string;
      sitio: 'cocina' | 'barra';
      guarda: string;
      limite: string;
      motivo: string | null;
      desde: string;
      hasta: string | null;
    }[]
  >`
    select local_id::text as local_id, id::text as id, nombre, sitio, to_json(guarda)::text as guarda, limite::text as limite,
           motivo, desde::text as desde, hasta::text as hasta
      from estook.appcc_equipo where local_id = any (${conPlan}::text::uuid[])
     order by orden, desde, id
  `;
  const todasLasZonas = await contexto.sql<
    {
      local_id: string;
      id: string;
      nombre: string;
      con_que: string | null;
      cada: 'dia' | 'semana' | 'mes';
      dia_de_la_semana: number | null;
      dia_del_mes: number | null;
      pasos: string;
      persona_id: string | null;
      desde: string;
      hasta: string | null;
    }[]
  >`
    select local_id::text as local_id, id::text as id, nombre, con_que, cada, dia_de_la_semana, dia_del_mes,
           to_json(pasos)::text as pasos, persona_id::text as persona_id,
           desde::text as desde, hasta::text as hasta
      from estook.appcc_zona where local_id = any (${conPlan}::text::uuid[])
     order by orden, desde, id
  `;
  const todosLosEncargados = await contexto.sql<
    { local_id: string; persona_id: string; que: DeQueSeEncarga }[]
  >`
    select local_id::text as local_id, persona_id::text as persona_id, que
      from estook.appcc_encargado
     where local_id = any (${conPlan}::text::uuid[]) order by que, persona_id
  `;
  const freidoras = await lasFreidorasDe(
    contexto,
    filas.map((f) => f.local_id),
  );

  return new Map(
    filas.map((plan) => {
      const suyos = <F extends { readonly local_id: string }>(lista: readonly F[]) =>
        lista.filter((f) => f.local_id === plan.local_id);
      const equipos = suyos(todosLosEquipos);
      const zonas = suyos(todasLasZonas);
      const encargados = suyos(todosLosEncargados);
      return [
        plan.local_id,
        {
          forma: plan.forma,
          apuntaTemperaturas: plan.apunta,
          hace: JSON.parse(plan.hace) as string[],
          abreA: plan.abre_a,
          cierraA: plan.cierra_a,
          noAbreLos: JSON.parse(plan.no_abre) as number[],
          empezoEl: fechaOperativa(plan.empezo),
          version: plan.version,
          zonaHoraria: plan.zona_horaria,
          corte: plan.corte,
          equipos: equipos.map((e) => ({
            id: e.id,
            nombre: e.nombre,
            sitio: e.sitio,
            guarda: JSON.parse(e.guarda) as LoQueSeGuarda[],
            limite: Number(e.limite),
            motivo: e.motivo,
            desde: fechaOperativa(e.desde),
            hasta: e.hasta === null ? null : fechaOperativa(e.hasta),
          })),
          zonas: zonas.map((z) => ({
            id: z.id,
            nombre: z.nombre,
            conQue: z.con_que,
            cada: z.cada,
            diaDeLaSemana: z.dia_de_la_semana,
            diaDelMes: z.dia_del_mes,
            pasos: JSON.parse(z.pasos) as string[],
            personaId: z.persona_id,
            desde: fechaOperativa(z.desde),
            hasta: z.hasta === null ? null : fechaOperativa(z.hasta),
          })),
          encargados: encargados.map((e) => ({ personaId: e.persona_id, que: e.que })),
          freidoras: freidoras.get(plan.local_id) ?? [],
        },
      ] as const;
    }),
  );
}

export async function elPlanOFallo(contexto: Contexto, localId: string): Promise<ElPlan> {
  const plan = (await hayAppcc(contexto)) ? await elPlanDe(contexto, localId) : null;
  if (plan === null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Este local todavía no tiene el APPCC preparado.',
    });
  }
  return plan;
}

/** Los que se controlan ese día. */
export const losDeEseDia = <
  C extends { readonly desde: FechaOperativa; readonly hasta: FechaOperativa | null },
>(
  cosas: readonly C[],
  dia: FechaOperativa,
): readonly C[] => cosas.filter((c) => c.desde <= dia && (c.hasta === null || dia < c.hasta));

// ── Cuándo se hizo ───────────────────────────────────────────────────────────

export interface CuandoSeHizo {
  readonly hechoEn: Date;
  readonly dia: FechaOperativa;
  /** El minuto del día en el reloj del local. */
  readonly minuto: number;
}

/** La hora de verdad, también de lo apuntado sin internet, y el día del local al que pertenece. */
export function cuandoSeHizo(contexto: Contexto, plan: ElPlan): CuandoSeHizo {
  const hechoEn = laHoraDeLoHecho(contexto.ahora, contexto.hechoHaceMs ?? 0);
  const [h, m] = horaEnElLocal(hechoEn, plan.zonaHoraria).split(':').map(Number) as [
    number,
    number,
  ];
  return {
    hechoEn,
    dia: jornadaDe(hechoEn, plan.zonaHoraria, horaDeCorte(plan.corte)),
    minuto: h * 60 + m,
  };
}

// ── Lo apuntado ──────────────────────────────────────────────────────────────

export interface UnRegistro extends RegistroDelAppcc {
  readonly freidoraId: string | null;
  readonly aceite: QueSeHaceConElAceite | null;
  /** Los compuestos polares que dijo la tira, en tanto por ciento. */
  readonly polares: number | null;
  readonly grados: number | null;
  readonly limite: number | null;
  readonly nota: string | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly hechoEn: string;
}

export async function losRegistros(
  contexto: Contexto,
  localId: string,
  plan: Pick<ElPlan, 'zonaHoraria'>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<readonly UnRegistro[]> {
  const de = await losRegistrosDe(contexto, new Map([[localId, plan]]), desde, hasta);
  return de.get(localId) ?? [];
}

export async function losRegistrosDe(
  contexto: Contexto,
  planes: ReadonlyMap<string, Pick<ElPlan, 'zonaHoraria'>>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
  /** Solo lo de estas zonas: para saber si lo de cada semana o de cada mes ya se hizo. */
  zonas: readonly string[] | null = null,
): Promise<ReadonlyMap<string, readonly UnRegistro[]>> {
  const filas = await contexto.sql<
    {
      local_id: string;
      id: string;
      dia: string;
      que: UnRegistro['que'];
      equipo_id: string | null;
      zona_id: string | null;
      albaran_id: string | null;
      freidora_id: string | null;
      aceite: QueSeHaceConElAceite | null;
      polares: string | null;
      bien: boolean;
      grados: string | null;
      limite: string | null;
      nota: string | null;
      corrige: string | null;
      tarde: boolean;
      persona_id: string | null;
      quien: string | null;
      hecho_en: string;
    }[]
  >`
    select r.local_id::text as local_id, r.id::text as id, r.dia::text as dia, r.que, r.equipo_id::text as equipo_id,
           r.zona_id::text as zona_id, r.albaran_id::text as albaran_id, r.bien,
           -- Estas tres son de la 0201: sin ella, nulas.
           to_jsonb(r) ->> 'freidora_id' as freidora_id, to_jsonb(r) ->> 'aceite' as aceite,
           to_jsonb(r) ->> 'polares' as polares,
           r.grados::text as grados, r.limite::text as limite, r.nota, r.corrige::text as corrige,
           r.tarde, r.persona_id::text as persona_id, p.nombre as quien,
           to_char(r.hecho_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as hecho_en
      from estook.appcc_registro r
      left join estook.persona p on p.id = r.persona_id
     where r.local_id = any (${comoLista([...planes.keys()])}::text::uuid[]) and r.dia between ${desde}::date and ${hasta}::date
       and (${zonas === null}::boolean or r.zona_id = any (${comoLista(zonas ?? [])}::text::uuid[]))
     order by r.hecho_en, r.apuntado_en, r.id
  `;
  const de = new Map<string, UnRegistro[]>([...planes.keys()].map((id) => [id, []]));
  for (const f of filas) {
    de.get(f.local_id)?.push({
      id: f.id,
      dia: fechaOperativa(f.dia),
      que: f.que,
      equipoId: f.equipo_id,
      zonaId: f.zona_id,
      albaranId: f.albaran_id,
      freidoraId: f.freidora_id,
      aceite: f.aceite,
      polares: f.polares === null ? null : Number(f.polares),
      bien: f.bien,
      grados: f.grados === null ? null : Number(f.grados),
      limite: f.limite === null ? null : Number(f.limite),
      nota: f.nota,
      corrige: f.corrige,
      tarde: f.tarde,
      personaId: f.persona_id,
      quien: f.quien,
      hechoEn: f.hecho_en,
      hora: horaEnElLocal(
        new Date(f.hecho_en),
        planes.get(f.local_id)?.zonaHoraria ?? 'Europe/Madrid',
      ),
    });
  }
  return de;
}

export interface UnPaso {
  readonly que: 'causa' | 'comida' | 'medida' | 'para_manana' | 'resuelto';
  readonly texto: string;
  readonly grados: number | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly dia: FechaOperativa;
}

export interface UnProblema {
  readonly id: string;
  readonly dia: FechaOperativa;
  readonly deQue: DeQueEsElProblema;
  readonly titulo: string;
  readonly equipoId: string | null;
  readonly albaranId: string | null;
  readonly grados: number | null;
  readonly limite: number | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly abiertoEn: string;
  readonly pasos: readonly UnPaso[];
  readonly resuelto: {
    readonly hora: string;
    readonly en: string;
    readonly minutos: number;
  } | null;
  /** Cuándo se vuelve a medir. Solo los equipos, y solo abiertos. */
  readonly medirEn: { readonly hora: string; readonly en: string } | null;
  readonly fotos: readonly string[];
}

/** Los abiertos, y los de esos días. */
export async function losProblemas(
  contexto: Contexto,
  localId: string,
  plan: Pick<ElPlan, 'zonaHoraria' | 'corte'>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
  tambienLosAbiertos = true,
): Promise<readonly UnProblema[]> {
  const de = await losProblemasDe(
    contexto,
    new Map([[localId, plan]]),
    desde,
    hasta,
    tambienLosAbiertos,
  );
  return de.get(localId) ?? [];
}

export async function losProblemasDe(
  contexto: Contexto,
  planes: ReadonlyMap<string, Pick<ElPlan, 'zonaHoraria' | 'corte'>>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
  tambienLosAbiertos = true,
): Promise<ReadonlyMap<string, readonly UnProblema[]>> {
  const filas = await contexto.sql<
    {
      local_id: string;
      id: string;
      dia: string;
      de_que: UnProblema['deQue'];
      titulo: string;
      equipo_id: string | null;
      albaran_id: string | null;
      grados: string | null;
      limite: string | null;
      persona_id: string | null;
      quien: string | null;
      abierto_en: string;
      pasos: string;
      fotos: string;
    }[]
  >`
    select pr.local_id::text as local_id, pr.id::text as id, pr.dia::text as dia, pr.de_que, pr.titulo,
           pr.equipo_id::text as equipo_id, pr.albaran_id::text as albaran_id,
           pr.grados::text as grados, pr.limite::text as limite,
           pr.abierto_por::text as persona_id, p.nombre as quien,
           to_char(pr.abierto_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as abierto_en,
           coalesce((
             select json_agg(json_build_object(
                      'que', s.que, 'texto', s.texto, 'grados', s.grados,
                      'personaId', s.persona_id, 'quien', q.nombre,
                      'en', to_char(s.hecho_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
                      'medirEn', to_char(s.medir_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
                      order by s.hecho_en, s.apuntado_en,
                               -- Lo de un mismo toque tiene la misma hora: en el orden en que pasa.
                               array_position(array['causa', 'comida', 'medida', 'para_manana', 'resuelto'], s.que),
                               s.id)
               from estook.appcc_paso s
               left join estook.persona q on q.id = s.persona_id
              where s.problema_id = pr.id), '[]'::json)::text as pasos,
           coalesce((
             select json_agg(f.clave order by f.puesta_en)
               from estook.appcc_foto f where f.problema_id = pr.id), '[]'::json)::text as fotos
      from estook.appcc_problema pr
      left join estook.persona p on p.id = pr.abierto_por
     where pr.local_id = any (${comoLista([...planes.keys()])}::text::uuid[])
       and (pr.dia between ${desde}::date and ${hasta}::date
            or (${tambienLosAbiertos} and not exists (
                  select 1 from estook.appcc_paso s
                   where s.problema_id = pr.id and s.que = 'resuelto')))
     order by pr.abierto_en, pr.id
  `;
  const de = new Map<string, UnProblema[]>([...planes.keys()].map((id) => [id, []]));
  for (const f of filas) {
    const plan = planes.get(f.local_id) ?? { zonaHoraria: 'Europe/Madrid', corte: '05:00' };
    const pasos = JSON.parse(f.pasos) as {
      que: UnPaso['que'];
      texto: string;
      grados: number | null;
      personaId: string | null;
      quien: string | null;
      en: string;
      medirEn: string | null;
    }[];
    const hora = (en: string) => horaEnElLocal(new Date(en), plan.zonaHoraria);
    const fin = pasos.find((p) => p.que === 'resuelto');
    const medirEn =
      [...pasos].reverse().find((p) => p.medirEn !== null)?.medirEn ??
      new Date(Date.parse(f.abierto_en) + MINUTOS_PARA_VOLVER_A_MEDIR * 60_000).toISOString();
    de.get(f.local_id)?.push({
      id: f.id,
      dia: fechaOperativa(f.dia),
      deQue: f.de_que,
      titulo: f.titulo,
      equipoId: f.equipo_id,
      albaranId: f.albaran_id,
      grados: f.grados === null ? null : Number(f.grados),
      limite: f.limite === null ? null : Number(f.limite),
      personaId: f.persona_id,
      quien: f.quien,
      abiertoEn: f.abierto_en,
      hora: hora(f.abierto_en),
      pasos: pasos.map((p) => ({
        que: p.que,
        texto: p.texto,
        grados: p.grados,
        personaId: p.personaId,
        quien: p.quien,
        hora: hora(p.en),
        dia: jornadaDe(new Date(p.en), plan.zonaHoraria, horaDeCorte(plan.corte)),
      })),
      resuelto:
        fin === undefined
          ? null
          : {
              hora: hora(fin.en),
              en: fin.en,
              minutos: Math.max(
                0,
                Math.trunc((Date.parse(fin.en) - Date.parse(f.abierto_en)) / 60_000),
              ),
            },
      medirEn:
        fin !== undefined || f.de_que !== 'equipo' ? null : { hora: hora(medirEn), en: medirEn },
      fotos: JSON.parse(f.fotos) as string[],
    });
  }
  return de;
}

// ── Abrir un problema y lo que se hace ───────────────────────────────────────

export interface ProblemaNuevo {
  /** Lo pone quien lo apunta, para poder seguir sin internet. */
  readonly id: string;
  readonly deQue: UnProblema['deQue'];
  readonly titulo: string;
  readonly registroId?: string | null;
  readonly equipoId?: string | null;
  readonly zonaId?: string | null;
  readonly albaranId?: string | null;
  readonly procesoId?: string | null;
  readonly grados?: number | null;
  readonly limite?: number | null;
}

/** Abre un problema y avisa a quien lleva el APPCC. */
export async function abrirProblema(
  contexto: Contexto,
  quien: { readonly organizacionId: string; readonly localId: string },
  cuando: CuandoSeHizo,
  problema: ProblemaNuevo,
): Promise<string> {
  // `proceso_id` es de la 0201: solo se nombra cuando el problema es de un proceso.
  if (typeof problema.procesoId === 'string') {
    await contexto.sql`
      insert into estook.appcc_problema (
        id, local_id, dia, de_que, registro_id, equipo_id, zona_id, albaran_id, titulo, grados, limite,
        abierto_por, abierto_en, proceso_id
      ) values (
        ${problema.id}::uuid, ${quien.localId}::uuid, ${cuando.dia}::date, ${problema.deQue},
        ${problema.registroId ?? null}::uuid, ${problema.equipoId ?? null}::uuid,
        ${problema.zonaId ?? null}::uuid, ${problema.albaranId ?? null}::uuid,
        ${problema.titulo.slice(0, 120)}, ${problema.grados ?? null}::numeric,
        ${problema.limite ?? null}::numeric, ${contexto.personaId}::uuid,
        ${cuando.hechoEn.toISOString()}::timestamptz,
        ${problema.procesoId}::uuid
      )
    `;
  } else {
    await contexto.sql`
      insert into estook.appcc_problema (
        id, local_id, dia, de_que, registro_id, equipo_id, zona_id, albaran_id, titulo, grados, limite,
        abierto_por, abierto_en
      ) values (
        ${problema.id}::uuid, ${quien.localId}::uuid, ${cuando.dia}::date, ${problema.deQue},
        ${problema.registroId ?? null}::uuid, ${problema.equipoId ?? null}::uuid,
        ${problema.zonaId ?? null}::uuid, ${problema.albaranId ?? null}::uuid,
        ${problema.titulo.slice(0, 120)}, ${problema.grados ?? null}::numeric,
        ${problema.limite ?? null}::numeric, ${contexto.personaId}::uuid,
        ${cuando.hechoEn.toISOString()}::timestamptz
      )
    `;
  }
  const nombres = await contexto.sql<{ nombre: string }[]>`
    select nombre from estook.persona where id = ${contexto.personaId}::uuid
  `;
  const nombre = nombres[0]?.nombre ?? 'Alguien del equipo';
  await avisar(
    contexto,
    {
      tipo: 'appcc.problema',
      organizacionId: quien.organizacionId,
      localId: quien.localId,
      clave: problema.id,
      texto: () => avisoDeProblemaDelAppcc(problema.titulo, nombre),
      ir: '/servicio/appcc',
      quien: nombre,
    },
    await quienesPuedenRecibir(contexto, quien.localId, 'appcc.problema'),
  );
  return problema.id;
}

export async function anadirPaso(
  contexto: Contexto,
  localId: string,
  problemaId: string,
  hechoEn: Date,
  paso: {
    readonly que: UnPaso['que'];
    readonly texto: string;
    readonly grados?: number | null;
    readonly medirEn?: Date | null;
    readonly datos?: Record<string, unknown> | null;
  },
): Promise<void> {
  await contexto.sql`
    insert into estook.appcc_paso (
      problema_id, local_id, que, texto, grados, medir_en, datos, persona_id, hecho_en
    ) values (
      ${problemaId}::uuid, ${localId}::uuid, ${paso.que}, ${paso.texto.slice(0, 400)},
      ${paso.grados ?? null}::numeric,
      ${paso.medirEn === undefined || paso.medirEn === null ? null : paso.medirEn.toISOString()}::timestamptz,
      ${paso.datos === undefined || paso.datos === null ? null : JSON.stringify(paso.datos)}::text::jsonb,
      ${contexto.personaId}::uuid, ${hechoEn.toISOString()}::timestamptz
    )
  `;
}

// ── A las 24 horas, a quien lleva el local ───────────────────────────────────

/** Lo llama el reloj cada hora, ya como el sistema. Una sola vez por problema: su clave es el problema. */
export async function avisarDeLoSinResolver(
  contexto: Contexto,
  organizaciones: readonly string[],
): Promise<number> {
  if (organizaciones.length === 0 || !(await hayAppcc(contexto))) return 0;
  const hasta = new Date(contexto.ahora.getTime() - HORAS_PARA_AVISAR_AL_GERENTE * 3_600_000);
  const filas = await contexto.sql<
    { id: string; titulo: string; local_id: string; organizacion_id: string; desde: string }[]
  >`
    select p.id::text as id, p.titulo, p.local_id::text as local_id,
           l.organizacion_id::text as organizacion_id,
           to_char(p.abierto_en at time zone l.zona_horaria, 'DD/MM, HH24:MI') as desde
      from estook.appcc_problema p
      join estook.local l on l.id = p.local_id
     where l.activo and not l.es_ejemplo
       and l.organizacion_id = any (${comoLista(organizaciones)}::text::uuid[])
       and p.abierto_en <= ${hasta.toISOString()}::timestamptz
       -- Una semana de margen por si el reloj ha estado parado; más atrás, ya se avisó.
       and p.abierto_en > ${hasta.toISOString()}::timestamptz - interval '7 days'
       and not exists (select 1 from estook.appcc_paso s
                        where s.problema_id = p.id and s.que = 'resuelto')
       and not exists (select 1 from estook.aviso a
                        where a.tipo = 'appcc.sin_resolver' and a.clave = p.id::text)
     order by p.abierto_en
     limit 200
  `;
  let avisos = 0;
  for (const f of filas) {
    avisos += await avisar(
      contexto,
      {
        tipo: 'appcc.sin_resolver',
        organizacionId: f.organizacion_id,
        localId: f.local_id,
        clave: f.id,
        texto: () => avisoDeAppccSinResolver(f.titulo, `el ${f.desde}`),
        ir: '/servicio/appcc',
        quien: null,
      },
      await quienesPuedenRecibir(contexto, f.local_id, 'appcc.sin_resolver'),
    );
  }
  return avisos;
}

// ── Cómo queda cada día ──────────────────────────────────────────────────────

/** Qué días de la semana no se abría **ese día**: lo dice la versión del plan de entonces. */
async function losDiasQueNoAbria(
  contexto: Contexto,
  planes: ReadonlyMap<string, ElPlan>,
): Promise<(localId: string, dia: FechaOperativa) => boolean> {
  const versiones = await contexto.sql<
    { local_id: string; desde: string; no_abre: string | null }[]
  >`
    select local_id::text as local_id,
           to_char(aprobado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as desde,
           (contenido -> 'noAbreLos')::text as no_abre
      from estook.appcc_plan_aprobado
     where local_id = any (${comoLista([...planes.keys()])}::text::uuid[]) order by version desc
  `;
  const lista = versiones.flatMap((v) => {
    const plan = planes.get(v.local_id);
    if (plan === undefined) return [];
    return [
      {
        localId: v.local_id,
        desde: jornadaDe(new Date(v.desde), plan.zonaHoraria, horaDeCorte(plan.corte)),
        dias: v.no_abre === null ? [] : (JSON.parse(v.no_abre) as number[]),
      },
    ];
  });
  return (localId, dia) => {
    const suya = lista.find((v) => v.localId === localId && v.desde <= dia);
    return (suya?.dias ?? planes.get(localId)?.noAbreLos ?? []).includes(diaDeLaSemana(dia));
  };
}

export interface UnDiaDelMes {
  readonly dia: FechaOperativa;
  readonly estado: EstadoDelDia;
}

export interface LosDias {
  readonly dias: readonly UnDiaDelMes[];
  readonly registros: readonly UnRegistro[];
  readonly problemas: readonly UnProblema[];
}

/** El estado de cada día entre dos, con lo que lo explica. */
export async function losDias(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<LosDias> {
  const de = await losDiasDe(contexto, new Map([[localId, plan]]), desde, hasta);
  return de.get(localId) ?? { dias: [], registros: [], problemas: [] };
}

/** Los de varios locales a la vez, para el Centro de control (0239). */
export async function losDiasDe(
  contexto: Contexto,
  planes: ReadonlyMap<string, ElPlan>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<ReadonlyMap<string, LosDias>> {
  const registrosDe = await losRegistrosDe(contexto, planes, desde, hasta);
  const problemasDe = await losProblemasDe(contexto, planes, desde, hasta, false);
  const noAbria = await losDiasQueNoAbria(contexto, planes);
  const sinAbrir = new Set(
    (
      await contexto.sql<{ local_id: string; dia: string }[]>`
        select l::text as local_id, d::text as dia
          from unnest(${comoLista([...planes.keys()])}::text::uuid[]) l
         cross join lateral estook.appcc_dias_sin_abrir(l, ${desde}::date, ${hasta}::date) d
      `
    ).map((f) => `${f.local_id}·${f.dia}`),
  );
  return new Map(
    [...planes].map(([localId, plan]) => {
      const hoy = jornadaDe(contexto.ahora, plan.zonaHoraria, horaDeCorte(plan.corte));
      const registros = registrosDe.get(localId) ?? [];
      const problemas = problemasDe.get(localId) ?? [];
      // Lo de cada día se mira con lo de ese día: un año entero no repasa todo lo apuntado 365 veces.
      const deCadaDia = new Map<string, UnRegistro[]>();
      for (const r of losQueCuentan(registros)) {
        const suyos = deCadaDia.get(r.dia);
        if (suyos === undefined) deCadaDia.set(r.dia, [r]);
        else suyos.push(r);
      }
      const conProblema = new Map<string, number>();
      for (const p of problemas) conProblema.set(p.dia, (conProblema.get(p.dia) ?? 0) + 1);
      const dias: UnDiaDelMes[] = [];
      for (let dia = desde; dia <= hasta; dia = masDias(dia, 1)) {
        const suyos = deCadaDia.get(dia) ?? [];
        dias.push({
          dia,
          estado: comoQuedaElDia({
            dia,
            hoy,
            empezo: plan.empezoEl,
            noSeAbrio:
              noAbria(localId, dia) ||
              suyos.some((r) => r.que === 'no_se_abre') ||
              sinAbrir.has(`${localId}·${dia}`),
            tareas: loQueToca(plan, dia, suyos, true),
            registros: suyos,
            problemas: conProblema.get(dia) ?? 0,
          }),
        });
      }
      return [localId, { dias, registros, problemas }] as const;
    }),
  );
}

export { DIAS_DE_ANTES };

// ── Las llegadas de género ───────────────────────────────────────────────────

export interface ProductoQueLlega {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly esComida: boolean;
}

export interface UnaLlegada {
  readonly albaranId: string | null;
  readonly pedidoId: string | null;
  readonly proveedor: string;
  readonly dia: FechaOperativa;
  readonly llegoEn: string | null;
  readonly sueleLlegarA: string | null;
  readonly recibidoPor: string | null;
  readonly productos: readonly ProductoQueLlega[];
}

export async function lasLlegadas(
  contexto: Contexto,
  localId: string,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<readonly UnaLlegada[]> {
  return (await lasLlegadasDe(contexto, [localId], desde, hasta)).get(localId) ?? [];
}

export async function lasLlegadasDe(
  contexto: Contexto,
  locales: readonly string[],
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<ReadonlyMap<string, readonly UnaLlegada[]>> {
  const filas = await contexto.sql<
    {
      local_id: string;
      albaran_id: string | null;
      pedido_id: string | null;
      proveedor: string;
      dia: string;
      llego_en: string | null;
      suele: string | null;
      recibido_por: string | null;
      productos: string;
    }[]
  >`
    select l::text as local_id, albaran_id::text as albaran_id, pedido_id::text as pedido_id,
           proveedor, dia::text as dia,
           to_char(llego_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llego_en,
           to_char(suele_llegar_a, 'HH24:MI') as suele, recibido_por::text as recibido_por,
           productos::text as productos
      from unnest(${comoLista(locales)}::text::uuid[]) l
     cross join lateral estook.appcc_llegadas(l, ${desde}::date, ${hasta}::date)
     order by llego_en desc nulls last, suele_llegar_a nulls last, proveedor
  `;
  const de = new Map<string, UnaLlegada[]>(locales.map((id) => [id, []]));
  for (const f of filas) {
    de.get(f.local_id)?.push({
      albaranId: f.albaran_id,
      pedidoId: f.pedido_id,
      proveedor: f.proveedor,
      dia: fechaOperativa(f.dia),
      llegoEn: f.llego_en,
      sueleLlegarA: f.suele,
      recibidoPor: f.recibido_por,
      productos: (
        JSON.parse(f.productos) as {
          id: string;
          nombre: string;
          categoria: string | null;
          grupo: string | null;
        }[]
      ).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        categoria: p.categoria,
        esComida: esComida(p.categoria, p.grupo),
      })),
    });
  }
  return de;
}

/** El grupo de su categoría (0185): el que dice ella, o el de su nombre. */
export const esComida = (categoria: string | null, grupo: string | null) =>
  (grupo ?? (categoria === null ? 'comida' : elGrupoDeLaCategoria(categoria))) === 'comida';

export async function puedeDevolver(contexto: Contexto, localId: string): Promise<boolean> {
  const filas = await contexto.sql<{ puede: boolean }[]>`
    select estook.puede_editar('app.almacen', ${localId}::uuid)
       and estook.puede_editar('dato.precio_de_compra', ${localId}::uuid) as puede
  `;
  return filas[0]?.puede === true;
}
