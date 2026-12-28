import { z } from 'zod';
import {
  celdaDeCsv,
  comoVaElMes,
  cantidad,
  conUnidad,
  diasEntre,
  elAvisoParaSanidad,
  elLunesDe,
  elPlanEscrito,
  elPorCientoDelAppcc,
  fechaEnElLocal,
  fechaOperativa,
  horaDeCorte,
  horaEnElLocal,
  jornadaDe,
  loQuePasaAHacer,
  loQueSeHizo,
  loQueSeRevisa,
  loQueSigue,
  loQueSigueEnFrase,
  loQueToca,
  losQueCuentan,
  masDias,
  NOMBRE_DE_QUIEN_AVISA,
  NOMBRE_DEL_PASO_DE_LA_RETIRADA,
  VA_BIEN_DESDE,
  type ComoEstaElPapel,
  type ElPlanEscrito,
  type FechaOperativa,
  type InstruccionDelAppcc,
  type PapelDelAppcc,
  type QueHayQueMirar,
  type UnCambioDelPlan,
} from '@estook/dominio';
import {
  documentoParaSanidad,
  hojaDeUnLote,
  type ApartadoEnPapel,
  type FilaEnPapel,
} from '@estook/documentos';
import { SEGUNDOS_DEL_ENLACE_DE_LA_HOJA } from '../../infraestructura/almacen.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { losAgotadosDelLocal } from '../agotados.ts';
import { losAlergenosDeLosPlatos } from '../appcc-alergenos.ts';
import { conSusNombres, elDiaDeHoy } from '../appcc-cocina.ts';
import {
  APARTADOS_PARA_SANIDAD,
  losApartados,
  type ApartadoParaSanidad,
  type UnApartado,
} from '../appcc-para-sanidad.ts';
import {
  buscarLotes,
  elEquipoDelAppcc,
  haySanidad,
  lasRetiradas,
  loAprobado,
  loLeido,
  loQueHayQueRevisar,
  loQueSabe,
  losDelLocal,
  losPapeles,
  loServidoDeLosLotes,
  type PapelDelLocal,
  type PersonaDelAppcc,
  type UnaRetirada,
  type UnLote,
  type UnPapel,
} from '../appcc-sanidad.ts';
import type { losProblemas, UnRegistro } from '../appcc.ts';
import {
  DIAS_DE_ANTES,
  elPlanDe,
  elPlanOFallo,
  hayAppcc,
  lasLlegadas,
  lasLlegadasDe,
  loQuePuedeEnElAppcc,
  losDias,
  losDiasDe,
  losPlanesDe,
  losProblemasDe,
  losRegistros,
  losRegistrosDe,
  soloQuienApunta,
  type ElPlan,
  type UnDiaDelMes,
} from '../appcc.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { enBase64, hacerElPdf, hechoEl, laMarcaDelLocal, type UnPdf } from '../documentos.ts';
import { diaEnLargo } from '../como-se-dice-el-appcc.ts';
import { laOrganizacionEsDeGestion } from '../pago.ts';
import { misLocalesDelCentro } from './centro-de-control.ts';
import { comoLista } from '../listas.ts';
import { loQuePuedeEnVarios } from '../lo-que-puede.ts';

/**
 * Lo que enseña el APPCC para Sanidad (0239): los papeles, el plan escrito, el repaso del mes, de un lote al
 * plato, lo que se le da al inspector, el Panel y el Centro de control.
 */

async function queYaEste(contexto: Contexto): Promise<void> {
  if (!(await haySanidad(contexto))) {
    throw new FalloDeAplicacion('fallo_nuestro', {
      porque: 'Esto se está preparando en este local. Prueba dentro de un rato.',
    });
  }
}

const elDia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'El día se escribe así: 2026-12-04.');

// ── Papeles ──────────────────────────────────────────────────────────────────

type ConEnlace = Omit<UnPapel, 'clave' | 'localId'> & { readonly enlace: string | null };

export interface LosPapelesDelAppcc {
  readonly listo: boolean;
  readonly hoy: string;
  readonly puede: { readonly pone: boolean; readonly configura: boolean };
  readonly plan: {
    readonly version: number;
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly dia: string;
    readonly hayQueRevisarlo: boolean;
  } | null;
  readonly delLocal: readonly {
    readonly que: PapelDelAppcc;
    readonly estado: ComoEstaElPapel;
    readonly papeles: readonly ConEnlace[];
  }[];
  readonly delEquipo: readonly (Omit<PersonaDelAppcc, 'formacion' | 'enAppcc'> & {
    readonly papeles: readonly ConEnlace[];
  })[];
}

/** Los papeles son de quien los guarda: se firman cada vez y duran minutos. */
async function losEnlacesDeLosPapeles(
  contexto: Contexto,
  papeles: readonly UnPapel[],
): Promise<(p: UnPapel) => ConEnlace> {
  const claves = papeles.flatMap((p) => (p.clave === null ? [] : [p.clave]));
  const enlaces =
    contexto.almacen === null || claves.length === 0
      ? new Map<string, string>()
      : await contexto.almacen.enlaces(claves, SEGUNDOS_DEL_ENLACE_DE_LA_HOJA);
  return ({ clave, localId: _, ...p }) => ({
    ...p,
    enlace: clave === null ? null : (enlaces.get(clave) ?? null),
  });
}

export const appccLosPapeles = consulta<Record<string, never>, LosPapelesDelAppcc>({
  nombre: 'appcc_los_papeles',
  entrada: z.object({}).strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const hoy = elDiaDeHoy(contexto, plan);
    const puede = await loQuePuedeEnElAppcc(contexto, localId);
    if (!(await haySanidad(contexto))) {
      return {
        listo: false,
        hoy,
        puede: { pone: false, configura: false },
        plan: null,
        delLocal: [],
        delEquipo: [],
      };
    }
    const papeles = await losPapeles(contexto, [localId]);
    const leido = await loLeido(contexto, localId);
    const equipo = await elEquipoDelAppcc(contexto, localId, plan, papeles, leido, hoy);
    const aprobado = await loAprobado(contexto, localId);
    const revisar = loQueHayQueRevisar(
      aprobado,
      await loQueSabe(contexto, localId, plan, aprobado?.noLlevan ?? []),
    );
    const conEnlace = await losEnlacesDeLosPapeles(contexto, papeles);
    const pone = await contexto.sql<{ pone: boolean }[]>`
      select estook.puede_editar('accion.llevar_appcc', ${localId}::uuid) as pone
    `;
    return conSusNombres(contexto, localId, {
      listo: true,
      hoy,
      puede: { pone: pone[0]?.pone === true, configura: puede.configura },
      plan:
        aprobado === null
          ? null
          : {
              version: plan.version,
              personaId: aprobado.personaId,
              quien: null,
              dia: fechaEnElLocal(new Date(aprobado.en), plan.zonaHoraria),
              hayQueRevisarlo: revisar.sinPeligros || revisar.cambios.length > 0,
            },
      delLocal: losDelLocal(plan, papeles, hoy).map((p: PapelDelLocal) => ({
        ...p,
        papeles: p.papeles.map(conEnlace),
      })),
      delEquipo: equipo.map(({ formacion, enAppcc, ...e }) => ({
        ...e,
        papeles: [formacion, enAppcc].filter((p) => p !== null).map(conEnlace),
      })),
    });
  },
});

