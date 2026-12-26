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

export const PERIODOS_DE_LAS_CUENTAS = ['semana', 'mes', 'ano'] as const;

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
  /** Los que faltan por poner, el más antiguo primero. No dependen del periodo. */
  readonly faltan: readonly string[];
  readonly puedePoner: boolean;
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

    const puede = await loQuePuede(contexto, localId, [
      ...LO_QUE_PIDE_EL_OBJETIVO.materia_prima,
      ...LO_QUE_PIDE_EL_OBJETIVO.personal,
      'app.servicio',
    ]);
    const veGenero = puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO.materia_prima);
    const vePersonal = puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO.personal);

    const dias = (await loDeCadaDia(contexto, [localId], desde, hoy)).get(localId) ?? [];
    const cierres = await losCierres(
      contexto,
      localId,
      desde < masDias(hoy, -35) ? desde : masDias(hoy, -35),
    );
    const genero = veGenero
      ? (await elGeneroDeCadaDia(contexto, [localId], desde, hoy)).get(localId)
      : undefined;
    const personal = vePersonal ? await elPersonalDeVarios(contexto, [localId], desde, hoy) : null;
    const iva = await elTipoDeRestauracion(contexto, local, hoy);
    const objetivo = await losObjetivosDeCadaUno(contexto, [localId]);
    const albaranes = await losAlbaranes(contexto, localId, desde, hoy);

    const sabeSuTotal = (d: LoDeUnDia) => d.lineas > 0 || d.cierre !== null;
    const conTotal = dias.filter(sabeSuTotal);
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

    return {
      periodo,
      hoy,
      desde,
      hasta: hoy,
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
      dias: dias
        .filter((d) => d.dia < hoy || sabeSuTotal(d))
        .map((d): UnDiaDeLasCuentas => {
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
        })
        .reverse(),
      faltan: losTotalesQueFaltan(
        [
          ...[...cierres].map(([dia, c]) => ({ dia: fechaOperativa(dia), noSeAbrio: c.noSeAbrio })),
          ...conTotal.map((d) => ({
            dia: fechaOperativa(d.dia),
            noSeAbrio: cierres.get(d.dia)?.noSeAbrio ?? false,
          })),
        ],
        ayer,
      ),
      puedePoner: puede.editar('app.servicio') && puede.editar('dato.ventas'),
    };
  },
});

function elPrimerDia(
  periodo: (typeof PERIODOS_DE_LAS_CUENTAS)[number],
  hoy: FechaOperativa,
): FechaOperativa {
  if (periodo === 'semana') return fechaOperativa(elLunesDe(hoy));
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
