import { z } from 'zod';
import {
  CON_QUE_SE_COMPARA,
  PERIODOS_DE_NEGOCIO,
  alCentimo,
  comidasOCenas,
  comoVaConSuContrato,
  elPeriodoDeNegocio,
  fechaOperativa,
  jornadaDe,
  jornadasEntre,
  loQueCuestanSusDias,
  loQueDicenLosNumeros,
  masDias,
  mediaConUnDecimal,
  minutosDeCocina,
  minutosDeSegundos,
  type ComidasOCenas,
  type ObjetivoDeVenta,
  type PeriodoDeNegocio,
  type UnDicho,
  type UnServicioDelPersonal,
} from '@estook/dominio';
import { LO_QUE_PIDE_EL_OBJETIVO } from '@estook/permisos';
import { elLocalDeLaSesion } from '../alta.ts';
import { loDeCadaDia, type LoDeUnDia } from '../cifras-del-dia.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elRelojYElFisco, elTipoDeRestauracion } from '../desviacion.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { comoLista } from '../listas.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { importeSinLoDevuelto, seVendio, sinIva, type LineaVendida } from '../lo-que-se-vende.ts';
import { elObjetivoDe, loQueVendeCadaUno, losObjetivosDelLocal } from '../lo-que-vende-cada-uno.ts';
import {
  elIvaDeUnosDias,
  elPersonalDeVarios,
  lasCifrasDeUnosDias,
  losObjetivosDeCadaUno,
} from './centro-de-control.ts';
import { lasHorasDelEquipo, losSueldosDelPeriodo } from './equipo.ts';
import type { Cifra } from './lo-que-se-vende.ts';

/**
 * **Negocio › Personal** (0240 y 0241): lo que cuesta el personal y lo que deja. Lo que vende cada uno, y de cada
 * 100 € vendidos en las comidas y en las cenas, cuánto se va en gente.
 *
 * **Solo para quien lleva el local** (Richi, 0142): ver las ventas no basta, que también las ven los jefes de
 * sala y de cocina. Lo que cuesta, además, a quien ve los costes de personal.
 */

const entrada = z
  .object({
    periodo: z.enum(PERIODOS_DE_NEGOCIO),
    del: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-11-04.')
      .optional(),
    con: z.enum(CON_QUE_SE_COMPARA).optional(),
  })
  .strict();

/** Lo que más vende cada uno, en su ficha. */
const PLATOS_DE_CADA_UNO = 5;

export interface UnaPersonaDelPersonal {
  readonly personaId: string;
  readonly nombre: string;
  readonly puesto: string;
  readonly foto: string | null;
  /** Sin IVA, en céntimos. */
  readonly ventas: number;
  readonly mesas: number;
  readonly porHora: number | null;
  readonly porMesa: number | null;
  readonly minutos: number;
  /** Por encima de su contrato, en minutos. Nulo sin horas puestas, o si va por debajo. */
  readonly deMas: number | null;
  readonly objetivo: ObjetivoDeVenta | null;
  readonly objetivoSuyo: boolean;
  readonly meta: number | null;
  readonly metaHastaHoy: number | null;
  readonly platos: readonly {
    readonly nombre: string;
    readonly uds: number;
    readonly foto: string | null;
  }[];
}

export interface ElPersonal {
  readonly periodo: PeriodoDeNegocio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly antesDesde: string;
  readonly antesHasta: string;
  /** Lo que cuesta. Nulo si su puesto no lo ve. */
  readonly coste: {
    readonly importe: Cifra;
    /** De lo vendido, en tanto por ciento. */
    readonly deLoVendido: Cifra;
    /** Cuánta gente ha fichado sin tener el sueldo puesto: su coste no está. */
    readonly sinSueldo: number;
    /** El del local: «menos de 32 €». */
    readonly objetivo: number | null;
  } | null;
  readonly minutos: number;
  readonly ventasPorHora: Cifra;
  readonly personas: readonly UnaPersonaDelPersonal[];
  /** Nulo si su puesto no ve lo que cuesta. */
  readonly servicios: readonly UnServicioDelPersonal[] | null;
  readonly dichos: readonly UnDicho[];
}

