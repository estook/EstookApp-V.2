import { z } from 'zod';
import {
  CON_QUE_SE_COMPARA,
  MERMA_DE_PARTIDA,
  NOMBRE_DE_LA_PARTE,
  NOMBRE_DEL_MOTIVO_DE_MERMA,
  NOMBRE_DE_LO_QUE_SE_JUZGA,
  PARTES_DEL_DINERO,
  PERIODOS_DE_NEGOCIO,
  QUE_ES_CADA_SALIDA,
  aEsteRitmo,
  alCentimo,
  centimos,
  comoVaFrenteAlObjetivo,
  conSimbolo,
  diaDeLaSemana,
  diasDelMes,
  elCuartoDeHora,
  elDiaQueSeCubre,
  elMinutoDeLaJornada,
  elPeriodoDeNegocio,
  enPuntos,
  esMotivoDeMerma,
  fechaOperativa,
  jornadaDe,
  lasHorasFuertes,
  loNormalEseDia,
  loQueCuestanSusDias,
  loQueHayQueVender,
  loQueQueda,
  losDiasComoEse,
  masDias,
  type LasHorasFuertes,
  type ParteDelDinero,
  type PeriodoDeNegocio,
  type Semaforo,
  type UnPeriodoDeNegocio,
} from '@estook/dominio';
import { documentoDelInforme } from '@estook/documentos';
import { LO_QUE_PIDE_EL_OBJETIVO } from '@estook/permisos';
import { elLocalDeLaSesion } from '../alta.ts';
import { loDeCadaDia, losCuartosDeEsosDias } from '../cifras-del-dia.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elRelojYElFisco, type RelojYFiscoDelLocal } from '../desviacion.ts';
import { hacerElPdf, hechoEl, laMarcaDelLocal, type UnPdf } from '../documentos.ts';
import {
  LO_QUE_PIDE_EL_DINERO,
  elDineroDelLocal,
  lasJornadasDe,
  type ElDineroDelLocal,
  type ElDineroDeUnosDias,
} from '../el-dinero.ts';
import { comoLista } from '../listas.ts';
import { juntasPorPlataforma, loDeLasPlataformas } from '../lo-de-las-plataformas.ts';
import { loDevueltoEn, sinIva, type UnaDevolucion } from '../lo-que-se-vende.ts';
import { loQuePuede, type LoQuePuede } from '../lo-que-puede.ts';
import { lasCifrasDeUnosDias } from './centro-de-control.ts';
import { lasHorasDelEquipo, losSueldosDelPeriodo, type HorasDeUnDia } from './equipo.ts';
import type { Cifra } from './lo-que-se-vende.ts';

/**
 * **Negocio › Resumen y Negocio › Dinero** (0240 y 0242), sobre una sola cuenta (`el-dinero.ts`):
 *
 *   el_resumen           lo vendido y a dónde va cada euro, frente al periodo de antes; los objetivos; cada día
 *   lo_que_queda         lo que hay que vender para cubrir los gastos, los doce meses y lo comprado
 *   de_que_se_compone    una de las partes por dentro: el género por familias, el personal por zonas…
 *   las_horas_fuertes    lo que se vende de media en cada hora de cada día de la semana
 *   el_resumen_en_pdf    lo mismo que la pantalla, para mandarlo
 *
 * Todo sin IVA y antes de impuestos. **Cada parte, con su permiso**: la que no se puede ver no viaja, y sin ella
 * tampoco lo que queda, que restando se sabría.
 */
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-11-04.');
const entrada = z
  .object({
    periodo: z.enum(PERIODOS_DE_NEGOCIO),
    del: fecha.optional(),
    con: z.enum(CON_QUE_SE_COMPARA).optional(),
  })
  .strict();
type Entrada = z.infer<typeof entrada>;

interface LoPedido {
  readonly localId: string;
  readonly local: RelojYFiscoDelLocal;
  readonly hoy: string;
  readonly p: UnPeriodoDeNegocio;
  readonly puede: LoQuePuede;
}

async function loPedidoDe(contexto: Contexto, pedido: Entrada): Promise<LoPedido> {
  const localId = elLocalDeLaSesion(contexto);
  const [local, puede] = await Promise.all([
    elRelojYElFisco(contexto, localId),
    loQuePuede(contexto, localId, LO_QUE_PIDE_EL_DINERO),
  ]);
  const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
  const p = elPeriodoDeNegocio(pedido.periodo, pedido.del ?? null, hoy, pedido.con ?? 'antes');
  return { localId, local, hoy, p, puede };
}

/** Lo de las flechas y lo de «comparado con», igual en todas estas pantallas. */
export interface ElPeriodoQueSeMira {
  readonly periodo: PeriodoDeNegocio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly antesDesde: string;
  readonly antesHasta: string;
}

const elQueSeMira = (
  periodo: PeriodoDeNegocio,
  hoy: string,
  p: UnPeriodoDeNegocio,
): ElPeriodoQueSeMira => ({
  periodo,
  desde: p.desde,
  hasta: p.hasta,
  hoy,
  enCurso: p.enCurso,
  anteriorDel: p.anteriorDel,
  siguienteDel: p.siguienteDel,
  antesDesde: p.antesDesde,
  antesHasta: p.antesHasta,
});

