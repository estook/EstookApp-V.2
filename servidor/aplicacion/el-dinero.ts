import {
  alCentimo,
  fechaOperativa,
  jornadasEntre,
  losDiasQueCuentan,
  losGastosFijosDe,
  masDias,
  type ElDineroDeUnPeriodo,
  type FechaOperativa,
  type LosDiasQueCuentan,
  type UnGastoFijo,
  type UnGastoGuardado,
} from '@estook/dominio';
import { LO_QUE_PIDE_EL_OBJETIVO, type Permiso } from '@estook/permisos';
import { loDeCadaDia, type LoDeUnDia } from './cifras-del-dia.ts';
import {
  elIvaDeUnosDias,
  elPersonalDeVarios,
  lasCifrasDeUnosDias,
} from './consultas/centro-de-control.ts';
import type { Contexto } from './contrato.ts';
import { elTipoDeRestauracion, type RelojYFiscoDelLocal } from './desviacion.ts';
import { elGeneroDeCadaDia } from './genero-del-dia.ts';
import {
  loDeLasPlataformas,
  loQueSeLlevan,
  sinIvaDeLasPlataformas,
  type LoDeUnaPlataforma,
} from './lo-de-las-plataformas.ts';
import type { LoQuePuede } from './lo-que-puede.ts';
import { sinIva } from './lo-que-se-vende.ts';

/**
 * **El dinero de un local, día a día** (0242): lo vendido, el género, las mermas, el personal, las plataformas y
 * los gastos fijos, ya leídos, para sumar después los días que haga falta. Lo usan Negocio › Resumen, Negocio ›
 * Dinero y el PDF: así ninguno puede decir otra cifra.
 *
 * Cada parte sale de donde ya salía: las ventas y el género, de lo guardado de cada día (0225 y 0230), que son
 * las de Jornadas, Personal y el Centro de control; el personal, de lo fichado con el sueldo de ese día (0213).
 */

/** Los permisos que miran las partes del dinero. */
export const LO_QUE_PIDE_EL_DINERO: readonly Permiso[] = [
  ...new Set<Permiso>([
    ...LO_QUE_PIDE_EL_OBJETIVO.materia_prima,
    ...LO_QUE_PIDE_EL_OBJETIVO.personal,
    ...LO_QUE_PIDE_EL_OBJETIVO.merma,
    'accion.poner_objetivos',
    'dato.coste_de_plato',
  ]),
];

export interface ElDineroDeUnosDias extends ElDineroDeUnPeriodo {
  /** Lo que ha entrado en el almacén, a lo que costó. Nulo si no ve los precios. */
  readonly comprado: number | null;
  readonly personas: number | null;
  /** Sin IVA, también (0240). */
  readonly ticketMedio: number | null;
  readonly porPersona: number | null;
  /** Cuánta gente ha fichado sin tener el sueldo puesto: su coste no está. */
  readonly sinSueldo: number;
  readonly origen: 'tpv' | 'cierre' | 'nada';
}

export interface LoVendidoEnUnDia {
  readonly ventas: number;
  readonly caja: number;
  readonly uber: number;
  readonly glovo: number;
}

export interface ElDineroDelLocal {
  readonly gastos: readonly UnGastoFijo[];
  readonly dias: readonly LoDeUnDia[];
  readonly cuentan: LosDiasQueCuentan;
  /** El IVA de lo vendido en unos días. */
  readonly ivaDe: (desde: string, hasta: string) => number | null;
  readonly entre: (desde: string, hasta: string) => ElDineroDeUnosDias;
  /** Nulo si ese día no se vendió nada. */
  readonly elDia: (dia: string) => LoVendidoEnUnDia | null;
}

