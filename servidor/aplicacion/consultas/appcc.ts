import { z } from 'zod';
import {
  fechaOperativa,
  horaDeCorte,
  horaEnElLocal,
  jornadaDe,
  loQueGuardaLaCocina,
  loQueSeRevisa,
  loQueSeVeEnLaCarta,
  loQueToca,
  losQueCuentan,
  LAS_ZONAS_QUE_SE_PROPONEN,
  masDias,
  pideGuardarLaEtiqueta,
  queEsAlLlegar,
  quienAdmiteSinTemperaturas,
  valorDeLaMerma,
  type ElLimite,
  type EstadoDelDia,
  type FechaOperativa,
  type FormaDelAppcc,
  type LoQueHaceElLocal,
  type LoQueSeGuarda,
  type SitioDelEquipo,
  type TareaDelAppcc,
  elPuestoEnCorto,
  INSTRUCCIONES_DEL_APPCC,
  type InstruccionDelAppcc,
} from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import {
  DIAS_DE_ANTES,
  elPlanDe,
  elPlanOFallo,
  esComida,
  hayAppcc,
  lasLlegadas,
  losDeEseDia,
  losDias,
  losProblemas,
  loQuePuedeEnElAppcc,
  losRegistros,
  puedeDevolver,
  soloQuienApunta,
  type ElPlan,
  type EquipoConLoSuyo,
  type LoQuePuedeEnElAppcc,
  type UnDiaDelMes,
  type UnEncargado,
  type UnProblema,
  type UnRegistro,
  type ZonaConLoSuyo,
} from '../appcc.ts';
import {
  conSusNombres,
  cuandoSeCambioElAceite,
  hayCocina,
  lasEtiquetas,
  losProcesos,
  type UnaEtiqueta,
  type UnProceso,
} from '../appcc-cocina.ts';
import { hacenAlgo, haySanidad, lasRetiradas, loLeido } from '../appcc-sanidad.ts';
import { quienesPuedenRecibirConPermiso } from '../avisos.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';

/** Lo que enseña el APPCC (0236, entrega 1): hoy, el historial y configurarlo. */

// ── Hoy ──────────────────────────────────────────────────────────────────────

export interface QuienLoHizo {
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly tarde: boolean;
}

export type TareaDeHoy = TareaDelAppcc & {
  readonly hizo: QuienLoHizo | null;
  /** Si todo lo suyo salió bien. Las temperaturas, con todos sus equipos. */
  readonly bien: boolean;
};

export type EstadoDelPedido =
  'por_llegar' | 'por_revisar' | 'revisado' | 'sin_revisar' | 'no_hace_falta';

export interface PedidoDeHoy {
  readonly clave: string;
  readonly albaranId: string | null;
  readonly proveedor: string;
  readonly estado: EstadoDelPedido;
  /** Llegado, a qué hora; por llegar, la que suele. */
  readonly hora: string | null;
  readonly bien: boolean;
  readonly grados: number | null;
  readonly hizo: QuienLoHizo | null;
}

export interface AppccDeHoy {
  /** Falso mientras la base no lo tiene: la pantalla dice que todavía no está. */
  readonly listo: boolean;
  readonly puede: LoQuePuedeEnElAppcc;
  readonly plan: {
    readonly forma: FormaDelAppcc;
    readonly apuntaTemperaturas: boolean;
    readonly abreA: string | null;
    readonly cierraA: string | null;
    /** Para saber, sin internet, si lo guardado es de otro día. */
    readonly zonaHoraria: string;
    readonly corte: string;
  } | null;
  readonly dia: string;
  readonly hora: string;
  readonly equipos: readonly EquipoConLoSuyo[];
  readonly zonas: readonly ZonaConLoSuyo[];
  readonly tareas: readonly TareaDeHoy[];
  readonly pedidos: readonly PedidoDeHoy[];
  /** Los abiertos, de cuando sean, y los de hoy. */
  readonly problemas: readonly UnProblema[];
  readonly ayer: readonly { readonly clave: string; readonly nombre: string }[];
  readonly noSeAbre: boolean;
  readonly cierre: QuienLoHizo | null;
  /** Lo de la cocina (0238). Nulo mientras la base no lo tiene, o si no le toca. */
  readonly cocina: LaCocinaDeHoy | null;
  /** Las instrucciones de higiene que a esta persona le falta leer (0239). */
  readonly porLeer: readonly InstruccionDelAppcc[];
  /** Los productos que se están retirando, para quien lo lleva. */
  readonly retiradas: readonly { readonly id: string; readonly nombre: string }[];
}

