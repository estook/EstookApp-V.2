import { z } from 'zod';
import {
  elLunesDe,
  fechaOperativa,
  jornadaDe,
  losTotalesQueFaltan,
  masDias,
  porcentajeDe,
  type FechaOperativa,
} from '@estook/dominio';
import { LO_QUE_PIDE_EL_OBJETIVO } from '@estook/permisos';
import { elLocalDeLaSesion } from '../alta.ts';
import { loDeCadaDia, type LoDeUnDia } from '../cifras-del-dia.ts';
import { consulta, type Contexto } from '../contrato.ts';
import { elRelojYElFisco, elTipoDeRestauracion } from '../desviacion.ts';
import { elGeneroDeCadaDia } from '../genero-del-dia.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import {
  elPersonalDeVarios,
  lasCifrasDeUnosDias,
  losObjetivosDeCadaUno,
} from './centro-de-control.ts';

/**
 * **Las cuentas del plan de gestión** (0231): de lo que se vende, cuánto se va en género y en personal, y qué
 * queda; la semana, el mes o el año, y día a día.
 *
 * Lo vendido sale del total de cada día o, si ese día se cobró con Estook TPV, de sus mesas: nunca de los dos.
 * **El género es lo comprado**: sin ventas, el almacén no baja solo, y lo gastado se sabe al contar. Los días
 * sin su total no entran en los porcentajes, y se dicen.
 */

/** La semana pasada, entera: lo que enseña el Panel el lunes, cuando de esta no hay ningún total. */
export const PERIODOS_DE_LAS_CUENTAS = ['semana', 'semana_pasada', 'mes', 'ano'] as const;

const entradaLasCuentas = z
  .object({ periodo: z.enum(PERIODOS_DE_LAS_CUENTAS).optional() })
  .strict();

/** Una parte de lo vendido: sin IVA, en céntimos y en puntos. */
export interface UnaParte {
  readonly importe: number;
  readonly porciento: number | null;
}

export interface UnDiaDeLasCuentas {
  readonly fecha: string;
  readonly como: 'con_total' | 'no_se_abrio' | 'sin_poner';
  /** Quién vendió: el total puesto a mano o con foto, o las ventas de Estook TPV. */
  readonly origen: 'total' | 'tpv' | null;
  readonly totalConIva: number | null;
  readonly vendido: number | null;
  readonly genero: UnaParte | null;
  readonly personal: UnaParte | null;
  /** Cuántos albaranes se recibieron: explica un género alto. */
  readonly albaranes: number;
  /** Quién puso el total por última vez, y si se había corregido. */
  readonly quien: string | null;
  readonly corregido: boolean;
}

export interface LasCuentas {
  readonly periodo: (typeof PERIODOS_DE_LAS_CUENTAS)[number];
  readonly hoy: string;
  readonly desde: string;
  readonly hasta: string;
  readonly vendido: number;
  readonly diasConTotal: number;
  /** Nulos si su puesto no los ve. */
  readonly genero: (UnaParte & { readonly objetivo: number | null }) | null;
  readonly personal: (UnaParte & { readonly objetivo: number | null }) | null;
  /** Lo que queda después de género y personal. Nulo si alguno de los dos no se ve. */
  readonly queda: UnaParte | null;
  /** Cuánta gente ha fichado sin tener el sueldo puesto: su coste no está. */
  readonly sinSueldo: number;
  /** El más nuevo, primero. */
  readonly dias: readonly UnDiaDeLasCuentas[];
  /** Hoy, ayer y anteayer, sea cual sea el periodo: la pregunta del Panel, y lo que ya estaba puesto. */
  readonly ultimos: readonly UnDiaDeLasCuentas[];
  /** El IVA de la restauración, en fracción: para decir lo que es sin él mientras se escribe el total. */
  readonly iva: number | null;
  /** Los que faltan por poner, el más antiguo primero. No dependen del periodo. */
  readonly faltan: readonly string[];
  readonly puedePoner: boolean;
  /** Si se ha puesto algún total en el último mes: a quien no ha empezado no se le reclama ninguno. */
  readonly empezado: boolean;
  /** Si aquí se emitieron tickets con Estook TPV, y quien mira puede verlos: se ven y se descargan siempre. */
  readonly conTickets: boolean;
}