// ── El resumen ───────────────────────────────────────────────────────────────

/** Un día, o un mes si se mira el año. */
export interface UnTramoDeVentas {
  readonly desde: string;
  /** Nulo si no se abrió; y si aún no ha llegado, lo dice `porLlegar`. */
  readonly ventas: number | null;
  readonly caja: number;
  readonly uber: number;
  readonly glovo: number;
  /** Lo normal ese día; en el año, el mismo mes del año anterior. */
  readonly marca: number | null;
  /** Lo de antes que le toca, para «Sumando»: el mismo día de la semana o del mes anterior. */
  readonly antes: number;
  readonly porLlegar: boolean;
}

export interface UnObjetivoDelResumen {
  readonly que: 'materia_prima' | 'personal' | 'merma';
  readonly nombre: string;
  /** En puntos: 31,4. Nulo si aún no se sabe. */
  readonly valor: number | null;
  readonly objetivo: number | null;
  readonly como: Semaforo;
}

export interface ElResumen extends ElPeriodoQueSeMira {
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly ahora: ElDineroDeUnosDias;
  /** Nulo si entonces no se vendió nada: no hay con qué comparar. */
  readonly antes: ElDineroDeUnosDias | null;
  readonly queda: Cifra;
  /** Lo que falta por vender para no perder, si lo que queda va en negativo. */
  readonly porVender: number | null;
  /** Si hay gastos fijos puestos, y si quien mira puede ponerlos. */
  readonly fijos: { readonly puestos: boolean; readonly puedePonerlos: boolean };
  /** Los días que esperan su cierre de caja: no cuentan en nada. */
  readonly faltan: readonly string[];
  /** Platos vendidos sin escandallo: su género no está en la cuenta. */
  readonly sinEscandallo: number;
  readonly tramos: readonly UnTramoDeVentas[];
  /** En cuánto acabará el mes a este ritmo. Solo en el mes en marcha. */
  readonly acabara: number | null;
  readonly objetivos: readonly UnObjetivoDelResumen[];
  readonly hoyVa: { readonly ventas: number | null; readonly normal: number | null };
  /** Los días con la caja cerrada, y en cuántos cuadra. Nulo si no se cobra con Estook TPV. */
  readonly cajas: {
    readonly cerradas: number;
    readonly cuadran: number;
    readonly laPeor: { readonly dia: string; readonly diferencia: number } | null;
  } | null;
}

async function elResumenDe(contexto: Contexto, pedido: Entrada): Promise<ElResumen> {
  const { localId, local, hoy, p, puede } = await loPedidoDe(contexto, pedido);
  // Con las cinco semanas de antes: de ahí sale lo normal de cada día.
  const elPrimero = losDiasComoEse(p.desde).at(-1) ?? p.antesDesde;
  const desde = elPrimero < p.antesDesde ? elPrimero : p.antesDesde;
  const dinero = await elDineroDelLocal(contexto, localId, local, puede, desde, p.hastaHoy, hoy);
  const ahora = dinero.entre(p.desde, p.hastaHoy);
  const deAntes = dinero.entre(p.antesDesde, p.antesHasta);
  const antes = deAntes.origen === 'nada' ? null : deAntes;
  const queda = loQueQueda(ahora);
  const punto =
    queda !== null && queda < 0
      ? loQueHayQueVender(ahora, (ahora.personal ?? 0) + (ahora.fijos ?? 0))
      : null;
  const [objetivos, hoyVa, cajas, sinEscandallo] = await Promise.all([
    losObjetivosDelResumen(contexto, localId, puede, ahora),
    loDeHoy(contexto, localId, hoy, dinero, p),
    lasCajas(contexto, localId, p.desde, p.hastaHoy),
    ahora.genero === null ? 0 : platosSinEscandallo(contexto, localId, p.desde, p.hastaHoy),
  ]);
  const tramos = losTramos(pedido.periodo, p, hoy, dinero);
  return {
    ...elQueSeMira(pedido.periodo, hoy, p),
    origen: ahora.origen,
    ahora,
    antes,
    queda: { ahora: queda, antes: antes === null ? null : loQueQueda(antes) },
    porVender: punto === null ? null : Math.max(0, punto - ahora.vendido),
    fijos: {
      puestos: dinero.gastos.some((g) => g.hasta === null),
      puedePonerlos: puede.editar('accion.poner_objetivos'),
    },
    faltan: dinero.cuentan.faltan.filter((d) => d >= p.desde && d <= p.hastaHoy),
    sinEscandallo,
    tramos,
    acabara:
      pedido.periodo === 'mes' && p.enCurso
        ? aEsteRitmo(
            tramos.map((t) => ({ dia: t.desde, ventas: t.ventas, normal: t.marca })),
            hoy,
          )
        : null,
    objetivos,
    hoyVa,
    cajas,
  };
}