// ── Las instrucciones ────────────────────────────────────────────────────────

export interface QuienHaLeido {
  readonly listo: boolean;
  readonly leido: readonly {
    readonly instruccion: InstruccionDelAppcc;
    readonly personas: readonly { readonly personaId: string; readonly quien: string | null }[];
  }[];
}

/** Quién ha leído cada una. La ve cualquiera que haga algo del APPCC, como la hoja colgada en la cocina. */
export const appccLasInstrucciones = consulta<Record<string, never>, QuienHaLeido>({
  nombre: 'appcc_las_instrucciones',
  entrada: z.object({}).strict(),
  exige: 'accion.apuntar_appcc',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    if (!(await loQuePuedeEnElAppcc(contexto, localId)).lleva) {
      await soloQuienApunta(contexto, localId);
    }
    if (!(await haySanidad(contexto))) return { listo: false, leido: [] };
    const leido = await loLeido(contexto, localId);
    const cuales = [...new Set(leido.map((l) => l.instruccion))] as InstruccionDelAppcc[];
    return conSusNombres(contexto, localId, {
      listo: true,
      leido: cuales.map((instruccion) => ({
        instruccion,
        personas: leido
          .filter((l) => l.instruccion === instruccion)
          .map((l) => ({ personaId: l.personaId, quien: null })),
      })),
    });
  },
});

// ── El plan escrito ──────────────────────────────────────────────────────────

export interface ElPlanParaLeer {
  readonly version: number;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly dia: string;
  readonly pasos: ElPlanEscrito;
  readonly cambios: readonly UnCambioDelPlan[];
  /** Se aprobó antes de que el plan tuviera los peligros escritos. */
  readonly sinPeligros: boolean;
  /** Lo que el local pasa a controlar si se aprueba. */
  readonly pasaAHacer: readonly string[];
  readonly puedeAprobar: boolean;
}

export const appccElPlan = consulta<Record<string, never>, ElPlanParaLeer>({
  nombre: 'appcc_el_plan',
  entrada: z.object({}).strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const aprobado = await loAprobado(contexto, localId);
    const sabe = await loQueSabe(contexto, localId, plan, aprobado?.noLlevan ?? []);
    const revisar = loQueHayQueRevisar(aprobado, sabe);
    return conSusNombres(contexto, localId, {
      version: plan.version,
      personaId: aprobado?.personaId ?? null,
      quien: null,
      dia: fechaEnElLocal(
        aprobado === null ? contexto.ahora : new Date(aprobado.en),
        plan.zonaHoraria,
      ),
      pasos: elPlanEscrito(sabe),
      ...revisar,
      pasaAHacer: loQuePasaAHacer(plan.hace, revisar.cambios).filter((h) => !plan.hace.includes(h)),
      puedeAprobar: (await loQuePuedeEnElAppcc(contexto, localId)).configura,
    });
  },
});

// ── El repaso del mes ────────────────────────────────────────────────────────

export interface ElRepasoDelMes {
  readonly listo: boolean;
  readonly mes: string;
  readonly bien: boolean;
  readonly frase: string;
  readonly temperaturas: number | null;
  readonly limpieza: number | null;
  readonly genero: number | null;
  readonly cosas: readonly QueHayQueMirar[];
  readonly hecho: {
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly dia: string;
  } | null;
  /** Al acabar el mes, o en su última semana. */
  readonly sePuede: boolean;
}

const elUltimoDia = (mes: string): FechaOperativa => {
  const [ano, numero] = mes.split('-').map(Number) as [number, number];
  return fechaOperativa(
    `${mes}-${String(new Date(Date.UTC(ano, numero, 0)).getUTCDate()).padStart(2, '0')}`,
  );
};
const elMesAntes = (mes: string) => masDias(fechaOperativa(`${mes}-01`), -1).slice(0, 7);

/** Las veces que una zona no se limpió el día que tocaba, de los días que se abrió. */
function lasQueNoSeHicieron(
  plan: ElPlan,
  dias: readonly UnDiaDelMes[],
  registros: Parameters<typeof loQueToca>[2],
): ReadonlyMap<string, number> {
  const veces = new Map<string, number>();
  for (const d of dias) {
    if (d.estado !== 'no_registrado') continue;
    for (const t of loQueToca(
      plan,
      d.dia,
      registros.filter((r) => r.dia === d.dia),
      true,
    )) {
      if (t.tipo === 'limpieza' && !t.hecha) veces.set(t.zonaId, (veces.get(t.zonaId) ?? 0) + 1);
    }
  }
  return veces;
}

export async function elRepasoDe(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  mes: string,
): Promise<Omit<ElRepasoDelMes, 'hecho' | 'listo'>> {
  const hoy = elDiaDeHoy(contexto, plan);
  const antes = elMesAntes(mes);
  const elDeAntes = elMesAntes(antes);
  const desde = fechaOperativa(`${mes}-01`);
  const ultimo = elUltimoDia(mes);
  const hasta = ultimo < hoy ? ultimo : hoy;
  const { dias, registros, problemas } = await losDias(
    contexto,
    localId,
    plan,
    fechaOperativa(`${elDeAntes}-01`),
    hasta,
  );
  const deMes = (m: string) => dias.filter((d) => d.dia.startsWith(m));
  const contados = deMes(mes).filter(
    (d) => !['antes', 'por_llegar', 'cerrado', 'hoy'].includes(d.estado),
  );
  const suyos = registros.filter((r) => r.dia >= desde);
  const hecho = loQueSeHizo(
    plan,
    contados.map((d) => d.dia),
    suyos,
  );

  const llegadas = (await lasLlegadas(contexto, localId, desde, hasta)).filter(
    (l) => l.albaranId !== null && l.dia >= plan.empezoEl && loQueSeRevisa(l.productos).hace,
  );
  const revisados = new Set(
    losQueCuentan(suyos)
      .filter((r) => r.que === 'genero')
      .map((r) => r.albaranId),
  );
  const sinRevisar = llegadas.filter((l) => l.dia < hoy && !revisados.has(l.albaranId)).length;

  const cosas: QueHayQueMirar[] = [];
  const abiertos = problemas.filter((p) => p.resuelto === null).length;
  if (abiertos > 0) cosas.push({ que: 'abiertos', cuantos: abiertos });
  const porEquipo = new Map<string, { veces: number; desde: string }>();
  for (const p of problemas) {
    if (p.equipoId === null) continue;
    const era = porEquipo.get(p.equipoId);
    porEquipo.set(p.equipoId, { veces: (era?.veces ?? 0) + 1, desde: era?.desde ?? p.dia });
  }
  for (const [id, { veces, desde: primera }] of porEquipo) {
    const equipo = plan.equipos.find((e) => e.id === id);
    if (veces >= 2 && equipo?.hasta === null) {
      cosas.push({ que: 'equipo', nombre: equipo.nombre, veces, desde: primera });
    }
  }
  const ahora = lasQueNoSeHicieron(plan, deMes(mes), suyos);
  const elOtro = lasQueNoSeHicieron(plan, deMes(antes), registros);
  for (const zona of plan.zonas) {
    // Las de cada día ya se ven en el porcentaje de la limpieza.
    if (zona.hasta !== null || zona.cada === 'dia') continue;
    const veces = ahora.get(zona.id) ?? 0;
    if (veces > 0 && (elOtro.get(zona.id) ?? 0) > 0) {
      cosas.push({ que: 'zona', nombre: zona.nombre, veces });
    }
  }
  const sinRegistrar = contados.filter((d) => d.estado === 'no_registrado').length;
  if (sinRegistrar > 0) cosas.push({ que: 'sin_registrar', dias: sinRegistrar });
  if (sinRevisar > 0) cosas.push({ que: 'sin_revisar', pedidos: sinRevisar });

  const temperaturas = elPorCientoDelAppcc(hecho.temperaturas);
  const limpieza = elPorCientoDelAppcc(hecho.limpieza);
  const deAyer = llegadas.filter((l) => l.dia < hoy);
  const genero = elPorCientoDelAppcc({
    hechas: deAyer.length - sinRevisar,
    tocaban: deAyer.length,
  });
  return {
    mes,
    ...comoVaElMes([temperaturas, limpieza, genero], cosas.length),
    temperaturas,
    limpieza,
    genero,
    cosas,
    sePuede: ultimo >= plan.empezoEl && diasEntre(hoy, ultimo) < 7,
  };
}