export const elPersonal = consulta<z.infer<typeof entrada>, ElPersonal>({
  nombre: 'el_personal',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const localId = elLocalDeLaSesion(contexto);
    const puede = await loQuePuede(contexto, localId, [
      'accion.poner_objetivos',
      ...LO_QUE_PIDE_EL_OBJETIVO.personal,
    ]);
    // Verlo, y no ponerlo: con el local cerrado (0234) se sigue mirando.
    if (!puede.ver('accion.poner_objetivos')) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Lo que vende cada persona lo ve quien lleva el local.',
      });
    }
    const veElCoste = puede.verTodos(LO_QUE_PIDE_EL_OBJETIVO.personal);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const p = elPeriodoDeNegocio(pedido.periodo, pedido.del ?? null, hoy, pedido.con ?? 'antes');

    const [leidos, deLaCasa, vendido, objetivos, horas] = await Promise.all([
      loDeCadaDia(contexto, [localId], fechaOperativa(p.antesDesde), fechaOperativa(p.hastaHoy)),
      elTipoDeRestauracion(contexto, local, fechaOperativa(p.hastaHoy)),
      loQueVendeCadaUno(contexto, localId, p.desde, p.hastaHoy),
      losObjetivosDelLocal(contexto, localId),
      lasHorasDelEquipo(contexto, localId, p.antesDesde, p.hastaHoy),
    ]);
    const dias = leidos.get(localId) ?? [];
    // Un día sin su caja cerrada no se sabe lo que vendió, y su personal inflaría el porcentaje.
    const conTotal = (desde: string, hasta: string) =>
      dias.filter((d) => d.dia >= desde && d.dia <= hasta && (d.lineas > 0 || d.cierre !== null));
    const ahora = conTotal(p.desde, p.hastaHoy);
    const antes = conTotal(p.antesDesde, p.antesHasta);
    const ventasDe = (esos: readonly LoDeUnDia[]) => lasCifrasDeUnosDias(esos, deLaCasa).ventas;
    const minutosEn = (esos: ReadonlySet<string>) => {
      const deCadaUno = new Map<string, number>();
      for (const h of horas) {
        if (esos.has(h.fecha)) {
          deCadaUno.set(h.personaId, (deCadaUno.get(h.personaId) ?? 0) + h.segundos);
        }
      }
      return new Map([...deCadaUno].map(([id, s]) => [id, minutosDeSegundos(s)] as const));
    };
    const suma = (deCadaUno: ReadonlyMap<string, number>) =>
      [...deCadaUno.values()].reduce((s, m) => s + m, 0);
    const losDias = (desde: string, hasta: string): ReadonlySet<string> =>
      new Set(jornadasEntre(fechaOperativa(desde), masDias(fechaOperativa(hasta), 1)));
    const soloSusDias = (esos: readonly LoDeUnDia[]): ReadonlySet<string> =>
      new Set(esos.map((d) => d.dia));
    const fichados = minutosEn(losDias(p.desde, p.hastaHoy));
    const porHora = (esos: readonly LoDeUnDia[]) => {
      const minutos = suma(minutosEn(soloSusDias(esos)));
      const ventas = ventasDe(esos);
      return minutos === 0 || ventas === null ? null : alCentimo((ventas * 60) / minutos);
    };

    // ── Lo que cuesta ──
    let coste: ElPersonal['coste'] = null;
    let servicios: readonly UnServicioDelPersonal[] | null = null;
    if (veElCoste) {
      const cuesta = await elPersonalDeVarios(contexto, [localId], p.antesDesde, p.hastaHoy);
      const deTodo = cuesta(localId, losDias(p.desde, p.hastaHoy));
      const deLoVendido = (esos: readonly LoDeUnDia[]) => {
        const ventas = ventasDe(esos) ?? 0;
        return ventas > 0 ? (100 * cuesta(localId, soloSusDias(esos)).coste) / ventas : null;
      };
      const deAntes = cuesta(localId, losDias(p.antesDesde, p.antesHasta)).coste;
      coste = {
        importe: { ahora: deTodo.coste, antes: deAntes > 0 ? deAntes : null },
        deLoVendido: { ahora: deLoVendido(ahora), antes: deLoVendido(antes) },
        sinSueldo: deTodo.sinSueldo,
        objetivo: (await losObjetivosDeCadaUno(contexto, [localId]))(localId, 'personal'),
      };
      servicios = await losServicios(contexto, localId, p.desde, p.hastaHoy, {
        lineas: vendido.lineas,
        corte: Number(local.corte.slice(0, 2)),
        ivaDe: (dia) =>
          elIvaDeUnosDias(
            dias.filter((d) => d.dia === dia),
            deLaCasa,
          ),
      });
    }

    // ── Lo que vende cada uno ──
    const iva = elIvaDeUnosDias(ahora, deLaCasa);
    const ids = vendido.personas.map((x) => x.personaId);
    const quienes = await losDatosDe(contexto, localId, ids, p.desde, p.hastaHoy);
    const suyos = vendido.personas.map((x) => x.platos.slice(0, PLATOS_DE_CADA_UNO));
    const fotos = await lasFotosDeLosPlatos(contexto, localId, suyos.flat());
    const cuantosDias = losDias(p.desde, p.hastaHoy).size;
    const personas = vendido.personas
      .map((x, i): UnaPersonaDelPersonal => {
        const quien = quienes.get(x.personaId);
        const minutos = fichados.get(x.personaId) ?? 0;
        const ventas = sinIva(x.conIva, iva);
        const deMas = comoVaConSuContrato(
          minutos,
          quien?.horasSemanales ?? null,
          cuantosDias - (quien?.vacaciones ?? 0),
        );
        const { objetivo, esSuyo, meta, metaHastaHoy } = elObjetivoDe(
          objetivos,
          x.personaId,
          p,
          hoy,
        );
        return {
          personaId: x.personaId,
          nombre: quien?.nombre ?? 'Sin nombre',
          puesto: quien?.puesto ?? '',
          foto: quien?.foto ?? null,
          ventas,
          mesas: x.mesas,
          porHora: minutos === 0 ? null : alCentimo((ventas * 60) / minutos),
          porMesa: x.mesas === 0 ? null : alCentimo(ventas / x.mesas),
          minutos,
          deMas: deMas === null || deMas <= 0 ? null : deMas,
          objetivo,
          objetivoSuyo: esSuyo,
          meta,
          metaHastaHoy,
          platos: (suyos[i] ?? []).map((plato) => ({
            nombre: plato.nombre,
            uds: plato.uds,
            foto: plato.platoId === null ? null : (fotos.get(plato.platoId) ?? null),
          })),
        };
      })
      .sort((a, b) => b.ventas - a.ventas);

    return {
      periodo: pedido.periodo,
      desde: p.desde,
      hasta: p.hasta,
      hoy,
      enCurso: p.enCurso,
      anteriorDel: p.anteriorDel,
      siguienteDel: p.siguienteDel,
      antesDesde: p.antesDesde,
      antesHasta: p.antesHasta,
      coste,
      minutos: suma(fichados),
      ventasPorHora: { ahora: porHora(ahora), antes: porHora(antes) },
      personas,
      servicios,
      dichos: loQueDicenLosNumeros(servicios ?? [], personas),
    };
  },
});