/** Los platos distintos que se vendieron sin escandallo: no bajó nada del almacén. */
async function platosSinEscandallo(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<number> {
  const [fila] = await contexto.sql<{ cuantos: number }[]>`
    select count(distinct b.plato_id)::integer as cuantos from estook.linea_bajada b
     where b.local_id = ${localId}::uuid and b.estado = 'sin_escandallo'
       and b.jornada between ${desde}::date and ${hasta}::date
  `;
  return fila?.cuantos ?? 0;
}

function losTramos(
  periodo: PeriodoDeNegocio,
  p: UnPeriodoDeNegocio,
  hoy: string,
  dinero: ElDineroDelLocal,
): readonly UnTramoDeVentas[] {
  if (periodo === 'dia') return [];
  if (periodo === 'anio') {
    return Array.from({ length: 12 }, (_, i): UnTramoDeVentas => {
      const mes = String(i + 1).padStart(2, '0');
      const desde = `${p.desde.slice(0, 4)}-${mes}-01`;
      const suFin = `${p.desde.slice(0, 4)}-${mes}-${String(diasDelMes(desde))}`;
      const suyo = dinero.entre(desde, suFin < p.hastaHoy ? suFin : p.hastaHoy);
      const antesDesde = `${p.antesDesde.slice(0, 4)}-${mes}-01`;
      const antesFin = `${p.antesDesde.slice(0, 4)}-${mes}-${String(diasDelMes(antesDesde))}`;
      // El mes en marcha, hasta el mismo día: se compara lo comparable.
      const cortado = desde <= hoy && suFin > hoy && antesFin > p.antesHasta;
      const deAntes = dinero.entre(antesDesde, cortado ? p.antesHasta : antesFin);
      const porLlegar = desde > hoy;
      return {
        desde,
        ventas: porLlegar || suyo.origen === 'nada' ? null : suyo.vendido,
        caja: suyo.caja,
        uber: suyo.uber,
        glovo: suyo.glovo,
        marca: deAntes.origen === 'nada' ? null : deAntes.vendido,
        antes: deAntes.vendido,
        porLlegar,
      };
    });
  }
  return lasJornadasDe(p.desde, p.hasta).map((dia, i): UnTramoDeVentas => {
    const suyo = dia > hoy ? null : dinero.elDia(dia);
    const elDeAntes = masDias(fechaOperativa(p.antesDesde), i);
    // El día 31 de un mes frente a uno de treinta no tiene pareja.
    const conPareja = periodo === 'semana' || elDeAntes.slice(0, 7) === p.antesDesde.slice(0, 7);
    return {
      desde: dia,
      ventas: suyo?.ventas ?? null,
      caja: suyo?.caja ?? 0,
      uber: suyo?.uber ?? 0,
      glovo: suyo?.glovo ?? 0,
      marca: loNormalEseDia(losDiasComoEse(dia).map((d) => dinero.elDia(d)?.ventas ?? null)),
      antes: conPareja ? (dinero.elDia(elDeAntes)?.ventas ?? 0) : 0,
      porLlegar: dia > hoy,
    };
  });
}

/** Lo que lleva hoy y lo normal en un día como hoy, se mire el periodo que se mire. */
async function loDeHoy(
  contexto: Contexto,
  localId: string,
  hoy: string,
  dinero: ElDineroDelLocal,
  p: UnPeriodoDeNegocio,
): Promise<ElResumen['hoyVa']> {
  const como = losDiasComoEse(hoy);
  if (p.hastaHoy === hoy && dinero.dias.some((d) => d.dia <= (como.at(-1) ?? hoy))) {
    return {
      ventas: dinero.elDia(hoy)?.ventas ?? null,
      normal: loNormalEseDia(como.map((d) => dinero.elDia(d)?.ventas ?? null)),
    };
  }
  const dias =
    (
      await loDeCadaDia(
        contexto,
        [localId],
        fechaOperativa(como.at(-1) ?? hoy),
        fechaOperativa(hoy),
      )
    ).get(localId) ?? [];
  const ventasEl = (dia: string) => {
    const suyo = dias.filter((d) => d.dia === dia && (d.lineas > 0 || d.cierre !== null));
    return suyo.length === 0 ? null : lasCifrasDeUnosDias(suyo, dinero.ivaDe(dia, dia)).ventas;
  };
  return { ventas: ventasEl(hoy), normal: loNormalEseDia(como.map(ventasEl)) };
}

/** En cuántos días cuadra la caja, y el que peor. Con Estook TPV: sin él no se cuenta el cajón. */
async function lasCajas(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<ElResumen['cajas']> {
  const filas = await contexto.sql<{ dia: string; diferencia: number }[]>`
    select to_char(t.fecha_operativa, 'YYYY-MM-DD') as dia,
           sum(coalesce(t.diferencia, 0))::integer as diferencia
      from estook.turno_de_caja t
     where t.local_id = ${localId}::uuid and t.cerrada_en is not null
       and t.fecha_operativa between ${desde}::date and ${hasta}::date
     group by t.fecha_operativa
     order by abs(sum(coalesce(t.diferencia, 0))) desc, t.fecha_operativa desc
  `;
  const [peor] = filas;
  if (peor === undefined) return null;
  return {
    cerradas: filas.length,
    cuadran: filas.filter((f) => f.diferencia === 0).length,
    laPeor: peor.diferencia === 0 ? null : peor,
  };
}

/**
 * Los tres que se comparan con lo vendido o lo comprado, con las mismas cuentas que Ajustes y el Panel
 * (`objetivos.ts`): el food cost lleva dentro las mermas, y la merma es de lo comprado.
 */
async function losObjetivosDelResumen(
  contexto: Contexto,
  localId: string,
  puede: LoQuePuede,
  d: ElDineroDeUnosDias,
): Promise<readonly UnObjetivoDelResumen[]> {
  const filas = await contexto.sql<{ clave: string; valor: string }[]>`
    select clave::text as clave, valor::text as valor from estook.objetivo
     where local_id = ${localId}::uuid and hasta is null and valor is not null
       and clave in ('materia_prima', 'personal', 'merma')
  `;
  const puesto = (clave: string) => {
    const suyo = filas.find((f) => f.clave === clave);
    return suyo === undefined ? null : Number(suyo.valor);
  };
  const parte = (cuanto: number | null, sobre: number | null) =>
    cuanto === null || sobre === null || sobre <= 0 ? null : (100 * cuanto) / sobre;
  const uno = (
    que: UnObjetivoDelResumen['que'],
    valor: number | null,
    objetivo: number | null,
  ): UnObjetivoDelResumen[] =>
    puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO[que])
      ? [
          {
            que,
            nombre: NOMBRE_DE_LO_QUE_SE_JUZGA[que],
            valor,
            objetivo: objetivo === null ? null : objetivo * 100,
            como: comoVaFrenteAlObjetivo(que, valor, objetivo),
          },
        ]
      : [];
  return [
    ...uno(
      'materia_prima',
      parte(d.genero === null ? null : d.genero + (d.merma ?? 0), d.vendido),
      puesto('materia_prima'),
    ),
    ...uno('personal', parte(d.personal, d.vendido), puesto('personal')),
    ...uno('merma', parte(d.merma, d.comprado), puesto('merma') ?? MERMA_DE_PARTIDA),
  ];
}

export const elResumen = consulta<Entrada, ElResumen>({
  nombre: 'el_resumen',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',
  ejecutar: elResumenDe,
});

// ── Lo que queda, por dentro ─────────────────────────────────────────────────

export interface LoQueQuedaPorDentro extends ElPeriodoQueSeMira {
  /** Lo que hay que vender para pagar el personal y los gastos fijos. Nulo si no se puede decir. */
  readonly necesitas: {
    readonly punto: number;
    readonly llevas: number;
    /** El día en que se cubrió. Solo en el mes. */
    readonly cubiertoEl: string | null;
    readonly conFijos: boolean;
  } | null;
  readonly meses: readonly {
    readonly desde: string;
    readonly vendido: number;
    /** Nulo si no ha llegado o no se vendió nada. */
    readonly queda: number | null;
    readonly enCurso: boolean;
  }[];
  readonly media: number | null;
  /** Nulo si no ve lo que cuesta el género. */
  readonly compras: {
    readonly total: number;
    readonly vendido: number;
    readonly tirado: number;
    readonly proveedores: readonly { readonly nombre: string; readonly importe: number }[];
  } | null;
}

/** Los proveedores que se enseñan; el resto, juntos. */
const PROVEEDORES_A_LA_VISTA = 5;

export const loQueQuedaPorDentro = consulta<Entrada, LoQueQuedaPorDentro>({
  nombre: 'lo_que_queda',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const { localId, local, hoy, p, puede } = await loPedidoDe(contexto, pedido);
    const ano = p.desde.slice(0, 4);
    // Una semana puede empezar en diciembre: se lee desde lo que sea antes.
    const enero = `${ano}-01-01`;
    const fin = `${ano}-12-31`;
    const finDelAno = fin < hoy ? fin : hoy;
    const hasta = p.hastaHoy > finDelAno ? p.hastaHoy : finDelAno;
    const dinero = await elDineroDelLocal(contexto, localId, local, puede, enero, hasta, hoy);
    const suyo = dinero.entre(p.desde, p.hastaHoy);

    // El mes en marcha, con los gastos del mes entero: es lo que hay que vender en todo el mes.
    const mesEntero = pedido.periodo === 'mes' && p.enCurso;
    const pasados = lasJornadasDe(p.desde, p.hastaHoy).length;
    const deTodoElMes = diasDelMes(p.desde);
    const personal =
      suyo.personal === null
        ? null
        : mesEntero
          ? (suyo.personal / pasados) * deTodoElMes
          : suyo.personal;
    const alMes = dinero.gastos.filter((g) => g.hasta === null).reduce((s, g) => s + g.centimos, 0);
    const fijos = mesEntero ? alMes : (suyo.fijos ?? 0);
    const punto = personal === null ? null : loQueHayQueVender(suyo, personal + fijos);

    const meses = Array.from({ length: 12 }, (_, i) => {
      const desde = `${ano}-${String(i + 1).padStart(2, '0')}-01`;
      const suFin = `${desde.slice(0, 8)}${String(diasDelMes(desde))}`;
      const d = desde > hoy ? null : dinero.entre(desde, suFin < hoy ? suFin : hoy);
      return {
        desde,
        vendido: d?.vendido ?? 0,
        queda: d === null || d.origen === 'nada' ? null : loQueQueda(d),
        enCurso: desde <= hoy && suFin >= hoy,
      };
    });
    const conCifra = meses.flatMap((m) => (m.queda === null || m.enCurso ? [] : [m.queda]));

    const compras =
      suyo.comprado === null || suyo.genero === null || suyo.merma === null
        ? null
        : {
            total: suyo.comprado,
            vendido: suyo.genero,
            tirado: suyo.merma,
            proveedores: await aQuienSeHaComprado(contexto, localId, p.desde, p.hastaHoy),
          };
    return {
      ...elQueSeMira(pedido.periodo, hoy, p),
      necesitas:
        punto === null || punto <= 0
          ? null
          : {
              punto,
              llevas: suyo.vendido,
              cubiertoEl:
                pedido.periodo === 'mes'
                  ? elDiaQueSeCubre(
                      lasJornadasDe(p.desde, p.hastaHoy).map((dia) => ({
                        dia,
                        ventas: dinero.elDia(dia)?.ventas ?? 0,
                      })),
                      punto,
                    )
                  : null,
              conFijos: fijos > 0,
            },
      meses,
      media:
        conCifra.length === 0
          ? null
          : Math.floor(conCifra.reduce((s, q) => s + q, 0) / conCifra.length),
      compras,
    };
  },
});