export const appccElRepaso = consulta<{ mes: string }, ElRepasoDelMes>({
  nombre: 'appcc_el_repaso',
  entrada: z
    .object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El mes se escribe así: 2026-12.') })
    .strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, { mes }) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const listo = await haySanidad(contexto);
    const repaso = await elRepasoDe(contexto, localId, plan, mes);
    const hechos = listo
      ? await contexto.sql<{ persona_id: string | null; en: string }[]>`
          select persona_id::text as persona_id,
                 to_char(hecho_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as en
            from estook.appcc_repaso
           where local_id = ${localId}::uuid and mes = ${`${mes}-01`}::date
        `
      : [];
    const hecho = hechos[0];
    return conSusNombres(contexto, localId, {
      listo,
      ...repaso,
      sePuede: listo && repaso.sePuede,
      hecho:
        hecho === undefined
          ? null
          : {
              personaId: hecho.persona_id,
              quien: null,
              dia: fechaEnElLocal(new Date(hecho.en), plan.zonaHoraria),
            },
    });
  },
});

// ── De un lote al plato ──────────────────────────────────────────────────────

export const appccBuscarUnLote = consulta<{ texto: string }, { readonly lotes: readonly UnLote[] }>(
  {
    nombre: 'appcc_buscar_un_lote',
    entrada: z.object({ texto: z.string().trim().min(2).max(80) }).strict(),
    exige: 'accion.llevar_appcc',

    async ejecutar(contexto, { texto }) {
      const localId = elLocalDeLaSesion(contexto);
      await queYaEste(contexto);
      return { lotes: await buscarLotes(contexto, localId, { texto }) };
    },
  },
);

export interface ElLoteEntero {
  readonly lotes: readonly UnLote[];
  readonly producto: string;
  readonly codigo: string | null;
  readonly unidad: string;
  readonly proveedor: string | null;
  readonly albaran: string | null;
  readonly llegada: {
    readonly dia: string;
    readonly hora: string | null;
    readonly grados: number | null;
    readonly cantidad: number | null;
  };
  /** Nulo si no se sabe cuánto queda. */
  readonly queda: number | null;
  /** Lo que se hizo con él, con su etiqueta. */
  readonly hecho: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly dia: string;
    readonly cantidad: string | null;
    readonly codigo: string;
    /** Si todavía está dentro de su fecha. */
    readonly vale: boolean;
  }[];
  readonly platos: readonly {
    readonly platoId: string | null;
    readonly nombre: string;
    /** Nulo donde no se sabe: sin Estook TPV no hay ventas por plato. */
    readonly servidos: number | null;
    readonly agotado: boolean;
  }[];
  readonly servidos: number | null;
  readonly desde: string | null;
  readonly hasta: string | null;
  readonly sinVentas: boolean;
  /** La que ya hay abierta de alguno de estos lotes. */
  readonly retirada: string | null;
}

export async function elLoteEntero(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  ids: readonly string[],
): Promise<ElLoteEntero> {
  const lotes = await buscarLotes(contexto, localId, { ids });
  const primero = lotes[0];
  if (primero === undefined || lotes.length !== new Set(ids).size) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese lote no está en este local.' });
  }
  if (lotes.some((l) => l.productoId !== primero.productoId)) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Son de productos distintos: míralos de uno en uno.',
    });
  }
  const comun = <V>(de: (l: UnLote) => V): V | null =>
    lotes.every((l) => de(l) === de(primero)) ? de(primero) : null;
  const sumar = (de: (l: UnLote) => number | null) =>
    lotes.some((l) => de(l) === null) ? null : lotes.reduce((s, l) => s + (de(l) ?? 0), 0);

  const albaranes = lotes.flatMap((l) => (l.albaranId === null ? [] : [l.albaranId]));
  const dias = lotes.map((l) => l.recibidoEl).sort();
  const deEseDia = await losRegistros(
    contexto,
    localId,
    plan,
    dias[0] ?? primero.recibidoEl,
    masDias(dias.at(-1) ?? primero.recibidoEl, 2),
  );
  const revision = losQueCuentan(deEseDia).find(
    (r) => r.que === 'genero' && r.albaranId !== null && albaranes.includes(r.albaranId),
  );

  const etiquetas = await contexto.sql<
    {
      id: string;
      nombre: string;
      dia: string;
      cantidad: string | null;
      codigo: string;
      vale: boolean;
    }[]
  >`
    select distinct e.id::text as id, e.nombre, e.dia::text as dia, e.cantidad, e.codigo,
           e.caduca_en > ${contexto.ahora.toISOString()}::timestamptz as vale, e.hecho_en
      from estook.appcc_etiqueta_lote l
      join estook.appcc_etiqueta e on e.id = l.etiqueta_id
     where e.local_id = ${localId}::uuid and l.lote_id = any (${comoLista(ids)}::text::uuid[])
     order by e.hecho_en
     limit 100
  `;

  const servido = await loServidoDeLosLotes(contexto, localId, ids);
  const enGestion = await esDeGestionEsteLocal(contexto);
  const porPlato = new Map<string, { platoId: string | null; nombre: string; servidos: number }>();
  for (const s of servido) {
    const clave = s.platoId ?? s.plato;
    const era = porPlato.get(clave);
    porPlato.set(clave, {
      platoId: s.platoId,
      nombre: s.plato,
      servidos: (era?.servidos ?? 0) + s.servidos,
    });
  }
  // Los que lo llevan en su receta, aunque no se haya servido ninguno: también se quitan de la venta.
  const conReceta = (await losAlergenosDeLosPlatos(contexto, localId)).filter((p) =>
    p.lleva.some((x) => x.id === primero.productoId),
  );
  for (const p of conReceta) {
    if (!porPlato.has(p.id)) porPlato.set(p.id, { platoId: p.id, nombre: p.nombre, servidos: 0 });
  }
  const agotados = await losAgotadosDelLocal(contexto, localId);
  const diasServidos = servido.map((s) => s.dia).sort();
  const retiradas = await lasRetiradas(contexto, localId, { abiertas: true });

  return {
    lotes,
    producto: primero.producto,
    codigo: comun((l) => l.codigo),
    unidad: primero.unidad,
    proveedor: comun((l) => l.proveedor),
    albaran: comun((l) => l.albaran),
    llegada: {
      dia: dias[0] ?? primero.recibidoEl,
      hora:
        lotes.length > 1 || primero.llegoEn === null
          ? null
          : horaEnElLocal(new Date(primero.llegoEn), plan.zonaHoraria),
      grados: revision?.grados ?? null,
      cantidad: sumar((l) => l.cantidad),
    },
    queda: sumar((l) => l.queda),
    hecho: etiquetas.map(({ id, nombre, dia, cantidad, codigo, vale }) => ({
      id,
      nombre,
      dia,
      cantidad,
      codigo,
      vale,
    })),
    platos: [...porPlato.values()]
      .sort((a, b) => b.servidos - a.servidos || a.nombre.localeCompare(b.nombre, 'es'))
      .map((p) => ({
        ...p,
        // Una venta puede gastar de dos lotes: se cuentan platos enteros, y nunca de menos.
        servidos: enGestion ? null : platosEnteros(p.servidos),
        agotado: p.platoId !== null && agotados.has(p.platoId),
      })),
    servidos: enGestion
      ? null
      : [...porPlato.values()].reduce((s, p) => s + platosEnteros(p.servidos), 0),
    desde: diasServidos[0] ?? null,
    hasta: diasServidos.at(-1) ?? null,
    sinVentas: enGestion,
    retirada: retiradas.find((r) => r.lotes.some((l) => ids.includes(l)))?.id ?? null,
  };
}