export interface LaCocinaDeHoy {
  /** Lo que hace el local: el anisakis y las muestras salen solo a quien los hace. */
  readonly hace: readonly string[];
  readonly freidoras: readonly {
    readonly id: string;
    readonly nombre: string;
    /** El día que se cambió el aceite, si se ha apuntado alguna vez. */
    readonly cambiadoEl: string | null;
  }[];
  /** Los que siguen en marcha, de cuando sean, y los acabados hoy. */
  readonly procesos: readonly UnProceso[];
  readonly etiquetas: readonly UnaEtiqueta[];
}

const quienHizo = (r: UnRegistro): QuienLoHizo => ({
  personaId: r.personaId,
  quien: r.quien,
  hora: r.hora,
  tarde: r.tarde,
});

/** Si a esta persona le toca: lo suyo, o lo de abrir, cerrar o el género si lo tiene a su cargo. */
function loSuyo(plan: ElPlan, personaId: string | null) {
  const que = new Set(plan.encargados.filter((e) => e.personaId === personaId).map((e) => e.que));
  return {
    genero: que.has('genero'),
    cocina: que.has('cocina'),
    tarea: (t: TareaDelAppcc) => {
      if (t.tipo === 'aceite') return que.has('cerrar') || que.has('cocina');
      if (t.tipo !== 'limpieza') return que.has('abrir');
      const dueno = plan.zonas.find((z) => z.id === t.zonaId)?.personaId ?? null;
      return dueno === null ? que.has('cerrar') : dueno === personaId;
    },
  };
}

const nombreDeLaTarea = (plan: ElPlan, t: TareaDelAppcc): string =>
  t.tipo === 'vistazo'
    ? 'Limpieza y plagas'
    : t.tipo === 'temperaturas'
      ? t.sitio === 'barra'
        ? 'Temperaturas de la barra'
        : 'Temperaturas de la cocina'
      : t.tipo === 'aceite'
        ? `Aceite: ${plan.freidoras.find((f) => f.id === t.freidoraId)?.nombre ?? 'freidora'}`
        : (plan.zonas.find((z) => z.id === t.zonaId)?.nombre ?? 'Limpieza');

export const appccDeHoy = consulta<Record<string, never>, AppccDeHoy>({
  nombre: 'appcc_de_hoy',
  entrada: z.object({}).strict(),
  exige: 'accion.apuntar_appcc',

  ejecutar: (contexto) => elAppccDeHoy(contexto, elLocalDeLaSesion(contexto)),
});

/** Hoy, para quien lo pide o, en la tablet de cocina, para el local entero (`puede` ya decidido). */
export async function elAppccDeHoy(
  contexto: Contexto,
  localId: string,
  yaSabido?: LoQuePuedeEnElAppcc,
): Promise<AppccDeHoy> {
  const leido = await loDeHoy(contexto, localId, yaSabido);
  return leido.plan === null ? leido : conSusNombres(contexto, localId, leido);
}