interface UnCierreCorto {
  readonly noSeAbrio: boolean;
  readonly quien: string | null;
  readonly corregido: boolean;
}

export const lasCuentas = consulta<z.infer<typeof entradaLasCuentas>, LasCuentas>({
  nombre: 'las_cuentas',
  entrada: entradaLasCuentas,
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const periodo = entrada.periodo ?? 'semana';
    const localId = elLocalDeLaSesion(contexto);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const ayer = masDias(hoy, -1);
    const desde = elPrimerDia(periodo, hoy);
    const hasta = periodo === 'semana_pasada' ? masDias(desde, 6) : hoy;
    // También los tres últimos días, aunque no sean de este periodo: el lunes, ayer es de la semana pasada.
    const anteayer = masDias(hoy, -2);
    const leeDesde = desde < anteayer ? desde : anteayer;

    const puede = await loQuePuede(contexto, localId, [
      ...LO_QUE_PIDE_EL_OBJETIVO.materia_prima,
      ...LO_QUE_PIDE_EL_OBJETIVO.personal,
      'app.servicio',
      'accion.factura_de_un_ticket',
    ]);
    const veGenero = puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO.materia_prima);
    const vePersonal = puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO.personal);

    const dias = (await loDeCadaDia(contexto, [localId], leeDesde, hoy)).get(localId) ?? [];
    const delPeriodo = dias.filter((d) => d.dia >= desde && d.dia <= hasta);
    const cierres = await losCierres(
      contexto,
      localId,
      leeDesde < masDias(hoy, -35) ? leeDesde : masDias(hoy, -35),
    );
    const genero = veGenero
      ? (await elGeneroDeCadaDia(contexto, [localId], leeDesde, hoy)).get(localId)
      : undefined;
    const personal = vePersonal
      ? await elPersonalDeVarios(contexto, [localId], leeDesde, hoy)
      : null;
    const iva = await elTipoDeRestauracion(contexto, local, hoy);
    const objetivo = await losObjetivosDeCadaUno(contexto, [localId]);
    const albaranes = await losAlbaranes(contexto, localId, leeDesde, hoy);

    const sabeSuTotal = (d: LoDeUnDia) => d.lineas > 0 || d.cierre !== null;
    const conTotal = delPeriodo.filter(sabeSuTotal);
    const vendidoEn = (esos: readonly LoDeUnDia[]) => lasCifrasDeUnosDias(esos, iva).ventas ?? 0;
    const parte = (importe: number, vendido: number): UnaParte => ({
      importe,
      porciento: vendido > 0 ? porcentajeDe(importe, vendido) : null,
    });
    const compradoEn = (esos: readonly LoDeUnDia[]) =>
      esos.reduce((s, d) => s + (genero?.get(d.dia)?.comprado ?? 0), 0);
    const cuestaEn = (esos: readonly LoDeUnDia[]) =>
      personal?.(localId, new Set(esos.map((d) => d.dia))) ?? { coste: 0, sinSueldo: 0 };

    const vendido = vendidoEn(conTotal);
    const suGenero = parte(compradoEn(conTotal), vendido);
    const suPersonal = cuestaEn(conTotal);

    const unDia = (d: LoDeUnDia): UnDiaDeLasCuentas => {
      const cierre = cierres.get(d.dia);
      const sabe = sabeSuTotal(d);
      const suyo = sabe ? vendidoEn([d]) : null;
      return {
        fecha: d.dia,
        como: !sabe ? 'sin_poner' : cierre?.noSeAbrio === true ? 'no_se_abrio' : 'con_total',
        origen: !sabe ? null : d.lineas > 0 ? 'tpv' : 'total',
        totalConIva: !sabe
          ? null
          : d.lineas > 0
            ? Math.max(0, d.cobrado - d.devuelto)
            : (d.cierre?.total ?? 0),
        vendido: suyo,
        genero: veGenero ? parte(compradoEn([d]), suyo ?? 0) : null,
        personal: vePersonal ? parte(cuestaEn([d]).coste, suyo ?? 0) : null,
        albaranes: albaranes.get(d.dia) ?? 0,
        quien: cierre?.quien ?? null,
        corregido: cierre?.corregido ?? false,
      };
    };

    return {
      periodo,
      hoy,
      desde,
      hasta,
      vendido,
      diasConTotal: conTotal.filter((d) => cierres.get(d.dia)?.noSeAbrio !== true).length,
      genero: veGenero ? { ...suGenero, objetivo: objetivo(localId, 'materia_prima') } : null,
      personal: vePersonal
        ? { ...parte(suPersonal.coste, vendido), objetivo: objetivo(localId, 'personal') }
        : null,
      queda:
        veGenero && vePersonal
          ? parte(vendido - suGenero.importe - suPersonal.coste, vendido)
          : null,
      sinSueldo: suPersonal.sinSueldo,
      ultimos: dias
        .filter((d) => d.dia >= anteayer)
        .map(unDia)
        .reverse(),
      iva,
      dias: delPeriodo
        .filter((d) => d.dia < hoy || sabeSuTotal(d))
        .map(unDia)
        .reverse(),
      faltan: losTotalesQueFaltan(
        [
          ...[...cierres].map(([dia, c]) => ({ dia: fechaOperativa(dia), noSeAbrio: c.noSeAbrio })),
          ...dias.filter(sabeSuTotal).map((d) => ({
            dia: fechaOperativa(d.dia),
            noSeAbrio: cierres.get(d.dia)?.noSeAbrio ?? false,
          })),
        ],
        ayer,
      ),
      empezado: cierres.size > 0 || dias.some(sabeSuTotal),
      puedePoner: puede.editar('app.servicio') && puede.editar('dato.ventas'),
      conTickets: puede.ver('accion.factura_de_un_ticket') && (await hayTickets(contexto, localId)),
    };
  },
});