/** Medio plato devuelto sigue siendo un plato que salió: nunca se cuenta de menos. */
const platosEnteros = (n: number) => -Math.trunc(-n - 0.999);

async function esDeGestionEsteLocal(contexto: Contexto): Promise<boolean> {
  const organizacionId = contexto.sesion?.organizacionId ?? null;
  return organizacionId !== null && (await laOrganizacionEsDeGestion(contexto, organizacionId));
}

/** Uno o varios, separados por comas: una consulta viaja en la dirección, y ahí todo es texto. */
const UN_LOTE = '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}';
const losLotes = z
  .string()
  .regex(new RegExp(`^${UN_LOTE}(?:,${UN_LOTE}){0,59}$`), 'Los lotes van separados por comas.');

export const appccElLote = consulta<{ lotes: string }, ElLoteEntero>({
  nombre: 'appcc_el_lote',
  entrada: z.object({ lotes: losLotes }).strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    return elLoteEntero(
      contexto,
      localId,
      await elPlanOFallo(contexto, localId),
      entrada.lotes.split(','),
    );
  },
});

// ── La retirada ──────────────────────────────────────────────────────────────

export interface LaRetirada extends UnaRetirada {
  readonly hora: string;
  readonly puede: {
    readonly agotar: boolean;
    readonly devolver: boolean;
    readonly tirar: boolean;
  };
  readonly sinVentas: boolean;
  /** El texto para Sanidad, ya escrito. */
  readonly avisoParaSanidad: string;
}

export const appccLaRetirada = consulta<{ retirada_id: string }, LaRetirada>({
  nombre: 'appcc_la_retirada',
  entrada: z.object({ retirada_id: z.string().uuid() }).strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const retirada = await laRetiradaOFallo(contexto, localId, entrada.retirada_id);
    const puede = await contexto.sql<{ agotar: boolean; devolver: boolean; tirar: boolean }[]>`
      select estook.puede_editar('accion.marcar_agotado', ${localId}::uuid) as agotar,
             estook.puede_editar('app.almacen', ${localId}::uuid)
               and estook.puede_editar('dato.precio_de_compra', ${localId}::uuid) as devolver,
             estook.puede_editar('app.almacen', ${localId}::uuid) as tirar
    `;
    return conSusNombres(contexto, localId, {
      ...retirada,
      hora: horaEnElLocal(new Date(retirada.abiertaEn), plan.zonaHoraria),
      puede: puede[0] ?? { agotar: false, devolver: false, tirar: false },
      sinVentas: await esDeGestionEsteLocal(contexto),
      avisoParaSanidad: await elTextoParaSanidad(contexto, localId, plan, retirada),
    });
  },
});

export async function laRetiradaOFallo(
  contexto: Contexto,
  localId: string,
  id: string,
): Promise<UnaRetirada> {
  const retirada = (await lasRetiradas(contexto, localId, { id }))[0];
  if (retirada === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Esa retirada no es de este local.' });
  }
  return retirada;
}

/** «19 platos, del 24 al 27 de diciembre». Nulo si no se sabe cuántos. */
export function loServidoEnFrase(
  servidos: number | null,
  desde: string | null,
  hasta: string | null,
  hoy: FechaOperativa,
): string | null {
  if (servidos === null) return null;
  if (servidos === 0 || desde === null || hasta === null) return 'ninguno, según las ventas';
  const cuantos = `${String(servidos)} ${servidos === 1 ? 'plato' : 'platos'}`;
  if (desde === hasta) return `${cuantos}, el ${diaEnLargo(fechaOperativa(desde), hoy)}`;
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
  return `${cuantos}, del ${mismoMes ? String(Number(desde.slice(8))) : diaEnLargo(fechaOperativa(desde), hoy)} al ${diaEnLargo(fechaOperativa(hasta), hoy)}`;
}

const cuantosServidos = (r: UnaRetirada): number | null =>
  r.contenido.platos.some((p) => p.servidos === null)
    ? null
    : r.contenido.platos.reduce((s, p) => s + (p.servidos ?? 0), 0);