async function loDeHoy(
  contexto: Contexto,
  localId: string,
  yaSabido?: LoQuePuedeEnElAppcc,
): Promise<AppccDeHoy> {
  const listo = await hayAppcc(contexto);
  const puede =
    yaSabido ??
    (listo
      ? await loQuePuedeEnElAppcc(contexto, localId)
      : { apunta: false, lleva: false, configura: false });
  const plan = listo ? await elPlanDe(contexto, localId) : null;
  if (plan === null) {
    return {
      listo,
      puede,
      plan: null,
      dia: contexto.ahora.toISOString().slice(0, 10),
      hora: '',
      equipos: [],
      zonas: [],
      tareas: [],
      pedidos: [],
      problemas: [],
      ayer: [],
      noSeAbre: false,
      cierre: null,
      cocina: null,
      porLeer: [],
      retiradas: [],
    };
  }

  const dia = jornadaDe(contexto.ahora, plan.zonaHoraria, horaDeCorte(plan.corte));
  const ayer = masDias(dia, -1);
  const todos = await losRegistros(contexto, localId, plan, masDias(dia, -DIAS_DE_ANTES), dia);
  const cuentan = losQueCuentan(todos).filter((r) => r.dia === dia);
  const mias = loSuyo(plan, contexto.personaId);

  const tareas = loQueToca(plan, dia, todos)
    .filter((t) => puede.lleva || mias.tarea(t))
    .map((t): TareaDeHoy => {
      const suyos = cuentan.filter((r) =>
        t.tipo === 'temperaturas'
          ? r.que === 'temperatura' && r.equipoId !== null && t.equipos.includes(r.equipoId)
          : t.tipo === 'vistazo'
            ? r.que === 'vistazo'
            : t.tipo === 'aceite'
              ? r.que === 'aceite' && r.freidoraId === t.freidoraId
              : r.que === 'limpieza' && r.zonaId === t.zonaId,
      );
      const ultimo = suyos.at(-1);
      return {
        ...t,
        hizo: !t.hecha || ultimo === undefined ? null : quienHizo(ultimo),
        bien: suyos.every((r) => r.bien),
      };
    });

  const pedidos =
    puede.lleva || mias.genero
      ? (await lasLlegadas(contexto, localId, dia, dia)).map((l): PedidoDeHoy => {
          const suyos = cuentan.filter((r) => r.albaranId !== null && r.albaranId === l.albaranId);
          const revisado = suyos.find((r) => r.que === 'genero');
          const dejado = suyos.find((r) => r.que === 'sin_revisar');
          const estado: EstadoDelPedido =
            l.albaranId === null
              ? 'por_llegar'
              : revisado !== undefined
                ? 'revisado'
                : dejado !== undefined
                  ? 'sin_revisar'
                  : loQueSeRevisa(l.productos).hace
                    ? 'por_revisar'
                    : 'no_hace_falta';
          const hecho = revisado ?? dejado;
          return {
            clave: l.albaranId ?? l.pedidoId ?? l.proveedor,
            albaranId: l.albaranId,
            proveedor: l.proveedor,
            estado,
            hora:
              l.llegoEn === null
                ? l.sueleLlegarA
                : horaEnElLocal(new Date(l.llegoEn), plan.zonaHoraria),
            bien: revisado?.bien ?? true,
            grados: revisado?.grados ?? null,
            hizo: hecho === undefined ? null : quienHizo(hecho),
          };
        })
      : [];

  const { dias } = await losDias(contexto, localId, plan, ayer, ayer);
  const problemas = await losProblemas(contexto, localId, plan, dia, dia);
  const cierre = cuentan.filter((r) => r.que === 'cierre').at(-1);
  return {
    listo,
    puede,
    plan: {
      forma: plan.forma,
      apuntaTemperaturas: plan.apuntaTemperaturas,
      abreA: plan.abreA,
      cierraA: plan.cierraA,
      zonaHoraria: plan.zonaHoraria,
      corte: plan.corte,
    },
    dia,
    hora: horaEnElLocal(contexto.ahora, plan.zonaHoraria),
    equipos: losDeEseDia(plan.equipos, dia),
    zonas: losDeEseDia(plan.zonas, dia),
    tareas,
    pedidos,
    problemas,
    ayer:
      puede.lleva && dias[0]?.estado === 'no_registrado'
        ? loQueToca(plan, ayer, todos, true)
            .filter((t) => !t.hecha)
            .map((t) => ({ clave: t.clave, nombre: nombreDeLaTarea(plan, t) }))
        : [],
    noSeAbre: cuentan.some((r) => r.que === 'no_se_abre'),
    cierre: cierre === undefined ? null : quienHizo(cierre),
    cocina: await laCocina(contexto, localId, plan, dia, puede.lleva || mias.cocina, puede.lleva),
    // En la tablet no hay nadie dentro: ni lo que uno ha leído ni lo que se está retirando.
    ...(yaSabido === undefined
      ? await deSanidad(contexto, localId, plan, puede.lleva)
      : { porLeer: [], retiradas: [] }),
  };
}