/** Lo comprado, por proveedor: lo que entró en el almacén a lo que costó, las mismas compras que el total. */
async function aQuienSeHaComprado(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<readonly { readonly nombre: string; readonly importe: number }[]> {
  const filas = await contexto.sql<{ nombre: string | null; importe: string }[]>`
    with entradas as (
      select case when m.referencia ->> 'albaranId' ~ '^[0-9a-f-]{36}$'
                  then (m.referencia ->> 'albaranId')::uuid end as albaran_id,
             p.proveedor_id,
             round(m.cantidad * coalesce(nullif(m.coste_milesimas, 0), m.coste_medio_despues) / 1000)
               as importe
        from estook.movimiento_que_cuenta m
        join estook.producto p on p.id = m.producto_id
       where m.local_id = ${localId}::uuid
         and m.fecha_operativa between ${desde}::date and ${hasta}::date
         and m.tipo = 'entrada' and m.origen <> 'alta' and m.cantidad > 0 and not p.es_ejemplo
    )
    -- De su albarán; lo recibido a mano, de quien suele traer ese producto.
    select v.nombre, sum(e.importe)::text as importe
      from entradas e
      -- Con su local, para que la base no repase los de todos.
      left join estook.albaran a on a.id = e.albaran_id and a.local_id = ${localId}::uuid
      left join estook.proveedor v on v.id = coalesce(a.proveedor_id, e.proveedor_id)
     group by v.nombre
    having sum(e.importe) > 0
     order by sum(e.importe) desc
  `;
  const todos = filas.map((f) => ({
    nombre: f.nombre ?? 'Sin proveedor',
    importe: Number(f.importe),
  }));
  return conLoDemas(todos, PROVEEDORES_A_LA_VISTA, (n) => `Otros ${String(n)} proveedores`);
}

interface UnaLinea {
  readonly nombre: string;
  readonly importe: number;
}

/** Los primeros, y el resto junto. Con uno solo de resto, ese. */
function conLoDemas(
  todos: readonly UnaLinea[],
  cuantos: number,
  comoSeLlama: (cuantosMas: number) => string = () => 'Lo demás',
): readonly UnaLinea[] {
  if (todos.length <= cuantos + 1) return todos;
  const resto = todos.slice(cuantos).reduce((s, x) => s + x.importe, 0);
  return [
    ...todos.slice(0, cuantos),
    { nombre: comoSeLlama(todos.length - cuantos), importe: resto },
  ];
}

// ── De qué se compone cada parte ─────────────────────────────────────────────

export interface DeQueSeCompone {
  readonly parte: ParteDelDinero;
  readonly lineas: readonly { readonly nombre: string; readonly importe: number }[];
  /** Del género: cuántos platos vendidos no tienen escandallo, así que lo que gastan no está. */
  readonly sinEscandallo: number;
}

const FAMILIAS_A_LA_VISTA = 5;

export const deQueSeCompone = consulta<
  { periodo: PeriodoDeNegocio; del?: string | undefined; parte: ParteDelDinero },
  DeQueSeCompone
>({
  nombre: 'de_que_se_compone',
  noEnGestion: true,
  entrada: z
    .object({
      periodo: z.enum(PERIODOS_DE_NEGOCIO),
      del: fecha.optional(),
      parte: z.enum(PARTES_DEL_DINERO),
    })
    .strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, { parte, ...pedido }) {
    const { localId, local, p, puede } = await loPedidoDe(contexto, pedido);
    const pide =
      parte === 'genero' || parte === 'merma'
        ? LO_QUE_PIDE_EL_OBJETIVO.materia_prima
        : parte === 'personal'
          ? LO_QUE_PIDE_EL_OBJETIVO.personal
          : parte === 'fijos'
            ? (['accion.poner_objetivos'] as const)
            : (['dato.ventas'] as const);
    if (!puede.verTodos(pide)) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: `Tu acceso no incluye ver lo de «${NOMBRE_DE_LA_PARTE[parte]}».`,
      });
    }
    const [desde, hasta] = [p.desde, p.hastaHoy];
    const nada = { parte, sinEscandallo: 0 };
    if (parte === 'genero') {
      const [lineas, sinEscandallo] = await Promise.all([
        elGeneroPorFamilias(contexto, localId, desde, hasta),
        platosSinEscandallo(contexto, localId, desde, hasta),
      ]);
      return { parte, lineas, sinEscandallo };
    }
    if (parte === 'merma') {
      return { ...nada, lineas: await lasMermasPorMotivo(contexto, localId, desde, hasta) };
    }
    if (parte === 'personal') {
      return { ...nada, lineas: await elPersonalPorZonas(contexto, localId, desde, hasta) };
    }
    if (parte === 'plataformas') {
      const juntas = juntasPorPlataforma(
        (await loDeLasPlataformas(contexto, localId, desde, hasta)).values(),
      );
      return {
        ...nada,
        lineas: juntas.flatMap((x) => {
          const quien = x.plataforma === 'uber_eats' ? 'Uber Eats' : 'Glovo';
          return [
            { nombre: `Comisión de ${quien}`, importe: x.comision },
            ...(x.envase > 0 ? [{ nombre: `Envases de ${quien}`, importe: x.envase }] : []),
          ];
        }),
      };
    }
    const dinero = await elDineroDelLocal(contexto, localId, local, puede, desde, hasta, hasta);
    return {
      ...nada,
      // Lo que se puso, al mes: es la cifra que se reconoce en el recibo.
      lineas: dinero.gastos
        .filter(
          (g) => (g.desde === null || g.desde <= hasta) && (g.hasta === null || g.hasta >= hasta),
        )
        .map((g) => ({ nombre: g.nombre, importe: g.centimos })),
    };
  },
});