/**
 * Cada servicio de la semana: lo vendido por la hora en que se pidió, y lo fichado partido a las 17:00.
 * También lo mira «Necesita atención», en el Resumen (0242).
 */
export async function losServicios(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  lo: {
    readonly lineas: readonly LineaVendida[];
    readonly corte: number;
    readonly ivaDe: (dia: string) => number | null;
  },
): Promise<readonly UnServicioDelPersonal[] | null> {
  const [hay] = await contexto.sql<{ si: boolean }[]>`
    select to_regprocedure('estook.lo_fichado_por_servicio(uuid, date, date, timestamptz)') is not null as si
  `;
  if (hay?.si !== true) return null;
  const fichado = await contexto.sql<
    { persona_id: string; fecha: string; segundos: string; de_cena: string }[]
  >`
    select persona_id::text as persona_id, to_char(fecha, 'YYYY-MM-DD') as fecha,
           segundos::text as segundos, de_cena::text as de_cena
      from estook.lo_fichado_por_servicio(${localId}::uuid, ${desde}::date, ${hasta}::date,
             ${contexto.ahora.toISOString()}::timestamptz)
  `;
  const sueldos = await losSueldosDelPeriodo(
    contexto,
    localId,
    [...new Set(fichado.map((f) => f.persona_id))],
    desde,
    hasta,
  );
  const elDia = (fecha: string) => ((new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const clave = (dia: number, cual: ComidasOCenas) => `${String(dia)}|${cual}`;

  // Lo vendido y lo que tarda la cocina.
  const vendido = new Map<string, Map<string, number>>();
  const tardan = new Map<string, number[]>();
  for (const l of lo.lineas) {
    if (!seVendio(l)) continue;
    const suya = clave(elDia(l.jornada), comidasOCenas(l.hora, lo.corte));
    const deCadaDia = vendido.get(suya) ?? new Map<string, number>();
    vendido.set(suya, deCadaDia);
    deCadaDia.set(l.jornada, (deCadaDia.get(l.jornada) ?? 0) + importeSinLoDevuelto(l));
    const minutos =
      l.destino === 'cocina' ? minutosDeCocina(l.mandadaEn, l.marchadoEn, l.salioEn) : null;
    if (minutos !== null) tardan.set(suya, [...(tardan.get(suya) ?? []), minutos]);
  }
  // Lo que cuesta, persona a persona y cada día con su sueldo.
  const trabajado = new Map<string, Map<string, { fecha: string; segundos: number }[]>>();
  for (const f of fichado) {
    const cena = Number(f.de_cena);
    for (const [cual, segundos] of [
      ['cenas', cena],
      ['comidas', Number(f.segundos) - cena],
    ] as const) {
      if (segundos < 1) continue;
      const suya = clave(elDia(f.fecha), cual);
      const deCadaUno =
        trabajado.get(suya) ?? new Map<string, { fecha: string; segundos: number }[]>();
      trabajado.set(suya, deCadaUno);
      deCadaUno.set(f.persona_id, [
        ...(deCadaUno.get(f.persona_id) ?? []),
        { fecha: f.fecha, segundos },
      ]);
    }
  }
  return [1, 2, 3, 4, 5, 6, 7].flatMap((dia) =>
    (['comidas', 'cenas'] as const).flatMap((cual): UnServicioDelPersonal[] => {
      const suya = clave(dia, cual);
      const deCadaDia = vendido.get(suya);
      if (deCadaDia === undefined) return [];
      let coste = 0;
      for (const [personaId, susDias] of trabajado.get(suya) ?? []) {
        // Solo los días en que se vendió: quien limpia en un día cerrado no es de ese servicio.
        const conVentas = susDias.filter((d) => deCadaDia.has(d.fecha));
        coste += loQueCuestanSusDias(conVentas, sueldos.get(personaId) ?? []) ?? 0;
      }
      return [
        {
          dia,
          cual,
          veces: deCadaDia.size,
          vendido: [...deCadaDia].reduce((s, [d, v]) => s + sinIva(v, lo.ivaDe(d)), 0),
          coste,
          tarda: mediaConUnDecimal(tardan.get(suya) ?? []),
        },
      ];
    }),
  );
}

interface LosDatosDeUno {
  readonly nombre: string;
  readonly puesto: string;
  readonly foto: string | null;
  readonly horasSemanales: number | null;
  /** Días de vacaciones dentro del periodo: no se deben (0204). */
  readonly vacaciones: number;
}

async function losDatosDe(
  contexto: Contexto,
  localId: string,
  ids: readonly string[],
  desde: string,
  hasta: string,
): Promise<ReadonlyMap<string, LosDatosDeUno>> {
  if (ids.length === 0) return new Map();
  const [filas, vacaciones] = await Promise.all([
    contexto.sql<
      {
        id: string;
        nombre: string;
        puesto: string | null;
        foto: string | null;
        horas: string | null;
      }[]
    >`
      select p.id::text as id, concat_ws(' ', p.nombre, p.apellidos) as nombre, r.nombre as puesto, p.foto_clave as foto,
             coalesce(re.horas_semanales, fl.horas_semanales)::text as horas
        from estook.persona p
        join estook.local l on l.id = ${localId}::uuid
        left join estook.ficha_laboral fl
          on fl.persona_id = p.id and fl.organizacion_id = l.organizacion_id
        left join lateral (
          select ro.nombre
            from estook.membresia m
            join estook.rol ro on ro.codigo = m.rol
           where m.persona_id = p.id and m.organizacion_id = l.organizacion_id
             and (m.alcance = 'organizacion'
                  or (m.alcance = 'area' and l.area_id = m.area_id)
                  or (m.alcance = 'local' and l.id = m.local_id))
           order by (m.revocada_en is null) desc, ro.amplitud desc
           limit 1
        ) r on true
        left join lateral (
          select x.horas_semanales
            from estook.retribucion x
           where x.persona_id = p.id
             and x.desde <= ${hasta}::date and (x.hasta is null or x.hasta >= ${hasta}::date)
             and (x.local_id is null or x.local_id = l.id)
           order by x.local_id nulls last, x.desde desc
           limit 1
        ) re on true
       where p.id = any(${comoLista(ids)}::text::uuid[])
    `,
    contexto.sql<{ persona_id: string; dias: number }[]>`
      select persona_id::text as persona_id,
             sum(least(hasta, ${hasta}::date) - greatest(desde, ${desde}::date) + 1)::int as dias
        from estook.vacaciones_aprobadas(${localId}::uuid, ${desde}::date, ${hasta}::date)
       group by persona_id
    `,
  ]);
  const firmadas = await firmarLasFotos(
    contexto,
    filas.map((f) => f.foto),
  );
  const de = new Map(vacaciones.map((v) => [v.persona_id, v.dias] as const));
  return new Map(
    filas.map((f) => [
      f.id,
      {
        nombre: f.nombre,
        puesto: f.puesto ?? '',
        foto: laFirmada(firmadas, f.foto),
        horasSemanales: f.horas === null ? null : Number(f.horas),
        vacaciones: de.get(f.id) ?? 0,
      },
    ]),
  );
}

async function lasFotosDeLosPlatos(
  contexto: Contexto,
  localId: string,
  platos: readonly { readonly platoId: string | null }[],
): Promise<ReadonlyMap<string, string | null>> {
  const ids = [...new Set(platos.flatMap((x) => (x.platoId === null ? [] : [x.platoId])))];
  if (ids.length === 0) return new Map();
  const filas = await contexto.sql<{ id: string; clave: string | null }[]>`
    select id::text as id, coalesce(miniatura_clave, foto_clave) as clave from estook.plato
     where local_id = ${localId}::uuid and id = any(${comoLista(ids)}::text::uuid[])
  `;
  const firmadas = await firmarLasFotos(
    contexto,
    filas.map((f) => f.clave),
  );
  return new Map(filas.map((f) => [f.id, laFirmada(firmadas, f.clave)]));
}