async function deSanidad(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  lleva: boolean,
): Promise<Pick<AppccDeHoy, 'porLeer' | 'retiradas'>> {
  const { personaId } = contexto;
  if (personaId === null || !(await haySanidad(contexto))) return { porLeer: [], retiradas: [] };
  const leTocan = hacenAlgo(plan, new Set(lleva ? [personaId] : [])).has(personaId);
  const leido = leTocan ? await loLeido(contexto, localId) : [];
  return {
    porLeer: leTocan
      ? INSTRUCCIONES_DEL_APPCC.filter(
          (i) => !leido.some((l) => l.instruccion === i && l.personaId === personaId),
        )
      : [],
    retiradas: lleva
      ? (await lasRetiradas(contexto, localId, { abiertas: true })).map((r) => ({
          id: r.id,
          nombre: r.codigo === null ? r.nombre : `${r.nombre} ${r.codigo}`,
        }))
      : [],
  };
}

/** Lo de la cocina: a quien la lleva, entero; a los demás, lo que hayan empezado ellos. */
async function laCocina(
  contexto: Contexto,
  localId: string,
  plan: ElPlan,
  dia: FechaOperativa,
  entera: boolean,
  lleva: boolean,
): Promise<LaCocinaDeHoy | null> {
  if (!(await hayCocina(contexto))) return null;
  const procesos = await losProcesos(contexto, localId, plan, dia, dia);
  const suyos = entera ? procesos : procesos.filter((p) => p.personaId === contexto.personaId);
  const cierra = plan.encargados.some(
    (e) => e.personaId === contexto.personaId && e.que === 'cerrar',
  );
  if (!entera && suyos.length === 0 && !cierra) return null;
  const cambiado = await cuandoSeCambioElAceite(contexto, localId);
  return {
    hace: entera || lleva ? plan.hace : [],
    freidoras: losDeEseDia(plan.freidoras, dia).map((f) => ({
      id: f.id,
      nombre: f.nombre,
      cambiadoEl: cambiado.get(f.id) ?? null,
    })),
    procesos: suyos,
    etiquetas: entera
      ? await lasEtiquetas(contexto, localId, plan, { desde: dia, hasta: dia })
      : [],
  };
}

// ── Lo que hay dentro, para decir qué se tira ────────────────────────────────

export interface LoDeDentro {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
  readonly unidadDeUso: string;
  /** De lo que guarda ese equipo. El Almacén no sabe en qué nevera está cada cosa. */
  readonly encaja: boolean;
  /** Lo que costó. Solo a quien ve los precios. */
  readonly centimos?: number | null;
}

export const appccLoDeDentro = consulta<
  { equipo_id?: string | undefined },
  { readonly productos: readonly LoDeDentro[] }
>({
  nombre: 'appcc_lo_de_dentro',
  entrada: z.object({ equipo_id: z.string().uuid().optional() }).strict(),
  exige: 'accion.apuntar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    await soloQuienApunta(contexto, localId);
    const plan = await elPlanOFallo(contexto, localId);
    const equipo = plan.equipos.find((e) => e.id === entrada.equipo_id);
    const guarda = new Set<LoQueSeGuarda>(equipo?.guarda ?? []);
    const filas = await contexto.sql<
      {
        id: string;
        nombre: string;
        unidad: string;
        cantidad: string;
        coste: string | null;
        categoria: string | null;
        grupo: string | null;
        precios: boolean;
      }[]
    >`
      select p.id::text as id, p.nombre, p.unidad_de_uso::text as unidad, e.cantidad::text as cantidad,
             e.coste_milesimas::text as coste, c.nombre as categoria, c.grupo,
             estook.puede_ver('dato.precio_de_compra', ${localId}::uuid) as precios
        from estook.producto p
        join estook.existencias e on e.producto_id = p.id
        left join estook.categoria_de_producto c on c.id = p.categoria_id
       where p.local_id = ${localId}::uuid and p.activo and not p.es_ejemplo and e.cantidad > 0
       order by p.nombre
       limit 2000
    `;
    return {
      productos: filas.flatMap((f): LoDeDentro[] => {
        const que = queEsAlLlegar({
          nombre: f.nombre,
          categoria: f.categoria,
          esComida: esComida(f.categoria, f.grupo),
        });
        if (que === null) return [];
        const cantidad = Number(f.cantidad);
        return [
          {
            id: f.id,
            nombre: f.nombre,
            cantidad,
            unidadDeUso: f.unidad,
            encaja: que !== 'fresco' && guarda.has(que),
            ...(f.precios
              ? { centimos: f.coste === null ? null : valorDeLaMerma(cantidad, Number(f.coste)) }
              : {}),
          },
        ];
      }),
    };
  },
});