async function elGeneroPorFamilias(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
) {
  const filas = await contexto.sql<{ nombre: string; importe: string }[]>`
    -- Con su signo (0212), y sin lo devuelto al proveedor ni lo que se lleva otro local (0213).
    select coalesce(c.nombre, 'Sin categoría') as nombre,
           sum(round(-m.cantidad * m.coste_medio_despues / 1000))::text as importe
      from estook.movimiento_que_cuenta m
      join estook.producto p on p.id = m.producto_id
      left join estook.categoria_de_producto c on c.id = p.categoria_id
     where m.local_id = ${localId}::uuid
       and m.fecha_operativa between ${desde}::date and ${hasta}::date
       and m.tipo in ('salida', 'venta', 'consumo') and not p.es_ejemplo
       and not (m.tipo = 'salida' and (
         coalesce(m.origen, '') = 'devolucion'
         or coalesce(m.motivo, '') like ${QUE_ES_CADA_SALIDA.traspaso.nombre} || '%'))
     group by 1
    having sum(round(-m.cantidad * m.coste_medio_despues / 1000)) > 0
     order by sum(-m.cantidad * m.coste_medio_despues) desc
  `;
  return conLoDemas(
    filas.map((f) => ({ nombre: f.nombre, importe: Number(f.importe) })),
    FAMILIAS_A_LA_VISTA,
  );
}