async function elTextoParaSanidad(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  r: UnaRetirada,
): Promise<string> {
  const [local] = await contexto.sql<
    { nombre: string; direccion: string | null; quien: string | null }[]
  >`
    select l.nombre, l.direccion,
           (select p.nombre from estook.persona p where p.id = ${contexto.personaId}::uuid) as quien
      from estook.local l where l.id = ${localId}::uuid
  `;
  const hoy = elDiaDeHoy(contexto, plan);
  const { contenido } = r;
  return elAvisoParaSanidad({
    local: local?.nombre ?? '',
    direccion: local?.direccion ?? null,
    producto: r.nombre,
    lote: r.codigo,
    proveedor: r.proveedor,
    albaran: contenido.albaran,
    llego:
      contenido.llegoEn === null
        ? null
        : `${diaEnLargo(fechaOperativa(contenido.llegoEn), hoy)}${
            contenido.llego === null
              ? ''
              : `, ${conUnidad(cantidad(contenido.llego), contenido.unidad)}`
          }`,
    aviso: r.aviso,
    queda:
      [
        ...(contenido.queda === null || contenido.queda === 0
          ? []
          : [conUnidad(cantidad(contenido.queda), contenido.unidad)]),
        ...contenido.hecho,
      ].join(', ') || null,
    servidos: loServidoEnFrase(cuantosServidos(r), contenido.desde, contenido.hasta, hoy),
    quien: local?.quien ?? '',
  });
}

/** La hoja de un lote, o el expediente de una retirada: todo en un papel. */
export const appccHojaEnPdf = consulta<
  { lotes?: string | undefined; retirada_id?: string | undefined },
  UnPdf
>({
  nombre: 'appcc_hoja_en_pdf',
  entrada: z
    .object({ lotes: losLotes.optional(), retirada_id: z.string().uuid().optional() })
    .strict()
    .refine((e) => (e.lotes === undefined) !== (e.retirada_id === undefined), {
      message: 'Un lote o una retirada, una de las dos.',
    }),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const hoy = elDiaDeHoy(contexto, plan);
    const marca = await laMarcaDelLocal(contexto, localId);
    const retirada =
      entrada.retirada_id === undefined
        ? null
        : await conSusNombres(
            contexto,
            localId,
            await laRetiradaOFallo(contexto, localId, entrada.retirada_id),
          );
    const lote = await elLoteEntero(
      contexto,
      localId,
      plan,
      retirada === null ? (entrada.lotes ?? '').split(',') : retirada.lotes,
    );
    // El expediente dice lo que se sabía al retirarlo, no lo que queda hoy.
    const sabia = retirada?.contenido ?? null;
    const servidos = retirada === null ? lote.servidos : cuantosServidos(retirada);
    const enUnidad = (cuanto: number | null) =>
      cuanto === null ? 'No se sabe' : conUnidad(cantidad(cuanto), lote.unidad);
    return hacerElPdf(
      contexto,
      hojaDeUnLote({
        marca,
        hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
        titulo: [lote.producto, lote.codigo === null ? null : `lote ${lote.codigo}`]
          .filter((t) => t !== null)
          .join(' · '),
        datos: [
          ['Proveedor', lote.proveedor ?? 'No consta'],
          ['Albarán', lote.albaran ?? 'No consta'],
          [
            'Llegó',
            [
              diaEnLargo(fechaOperativa(lote.llegada.dia), null),
              ...(lote.llegada.hora === null ? [] : [lote.llegada.hora]),
            ].join(', '),
          ],
          ['Cantidad', enUnidad(lote.llegada.cantidad)],
          [
            sabia === null ? 'Queda' : 'Quedaba',
            enUnidad(sabia === null ? lote.queda : sabia.queda),
          ],
          [
            'Servido',
            loServidoEnFrase(
              servidos,
              sabia === null ? lote.desde : sabia.desde,
              sabia === null ? lote.hasta : sabia.hasta,
              hoy,
            ) ?? 'No consta: el local no registra las ventas por plato',
          ],
        ],
        hecho: lote.hecho.map((h) => ({
          nombre: h.nombre,
          dia: diaEnLargo(fechaOperativa(h.dia), null),
          codigo: h.codigo,
          cantidad: h.cantidad,
        })),
        platos: (sabia?.platos ?? lote.platos).map((p) => ({
          nombre: p.nombre,
          servidos: p.servidos === null ? null : String(p.servidos),
        })),
        retirada:
          retirada === null
            ? null
            : {
                abierta: `${diaEnLargo(fechaEnElLocal(new Date(retirada.abiertaEn), plan.zonaHoraria), null)}, a las ${horaEnElLocal(new Date(retirada.abiertaEn), plan.zonaHoraria)}`,
                quien: retirada.quien,
                aviso: NOMBRE_DE_QUIEN_AVISA[retirada.aviso],
                pasos: retirada.pasos.map((p) => ({
                  paso: NOMBRE_DEL_PASO_DE_LA_RETIRADA[p.paso],
                  dice: p.texto ?? COMO_ACABO[p.como],
                  quien: p.quien,
                  cuando: `${diaEnLargo(fechaEnElLocal(new Date(p.en), plan.zonaHoraria), null)}, ${horaEnElLocal(new Date(p.en), plan.zonaHoraria)}`,
                })),
                texto: await elTextoParaSanidad(contexto, localId, plan, retirada),
              },
      }),
      {
        nombre: `${retirada === null ? 'lote' : 'retirada'}-${enNombreDeFichero(lote.codigo ?? lote.producto)}.pdf`,
        pie: `${retirada === null ? 'Trazabilidad' : 'Producto retirado'} · ${marca.nombreDelLocal}`,
      },
    );
  },
});

const COMO_ACABO = {
  hecho: 'Hecho',
  no_hace_falta: 'No hace falta',
  devuelto: 'Devuelto al proveedor',
  destruido: 'Destruido',
} as const;

const enNombreDeFichero = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'lote';

// ── Para Sanidad ─────────────────────────────────────────────────────────────

/** Dos años: lo que se guardan los registros. */
const DIAS_COMO_MUCHO = 731;

const lasFechas = {
  desde: elDia,
  hasta: elDia,
};
const bienPuestas = (e: { readonly desde: string; readonly hasta: string }) =>
  e.desde <= e.hasta &&
  diasEntre(fechaOperativa(e.desde), fechaOperativa(e.hasta)) <= DIAS_COMO_MUCHO;
const MAL_PUESTAS = { message: 'Las fechas van de la primera a la última, y dos años como mucho.' };

export type ApartadoConEnlaces = Omit<UnApartado, 'bloques'> & {
  readonly bloques: readonly (Omit<UnApartado['bloques'][number], 'filas'> & {
    readonly filas: readonly (Omit<UnApartado['bloques'][number]['filas'][number], 'clave'> & {
      readonly enlace: string | null;
    })[];
  })[];
};

export interface LoParaSanidad {
  readonly nombreDelLocal: string;
  readonly direccion: string | null;
  /** Quién lo abre. */
  readonly quien: string;
  readonly dia: string;
  readonly hora: string;
  readonly empezo: string;
  readonly apartados: readonly Pick<UnApartado, 'clave' | 'nombre' | 'resumen'>[];
  readonly apartado: ApartadoConEnlaces | null;
}

export const appccParaSanidad = consulta<
  { desde: string; hasta: string; apartado?: ApartadoParaSanidad | undefined },
  LoParaSanidad
