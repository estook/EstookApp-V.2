import { z } from 'zod';
import {
  PERIODOS_DE_NEGOCIO,
  alCentimo,
  diasDelMes,
  elPeriodoDeNegocio,
  fechaOperativa,
  jornadaDe,
  type PeriodoDeNegocio,
} from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import { consulta, type Contexto } from '../contrato.ts';
import {
  elIvaDeLoVendido,
  elRelojYElFisco,
  elTipoDeRestauracion,
  type RelojYFiscoDelLocal,
} from '../desviacion.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { comoLista } from '../listas.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import {
  lasLineasVendidas,
  loQueCostoCadaPlato,
  losCostesDeLosPlatos,
  seVendio,
  sinIva,
} from '../lo-que-se-vende.ts';
import { conSuPlato } from '../que-plato-es.ts';
import { losPlatosVendidos, type PlatoVendido } from './lo-que-se-vende.ts';
import { laSubidaQueMasSeNota, type UnaSubidaQueSeNota } from './precios-de-compra.ts';

/**
 * **Negocio › Platos** (0242): lo que se ha vendido de cada plato y lo que ha dejado, en un día, una semana, un
 * mes o un año. Junta lo que estaba en tres pantallas (Información, «Por producto» y «Tu carta en cuatro»).
 *
 *   los_platos              todos los vendidos en el periodo
 *   la_ficha_de_un_plato    lo que hace falta para la ficha de uno: su precio, lo que se vendía antes y si le
 *                           ha subido el género
 *
 * Con las mismas cuentas que «Lo que más sale» del Panel (`losPlatosVendidos`): el coste de cada venta es el del
 * día en que se vendió (0213). El año se lee mes a mes, para no traer de golpe todas sus mesas.
 */
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-11-04.');
const entrada = z.object({ periodo: z.enum(PERIODOS_DE_NEGOCIO), del: fecha.optional() }).strict();

export interface UnPlatoDelNegocio extends PlatoVendido {
  /** De cada 100 € sin IVA, los que se va en género. Nulo sin escandallo o sin permiso. */
  readonly foodCost: number | null;
}

export interface LosPlatosDelNegocio {
  readonly periodo: PeriodoDeNegocio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly platos: readonly UnPlatoDelNegocio[];
  /** Si quien mira ve lo que cuesta cada plato: sin eso no hay ni cuadro ni food cost. */
  readonly conMargen: boolean;
}

/** Los trozos de un periodo que se leen de una vez: un mes como mucho. */
function losTrozos(desde: string, hasta: string): readonly (readonly [string, string])[] {
  const trozos: (readonly [string, string])[] = [];
  let del = desde;
  while (del <= hasta) {
    const mes = del.slice(0, 8);
    const fin = `${mes}${String(diasDelMes(del))}`;
    trozos.push([del, fin < hasta ? fin : hasta]);
    const [ano, numero] = [Number(del.slice(0, 4)), Number(del.slice(5, 7))];
    del =
      numero === 12
        ? `${String(ano + 1)}-01-01`
        : `${String(ano)}-${String(numero + 1).padStart(2, '0')}-01`;
  }
  return trozos;
}

/** Los platos vendidos entre dos jornadas, uno por fila. */
async function losVendidosEntre(
  contexto: Contexto,
  localId: string,
  local: RelojYFiscoDelLocal,
  desde: string,
  hasta: string,
  conCoste: boolean,
): Promise<PlatoVendido[]> {
  const juntos = new Map<string, PlatoVendido>();
  let deHoy: ReadonlyMap<string, number | null> | null = null;
  for (const [a, b] of losTrozos(desde, hasta)) {
    const lineas = (await lasLineasVendidas(contexto, localId, a, b)).filter(seVendio);
    if (lineas.length === 0) continue;
    const vendidas = await conSuPlato(contexto, localId, lineas);
    const iva = (await elIvaDeLoVendido(contexto, localId, local, a, b)).delPeriodo;
    let costes = null;
    if (conCoste) {
      deHoy ??= await losCostesDeLosPlatos(contexto, localId, 'todos');
      costes = {
        deAquelDia: await loQueCostoCadaPlato(
          contexto,
          localId,
          vendidas.map((l) => l.lineaId),
        ),
        deHoy,
      };
    }
    for (const p of losPlatosVendidos(vendidas, iva, costes)) {
      const antes = juntos.get(p.id);
      const uds = (antes?.uds ?? 0) + p.uds;
      const margen =
        antes === undefined
          ? p.margen
          : antes.margen === null || p.margen === null
            ? null
            : antes.margen + p.margen;
      juntos.set(p.id, {
        ...p,
        nombre: antes?.nombre ?? p.nombre,
        seccion: antes?.seccion ?? p.seccion,
        bebida: antes?.bebida === true || p.bebida,
        uds,
        ventas: (antes?.ventas ?? 0) + p.ventas,
        margen,
        margenPorUnidad: margen === null || uds === 0 ? null : alCentimo(margen / uds),
      });
    }
  }
  return [...juntos.values()];
}