async function lasMermasPorMotivo(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
) {
  const filas = await contexto.sql<{ motivo: string | null; importe: string }[]>`
    select m.motivo_de_merma::text as motivo,
           sum(round(abs(m.cantidad) * m.coste_medio_despues / 1000))::text as importe
      from estook.movimiento_que_cuenta m
      join estook.producto p on p.id = m.producto_id
     where m.local_id = ${localId}::uuid and m.tipo = 'merma' and not p.es_ejemplo
       and m.fecha_operativa between ${desde}::date and ${hasta}::date
     group by 1
     order by 2 desc
  `;
  return conLoDemas(
    filas
      .map((f) => ({
        nombre:
          f.motivo !== null && esMotivoDeMerma(f.motivo)
            ? NOMBRE_DEL_MOTIVO_DE_MERMA[f.motivo]
            : 'Sin motivo',
        importe: Number(f.importe),
      }))
      .filter((f) => f.importe > 0)
      .sort((a, b) => b.importe - a.importe),
    FAMILIAS_A_LA_VISTA,
  );
}

/** Lo fichado, con el sueldo de cada día, en sala y barra o en cocina según su puesto. */
async function elPersonalPorZonas(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
) {
  const horas = await lasHorasDelEquipo(contexto, localId, desde, hasta);
  const suyas = new Map<string, HorasDeUnDia[]>();
  for (const h of horas) {
    const lista = suyas.get(h.personaId);
    if (lista === undefined) suyas.set(h.personaId, [h]);
    else lista.push(h);
  }
  const ids = [...suyas.keys()];
  if (ids.length === 0) return [];
  const [sueldos, cocina] = await Promise.all([
    losSueldosDelPeriodo(contexto, localId, ids, desde, hasta),
    contexto.sql<{ persona_id: string }[]>`
      select distinct m.persona_id::text as persona_id
        from estook.membresia m
        join estook.local l on l.id = ${localId}::uuid and l.organizacion_id = m.organizacion_id
       where m.persona_id = any (${comoLista(ids)}::text::uuid[])
         and m.rol::text in ('cocinero', 'jefe_de_cocina')
         and (m.alcance = 'organizacion' or m.local_id = l.id or m.area_id = l.area_id)
    `,
  ]);
  const enCocina = new Set(cocina.map((c) => c.persona_id));
  let deCocina = 0;
  let deSala = 0;
  for (const [id, dias] of suyas) {
    const cuesta = loQueCuestanSusDias(dias, sueldos.get(id) ?? []) ?? 0;
    if (enCocina.has(id)) deCocina += cuesta;
    else deSala += cuesta;
  }
  return [
    { nombre: 'Sala y barra', importe: deSala },
    { nombre: 'Cocina', importe: deCocina },
  ].filter((x) => x.importe > 0);
}