>({
  nombre: 'appcc_para_sanidad',
  entrada: z
    .object({ ...lasFechas, apartado: z.enum(APARTADOS_PARA_SANIDAD).optional() })
    .strict()
    .refine(bienPuestas, MAL_PUESTAS),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const apartados = await losApartados(
      contexto,
      localId,
      plan,
      fechaOperativa(entrada.desde),
      fechaOperativa(entrada.hasta),
    );
    const [local] = await contexto.sql<
      { nombre: string; direccion: string | null; quien: string | null }[]
    >`
      select l.nombre, l.direccion,
             (select p.nombre from estook.persona p where p.id = ${contexto.personaId}::uuid) as quien
        from estook.local l where l.id = ${localId}::uuid
    `;
    const elPedido = apartados.find((a) => a.clave === entrada.apartado);
    return {
      nombreDelLocal: local?.nombre ?? '',
      direccion: local?.direccion ?? null,
      quien: local?.quien ?? '',
      // El de la fecha de verdad, y no el de la jornada: a las dos de la madrugada ya es el día siguiente.
      dia: fechaEnElLocal(contexto.ahora, plan.zonaHoraria),
      hora: horaEnElLocal(contexto.ahora, plan.zonaHoraria),
      empezo: plan.empezoEl,
      apartados: apartados.map(({ clave, nombre, resumen }) => ({ clave, nombre, resumen })),
      apartado: elPedido === undefined ? null : await conSusEnlaces(contexto, elPedido),
    };
  },
});

async function conSusEnlaces(
  contexto: Contexto,
  apartado: UnApartado,
): Promise<ApartadoConEnlaces> {
  const claves = apartado.bloques.flatMap((b) =>
    b.filas.flatMap((f) => (f.clave === null ? [] : [f.clave])),
  );
  const enlaces =
    contexto.almacen === null || claves.length === 0
      ? new Map<string, string>()
      : await contexto.almacen.enlaces(claves, SEGUNDOS_DEL_ENLACE_DE_LA_HOJA);
  return {
    ...apartado,
    bloques: apartado.bloques.map((b) => ({
      ...b,
      filas: b.filas.map(({ clave, ...f }) => ({
        ...f,
        enlace: clave === null ? null : (enlaces.get(clave) ?? null),
      })),
    })),
  };
}

const enPapel = (f: UnApartado['bloques'][number]['filas'][number]): FilaEnPapel => ({
  cuando: f.cuando,
  hora: f.hora,
  titulo: f.titulo,
  debajo: f.debajo,
  dato: f.dato,
  como: f.como,
  estado: f.estado,
  quien: f.quien,
  partes: f.partes,
});

/**
 * El orden del PDF: los problemas antes que los registros. Es lo que mira primero quien inspecciona, y se
 * enseña con lo que se hizo.
 */
const EN_EL_PDF: readonly {
  readonly titulo: string;
  readonly de: readonly ApartadoParaSanidad[];
  readonly bloques?: (titulo: string) => boolean;
}[] = [
  {
    titulo: 'El local y sus responsables',
    de: ['plan'],
    bloques: (t) => t === 'El local y sus responsables',
  },
  {
    titulo: 'El plan de autocontrol',
    de: ['plan'],
    bloques: (t) => t !== 'El local y sus responsables',
  },
  { titulo: 'Peligros y puntos críticos', de: ['peligros'] },
  { titulo: 'Problemas y cómo se resolvieron', de: ['problemas'] },
  { titulo: 'Registros de temperatura', de: ['temperaturas'] },
  { titulo: 'Limpieza y plagas', de: ['limpieza'] },
  { titulo: 'Llegada del género y proveedores', de: ['genero'] },
  { titulo: 'Alérgenos de la carta', de: ['alergenos'] },
  { titulo: 'Trazabilidad', de: ['trazabilidad'] },
  { titulo: 'Formación, residuos y agua', de: ['formacion', 'residuos'] },
];

export const appccParaSanidadEnPdf = consulta<
  { desde: string; hasta: string; solo_el_plan?: 'si' | undefined },
  UnPdf
>({
  nombre: 'appcc_para_sanidad_en_pdf',
  entrada: z
    .object({ ...lasFechas, solo_el_plan: z.literal('si').optional() })
    .strict()
    .refine(bienPuestas, MAL_PUESTAS),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const desde = fechaOperativa(entrada.desde);
    const hasta = fechaOperativa(entrada.hasta);
    const apartados = await losApartados(contexto, localId, plan, desde, hasta);
    const marca = await laMarcaDelLocal(contexto, localId);
    const soloElPlan = entrada.solo_el_plan === 'si';
    const enElPapel = (soloElPlan ? EN_EL_PDF.slice(0, 3) : EN_EL_PDF).map(
      ({ titulo, de, bloques }): ApartadoEnPapel => ({
        titulo,
        bloques: de
          .flatMap((clave) => apartados.find((a) => a.clave === clave)?.bloques ?? [])
          .filter((b) => bloques?.(b.titulo) ?? true)
          .map((b) => ({
            titulo: b.titulo,
            debajo: b.debajo,
            grafica: b.grafica,
            filas: b.filas.map(enPapel),
            vacio: b.vacio,
          })),
      }),
    );
    return hacerElPdf(
      contexto,
      documentoParaSanidad({
        marca,
        hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
        periodo: soloElPlan
          ? `Versión ${String(plan.version)} del plan`
          : `Del ${diaEnLargo(desde, null)} al ${diaEnLargo(hasta, null)}`,
        apartados: enElPapel,
      }),
      {
        nombre: soloElPlan
          ? `plan-de-autocontrol-v${String(plan.version)}.pdf`
          : `para-sanidad-${desde}-a-${hasta}.pdf`,
        pie: `Autocontrol · APPCC · ${marca.nombreDelLocal}`,
      },
    );
  },
});

export interface UnaHojaDeCalculo {
  readonly nombre: string;
  readonly tipo: 'text/csv';
  readonly base64: string;
}

export const appccParaSanidadEnHoja = consulta<{ desde: string; hasta: string }, UnaHojaDeCalculo>({
  nombre: 'appcc_para_sanidad_en_hoja',
  entrada: z.object(lasFechas).strict().refine(bienPuestas, MAL_PUESTAS),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await queYaEste(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const apartados = await losApartados(
      contexto,
      localId,
      plan,
      fechaOperativa(entrada.desde),
      fechaOperativa(entrada.hasta),
    );
    const filas = [
      [
        'Apartado',
        'De qué',
        'Día',
        'Hora',
        'Qué',
        'Detalle',
        'Medida o dato',
        'Cómo está',
        'Quién',
      ],
      ...apartados.flatMap((a) =>
        a.bloques.flatMap((b) =>
          b.filas.map((f) => [
            a.nombre,
            b.titulo,
            f.dia ?? '',
            f.hora ?? '',
            f.titulo,
            [f.debajo, ...f.partes.map((p) => `${p.que}: ${p.texto}`)]
              .filter((t) => t !== null)
              .join('. '),
            f.dato ?? '',
            f.estado ?? '',
            f.quien ?? '',
          ]),
        ),
      ),
    ];
    return {
      nombre: `para-sanidad-${entrada.desde}-a-${entrada.hasta}.csv`,
      tipo: 'text/csv',
      // Con la marca del principio y punto y coma, que es como lo abre bien una hoja de cálculo española.
      base64: enBase64(
        new TextEncoder().encode(
          `\uFEFF${filas.map((f) => f.map(celdaDeCsv).join(';')).join('\r\n')}`,
        ),
      ),
    };
  },
});