// ── Qué se revisa de un pedido ───────────────────────────────────────────────

export interface LaRevision {
  readonly albaranId: string;
  readonly proveedor: string;
  readonly hora: string;
  /** Si hay algo que revisar. Con solo bebidas o cosas secas, no se pregunta. */
  readonly hace: boolean;
  readonly mide: boolean;
  readonly limite: ElLimite | null;
  readonly delicados: readonly string[];
  readonly productos: readonly { readonly id: string; readonly nombre: string }[];
  /** Los mejillones y demás: su etiqueta se guarda 60 días. */
  readonly etiquetas: readonly string[];
  readonly hecha: boolean;
  readonly puedeDevolver: boolean;
}

export const appccDelPedido = consulta<
  { albaran_id: string },
  { readonly revision: LaRevision | null }
>({
  nombre: 'appcc_del_pedido',
  entrada: z.object({ albaran_id: z.string().uuid() }).strict(),

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    // Se pregunta al acabar cualquier compra: sin APPCC, o sin nada a su cargo, no sale nada.
    if (!(await hayAppcc(contexto))) return { revision: null };
    if (!(await loQuePuedeEnElAppcc(contexto, localId)).apunta) return { revision: null };
    const plan = await elPlanDe(contexto, localId);
    if (plan === null) return { revision: null };
    const hoy = jornadaDe(contexto.ahora, plan.zonaHoraria, horaDeCorte(plan.corte));
    const llegada = (await lasLlegadas(contexto, localId, masDias(hoy, -2), hoy)).find(
      (l) => l.albaranId === entrada.albaran_id,
    );
    if (llegada === undefined || llegada.llegoEn === null) return { revision: null };
    const mira = loQueSeRevisa(llegada.productos);
    const hecha = await contexto.sql<{ hecha: boolean }[]>`
      select exists (
        select 1 from estook.appcc_registro r
         where r.albaran_id = ${entrada.albaran_id}::uuid and r.que = 'genero'
      ) as hecha
    `;
    return {
      revision: {
        albaranId: entrada.albaran_id,
        proveedor: llegada.proveedor,
        hora: horaEnElLocal(new Date(llegada.llegoEn), plan.zonaHoraria),
        ...mira,
        productos: llegada.productos
          .filter((p) => queEsAlLlegar(p) !== null)
          .map((p) => ({ id: p.id, nombre: p.nombre })),
        etiquetas: llegada.productos.map((p) => p.nombre).filter(pideGuardarLaEtiqueta),
        hecha: hecha[0]?.hecha === true,
        puedeDevolver: await puedeDevolver(contexto, localId),
      },
    };
  },
});

// ── El historial ─────────────────────────────────────────────────────────────

export const appccDelMes = consulta<
  { mes: string },
  { readonly hoy: string; readonly empezo: string; readonly dias: readonly UnDiaDelMes[] }