// ── Las horas fuertes ────────────────────────────────────────────────────────

/**
 * Los cuartos de hora guardados restan lo devuelto **cuando se devuelve**, que es lo que hace falta para «lo que
 * se lleva a esta hora». Para saber a qué hora se vende, resta **donde se vendió** (0213): lo cobrado a las 14 y
 * devuelto a las 17 no hace flojas las 17. Lo vendido antes del periodo no resta de ninguna.
 */
function loDevueltoEnSuHora(
  local: RelojYFiscoDelLocal,
  guardados: ReadonlyMap<string, readonly number[]>,
  devoluciones: readonly UnaDevolucion[],
): readonly (readonly [string, readonly number[]])[] {
  const dias = new Map([...guardados].map(([dia, suyos]) => [dia, [...suyos]]));
  const [h = 0, m = 0] = local.corte.split(':').map(Number);
  const corte = h * 60 + m;
  const sumar = (dia: string | undefined, cuarto: number, importe: number) => {
    const suyos = dia === undefined ? undefined : dias.get(dia);
    if (suyos !== undefined) suyos[cuarto] = (suyos[cuarto] ?? 0) + importe;
  };
  for (const d of devoluciones) {
    sumar(
      d.jornada,
      elCuartoDeHora(elMinutoDeLaJornada(d.en, local.zonaHoraria, local.corte)),
      d.importe,
    );
    for (const { hora, diaDeSemana, importe } of d.porHoraDeLaVenta) {
      // La una de la madrugada del sábado es de la jornada del viernes.
      const deLaJornada = hora * 60 < corte ? ((diaDeSemana + 5) % 7) + 1 : diaDeSemana;
      const suDia = [...dias.keys()]
        .filter((dia) => dia <= d.jornada && diaDeLaSemana(fechaOperativa(dia)) === deLaJornada)
        .sort()
        .at(-1);
      sumar(suDia, elCuartoDeHora((hora * 60 - corte + 1440) % 1440), -importe);
    }
  }
  return [...dias];
}

export const lasHorasFuertesDelLocal = consulta<
  { periodo: PeriodoDeNegocio; del?: string | undefined },
  LasHorasFuertes
>({
  nombre: 'las_horas_fuertes',
  noEnGestion: true,
  entrada: z.object({ periodo: z.enum(PERIODOS_DE_NEGOCIO), del: fecha.optional() }).strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const { localId, local, p, puede, hoy } = await loPedidoDe(contexto, pedido);
    // Primero lo de cada día: es quien pone al día los cuartos de hora.
    const dinero = await elDineroDelLocal(
      contexto,
      localId,
      local,
      puede,
      p.desde,
      p.hastaHoy,
      hoy,
    );
    const cuartos = (
      await losCuartosDeEsosDias(contexto, [localId], lasJornadasDe(p.desde, p.hastaHoy))
    ).get(localId);
    const devuelto = await loDevueltoEn(contexto, localId, p.desde, p.hastaHoy);
    return lasHorasFuertes(
      local.corte,
      loDevueltoEnSuHora(local, cuartos ?? new Map(), devuelto).map(([dia, suyos]) => {
        const iva = dinero.ivaDe(dia, dia);
        return { dia, cuartos: suyos.map((v) => (v === 0 ? 0 : sinIva(v, iva))) };
      }),
    );
  },
});

// ── El resumen, en PDF ───────────────────────────────────────────────────────