// ── El Panel ─────────────────────────────────────────────────────────────────

/** Lo que suma el widget del Panel a «Hoy», para quien lo lleva. */
export interface AppccEnElPanel {
  /** De lunes a domingo. */
  readonly semana: readonly UnDiaDelMes[];
  /** Los papeles que faltan o caducan. Nulo si la base no los tiene. */
  readonly papeles: { readonly faltan: number; readonly caducan: number } | null;
}

export const appccEnElPanel = consulta<Record<string, never>, AppccEnElPanel>({
  nombre: 'appcc_en_el_panel',
  entrada: z.object({}).strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = (await hayAppcc(contexto)) ? await elPlanDe(contexto, localId) : null;
    if (plan === null) return { semana: [], papeles: null };
    const dia = jornadaDe(contexto.ahora, plan.zonaHoraria, horaDeCorte(plan.corte));
    const lunes = fechaOperativa(elLunesDe(dia));
    const { dias } = await losDias(contexto, localId, plan, lunes, masDias(lunes, 6));
    if (!(await haySanidad(contexto))) return { semana: dias, papeles: null };
    const papeles = await losPapeles(contexto, [localId]);
    const equipo = await elEquipoDelAppcc(
      contexto,
      localId,
      plan,
      papeles,
      await loLeido(contexto, localId),
      dia,
    );
    const estados = [
      ...losDelLocal(plan, papeles, dia).map((p) => p.estado.como),
      ...equipo.map((e) => e.estado.como),
    ];
    return {
      semana: dias,
      papeles: {
        faltan: estados.filter((e) => e === 'falta' || e === 'caducado').length,
        caducan: estados.filter((e) => e === 'caduca').length,
      },
    };
  },
});

// ── Varios locales ───────────────────────────────────────────────────────────

export interface UnLocalConSuAppcc {
  readonly localId: string;
  readonly nombre: string;
  readonly como: 'al_dia' | 'problema' | 'tarde' | 'cerrado' | 'sin_preparar';
  readonly frase: string;
  readonly hechos: number;
  readonly de: number;
  /** El que manda: el abierto más antiguo. */
  readonly problema: {
    readonly titulo: string;
    readonly hora: string;
    readonly dia: string;
    readonly deHoy: boolean;
    readonly quien: string | null;
    readonly personaId: string | null;
    readonly pideMedir: boolean;
  } | null;
}

export interface AppccDeLosLocales {
  readonly cuando: 'hoy' | '30_dias';
  readonly hora: string;
  readonly locales: readonly UnLocalConSuAppcc[];
  /** Los papeles del grupo que faltan, caducan o ya caducaron. */
  readonly papeles: readonly {
    readonly localId: string;
    readonly nombre: string;
    readonly que: PapelDelAppcc;
    readonly persona: string | null;
    readonly estado: ComoEstaElPapel;
  }[];
}

const ORDEN_DE_LOS_LOCALES = ['problema', 'tarde', 'al_dia', 'cerrado', 'sin_preparar'] as const;

export const appccDeLosLocales = consulta<{ cuando: 'hoy' | '30_dias' }, AppccDeLosLocales>({
  nombre: 'appcc_de_los_locales',
  entrada: z.object({ cuando: z.enum(['hoy', '30_dias']) }).strict(),

  async ejecutar(contexto, { cuando }) {
    const todos = await misLocalesDelCentro(contexto);
    const puede = await loQuePuedeEnVarios(
      contexto,
      todos.map((l) => l.id),
      ['accion.llevar_appcc'],
    );
    const suyos = todos.filter((l) => puede.get(l.id)?.ver('accion.llevar_appcc') === true);
    if (suyos.length === 0) throw new FalloDeAplicacion('sin_permiso');
    const ids = suyos.map((l) => l.id);
    const planes = (await hayAppcc(contexto))
      ? await losPlanesDe(contexto, ids)
      : new Map<string, ElPlan>();
    const hoyDe = new Map(
      [...planes].map(([id, p]) => [
        id,
        jornadaDe(contexto.ahora, p.zonaHoraria, horaDeCorte(p.corte)),
      ]),
    );
    const hoys = [...hoyDe.values()].sort();
    const elPrimero = hoys[0] ?? fechaOperativa(contexto.ahora.toISOString().slice(0, 10));
    const elUltimo = hoys.at(-1) ?? elPrimero;
    const nombres = new Map(
      (
        await contexto.sql<{ persona_id: string; nombre: string }[]>`
          select distinct c.persona_id::text as persona_id, c.nombre
            from unnest(${comoLista(ids)}::text::uuid[]) l
           cross join lateral estook.appcc_las_caras(l) c
        `
      ).map((f) => [f.persona_id, f.nombre]),
    );

    const lista =
      cuando === 'hoy'
        ? await comoVanHoy(contexto, suyos, planes, hoyDe, elPrimero, elUltimo, nombres)
        : await comoHanIdo(contexto, suyos, planes, masDias(elPrimero, -30), elUltimo, nombres);

    // Los papeles, solo cuando la base los tiene.
    const papeles: AppccDeLosLocales['papeles'][number][] = [];
    if (planes.size > 0 && (await haySanidad(contexto))) {
      const puestos = await losPapeles(contexto, [...planes.keys()]);
      const equipos = await contexto.sql<
        { local_id: string; persona_id: string; nombre: string }[]
      >`
        select l::text as local_id, e.persona_id::text as persona_id, e.nombre
          from unnest(${comoLista([...planes.keys()])}::text::uuid[]) l
         cross join lateral estook.appcc_el_equipo(l) e
      `;
      for (const local of suyos) {
        const plan = planes.get(local.id);
        const hoy = hoyDe.get(local.id);
        if (plan === undefined || hoy === undefined) continue;
        const deAqui = puestos.filter((p) => p.localId === local.id);
        for (const p of losDelLocal(plan, deAqui, hoy)) {
          if (['falta', 'caduca', 'caducado'].includes(p.estado.como)) {
            papeles.push({
              localId: local.id,
              nombre: local.nombre,
              que: p.que,
              persona: null,
              estado: p.estado,
            });
          }
        }
        const conFormacion = new Set(deAqui.flatMap((p) => p.dePersonaId ?? []));
        for (const e of equipos.filter((x) => x.local_id === local.id)) {
          if (conFormacion.has(e.persona_id)) continue;
          papeles.push({
            localId: local.id,
            nombre: local.nombre,
            que: 'formacion',
            persona: e.nombre,
            estado: { como: 'falta' },
          });
        }
      }
    }
    return {
      cuando,
      hora: horaEnElLocal(contexto.ahora, suyos[0]?.zonaHoraria ?? 'Europe/Madrid'),
      locales: [...lista].sort(
        (a, b) => ORDEN_DE_LOS_LOCALES.indexOf(a.como) - ORDEN_DE_LOS_LOCALES.indexOf(b.como),
      ),
      papeles,
    };
  },
});

