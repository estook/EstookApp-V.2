import { z } from 'zod';
import {
  aCentimos,
  alCentimo,
  PERIODOS_DEL_SERVICIO,
  elPeriodoDelServicio,
  jornadaDe,
  minutosDeCocina,
  comoSeVeLaSeccion,
  type ColorDeLaBotonera,
  type IconoDeLaSeccion,
  type PeriodoDelServicio,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { comoLista } from '../listas.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { elIvaDeLoVendido, elRelojYElFisco } from '../desviacion.ts';
import {
  cantidadVendida,
  importeSinLoDevuelto,
  lasLineasVendidas,
  lasMesasDelServicio,
  loDevueltoEn,
  loQueCostoCadaPlato,
  losCostesDeLosPlatos,
  seVendio,
  sinIva,
  sumaDe,
  type LineaVendida,
  type MesaDelServicio,
} from '../lo-que-se-vende.ts';
import { lasCifrasDe, loDeUnasMesas, loDelCierreEntre, type LasCifras } from '../cifras-del-dia.ts';
import { conSuPlato, type VentaDeUnPlato } from '../que-plato-es.ts';

/**
 * Lo que más sale, en el Panel y en Jornadas (la pausa del 8-nov, 0142).
 *
 *   lo_que_se_vende         las cuatro cifras, lo que más sale, factura y deja, por sección, y
 *                           lo que pasa ahora si es hoy (la línea en vivo que sustituye a «En marcha»)
 *
 * **De dónde sale**: de las mesas de Estook TPV, si las hay en el periodo; si no, de los cierres
 * de caja (Esencial, o Pro antes de usar el TPV): sus totales y, si los traen, sus platos. Lo dice
 * `origen`, y la pantalla lo cuenta. **Desde M20C · 1 (0156), lo cobrado**: lo cobrado menos lo
 * devuelto, el día en que se devuelve, como la caja y Tickets.
 */

const entrada = z
  .object({
    periodo: z.enum(PERIODOS_DEL_SERVICIO),
    del: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-11-04.')
      .optional(),
  })
  .strict();

type Entrada = z.infer<typeof entrada>;

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver lo que vende. Elige uno primero.',
    });
  }
  return localId;
}

async function elPeriodo(
  contexto: Contexto,
  localId: string,
  tipo: PeriodoDelServicio,
  del?: string,
) {
  const local = await elRelojYElFisco(contexto, localId);
  const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
  const periodo = elPeriodoDelServicio(tipo, del ?? null, hoy);
  // El IVA de lo que se cobró en el periodo (0185, 1 · 2): para llevar, cada plato con el suyo.
  const iva = (await elIvaDeLoVendido(contexto, localId, local, periodo.desde, periodo.hasta))
    .delPeriodo;
  return { hoy, periodo, iva };
}

// ── Lo que se vende ──────────────────────────────────────────────────────────

export interface PlatoVendido {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly bebida: boolean;
  readonly uds: number;
  /** Sin IVA, en céntimos. */
  readonly ventas: number;
  /** Lo que deja, sin IVA: lo vendido menos lo que cuesta. Nulo sin escandallo o sin permiso. */
  readonly margen: number | null;
  readonly margenPorUnidad: number | null;
  /** La miniatura firmada del plato, si tiene foto (el Panel, «Lo que más sale», 0148). */
  readonly foto: string | null;
}

export interface Cifra {
  readonly ahora: number | null;
  readonly antes: number | null;
}

