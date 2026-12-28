import {
  enSuOrden,
  esAlergeno,
  fechaEnElLocal,
  fechaOperativa,
  horaDeCorte,
  horaEnElLocal,
  jornadaDe,
  type FechaOperativa,
  type FreidoraDelAppcc,
  type ProcesoDelAppcc,
  type TipoDeEtiqueta,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/**
 * Lo que comparten las lecturas y los comandos de la cocina en el APPCC (0238): los procesos con su tiempo,
 * las freidoras y las etiquetas. Todo mira antes si la base ya lo tiene (`hayCocina`, la migración 0201).
 */

interface ElReloj {
  readonly zonaHoraria: string;
  readonly corte: string;
}

export async function hayCocina(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.appcc_proceso') is not null as hay
  `;
  return filas[0]?.hay === true;
}

/**
 * **Quién apuntó cada cosa.** Un cocinero no lee las fichas del equipo, y la tablet no es nadie: sus nombres
 * salen de `appcc_las_caras`, y se ponen donde la lectura los dejó vacíos.
 */
export async function conSusNombres<T>(contexto: Contexto, localId: string, leido: T): Promise<T> {
  if (!(await hayCocina(contexto))) return leido;
  const filas = await contexto.sql<{ persona_id: string; nombre: string }[]>`
    select persona_id::text as persona_id, nombre from estook.appcc_las_caras(${localId}::uuid)
  `;
  const nombres = new Map(filas.map((f) => [f.persona_id, f.nombre]));
  const poner = (valor: unknown): unknown => {
    if (Array.isArray(valor)) return valor.map(poner);
    if (typeof valor !== 'object' || valor === null) return valor;
    const con = Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, poner(v)]));
    if (con['quien'] === null && typeof con['personaId'] === 'string') {
      con['quien'] = nombres.get(con['personaId']) ?? null;
    }
    return con;
  };
  return poner(leido) as T;
}

export async function lasFreidorasDe(
  contexto: Contexto,
  locales: readonly string[],
): Promise<ReadonlyMap<string, readonly FreidoraDelAppcc[]>> {
  const de = new Map<string, FreidoraDelAppcc[]>(locales.map((id) => [id, []]));
  if (!(await hayCocina(contexto))) return de;
  const filas = await contexto.sql<
    { local_id: string; id: string; nombre: string; desde: string; hasta: string | null }[]
  >`
    select local_id::text as local_id, id::text as id, nombre, desde::text as desde,
           hasta::text as hasta
      from estook.appcc_freidora where local_id = any (${comoLista(locales)}::text::uuid[])
     order by orden, desde, id
  `;
  for (const f of filas) {
    de.get(f.local_id)?.push({
      id: f.id,
      nombre: f.nombre,
      desde: fechaOperativa(f.desde),
      hasta: f.hasta === null ? null : fechaOperativa(f.hasta),
    });
  }
  return de;
}

/** El día que se cambió el aceite de cada una, la última vez. */
export async function cuandoSeCambioElAceite(
  contexto: Contexto,
  localId: string,
): Promise<ReadonlyMap<string, string>> {
  const filas = await contexto.sql<{ id: string; dia: string }[]>`
    select r.freidora_id::text as id, max(r.dia)::text as dia
      from estook.appcc_registro r
     where r.local_id = ${localId}::uuid and r.que = 'aceite' and r.aceite = 'cambiado'
     group by r.freidora_id
  `;
  return new Map(filas.map((f) => [f.id, f.dia]));
}

// ── Lo que lleva su tiempo ───────────────────────────────────────────────────

export interface UnProceso {
  readonly id: string;
  readonly dia: FechaOperativa;
  readonly que: ProcesoDelAppcc;
  readonly nombre: string;
  readonly limite: number | null;
  readonly elaboracionId: string | null;
  readonly platoId: string | null;
  readonly productoId: string | null;
  readonly loteId: string | null;
  /** Dónde se deja: «Cámara de pescado». */
  readonly donde: string | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly empezoEn: string;
  readonly hasta: string;
  readonly fin: {
    readonly como: 'bien' | 'mal' | 'quitado';
    readonly grados: number | null;
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly hora: string;
    readonly minutos: number;
  } | null;
}

/** Los de esos días y, además, los que siguen en marcha. */
export async function losProcesos(
  contexto: Contexto,
  localId: string,
  plan: Pick<ElReloj, 'zonaHoraria'>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
  tambienLosEnMarcha = true,
): Promise<readonly UnProceso[]> {
  if (!(await hayCocina(contexto))) return [];
  const filas = await contexto.sql<
    {
      id: string;
      dia: string;
      que: ProcesoDelAppcc;
      nombre: string;
      limite: string | null;
      elaboracion_id: string | null;
      plato_id: string | null;
      producto_id: string | null;
      lote_id: string | null;
      donde: string | null;
      persona_id: string | null;
      quien: string | null;
      empezo_en: string;
      hasta: string;
      como: 'bien' | 'mal' | 'quitado' | null;
      grados: string | null;
      acabo_id: string | null;
      acabo: string | null;
      acabo_en: string | null;
    }[]
  >`
    select p.id::text as id, p.dia::text as dia, p.que, p.nombre, p.limite::text as limite,
           p.elaboracion_id::text as elaboracion_id, p.plato_id::text as plato_id,
           p.producto_id::text as producto_id, p.lote_id::text as lote_id, e.nombre as donde,
           p.persona_id::text as persona_id, q.nombre as quien,
           to_char(p.empezo_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as empezo_en,
           to_char(p.hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as hasta,
           f.como, f.grados::text as grados, f.persona_id::text as acabo_id, a.nombre as acabo,
           to_char(f.hecho_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as acabo_en
      from estook.appcc_proceso p
      left join estook.appcc_proceso_fin f on f.proceso_id = p.id
      left join estook.appcc_equipo e on e.id = p.equipo_id
      left join estook.persona q on q.id = p.persona_id
      left join estook.persona a on a.id = f.persona_id
     where p.local_id = ${localId}::uuid
       and (p.dia between ${desde}::date and ${hasta}::date
            or (${tambienLosEnMarcha} and f.proceso_id is null))
     order by p.hasta, p.empezo_en, p.id
  `;
  const hora = (en: string) => horaEnElLocal(new Date(en), plan.zonaHoraria);
  return filas.map((f) => ({
    id: f.id,
    dia: fechaOperativa(f.dia),
    que: f.que,
    nombre: f.nombre,
    limite: f.limite === null ? null : Number(f.limite),
    elaboracionId: f.elaboracion_id,
    platoId: f.plato_id,
    productoId: f.producto_id,
    loteId: f.lote_id,
    donde: f.donde,
    personaId: f.persona_id,
    quien: f.quien,
    hora: hora(f.empezo_en),
    empezoEn: f.empezo_en,
    hasta: f.hasta,
    fin:
      f.como === null || f.acabo_en === null
        ? null
        : {
            como: f.como,
            grados: f.grados === null ? null : Number(f.grados),
            personaId: f.acabo_id,
            quien: f.acabo,
            hora: hora(f.acabo_en),
            minutos: Math.max(
              0,
              Math.trunc((Date.parse(f.acabo_en) - Date.parse(f.empezo_en)) / 60_000),
            ),
          },
  }));
}

// ── Las etiquetas ────────────────────────────────────────────────────────────

export interface UnaEtiqueta {
  readonly id: string;
  readonly dia: FechaOperativa;
  readonly tipo: TipoDeEtiqueta;
  readonly nombre: string;
  readonly elaboracionId: string | null;
  readonly platoId: string | null;
  readonly productoId: string | null;
  readonly codigo: string;
  readonly cantidad: string | null;
  readonly alergenos: readonly string[];
  readonly limite: number | null;
  readonly llegoEl: string | null;
  readonly hechoEn: string;
  readonly hora: string;
  readonly caducaEn: string;
  /** El día que caduca, en el local. */
  readonly caducaEl: FechaOperativa;
  readonly conHora: boolean;
  readonly pegatinas: number;
  readonly personaId: string | null;
  readonly quien: string | null;
}

export async function lasEtiquetas(
  contexto: Contexto,
  localId: string,
  plan: Pick<ElReloj, 'zonaHoraria'>,
  cuales:
    { readonly desde: FechaOperativa; readonly hasta: FechaOperativa } | { readonly id: string },
): Promise<readonly UnaEtiqueta[]> {
  if (!(await hayCocina(contexto))) return [];
  const id = 'id' in cuales ? cuales.id : null;
  const desde = 'id' in cuales ? null : cuales.desde;
  const hasta = 'id' in cuales ? null : cuales.hasta;
  const filas = await contexto.sql<
    {
      id: string;
      dia: string;
      tipo: TipoDeEtiqueta;
      nombre: string;
      elaboracion_id: string | null;
      plato_id: string | null;
      producto_id: string | null;
      codigo: string;
      cantidad: string | null;
      alergenos: string;
      limite: string | null;
      llego_el: string | null;
      hecho_en: string;
      caduca_en: string;
      con_hora: boolean;
      pegatinas: number;
      persona_id: string | null;
      quien: string | null;
    }[]
  >`
    select e.id::text as id, e.dia::text as dia, e.tipo, e.nombre,
           e.elaboracion_id::text as elaboracion_id, e.plato_id::text as plato_id,
           e.producto_id::text as producto_id, e.codigo, e.cantidad,
           to_json(e.alergenos)::text as alergenos, e.limite::text as limite,
           e.llego_el::text as llego_el,
           to_char(e.hecho_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as hecho_en,
           to_char(e.caduca_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as caduca_en,
           e.con_hora, e.pegatinas, e.persona_id::text as persona_id, p.nombre as quien
      from estook.appcc_etiqueta e
      left join estook.persona p on p.id = e.persona_id
     where e.local_id = ${localId}::uuid
       and (${id}::uuid is null or e.id = ${id}::uuid)
       and (${desde}::date is null or e.dia between ${desde}::date and ${hasta}::date)
     order by e.hecho_en, e.apuntado_en, e.id
     limit 5000
  `;
  return filas.map((f) => ({
    id: f.id,
    dia: fechaOperativa(f.dia),
    tipo: f.tipo,
    nombre: f.nombre,
    elaboracionId: f.elaboracion_id,
    platoId: f.plato_id,
    productoId: f.producto_id,
    codigo: f.codigo,
    cantidad: f.cantidad,
    alergenos: enSuOrden((JSON.parse(f.alergenos) as string[]).filter(esAlergeno)),
    limite: f.limite === null ? null : Number(f.limite),
    llegoEl: f.llego_el,
    hechoEn: f.hecho_en,
    hora: horaEnElLocal(new Date(f.hecho_en), plan.zonaHoraria),
    caducaEn: f.caduca_en,
    caducaEl: fechaEnElLocal(new Date(f.caduca_en), plan.zonaHoraria),
    conHora: f.con_hora,
    pegatinas: f.pegatinas,
    personaId: f.persona_id,
    quien: f.quien,
  }));
}

/** El día del local en este momento. */
export const elDiaDeHoy = (contexto: Contexto, plan: ElReloj) =>
  jornadaDe(contexto.ahora, plan.zonaHoraria, horaDeCorte(plan.corte));