type LocalesDelCentro = Awaited<ReturnType<typeof misLocalesDelCentro>>;

const SIN_PREPARAR = {
  como: 'sin_preparar',
  frase: 'Sin preparar',
  hechos: 0,
  de: 0,
  problema: null,
} as const;

async function comoVanHoy(
  contexto: Contexto,
  locales: LocalesDelCentro,
  planes: ReadonlyMap<string, ElPlan>,
  hoyDe: ReadonlyMap<string, FechaOperativa>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
  nombres: ReadonlyMap<string, string>,
): Promise<readonly UnLocalConSuAppcc[]> {
  // De los días de antes, solo lo que no toca cada día: con veinte locales, leer el resto tardaba segundos.
  const deVezEnCuando = [...planes.values()].flatMap((p) =>
    p.zonas.filter((z) => z.cada !== 'dia').map((z) => z.id),
  );
  const deAntesDe =
    deVezEnCuando.length === 0
      ? new Map<string, readonly UnRegistro[]>()
      : await losRegistrosDe(
          contexto,
          planes,
          masDias(desde, -DIAS_DE_ANTES),
          masDias(desde, -1),
          deVezEnCuando,
        );
  const problemasDe = await losProblemasDe(contexto, planes, desde, hasta);
  const llegadasDe = await lasLlegadasDe(contexto, [...planes.keys()], desde, hasta);
  const diasDe = await losDiasDe(contexto, planes, desde, hasta);
  return locales.map((local): UnLocalConSuAppcc => {
    const comun = { localId: local.id, nombre: local.nombre };
    const plan = planes.get(local.id);
    const dia = hoyDe.get(local.id);
    if (plan === undefined || dia === undefined) return { ...comun, ...SIN_PREPARAR };
    const registros = [
      ...(deAntesDe.get(local.id) ?? []),
      ...(diasDe.get(local.id)?.registros ?? []),
    ];
    const cuentan = losQueCuentan(registros).filter((r) => r.dia === dia);
    const tareas = loQueToca(plan, dia, registros);
    const llegadas = (llegadasDe.get(local.id) ?? []).filter((l) => l.dia === dia);
    const pedidos = llegadas.map((l) => ({
      estado:
        l.albaranId === null
          ? 'por_llegar'
          : cuentan.some((r) => r.albaranId === l.albaranId)
            ? 'visto'
            : loQueSeRevisa(l.productos).hace
              ? 'por_revisar'
              : 'no_hace_falta',
      hora: l.sueleLlegarA,
    }));
    const cuenta = pedidos.filter((p) => p.estado === 'visto' || p.estado === 'por_revisar');
    const hechos =
      tareas.filter((t) => t.hecha).length + cuenta.filter((p) => p.estado === 'visto').length;
    const de = tareas.length + cuenta.length;
    const abiertos = (problemasDe.get(local.id) ?? []).filter((p) => p.resuelto === null);
    const abierto = abiertos[0];
    if (abierto !== undefined) {
      return {
        ...comun,
        como: 'problema',
        frase:
          abiertos.length === 1
            ? `${abierto.titulo}, sin resolver`
            : `${String(abiertos.length)} problemas sin resolver`,
        hechos,
        de,
        problema: elQueManda(abierto, dia, nombres),
      };
    }
    const hora = horaEnElLocal(contexto.ahora, plan.zonaHoraria);
    const estado = (diasDe.get(local.id)?.dias ?? []).find((d) => d.dia === dia)?.estado;
    if (estado === 'cerrado') {
      return { ...comun, como: 'cerrado', frase: 'Hoy no abre', hechos: 0, de, problema: null };
    }
    const sigue = loQueSigue({ tareas, pedidos, hora, abreA: plan.abreA, corte: plan.corte });
    if (
      hechos === 0 &&
      !sigue.tarde &&
      plan.abreA !== null &&
      hora < plan.abreA &&
      hora >= plan.corte
    ) {
      return {
        ...comun,
        como: 'cerrado',
        frase: `Abre a las ${plan.abreA}`,
        hechos,
        de,
        problema: null,
      };
    }
    return {
      ...comun,
      como: sigue.tarde ? 'tarde' : 'al_dia',
      frase: loQueSigueEnFrase(sigue),
      hechos,
      de,
      problema: null,
    };
  });
}

function elQueManda(
  p: Awaited<ReturnType<typeof losProblemas>>[number],
  hoy: FechaOperativa | null,
  nombres: ReadonlyMap<string, string>,
): NonNullable<UnLocalConSuAppcc['problema']> {
  return {
    titulo: p.titulo,
    hora: p.hora,
    dia: p.dia,
    deHoy: p.dia === hoy,
    personaId: p.personaId,
    quien: p.personaId === null ? null : (nombres.get(p.personaId) ?? null),
    pideMedir: p.deQue === 'equipo',
  };
}

/** Los últimos treinta días: de lo que tocaba, cuántos días quedaron enteros. */
async function comoHanIdo(
  contexto: Contexto,
  locales: LocalesDelCentro,
  planes: ReadonlyMap<string, ElPlan>,
  desde: FechaOperativa,
  hasta: FechaOperativa,
  nombres: ReadonlyMap<string, string>,
): Promise<readonly UnLocalConSuAppcc[]> {
  const diasDe = await losDiasDe(contexto, planes, desde, hasta);
  return locales.map((local): UnLocalConSuAppcc => {
    const comun = { localId: local.id, nombre: local.nombre };
    const plan = planes.get(local.id);
    if (plan === undefined) return { ...comun, ...SIN_PREPARAR };
    const { dias, problemas } = diasDe.get(local.id) ?? { dias: [], problemas: [] };
    const contados = dias.filter(
      (d) => !['antes', 'por_llegar', 'cerrado', 'hoy'].includes(d.estado),
    );
    const enteros = contados.filter((d) => d.estado !== 'no_registrado').length;
    const abierto = problemas.find((p) => p.resuelto === null);
    const sinRegistrar = contados.length - enteros;
    const frase =
      contados.length === 0
        ? 'Acaba de empezar'
        : [
            sinRegistrar === 0
              ? 'Todos los días registrados'
              : `${String(sinRegistrar)} ${sinRegistrar === 1 ? 'día' : 'días'} sin registrar`,
            ...(problemas.length === 0
              ? []
              : [
                  `${String(problemas.length)} ${problemas.length === 1 ? 'problema' : 'problemas'}`,
                ]),
          ].join(' · ');
    const porCiento = elPorCientoDelAppcc({ hechas: enteros, tocaban: contados.length });
    return {
      ...comun,
      como:
        abierto !== undefined
          ? 'problema'
          : porCiento !== null && porCiento < VA_BIEN_DESDE
            ? 'tarde'
            : 'al_dia',
      frase,
      hechos: enteros,
      de: contados.length,
      problema: abierto === undefined ? null : elQueManda(abierto, null, nombres),
    };
  });
}