export interface LoQueSeVende {
  readonly periodo: PeriodoDelServicio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly cifras: {
    readonly ventas: Cifra;
    readonly platos: Cifra;
    readonly ticketMedio: Cifra;
    readonly personas: Cifra;
  };
  readonly platos: readonly PlatoVendido[];
  /** Cada sección con su icono y su color, los mismos que en el TPV y en la Carta (0143). */
  readonly secciones: readonly {
    readonly nombre: string;
    readonly ventas: number;
    readonly icono: IconoDeLaSeccion;
    readonly color: ColorDeLaBotonera | null;
  }[];
  /** Si quien mira puede ver lo que cuesta cada plato: sin eso, no hay «lo que más deja». */
  readonly conMargen: boolean;
  readonly sinEscandallo: { readonly platos: number; readonly ventas: number };
  /** Solo hoy y con mesas: lo que pasa ahora en el local. */
  readonly ahoraMismo: {
    readonly mesas: number;
    readonly personas: number;
    readonly enCocina: number;
    readonly minutosDeCocina: number | null;
  } | null;
}

/** Las cifras de un trozo de tiempo, de las mesas o de los cierres, con las cuentas de todos (0225). */
async function lasCifras(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  iva: number | null,
): Promise<LasCifras & { lineas: readonly LineaVendida[]; mesas: readonly MesaDelServicio[] }> {
  const [lineas, mesas, devuelto] = await Promise.all([
    lasLineasVendidas(contexto, localId, desde, hasta),
    lasMesasDelServicio(contexto, localId, desde, hasta),
    loDevueltoEn(contexto, localId, desde, hasta),
  ]);
  const deLasMesas = loDeUnasMesas(lineas, mesas, sumaDe(devuelto));
  const conMesas = new Set(lineas.filter(seVendio).map((l) => l.jornada));
  const cierre = await loDelCierreEntre(contexto, localId, desde, hasta, conMesas);
  return { lineas, mesas, ...lasCifrasDe({ ...deLasMesas, cierre }, iva) };
}

/** De dónde sale lo que costó un plato, en milésimas de céntimo. */
interface LosCostes {
  /** El de cada venta, el día en que se vendió. */
  readonly deAquelDia: ReadonlyMap<string, number>;
  /** El de una ración hoy, en céntimos: solo para la venta que no restó del almacén. */
  readonly deHoy: ReadonlyMap<string, number | null>;
}

function loQueCosto(l: LineaVendida, costes: LosCostes): number | null {
  const suyo = costes.deAquelDia.get(l.lineaId);
  if (suyo !== undefined) return suyo;
  const uno = l.platoId === null ? null : (costes.deHoy.get(l.platoId) ?? null);
  return uno === null ? null : uno * 1000 * cantidadVendida(l);
}

/**
 * Los platos de lo vendido, juntos por plato (o menú), con lo que deja cada uno. **Un plato, una fila**
 * (0198), se vendiera en la mesa o en una plataforma: cada venta llega ya con su plato.
 */
export function losPlatosVendidos(
  vendidas: readonly VentaDeUnPlato[],
  iva: number | null,
  costes: LosCostes | null,
): PlatoVendido[] {
  const delMenu = new Map<string, LineaVendida[]>();
  for (const l of vendidas) {
    if (l.parteDe === null) continue;
    const lista = delMenu.get(l.parteDe) ?? [];
    lista.push(l);
    delMenu.set(l.parteDe, lista);
  }
  const juntos = new Map<
    string,
    {
      nombre: string;
      seccion: string | null;
      bebida: boolean;
      uds: number;
      conIva: number;
      coste: number | null;
    }
  >();
  for (const l of vendidas) {
    const id = l.platoId ?? l.menuId ?? `nombre:${l.nombre}`;
    // Lo que costó: el género de aquel día (0213); un menú, lo de sus platos; el plato de dentro de un
    // menú, nada (ya lo cuenta su menú), y deja su suplemento.
    let coste: number | null = 0;
    if (costes === null) coste = null;
    else if (l.parteDe !== null) coste = 0;
    else if (l.menuId !== null && l.platoId === null) {
      for (const dentro of delMenu.get(l.lineaId) ?? []) {
        const uno = loQueCosto(dentro, costes);
        coste = coste === null || uno === null ? null : coste + uno;
      }
    } else {
      coste = loQueCosto(l, costes);
    }
    const antes = juntos.get(id);
    juntos.set(id, {
      nombre: antes?.nombre ?? l.nombre,
      seccion: antes?.seccion ?? l.seccion,
      // Una bebida lo es se vendiera donde se vendiera: lo de una plataforma no pasa por la barra.
      bebida: antes?.bebida === true || l.destino === 'barra',
      // Lo devuelto de un plato deja de contar en él (0156).
      uds: (antes?.uds ?? 0) + cantidadVendida(l),
      conIva: (antes?.conIva ?? 0) + (l.importeDelPedido ?? importeSinLoDevuelto(l)),
      coste:
        antes === undefined
          ? coste
          : antes.coste === null || coste === null
            ? null
            : antes.coste + coste,
    });
  }
  return [...juntos.entries()].map(([id, p]) => {
    const ventas = sinIva(p.conIva, iva);
    const margen = p.coste === null ? null : ventas - Number(aCentimos(p.coste));
    return {
      id,
      nombre: p.nombre,
      seccion: p.seccion,
      bebida: p.bebida,
      uds: p.uds,
      ventas,
      margen,
      margenPorUnidad: margen === null || p.uds === 0 ? null : alCentimo(margen / p.uds),
      foto: null,
    };
  });
}