>({
  nombre: 'appcc_del_mes',
  entrada: z
    .object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El mes se escribe así: 2026-12.') })
    .strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, { mes }) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const [ano, numero] = mes.split('-').map(Number) as [number, number];
    const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate();
    const { dias } = await losDias(
      contexto,
      localId,
      plan,
      fechaOperativa(`${mes}-01`),
      fechaOperativa(`${mes}-${String(ultimo).padStart(2, '0')}`),
    );
    return {
      hoy: jornadaDe(contexto.ahora, plan.zonaHoraria, horaDeCorte(plan.corte)),
      empezo: plan.empezoEl,
      dias,
    };
  },
});

export interface UnDiaDelHistorial {
  readonly dia: string;
  readonly estado: EstadoDelDia;
  readonly registros: readonly (UnRegistro & {
    /** De qué es: la nevera, la zona o el proveedor. */
    readonly de: string;
    readonly corregidoPor: string | null;
    readonly fotos: readonly string[];
  })[];
  readonly problemas: readonly UnProblema[];
  readonly faltan: readonly string[];
  readonly procesos: readonly UnProceso[];
  readonly etiquetas: readonly UnaEtiqueta[];
}

export const appccDelDia = consulta<{ dia: string }, UnDiaDelHistorial>({
  nombre: 'appcc_del_dia',
  entrada: z
    .object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'El día se escribe así: 2026-12-04.') })
    .strict(),
  exige: 'accion.llevar_appcc',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const plan = await elPlanOFallo(contexto, localId);
    const dia = fechaOperativa(entrada.dia);
    const { dias, registros, problemas } = await losDias(contexto, localId, plan, dia, dia);
    const estado = dias[0]?.estado ?? 'antes';
    const antes = await losRegistros(contexto, localId, plan, masDias(dia, -DIAS_DE_ANTES), dia);
    const claves = await contexto.sql<{ registro_id: string; clave: string }[]>`
      select f.registro_id::text as registro_id, f.clave
        from estook.appcc_foto f join estook.appcc_registro r on r.id = f.registro_id
       where r.local_id = ${localId}::uuid and r.dia = ${dia}::date
       order by f.puesta_en
    `;
    const firmadas = await firmarLasFotos(contexto, [
      ...claves.map((c) => c.clave),
      ...problemas.flatMap((p) => p.fotos),
    ]);
    const lasDe = (suyas: readonly string[]) =>
      suyas.flatMap((clave) => {
        const enlace = laFirmada(firmadas, clave);
        return enlace === null ? [] : [enlace];
      });
    return {
      dia,
      estado,
      registros: registros.map((r) => ({
        ...r,
        de:
          r.equipoId !== null
            ? (plan.equipos.find((e) => e.id === r.equipoId)?.nombre ?? 'Un equipo')
            : r.zonaId !== null
              ? (plan.zonas.find((x) => x.id === r.zonaId)?.nombre ?? 'Una zona')
              : r.freidoraId !== null
                ? (plan.freidoras.find((x) => x.id === r.freidoraId)?.nombre ?? 'Una freidora')
                : r.que === 'genero' || r.que === 'sin_revisar'
                  ? (r.nota?.split(' · ')[0] ?? 'Un pedido')
                  : '',
        corregidoPor: registros.find((c) => c.corrige === r.id)?.id ?? null,
        fotos: lasDe(claves.filter((c) => c.registro_id === r.id).map((c) => c.clave)),
      })),
      problemas: problemas.map((p) => ({ ...p, fotos: lasDe(p.fotos) })),
      faltan:
        estado === 'no_registrado' || estado === 'hoy'
          ? loQueToca(plan, dia, antes, true)
              .filter((t) => !t.hecha)
              .map((t) => nombreDeLaTarea(plan, t))
          : [],
      procesos: await losProcesos(contexto, localId, plan, dia, dia, false),
      etiquetas: await lasEtiquetas(contexto, localId, plan, { desde: dia, hasta: dia }),
    };
  },
});

// ── Configurarlo ─────────────────────────────────────────────────────────────

