import {
  avisoDePapelQueCaduca,
  COMO_ES_EL_PAPEL,
  comoEstaElPapel,
  DIAS_ANTES_DE_QUE_CADUQUE,
  fechaOperativa,
  INSTRUCCIONES_DEL_APPCC,
  losPapelesQueSalen,
  losPeligros,
  loQueHaCambiadoEnElPlan,
  type ComoEstaElPapel,
  type FechaOperativa,
  type InstruccionDelAppcc,
  type LoQueSabeElPlan,
  type PapelDelAppcc,
  type PeligroDelAppcc,
  type UnCambioDelPlan,
  type UnPeligro,
} from '@estook/dominio';
import type { ElPlan } from './appcc.ts';
import { avisar, quienesPuedenRecibir, quienesPuedenRecibirConPermiso } from './avisos.ts';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/**
 * Lo que comparten las lecturas y los comandos de Sanidad en el APPCC (0239): los papeles, lo que ha leído
 * cada uno, lo que sabe el plan escrito y los lotes. **La API puede ir antes que la migración 0202**.
 */

export async function haySanidad(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.appcc_papel') is not null as hay
  `;
  return filas[0]?.hay === true;
}

// ── Los papeles ──────────────────────────────────────────────────────────────

export interface UnPapel {
  readonly id: string;
  readonly localId: string;
  readonly que: PapelDelAppcc;
  /** De quién es la formación. */
  readonly dePersonaId: string | null;
  readonly de: string | null;
  readonly fecha: FechaOperativa;
  readonly caducaEl: FechaOperativa | null;
  readonly detalle: string | null;
  readonly clave: string | null;
  readonly tipo: string | null;
  /** Quién lo puso. El nombre lo pone `conSusNombres`. */
  readonly personaId: string | null;
  readonly quien: string | null;
}

/** Los que hay puestos, lo último primero. */
export async function losPapeles(
  contexto: Contexto,
  locales: readonly string[],
): Promise<readonly UnPapel[]> {
  const filas = await contexto.sql<
    {
      id: string;
      local_id: string;
      que: PapelDelAppcc;
      de_quien: string | null;
      de: string | null;
      fecha: string;
      caduca: string | null;
      detalle: string | null;
      clave: string | null;
      tipo: string | null;
      puesto_por: string | null;
    }[]
  >`
    select id::text as id, local_id::text as local_id, que, persona_id::text as de_quien, de,
           fecha::text as fecha, caduca_el::text as caduca, detalle, clave, tipo,
           puesto_por::text as puesto_por
      from estook.appcc_papel
     where local_id = any (${comoLista(locales)}::text::uuid[]) and quitado_en is null
     order by fecha desc, puesto_en desc, id
  `;
  return filas.map((f) => ({
    id: f.id,
    localId: f.local_id,
    que: f.que,
    dePersonaId: f.de_quien,
    de: f.de,
    fecha: fechaOperativa(f.fecha),
    caducaEl: f.caduca === null ? null : fechaOperativa(f.caduca),
    detalle: f.detalle,
    clave: f.clave,
    tipo: f.tipo,
    personaId: f.puesto_por,
    quien: null,
  }));
}

export interface PapelDelLocal {
  readonly que: PapelDelAppcc;
  readonly estado: ComoEstaElPapel;
  /** El último primero. De las fichas de limpieza cuentan todas. */
  readonly papeles: readonly UnPapel[];
}

/** Los del local, con los que salen siempre aunque falten. */
export function losDelLocal(
  plan: Pick<ElPlan, 'hace' | 'freidoras' | 'apuntaTemperaturas'>,
  papeles: readonly UnPapel[],
  hoy: FechaOperativa,
): readonly PapelDelLocal[] {
  const siempre = losPapelesQueSalen({
    hace: plan.hace,
    freidoras: plan.freidoras.filter((f) => f.hasta === null).length,
    apuntaTemperaturas: plan.apuntaTemperaturas,
  });
  const sueltos = papeles.filter((p) => p.dePersonaId === null).map((p) => p.que);
  return [...new Set([...siempre, ...sueltos])].map((que) => {
    const suyos = papeles.filter((p) => p.que === que);
    return { que, estado: comoEstaElPapel(que, suyos[0] ?? null, hoy), papeles: suyos };
  });
}

// ── El equipo ────────────────────────────────────────────────────────────────

export interface PersonaDelAppcc {
  readonly personaId: string;
  readonly nombre: string;
  readonly rol: string;
  readonly desde: string | null;
  /** Quien lleva el plan necesita, además, formación en APPCC. */
  readonly llevaElPlan: boolean;
  readonly formacion: UnPapel | null;
  readonly enAppcc: UnPapel | null;
  readonly estado: ComoEstaElPapel;
  /** Las instrucciones que le faltan por leer. Vacío en quien no hace nada del APPCC. */
  readonly porLeer: readonly InstruccionDelAppcc[];
}

export interface QuienLaHaLeido {
  readonly instruccion: string;
  readonly personaId: string;
}

export async function loLeido(
  contexto: Contexto,
  localId: string,
): Promise<readonly QuienLaHaLeido[]> {
  const filas = await contexto.sql<{ instruccion: string; persona_id: string }[]>`
    select instruccion, persona_id::text as persona_id from estook.appcc_leido
     where local_id = ${localId}::uuid order by leido_en, persona_id
  `;
  return filas.map((f) => ({ instruccion: f.instruccion, personaId: f.persona_id }));
}

/** Quien hace algo del APPCC: se le encarga algo, lleva una zona, o lo lleva entero. */
export function hacenAlgo(plan: ElPlan, llevan: ReadonlySet<string>): ReadonlySet<string> {
  return new Set([
    ...plan.encargados.map((e) => e.personaId),
    ...plan.zonas.flatMap((z) => (z.hasta === null && z.personaId !== null ? [z.personaId] : [])),
    ...llevan,
  ]);
}

export async function elEquipoDelAppcc(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  papeles: readonly UnPapel[],
  leido: readonly QuienLaHaLeido[],
  hoy: FechaOperativa,
): Promise<readonly PersonaDelAppcc[]> {
  const filas = await contexto.sql<
    { persona_id: string; nombre: string; rol: string; desde: string | null }[]
  >`
    select persona_id::text as persona_id, nombre, rol, desde::text as desde
      from estook.appcc_el_equipo(${localId}::uuid)
  `;
  const llevan = new Set(
    (await quienesPuedenRecibirConPermiso(contexto, localId, 'accion.llevar_appcc')).map(
      (q) => q.personaId,
    ),
  );
  const conAlgo = hacenAlgo(plan, llevan);
  return filas.map((f) => {
    const suyo = (que: PapelDelAppcc) =>
      papeles.find((p) => p.que === que && p.dePersonaId === f.persona_id) ?? null;
    const formacion = suyo('formacion');
    const enAppcc = suyo('formacion_appcc');
    return {
      personaId: f.persona_id,
      nombre: f.nombre,
      rol: f.rol,
      desde: f.desde,
      llevaElPlan: llevan.has(f.persona_id),
      formacion,
      enAppcc,
      // Quien tiene la del APPCC ya ha pasado por la de higiene.
      estado: comoEstaElPapel('formacion', formacion ?? enAppcc, hoy),
      porLeer: conAlgo.has(f.persona_id)
        ? INSTRUCCIONES_DEL_APPCC.filter(
            (i) => !leido.some((l) => l.instruccion === i && l.personaId === f.persona_id),
          )
        : [],
    };
  });
}

// ── El plan escrito ──────────────────────────────────────────────────────────

/** Lo que el plan sabe hoy: lo que se dijo al prepararlo, y la carta de ahora. */
export async function loQueSabe(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  noLlevan: LoQueSabeElPlan['noLlevan'],
): Promise<LoQueSabeElPlan> {
  // La carta y las elaboraciones, por la función: quien lleva el APPCC puede no ver los escandallos.
  const filas = await contexto.sql<{ que: 'plato' | 'elaboracion'; nombre: string }[]>`
    select que, nombre from estook.appcc_lo_que_se_cocina(${localId}::uuid)
  `;
  const vivos = <C extends { readonly hasta: FechaOperativa | null }>(cosas: readonly C[]) =>
    cosas.filter((c) => c.hasta === null);
  return {
    hace: plan.hace,
    apuntaTemperaturas: plan.apuntaTemperaturas,
    equipos: vivos(plan.equipos),
    zonas: vivos(plan.zonas),
    freidoras: vivos(plan.freidoras),
    platos: filas.filter((f) => f.que === 'plato').map((f) => f.nombre),
    elaboraciones: filas.filter((f) => f.que === 'elaboracion').map((f) => f.nombre),
    noLlevan,
  };
}

export interface LoAprobado {
  readonly version: number;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly en: string;
  /** Nulo si se aprobó antes de que el plan tuviera los peligros escritos (0239). */
  readonly peligros: readonly UnPeligro[] | null;
  readonly noLlevan: LoQueSabeElPlan['noLlevan'];
}

export async function loAprobado(contexto: Contexto, localId: string): Promise<LoAprobado | null> {
  const filas = await contexto.sql<
    {
      version: number;
      persona_id: string | null;
      en: string;
      peligros: string | null;
      no_llevan: string | null;
    }[]
  >`
    select version, aprobado_por::text as persona_id,
           to_char(aprobado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as en,
           (contenido -> 'peligros')::text as peligros, (contenido -> 'noLlevan')::text as no_llevan
      from estook.appcc_plan_aprobado where local_id = ${localId}::uuid
     order by version desc limit 1
  `;
  const f = filas[0];
  if (f === undefined) return null;
  return {
    version: f.version,
    personaId: f.persona_id,
    quien: null,
    en: f.en,
    peligros: f.peligros === null ? null : (JSON.parse(f.peligros) as UnPeligro[]),
    noLlevan: f.no_llevan === null ? [] : (JSON.parse(f.no_llevan) as LoQueSabeElPlan['noLlevan']),
  };
}

export interface LoQueHayQueRevisar {
  readonly cambios: readonly UnCambioDelPlan[];
  /** El plan se aprobó antes de tener los peligros escritos: hay que darlos por buenos una vez. */
  readonly sinPeligros: boolean;
}

export function loQueHayQueRevisar(
  aprobado: LoAprobado | null,
  sabe: LoQueSabeElPlan,
): LoQueHayQueRevisar {
  return {
    cambios: loQueHaCambiadoEnElPlan(aprobado?.peligros ?? null, losPeligros(sabe)),
    sinPeligros: aprobado !== null && aprobado.peligros === null,
  };
}

export type NoLleva = { readonly plato: string; readonly peligro: PeligroDelAppcc };

// ── De un lote al plato ──────────────────────────────────────────────────────

export interface UnLote {
  readonly id: string;
  readonly productoId: string;
  readonly producto: string;
  readonly codigo: string | null;
  readonly unidad: string;
  readonly recibidoEl: FechaOperativa;
  readonly caducaEl: FechaOperativa | null;
  readonly congelado: boolean;
  readonly cantidad: number | null;
  /** Lo que queda. Cero si ya se quitó; nulo si no se sabe. */
  readonly queda: number | null;
  readonly albaranId: string | null;
  readonly albaran: string | null;
  readonly proveedor: string | null;
  readonly llegoEn: string | null;
}

export async function buscarLotes(
  contexto: Contexto,
  localId: string,
  cuales: { readonly texto: string } | { readonly ids: readonly string[] },
): Promise<readonly UnLote[]> {
  const texto = 'texto' in cuales ? cuales.texto : null;
  const ids = 'ids' in cuales ? comoLista(cuales.ids) : null;
  const filas = await contexto.sql<
    {
      id: string;
      producto_id: string;
      producto: string;
      codigo: string | null;
      unidad: string;
      recibido: string;
      caduca: string | null;
      congelado: boolean;
      cantidad: string | null;
      queda: string | null;
      quitado: string | null;
      albaran_id: string | null;
      albaran: string | null;
      proveedor: string | null;
      llego_en: string | null;
    }[]
  >`
    select lote_id::text as id, producto_id::text as producto_id, producto, codigo, unidad,
           recibido_el::text as recibido, caduca_el::text as caduca, congelado_el is not null as congelado,
           cantidad::text as cantidad, queda::text as queda, quitado, albaran_id::text as albaran_id,
           albaran, proveedor,
           to_char(llego_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llego_en
      from estook.appcc_buscar_lotes(${localId}::uuid, ${texto}, ${ids}::text::uuid[])
  `;
  return filas.map((f) => ({
    id: f.id,
    productoId: f.producto_id,
    producto: f.producto,
    codigo: f.codigo,
    unidad: f.unidad,
    recibidoEl: fechaOperativa(f.recibido),
    caducaEl: f.caduca === null ? null : fechaOperativa(f.caduca),
    congelado: f.congelado,
    cantidad: f.cantidad === null ? null : Number(f.cantidad),
    queda: f.quitado !== null ? 0 : f.queda === null ? null : Math.max(0, Number(f.queda)),
    albaranId: f.albaran_id,
    albaran: f.albaran,
    proveedor: f.proveedor,
    llegoEn: f.llego_en,
  }));
}

export interface LoServido {
  readonly platoId: string | null;
  readonly plato: string;
  readonly dia: FechaOperativa;
  readonly servidos: number;
}

export async function loServidoDeLosLotes(
  contexto: Contexto,
  localId: string,
  lotes: readonly string[],
): Promise<readonly LoServido[]> {
  const filas = await contexto.sql<
    { plato_id: string | null; plato: string; dia: string; servidos: string }[]
  >`
    select plato_id::text as plato_id, plato, dia::text as dia, servidos::text as servidos
      from estook.appcc_servido_de_los_lotes(${localId}::uuid, ${comoLista(lotes)}::text::uuid[])
  `;
  return filas.map((f) => ({
    platoId: f.plato_id,
    plato: f.plato,
    dia: fechaOperativa(f.dia),
    servidos: Number(f.servidos),
  }));
}

// ── Retirar un producto ──────────────────────────────────────────────────────

export interface UnaRetirada {
  readonly id: string;
  readonly dia: FechaOperativa;
  readonly productoId: string | null;
  readonly nombre: string;
  readonly codigo: string | null;
  readonly proveedor: string | null;
  readonly aviso: 'proveedor' | 'sanidad' | 'nuestro';
  readonly lotes: readonly string[];
  /** Lo que se sabía al abrirla. */
  readonly contenido: LoQueSeSabiaAlRetirar;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly abiertaEn: string;
  readonly pasos: readonly {
    readonly paso: 'venta' | 'apartar' | 'sanidad' | 'destino' | 'expediente';
    readonly como: 'hecho' | 'no_hace_falta' | 'devuelto' | 'destruido';
    readonly texto: string | null;
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly en: string;
  }[];
}

export interface LoQueSeSabiaAlRetirar {
  readonly albaran: string | null;
  readonly llegoEn: string | null;
  readonly llego: number | null;
  readonly queda: number | null;
  readonly unidad: string;
  /** Lo que se había hecho con él y todavía valía: «6 raciones de Merluza». */
  readonly hecho: readonly string[];
  readonly platos: readonly {
    readonly platoId: string | null;
    readonly nombre: string;
    readonly servidos: number | null;
  }[];
  readonly desde: string | null;
  readonly hasta: string | null;
}

export async function lasRetiradas(
  contexto: Contexto,
  localId: string,
  cuales: { readonly id: string } | { readonly abiertas: true } | { readonly todas: true },
): Promise<readonly UnaRetirada[]> {
  const id = 'id' in cuales ? cuales.id : null;
  const abiertas = 'abiertas' in cuales;
  const filas = await contexto.sql<
    {
      id: string;
      dia: string;
      producto_id: string | null;
      nombre: string;
      codigo: string | null;
      proveedor: string | null;
      aviso: UnaRetirada['aviso'];
      lotes: string;
      contenido: string;
      persona_id: string | null;
      en: string;
      pasos: string;
    }[]
  >`
    select r.id::text as id, r.dia::text as dia, r.producto_id::text as producto_id, r.nombre, r.codigo,
           r.proveedor, r.aviso, to_json(r.lotes)::text as lotes, r.contenido::text as contenido,
           r.abierta_por::text as persona_id,
           to_char(r.abierta_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as en,
           coalesce((
             select json_agg(json_build_object(
                      'paso', p.paso, 'como', p.como, 'texto', p.texto, 'personaId', p.persona_id,
                      'quien', null,
                      'en', to_char(p.hecho_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
                      order by p.hecho_en)
               from estook.appcc_retirada_paso p where p.retirada_id = r.id), '[]'::json)::text as pasos
      from estook.appcc_retirada r
     where r.local_id = ${localId}::uuid and (${id}::uuid is null or r.id = ${id}::uuid)
       and (not ${abiertas} or not exists (
              select 1 from estook.appcc_retirada_paso p
               where p.retirada_id = r.id and p.paso = 'expediente'))
     order by r.abierta_en desc
     limit 200
  `;
  return filas.map((f) => ({
    id: f.id,
    dia: fechaOperativa(f.dia),
    productoId: f.producto_id,
    nombre: f.nombre,
    codigo: f.codigo,
    proveedor: f.proveedor,
    aviso: f.aviso,
    lotes: JSON.parse(f.lotes) as string[],
    contenido: JSON.parse(f.contenido) as LoQueSeSabiaAlRetirar,
    personaId: f.persona_id,
    quien: null,
    abiertaEn: f.en,
    pasos: JSON.parse(f.pasos) as UnaRetirada['pasos'],
  }));
}

// ── El aviso de lo que caduca ────────────────────────────────────────────────

/**
 * Lo llama el reloj cada hora, ya como el sistema. **Una sola vez por papel**, y solo de los que caducan de
 * verdad: los demás no se vuelven a pedir.
 */
export async function avisarDeLosPapeles(
  contexto: Contexto,
  organizaciones: readonly string[],
): Promise<number> {
  if (organizaciones.length === 0 || !(await haySanidad(contexto))) return 0;
  const filas = await contexto.sql<
    {
      id: string;
      local_id: string;
      organizacion_id: string;
      que: PapelDelAppcc;
      persona: string | null;
      dias: number;
    }[]
  >`
    select p.id::text as id, p.local_id::text as local_id, l.organizacion_id::text as organizacion_id,
           p.que, q.nombre as persona,
           (toca.el - (${contexto.ahora.toISOString()}::timestamptz at time zone l.zona_horaria)::date)::int
             as dias
      from estook.appcc_papel p
      join estook.local l on l.id = p.local_id
      left join estook.persona q on q.id = p.persona_id
      cross join lateral (
        select coalesce(p.caduca_el, case when p.que = 'termometro' then p.fecha + 365 end) as el
      ) toca
     where p.quitado_en is null and l.activo and not l.es_ejemplo
       and l.organizacion_id = any (${comoLista(organizaciones)}::text::uuid[])
       and toca.el - (${contexto.ahora.toISOString()}::timestamptz at time zone l.zona_horaria)::date
             between 0 and ${DIAS_ANTES_DE_QUE_CADUQUE}
       -- Con uno más nuevo ya puesto, el de antes no se renueva.
       and not exists (
             select 1 from estook.appcc_papel n
              where n.local_id = p.local_id and n.que = p.que and n.quitado_en is null
                and n.persona_id is not distinct from p.persona_id and n.fecha > p.fecha)
       and not exists (select 1 from estook.aviso a
                        where a.tipo = 'appcc.papel' and a.clave = p.id::text)
     order by toca.el
     limit 200
  `;
  let avisos = 0;
  for (const f of filas) {
    const nombre = COMO_ES_EL_PAPEL[f.que].nombre;
    avisos += await avisar(
      contexto,
      {
        tipo: 'appcc.papel',
        organizacionId: f.organizacion_id,
        localId: f.local_id,
        clave: f.id,
        texto: () =>
          avisoDePapelQueCaduca(f.persona === null ? nombre : `${nombre} de ${f.persona}`, f.dias),
        ir: '/servicio/appcc/papeles',
        quien: null,
      },
      await quienesPuedenRecibir(contexto, f.local_id, 'appcc.papel'),
    );
  }
  return avisos;
}