export const loQueSeVende = consulta<Entrada, LoQueSeVende>({
  nombre: 'lo_que_se_vende',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const localId = elLocal(contexto);
    const { hoy, periodo, iva } = await elPeriodo(contexto, localId, pedido.periodo, pedido.del);
    const puede = await loQuePuede(contexto, localId, ['dato.coste_de_plato']);
    const conMargen = puede.ver('dato.coste_de_plato');

    const [ahora, antes] = await Promise.all([
      lasCifras(contexto, localId, periodo.desde, periodo.hasta, iva),
      lasCifras(contexto, localId, periodo.antesDesde, periodo.antesHasta, iva),
    ]);
    const vendidas = await conSuPlato(contexto, localId, ahora.lineas.filter(seVendio));
    const costes = conMargen
      ? {
          deAquelDia: await loQueCostoCadaPlato(
            contexto,
            localId,
            vendidas.map((l) => l.lineaId),
          ),
          deHoy: await losCostesDeLosPlatos(
            contexto,
            localId,
            vendidas.flatMap((l) => (l.platoId === null ? [] : [l.platoId])),
          ),
        }
      : null;

    let platos: PlatoVendido[];
    if (ahora.origen === 'tpv') {
      platos = losPlatosVendidos(vendidas, iva, costes);
    } else {
      // Sin mesas, los platos del cierre si los trae (el CSV de su TPV): sin sección ni margen.
      const filas = await contexto.sql<{ concepto: string; uds: string; importe: string | null }[]>`
        select min(l.concepto) as concepto, sum(l.unidades)::text as uds,
               sum(l.importe_centimos)::text as importe
          from estook.linea_de_cierre l
          join estook.cierre_de_caja c on c.id = l.cierre_id
         where c.local_id = ${localId}::uuid
           and c.fecha_operativa between ${periodo.desde}::date and ${periodo.hasta}::date
         group by l.concepto_normalizado
      `;
      platos = filas.map((f) => ({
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
    platos.sort((a, b) => b.uds - a.uds || b.ventas - a.ventas);

    // La foto de los diez primeros (los que se enseñan con foto) y cómo se ve cada sección. Y la de los
    // diez primeros platos de comida, que es lo que enseña «Lo que más sale» del Panel (0153).
    const conId = [
      ...new Set([
        ...platos.slice(0, 10).map((p) => p.id),
        ...platos
          .filter((p) => !p.bebida)
          .slice(0, 10)
          .map((p) => p.id),
      ]),
    ].filter((id) => /^[0-9a-f-]{36}$/.test(id));
    const [deLaCarta, deLasSecciones] = await Promise.all([
      conId.length === 0
        ? Promise.resolve([] as { id: string; clave: string | null }[])
        : contexto.sql<{ id: string; clave: string | null }[]>`
            select id::text as id, coalesce(miniatura_clave, foto_clave) as clave
              from estook.plato
             where local_id = ${localId}::uuid and id = any(${comoLista(conId)}::text::uuid[])
          `,
      contexto.sql<
        { nombre: string; color: ColorDeLaBotonera | null; icono: IconoDeLaSeccion | null }[]
      >`
        select nombre, color, icono from estook.seccion_de_carta where local_id = ${localId}::uuid
      `,
    ]);
    const firmadas = await firmarLasFotos(
      contexto,
      deLaCarta.map((f) => f.clave),
    );
    const claveDe = new Map(deLaCarta.map((f) => [f.id, f.clave]));
    platos = platos.map((p) =>
      claveDe.has(p.id) ? { ...p, foto: laFirmada(firmadas, claveDe.get(p.id)) } : p,
    );
    const comoSeVe = (nombre: string) =>
      comoSeVeLaSeccion(
        deLasSecciones.find((s) => s.nombre === nombre) ?? { nombre, color: null, icono: null },
      );

    const porSeccion = new Map<string, number>();
    for (const p of platos) {
      const nombre = p.seccion ?? (p.bebida ? 'Bebidas' : 'Sin sección');
      porSeccion.set(nombre, (porSeccion.get(nombre) ?? 0) + p.ventas);
    }
    const sinEscandallo = platos.filter((p) => p.margen === null && !p.bebida && p.ventas > 0);

    // Hoy, con mesas: lo que pasa ahora (lo que se queda de «En marcha»).
    let ahoraMismo: LoQueSeVende['ahoraMismo'] = null;
    if (periodo.desde === hoy && periodo.hasta === hoy && ahora.mesas.length > 0) {
      const abiertas = ahora.mesas.filter((m) => m.liberadaEn === null && m.anuladaEn === null);
      // Lo que pasa ahora sale de las comandas, cobradas o no (0156): lo que no se quitó.
      const pedidas = ahora.lineas.filter((l) => l.quitadaEn === null);
      const tiempos = pedidas
        .filter((l) => l.destino === 'cocina')
        .map((l) => minutosDeCocina(l.mandadaEn, l.marchadoEn, l.salioEn))
        .filter((m): m is number => m !== null);
      ahoraMismo = {
        mesas: abiertas.length,
        personas: abiertas.reduce((s, m) => s + (m.personas ?? 0), 0),
        enCocina: pedidas
          .filter((l) => l.destino === 'cocina' && l.mandadaEn !== null && l.salioEn === null)
          .reduce((s, l) => s + l.cantidad, 0),
        minutosDeCocina:
          tiempos.length === 0
            ? null
            : alCentimo(tiempos.reduce((s, m) => s + m, 0) / tiempos.length),
      };
    }

    return {
      periodo: pedido.periodo,
      desde: periodo.desde,
      hasta: periodo.hasta,
      hoy,
      anteriorDel: periodo.anteriorDel,
      siguienteDel: periodo.siguienteDel,
      origen: ahora.origen,
      cifras: {
        ventas: { ahora: ahora.ventas, antes: antes.ventas },
        platos: { ahora: ahora.platos, antes: antes.platos },
        ticketMedio: { ahora: ahora.ticketMedio, antes: antes.ticketMedio },
        personas: { ahora: ahora.personas, antes: antes.personas },
      },
      platos,
      secciones: [...porSeccion.entries()]
        .map(([nombre, ventas]) => ({ nombre, ventas, ...comoSeVe(nombre) }))
        .sort((a, b) => b.ventas - a.ventas),
      conMargen,
      sinEscandallo: {
        platos: sinEscandallo.length,
        ventas: sinEscandallo.reduce((s, p) => s + p.ventas, 0),
      },
      ahoraMismo,
    };
  },
});