export interface ParaConfigurarElAppcc {
  readonly nombreDelLocal: string;
  /** El que hay, o nulo si es la primera vez. */
  readonly version: number | null;
  readonly propone: {
    readonly forma: FormaDelAppcc;
    readonly apuntaTemperaturas: boolean;
    readonly hace: readonly LoQueHaceElLocal[];
    readonly abreA: string | null;
    readonly cierraA: string | null;
    readonly noAbreLos: readonly number[];
    readonly equipos: readonly {
      readonly id: string | null;
      readonly nombre: string;
      readonly sitio: SitioDelEquipo;
      readonly guarda: readonly LoQueSeGuarda[];
      /** Nulo: sale de lo que guarda. */
      readonly limite: number | null;
      readonly motivo: string | null;
    }[];
    readonly zonas: readonly (Pick<
      ZonaConLoSuyo,
      'nombre' | 'conQue' | 'cada' | 'diaDeLaSemana' | 'diaDelMes' | 'pasos' | 'personaId'
    > & { readonly id: string | null })[];
    readonly encargados: readonly UnEncargado[];
    readonly freidoras: readonly { readonly id: string | null; readonly nombre: string }[];
  };
  /** Si la base ya tiene lo de la cocina (la migración 0201). */
  readonly cocina: boolean;
  /** Cuántos platos hay en la carta, con sus alérgenos. */
  readonly platos: number;
  /** Las tablets que ya enseñan el APPCC, para quitarlas. */
  readonly tablets: readonly { readonly id: string; readonly nombre: string }[];
  /** Quién admite no apuntar las temperaturas en su comunidad, o nulo. */
  readonly admiteSinTemperaturas: string | null;
  readonly personas: readonly {
    readonly personaId: string;
    readonly nombre: string;
    readonly rol: string;
    readonly lleva: boolean;
  }[];
}

/** Las horas de abrir y cerrar y los días que no abre, si se saben por la ficha de Google del local. */
function elHorario(tramos: string | null): {
  readonly abreA: string | null;
  readonly cierraA: string | null;
  readonly noAbreLos: readonly number[];
} {
  const nada = { abreA: null, cierraA: null, noAbreLos: [] };
  if (tramos === null) return nada;
  const lista = JSON.parse(tramos) as
    | {
        abre: { dia: number; hora: number; minuto: number };
        cierra: { hora: number; minuto: number } | null;
      }[]
    | null;
  if (!Array.isArray(lista) || lista.length === 0) return nada;
  // En Google el domingo es el 0; aquí, el 7.
  const abre = new Set(lista.map((t) => (t.abre.dia === 0 ? 7 : t.abre.dia)));
  const comoHora = (t: { hora: number; minuto: number }) =>
    `${String(t.hora).padStart(2, '0')}:${String(t.minuto).padStart(2, '0')}`;
  const primera = lista.map((t) => comoHora(t.abre)).sort()[0] ?? null;
  const ultimo = [...lista].sort((a, b) => a.abre.hora - b.abre.hora).at(-1)?.cierra ?? null;
  return {
    abreA: primera,
    cierraA: ultimo === null ? null : comoHora(ultimo),
    noAbreLos: [1, 2, 3, 4, 5, 6, 7].filter((d) => !abre.has(d)),
  };
}