async function hayTickets(contexto: Contexto, localId: string): Promise<boolean> {
  const [fila] = await contexto.sql<{ hay: boolean }[]>`
    select exists (select 1 from facturacion.documento where local_id = ${localId}::uuid) as hay
  `;
  return fila?.hay === true;
}

function elPrimerDia(
  periodo: (typeof PERIODOS_DE_LAS_CUENTAS)[number],
  hoy: FechaOperativa,
): FechaOperativa {
  if (periodo === 'semana') return fechaOperativa(elLunesDe(hoy));
  if (periodo === 'semana_pasada') return masDias(fechaOperativa(elLunesDe(hoy)), -7);
  return fechaOperativa(periodo === 'mes' ? `${hoy.slice(0, 7)}-01` : `${hoy.slice(0, 4)}-01-01`);
}

/** Los cierres de unos días: si se abrió, quién lo puso y si se había corregido. */
async function losCierres(
  contexto: Contexto,
  localId: string,
  desde: string,
): Promise<ReadonlyMap<string, UnCierreCorto>> {
  const filas = await contexto.sql<
    { dia: string; no_se_abrio: boolean | null; quien: string | null; corregido: boolean }[]
  >`
    select to_char(c.fecha_operativa, 'YYYY-MM-DD') as dia,
           -- Así, la API puede ir antes que la 0197.
           (to_jsonb(c) ->> 'no_se_abrio')::boolean as no_se_abrio, p.nombre as quien,
           exists (select 1 from estook.reapertura_de_jornada r where r.cierre_id = c.id) as corregido
      from estook.cierre_de_caja c
      left join estook.persona p on p.id = c.cerrado_por
     where c.local_id = ${localId}::uuid and c.fecha_operativa >= ${desde}::date
  `;
  return new Map(
    filas.map((f) => [
      f.dia,
      { noSeAbrio: f.no_se_abrio === true, quien: f.quien, corregido: f.corregido },
    ]),
  );
}

async function losAlbaranes(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<ReadonlyMap<string, number>> {
  const filas = await contexto.sql<{ dia: string; cuantos: number }[]>`
    select to_char(a.fecha, 'YYYY-MM-DD') as dia, count(*)::int as cuantos
      from estook.albaran a
     where a.local_id = ${localId}::uuid and a.tipo = 'entrega' and not a.es_ejemplo
       and a.fecha between ${desde}::date and ${hasta}::date
     group by a.fecha
  `;
  return new Map(filas.map((f) => [f.dia, f.cuantos]));
}