/** «Diciembre de 2026», «Semana del 21 al 27 de diciembre de 2026». */
function comoSeLlama(periodo: PeriodoDeNegocio, p: ElPeriodoQueSeMira): string {
  const dicho = (dia: string, opciones: Intl.DateTimeFormatOptions) =>
    new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', { timeZone: 'UTC', ...opciones });
  const entera = { day: 'numeric', month: 'long', year: 'numeric' } as const;
  const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const hastaHoy = p.enCurso && periodo !== 'dia' ? ', hasta hoy' : '';
  if (periodo === 'dia') return conMayuscula(dicho(p.desde, { weekday: 'long', ...entera }));
  if (periodo === 'semana') {
    return `Del ${dicho(p.desde, { day: 'numeric', month: 'long' })} al ${dicho(p.hasta, entera)}${hastaHoy}`;
  }
  if (periodo === 'mes') {
    return `${conMayuscula(dicho(p.desde, { month: 'long', year: 'numeric' }))}${hastaHoy}`;
  }
  return `${p.desde.slice(0, 4)}${hastaHoy}`;
}

const euros = (c: number) => conSimbolo(centimos(alCentimo(c)));

export const elResumenEnPdf = consulta<Entrada, UnPdf>({
  nombre: 'el_resumen_en_pdf',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    // Se mira antes de contar nada: sin motor, contar sería trabajo tirado.
    if (contexto.pdf === null) throw new FalloDeAplicacion('pdf_sin_encender');
    const d = await elResumenDe(contexto, pedido);
    const marca = await laMarcaDelLocal(contexto, elLocalDeLaSesion(contexto));
    const nombre = comoSeLlama(pedido.periodo, d);
    const deLoVendido = (cuanto: number) =>
      d.ahora.vendido > 0 ? enPuntos((100 * cuanto) / d.ahora.vendido) : '—';
    const cambio = (ahora: number, antes: number | null | undefined, subeEsBueno: boolean) => {
      if (antes === null || antes === undefined || antes <= 0 || d.periodo === 'dia') return null;
      const x = (ahora / antes - 1) * 100;
      if (Math.abs(x) < 0.5) return { texto: 'igual', bueno: null };
      return {
        texto: `${x > 0 ? '+' : '−'}${enPuntos(Math.abs(x))}`,
        bueno: x > 0 === subeEsBueno,
      };
    };
    const una = (
      que: string,
      ahora: number | null,
      antes: number | null | undefined,
      sube: boolean,
    ) => {
      if (ahora === null) return [];
      const c = cambio(ahora, antes, sube);
      return [
        { nombre: que, valor: euros(ahora), cambio: c?.texto ?? null, bueno: c?.bueno ?? null },
      ];
    };
    const { ahora, antes } = d;
    const partes = PARTES_DEL_DINERO.flatMap((parte) =>
      una(NOMBRE_DE_LA_PARTE[parte], ahora[parte], antes?.[parte], false),
    );
    const queda = d.queda.ahora;
    const html = documentoDelInforme({
      marca,
      titulo: 'Resumen del negocio',
      periodo: nombre,
      comparado:
        pedido.con === 'anio' || pedido.periodo === 'anio'
          ? 'frente al año anterior'
          : pedido.periodo === 'mes'
            ? 'frente al mes anterior'
            : 'frente a la semana anterior',
      hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
      cifras: [
        ...una('Vendido, sin IVA', ahora.vendido, antes?.vendido, true),
        ...partes,
        ...una('Queda, antes de impuestos', queda, d.queda.antes, true),
      ],
      frases: [
        queda === null || ahora.vendido <= 0
          ? null
          : `De cada 100 € vendidos quedan ${euros((100 * queda * 100) / ahora.vendido)}, antes de impuestos.`,
        ahora.personal === null
          ? null
          : `El personal se lleva el ${deLoVendido(ahora.personal)} de lo vendido${ahora.genero === null ? '' : `, y el género, el ${deLoVendido(ahora.genero)}`}.`,
        ahora.fijos === null && queda !== null
          ? 'No cuenta los gastos fijos: no están puestos.'
          : null,
        ahora.genero === 0 && ahora.vendido > 0
          ? 'No cuenta el género: falta el escandallo de los platos vendidos.'
          : null,
        ahora.personal === 0 && ahora.vendido > 0
          ? 'No cuenta el personal: no hay horas fichadas con su sueldo.'
          : null,
        d.acabara === null
          ? null
          : `A este ritmo, el mes acabará en unos ${euros(d.acabara)}, sin IVA.`,
      ].filter((f): f is string => f !== null),
      semaforo: d.objetivos.map((o) => ({
        nombre: o.nombre,
        valor: o.valor === null ? '—' : enPuntos(o.valor),
        objetivo: o.objetivo === null ? null : `menos del ${enPuntos(o.objetivo)}`,
        semaforo: o.como,
        porque: null,
      })),
    });
    return hacerElPdf(contexto, html, {
      nombre: `resumen-${d.desde}.pdf`,
      pie: `Resumen del negocio · ${marca.nombreDelLocal} · ${nombre}`,
    });
  },
});