/** Sin mesas, los platos del cierre de caja si los trae (el CSV de su TPV): sin sección ni margen. */
async function losDelCierre(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  iva: number | null,
): Promise<PlatoVendido[]> {
  const filas = await contexto.sql<{ concepto: string; uds: string; importe: string | null }[]>`
    select min(l.concepto) as concepto, sum(l.unidades)::text as uds,
           sum(l.importe_centimos)::text as importe
      from estook.linea_de_cierre l
      join estook.cierre_de_caja c on c.id = l.cierre_id
     where c.local_id = ${localId}::uuid
       and c.fecha_operativa between ${desde}::date and ${hasta}::date
     group by l.concepto_normalizado
  `;
  return filas.map((f) => ({
    id: `cierre:${f.concepto}`,
    nombre: f.concepto,
    seccion: null,
    bebida: false,
    uds: alCentimo(Number(f.uds)),
    ventas: f.importe === null ? 0 : sinIva(Number(f.importe), iva),
    margen: null,
    margenPorUnidad: null,
    foto: null,
  }));
}

const esUnId = (id: string) => /^[0-9a-f-]{36}$/.test(id);

export const losPlatosDelNegocio = consulta<z.infer<typeof entrada>, LosPlatosDelNegocio>({
  nombre: 'los_platos',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const localId = elLocalDeLaSesion(contexto);
    const [local, puede] = await Promise.all([
      elRelojYElFisco(contexto, localId),
      loQuePuede(contexto, localId, ['dato.coste_de_plato']),
    ]);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const p = elPeriodoDeNegocio(pedido.periodo, pedido.del ?? null, hoy, 'antes');
    const conMargen = puede.ver('dato.coste_de_plato');

    let origen: LosPlatosDelNegocio['origen'] = 'tpv';
    let platos = await losVendidosEntre(contexto, localId, local, p.desde, p.hastaHoy, conMargen);
    if (platos.length === 0) {
      const iva = await elTipoDeRestauracion(contexto, local, fechaOperativa(p.hastaHoy));
      platos = await losDelCierre(contexto, localId, p.desde, p.hastaHoy, iva);
      origen = platos.length === 0 ? 'nada' : 'cierre';
    }
    platos.sort((a, b) => b.uds - a.uds || b.ventas - a.ventas);

    const ids = platos.map((x) => x.id).filter(esUnId);
    const claves =
      ids.length === 0
        ? []
        : await contexto.sql<{ id: string; clave: string | null }[]>`
            select id::text as id, coalesce(miniatura_clave, foto_clave) as clave
              from estook.plato
             where local_id = ${localId}::uuid and id = any (${comoLista(ids)}::text::uuid[])
          `;
    const firmadas = await firmarLasFotos(
      contexto,
      claves.map((c) => c.clave),
    );
    const claveDe = new Map(claves.map((c) => [c.id, c.clave]));
    return {
      periodo: pedido.periodo,
      desde: p.desde,
      hasta: p.hasta,
      hoy,
      enCurso: p.enCurso,
      anteriorDel: p.anteriorDel,
      siguienteDel: p.siguienteDel,
      origen,
      conMargen,
      platos: platos.map((x) => ({
        ...x,
        foto: laFirmada(firmadas, claveDe.get(x.id)),
        foodCost:
          x.margen === null || x.ventas <= 0 ? null : (100 * (x.ventas - x.margen)) / x.ventas,
      })),
    };
  },
});

export interface LaFichaDeUnPlato {
  /** El de la carta, con IVA. Nulo si ya no está en ella. */
  readonly precio: number | null;
  /** Nulo si no se sabe el del local. */
  readonly iva: number | null;
  /** Lo que se vendió en el periodo de antes, hasta el mismo día si el de ahora no ha acabado. */
  readonly udsAntes: number;
  /** Si le ha subido el género en el último mes. Nula sin permiso o si no ha subido. */
  readonly subida: UnaSubidaQueSeNota | null;
}

export const laFichaDeUnPlato = consulta<
  z.infer<typeof entrada> & { plato_id: string },
  LaFichaDeUnPlato
>({
  nombre: 'la_ficha_de_un_plato',
  noEnGestion: true,
  entrada: entrada.extend({ plato_id: z.string().uuid() }).strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const localId = elLocalDeLaSesion(contexto);
    const [local, puede] = await Promise.all([
      elRelojYElFisco(contexto, localId),
      loQuePuede(contexto, localId, ['dato.coste_de_plato', 'dato.precio_de_compra']),
    ]);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const p = elPeriodoDeNegocio(pedido.periodo, pedido.del ?? null, hoy, 'antes');
    const [enLaCarta, antes, iva] = await Promise.all([
      contexto.sql<{ precio: number | null }[]>`
        select precio_centimos as precio from estook.plato
         where id = ${pedido.plato_id}::uuid and local_id = ${localId}::uuid and activo
      `,
      losVendidosEntre(contexto, localId, local, p.antesDesde, p.antesHasta, false),
      elTipoDeRestauracion(contexto, local, hoy),
    ]);
    return {
      precio: enLaCarta[0]?.precio ?? null,
      iva,
      udsAntes: antes.find((x) => x.id === pedido.plato_id)?.uds ?? 0,
      subida: puede.verTodos(['dato.coste_de_plato', 'dato.precio_de_compra'])
        ? await laSubidaQueMasSeNota(contexto, localId, pedido.plato_id)
        : null,
    };
  },
});