export const appccParaConfigurar = consulta<Record<string, never>, ParaConfigurarElAppcc>({
  nombre: 'appcc_para_configurar',
  entrada: z.object({}).strict(),
  exige: 'accion.configurar_appcc',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    if (!(await hayAppcc(contexto))) {
      throw new FalloDeAplicacion('fallo_nuestro', {
        porque: 'El APPCC todavía no está listo en este local. Prueba dentro de un rato.',
      });
    }
    const locales = await contexto.sql<
      { nombre: string; codigo_postal: string | null; tramos: string | null }[]
    >`
      select l.nombre, l.codigo_postal, (to_jsonb(l) -> 'google_tramos')::text as tramos
        from estook.local l where l.id = ${localId}::uuid
    `;
    const local = locales[0];
    const plan = await elPlanDe(contexto, localId);
    const admite = quienAdmiteSinTemperaturas(local?.codigo_postal ?? null);
    const pueden = await quienesPuedenRecibirConPermiso(contexto, localId, 'accion.apuntar_appcc');
    const llevan = new Set(
      (await quienesPuedenRecibirConPermiso(contexto, localId, 'accion.llevar_appcc')).map(
        (q) => q.personaId,
      ),
    );
    const platos = await contexto.sql<{ nombre: string }[]>`
      select nombre from estook.plato
       where local_id = ${localId}::uuid and activo and not es_ejemplo limit 1000
    `;
    const comun = {
      nombreDelLocal: local?.nombre ?? '',
      platos: platos.length,
      cocina: await hayCocina(contexto),
      tablets: await contexto.sql<{ id: string; nombre: string }[]>`
        select id::text as id, nombre from estook.terminal
         where local_id = ${localId}::uuid and funcion = 'appcc' and retirado_en is null
         order by nombre
      `,
      admiteSinTemperaturas: admite,
      personas: [...pueden]
        .sort((a, b) => b.amplitud - a.amplitud || a.nombre.localeCompare(b.nombre, 'es'))
        .map((q) => ({
          personaId: q.personaId,
          nombre: q.nombre,
          rol: elPuestoEnCorto(q.rol),
          lleva: llevan.has(q.personaId),
        })),
    };

    if (plan !== null) {
      return {
        ...comun,
        version: plan.version,
        propone: {
          forma: plan.forma,
          apuntaTemperaturas: plan.apuntaTemperaturas,
          hace: plan.hace as LoQueHaceElLocal[],
          abreA: plan.abreA,
          cierraA: plan.cierraA,
          noAbreLos: plan.noAbreLos,
          equipos: plan.equipos.filter((e) => e.hasta === null),
          zonas: plan.zonas.filter((x) => x.hasta === null),
          encargados: plan.encargados,
          freidoras: plan.freidoras
            .filter((f) => f.hasta === null)
            .map((f) => ({ id: f.id, nombre: f.nombre })),
        },
      };
    }

    const productos = (
      await contexto.sql<{ nombre: string; categoria: string | null; grupo: string | null }[]>`
        select p.nombre, c.nombre as categoria, c.grupo
          from estook.producto p left join estook.categoria_de_producto c on c.id = p.categoria_id
         where p.local_id = ${localId}::uuid and p.activo and not p.es_ejemplo limit 3000
      `
    ).map((p) => ({ ...p, esComida: esComida(p.categoria, p.grupo) }));
    const elabora = await contexto.sql<{ hay: boolean }[]>`
      select exists (select 1 from estook.elaboracion
                      where local_id = ${localId}::uuid and activo and not es_ejemplo) as hay
    `;
    const hace: LoQueHaceElLocal[] = [
      ...loQueSeVeEnLaCarta(platos.map((p) => p.nombre)),
      ...(elabora[0]?.hay === true ? (['cocinar_para_otro_dia'] as const) : []),
    ];
    return {
      ...comun,
      version: null,
      propone: {
        forma: 'sencillo',
        apuntaTemperaturas: admite === null,
        hace,
        ...elHorario(local?.tramos ?? null),
        equipos: [
          {
            id: null,
            nombre: 'Nevera de cocina',
            sitio: 'cocina',
            guarda: loQueGuardaLaCocina(productos),
            limite: null,
            motivo: null,
          },
          {
            id: null,
            nombre: 'Congelador',
            sitio: 'cocina',
            guarda: ['congelado'],
            limite: null,
            motivo: null,
          },
        ],
        zonas: LAS_ZONAS_QUE_SE_PROPONEN.map((x) => ({
          id: null,
          nombre: x.nombre,
          conQue: x.conQue,
          cada: x.cada,
          diaDeLaSemana: x.cada === 'semana' ? 1 : null,
          diaDelMes: x.cada === 'mes' ? 1 : null,
          pasos: [],
          personaId: null,
        })),
        // Quien cocina enfría, etiqueta y mira el aceite: se propone, y se quita con un toque.
        encargados: comun.cocina
          ? pueden
              .filter((q) => q.rol === 'cocinero' && !llevan.has(q.personaId))
              .map((q) => ({ personaId: q.personaId, que: 'cocina' as const }))
          : [],
        freidoras: hace.includes('freir') ? [{ id: null, nombre: 'Freidora' }] : [],
      },
    };
  },
});