let estaLaTabla = false;
/** Si está la tabla de la 0204. La API puede ir antes que la migración (lección 225). */
export async function hayGastosFijos(contexto: Contexto): Promise<boolean> {
  if (estaLaTabla) return true;
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.gasto_fijo') is not null as si
  `;
  estaLaTabla = fila?.si === true;
  return estaLaTabla;
}

/** Los gastos fijos de un local, los de antes y los de ahora. Vacío para quien no los ve. */
export async function losGastosFijos(
  contexto: Contexto,
  localId: string,
  zonaHoraria: string,
): Promise<readonly UnGastoGuardado[]> {
  if (!(await hayGastosFijos(contexto))) return [];
  const filas = await contexto.sql<
    {
      id: string;
      gasto_id: string;
      nombre: string;
      centimos: number;
      desde: string | null;
      hasta: string | null;
      puesto_el: string;
    }[]
  >`
    select id::text as id, gasto_id::text as gasto_id, nombre, centimos,
           to_char(desde, 'YYYY-MM-DD') as desde, to_char(hasta, 'YYYY-MM-DD') as hasta,
           to_char(puesto_en at time zone ${zonaHoraria}, 'YYYY-MM-DD') as puesto_el
      from estook.gasto_fijo
     where local_id = ${localId}::uuid
     order by centimos desc, nombre
  `;
  return filas.map((f) => ({
    id: f.id,
    gastoId: f.gasto_id,
    nombre: f.nombre,
    centimos: f.centimos,
    desde: f.desde,
    hasta: f.hasta,
    puestoEl: f.puesto_el,
  }));
}

/** El primer día con ventas: antes no había local, y sus gastos no cuentan. */
export async function elPrimerDiaConVentas(
  contexto: Contexto,
  localId: string,
): Promise<string | null> {
  const [fila] = await contexto.sql<{ dia: string | null }[]>`
    select to_char(least(
             (select min(c.fecha_operativa) from estook.cierre_de_caja c where c.local_id = ${localId}::uuid),
             (select min(b.jornada) from estook.linea_bajada b where b.local_id = ${localId}::uuid)
           ), 'YYYY-MM-DD') as dia
  `;
  return fila?.dia ?? null;
}

const seSabe = (d: LoDeUnDia) => d.lineas > 0 || d.cierre !== null;

/** De qué días se suman los gastos, y cuáles esperan su cierre de caja. */
export function deQueDias(
  dias: readonly LoDeUnDia[],
  hoy: string,
  primerDia: string | null,
): LosDiasQueCuentan {
  return losDiasQueCuentan(
    dias.map((d) => ({ dia: d.dia, seSabe: seSabe(d), conTpv: d.lineas > 0 })),
    hoy,
    // Un pedido de una plataforma no está ni en la caja ni, a veces, en lo que baja del almacén.
    primerDia ?? dias.find(seSabe)?.dia ?? null,
  );
}

/** Lo de un local entre dos jornadas, sin nada que su puesto no vea: esa parte sale nula. */
export async function elDineroDelLocal(
  contexto: Contexto,
  localId: string,
  local: RelojYFiscoDelLocal,
  puede: LoQuePuede,
  desde: string,
  hasta: string,
  hoy: string,
): Promise<ElDineroDelLocal> {
  const [a, b] = [fechaOperativa(desde), fechaOperativa(hasta)];
  const veGenero = puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO.materia_prima);
  const vePersonal = puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO.personal);
  // Sola: si hay que contar un día, lee como el sistema, y lo de al lado tiene que leer como quien pregunta.
  const leidos = await loDeCadaDia(contexto, [localId], a, b);
  const [deLaCasa, genero, personal, plataformas, gastos, primerDia] = await Promise.all([
    elTipoDeRestauracion(contexto, local, b),
    veGenero ? elGeneroDeCadaDia(contexto, [localId], a, b) : null,
    vePersonal ? elPersonalDeVarios(contexto, [localId], desde, hasta) : null,
    loDeLasPlataformas(contexto, localId, desde, hasta),
    puede.ver('accion.poner_objetivos') ? losGastosFijos(contexto, localId, local.zonaHoraria) : [],
    elPrimerDiaConVentas(contexto, localId),
  ]);
  const dias = leidos.get(localId) ?? [];
  const suGenero = genero?.get(localId);
  const cuentan = deQueDias(dias, hoy, primerDia);
  const deEsos = (x: string, y: string) => dias.filter((d) => d.dia >= x && d.dia <= y);
  const ivaDe = (x: string, y: string) => elIvaDeUnosDias(deEsos(x, y).filter(seSabe), deLaCasa);
  const deUna = (cual: LoDeUnaPlataforma['plataforma'], suyas: readonly LoDeUnaPlataforma[]) =>
    suyas.filter((p) => p.plataforma === cual);

  const entre = (x: string, y: string): ElDineroDeUnosDias => {
    const suyos = deEsos(x, y);
    const conVentas = suyos.filter(seSabe);
    const cifras = lasCifrasDeUnosDias(conVentas, deLaCasa);
    const queCuentan = suyos.map((d) => d.dia).filter((d) => cuentan.cuentan.has(d));
    const vendido = cifras.ventas ?? 0;
    let uber = 0;
    let glovo = 0;
    let comisiones = 0;
    for (const d of conVentas) {
      const suyas = plataformas.get(d.dia);
      if (suyas === undefined) continue;
      const iva = elIvaDeUnosDias([d], deLaCasa);
      uber += sinIvaDeLasPlataformas(deUna('uber_eats', suyas), iva);
      glovo += sinIvaDeLasPlataformas(deUna('glovo', suyas), iva);
      comisiones += loQueSeLlevan(suyas);
    }
    const caja = Math.max(0, vendido - uber - glovo);
    const suma = (que: 'gastado' | 'merma' | 'comprado') =>
      queCuentan.reduce((s, dia) => s + (suGenero?.get(dia)?.[que] ?? 0), 0);
    const cuesta = personal?.(localId, new Set(queCuentan)) ?? null;
    const iva = elIvaDeUnosDias(conVentas, deLaCasa);
    return {
      origen: cifras.origen,
      vendido,
      caja,
      uber,
      glovo,
      // Lo gastado lleva dentro lo tirado: aquí van aparte.
      genero: suGenero === undefined ? null : suma('gastado') - suma('merma'),
      merma: suGenero === undefined ? null : suma('merma'),
      comprado: suGenero === undefined ? null : suma('comprado'),
      personal: cuesta?.coste ?? null,
      sinSueldo: cuesta?.sinSueldo ?? 0,
      plataformas: comisiones,
      fijos: gastos.length === 0 ? null : losGastosFijosDe(gastos, queCuentan),
      personas: cifras.personas,
      ticketMedio: cifras.ticketMedio === null ? null : sinIva(cifras.ticketMedio, iva),
      porPersona:
        cifras.personas === null || cifras.personas === 0
          ? null
          : alCentimo(caja / cifras.personas),
    };
  };

  return {
    gastos,
    dias,
    cuentan,
    ivaDe,
    entre,
    elDia: (dia) => {
      const [d] = deEsos(dia, dia);
      if (d === undefined || !seSabe(d)) return null;
      const ventas = lasCifrasDeUnosDias([d], deLaCasa).ventas ?? 0;
      const suyas = plataformas.get(dia) ?? [];
      const iva = elIvaDeUnosDias([d], deLaCasa);
      const uber = sinIvaDeLasPlataformas(deUna('uber_eats', suyas), iva);
      const glovo = sinIvaDeLasPlataformas(deUna('glovo', suyas), iva);
      return { ventas, uber, glovo, caja: Math.max(0, ventas - uber - glovo) };
    },
  };
}

/** Las jornadas de un trozo, las dos incluidas. */
export const lasJornadasDe = (desde: string, hasta: string): readonly FechaOperativa[] =>
  desde > hasta ? [] : jornadasEntre(fechaOperativa(desde), masDias(fechaOperativa(hasta), 1));
