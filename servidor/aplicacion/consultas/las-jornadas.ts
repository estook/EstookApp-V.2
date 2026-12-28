import { z } from 'zod';
import {
  MINUTOS_PARA_IR_TARDE,
  PERIODOS_DEL_SERVICIO,
  alCentimo,
  elMinutoDeLaJornada,
  elPeriodoDeNegocio,
  elRitmoDelDia,
  enMediasHoras,
  fechaOperativa,
  horaEnElLocal,
  jornadaDe,
  jornadasEntre,
  loNormalEseDia,
  losDiasComoEse,
  masDias,
  mediaConUnDecimal,
  minutosDeCocina,
  type FechaOperativa,
  type PeriodoDelServicio,
  type UnTramoDelRitmo,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { comoLista } from '../listas.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { elRelojYElFisco, elTipoDeRestauracion } from '../desviacion.ts';
import { loDeCadaDia, losCuartosDeEsosDias } from '../cifras-del-dia.ts';
import {
  cantidadVendida,
  lasLineasVendidas,
  lasMesasDelServicio,
  seVendio,
  sinIva,
  type LineaVendida,
} from '../lo-que-se-vende.ts';
import { conSuPlato } from '../que-plato-es.ts';
import { elIvaDeUnosDias, lasCifrasDeUnosDias } from './centro-de-control.ts';
import { comoEstaElDia } from './jornada.ts';
import type { Cifra } from './lo-que-se-vende.ts';

/**
 * **Servicio › Jornadas** (0240): lo que pasa ahora, cómo ha ido el día frente a uno normal, la cocina, las
 * incidencias y lo que más ha salido. En una semana o un mes, lo mismo día a día.
 *
 * Las ventas salen de lo guardado de cada día (0225), así que son las mismas que en Negocio y en el Panel. El
 * dinero, sin IVA: el de la caja, que se cuenta en el cajón, va en Cierres de caja.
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

export interface UnaIncidencia {
  readonly cual: 'devueltos' | 'cambiados' | 'quitados' | 'anuladas';
  readonly cuantas: number;
  /** El motivo que más se repite, o los platos cambiados. Nulo si no hay o no se dijo. */
  readonly loMas: string | null;
}

export interface UnDiaDeLaJornada {
  readonly dia: string;
  /** Sin IVA. Nulo si no se abrió; y si aún no ha llegado, lo dice `porLlegar`. */
  readonly ventas: number | null;
  readonly normal: number | null;
  readonly porLlegar: boolean;
}

export interface LasJornadas {
  readonly periodo: PeriodoDelServicio;
  readonly desde: string;
  readonly hasta: string;
  readonly antesDesde: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly origen: 'tpv' | 'cierre' | 'nada';
  /** Todo sin IVA, también el ticket medio (0240): una sola forma de decir el dinero en esta pantalla. */
  readonly cifras: {
    readonly ventas: Cifra;
    readonly personas: Cifra;
    readonly platos: Cifra;
    readonly ticketMedio: Cifra;
  };
  /** Solo hoy, y con alguna mesa abierta en Estook TPV. */
  readonly ahoraMismo: {
    readonly hora: string;
    /** La hora de la primera comanda del día. */
    readonly desde: string | null;
    readonly mesas: number;
    readonly mesasDelLocal: number;
    readonly personas: number;
    readonly enCocina: number;
    readonly minutosDeCocina: number | null;
    readonly cerradaEn: string | null;
    readonly cerradaPor: string | null;
  } | null;
  /** Un solo día: cada media hora, sin IVA. Vacío si ese día solo tiene su cierre de caja. */
  readonly ritmo: readonly UnTramoDelRitmo[];
  /** Una semana o un mes: cada día con lo normal en uno como él. */
  readonly dias: readonly UnDiaDeLaJornada[];
  readonly cocina: {
    /** Los platos con hora de salida: sin pantalla de cocina, cero. */
    readonly conTiempo: number;
    readonly media: number | null;
    /** En los días como ese, o en el periodo de antes. */
    readonly normal: number | null;
    readonly tarde: number;
    readonly masLentos: readonly { readonly nombre: string; readonly minutos: number }[];
  };
  readonly incidencias: readonly UnaIncidencia[];
  readonly loQueMasSale: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly uds: number;
    readonly foto: string | null;
  }[];
}

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver su jornada. Elige uno primero.',
    });
  }
  return localId;
}

const nada = Promise.resolve([] as readonly LineaVendida[]);

/** Cuánto tardó cada plato en salir. De las comandas, se cobraran o no (0156): lo cocinado y no quitado. */
function losTiempos(lineas: readonly LineaVendida[]) {
  return lineas.flatMap((l) => {
    if (l.quitadaEn !== null || l.destino !== 'cocina') return [];
    const minutos = minutosDeCocina(l.mandadaEn, l.marchadoEn, l.salioEn);
    return minutos === null ? [] : [{ nombre: l.nombre, minutos }];
  });
}

/** Lo que más se repite. A igualdad, lo primero que pasó. */
function loMasRepetido(motivos: readonly (string | null)[]): string | null {
  const veces = new Map<string, number>();
  for (const m of motivos) {
    const limpio = (m ?? '').trim();
    if (limpio === '') continue;
    const motivo = limpio.charAt(0).toUpperCase() + limpio.slice(1);
    veces.set(motivo, (veces.get(motivo) ?? 0) + 1);
  }
  return [...veces.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export const lasJornadas = consulta<z.infer<typeof entrada>, LasJornadas>({
  nombre: 'las_jornadas',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const localId = elLocal(contexto);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const periodo = elPeriodoDeNegocio(pedido.periodo, pedido.del ?? null, hoy);
    const unDia = pedido.periodo === 'dia';
    const desde = fechaOperativa(periodo.desde);
    const hasta = fechaOperativa(periodo.hastaHoy);

    // Lo de cada día, con las cinco semanas de antes: de ahí sale lo normal de cada uno.
    const elPrimero = losDiasComoEse(periodo.desde).at(-1) ?? periodo.antesDesde;
    const leidos = await loDeCadaDia(
      contexto,
      [localId],
      fechaOperativa(elPrimero < periodo.antesDesde ? elPrimero : periodo.antesDesde),
      hasta,
    );
    const dias = leidos.get(localId) ?? [];
    const deLaCasa = await elTipoDeRestauracion(contexto, local, hasta);
    const entre = (a: string, b: string) => dias.filter((d) => d.dia >= a && d.dia <= b);
    const deAhora = entre(periodo.desde, periodo.hastaHoy);
    const deLoDeAntes = entre(periodo.antesDesde, periodo.antesHasta);
    const ahora = lasCifrasDeUnosDias(deAhora, deLaCasa);
    const antes = lasCifrasDeUnosDias(deLoDeAntes, deLaCasa);
    const loVendidoEl = new Map(
      dias.map((d) => [d.dia, lasCifrasDeUnosDias([d], deLaCasa).ventas] as const),
    );
    const vendidoEl = (dia: string) => loVendidoEl.get(dia) ?? null;
    const abiertosComo = (dia: string) => losDiasComoEse(dia).filter((d) => vendidoEl(d) !== null);

    const comoEse = unDia ? abiertosComo(periodo.desde).slice(0, 4) : [];
    const [lineas, mesas, ...deAntes] = await Promise.all([
      lasLineasVendidas(contexto, localId, periodo.desde, periodo.hastaHoy),
      lasMesasDelServicio(contexto, localId, periodo.desde, periodo.hastaHoy),
      ...(unDia
        ? comoEse.map((dia) => lasLineasVendidas(contexto, localId, dia, dia))
        : [
            antes.origen === 'tpv'
              ? lasLineasVendidas(contexto, localId, periodo.antesDesde, periodo.antesHasta)
              : nada,
          ]),
    ]);

    // El ritmo del día, cada media hora, frente a los días como ese.
    let ritmo: readonly UnTramoDelRitmo[] = [];
    if (unDia) {
      const cuartos = (
        await losCuartosDeEsosDias(
          contexto,
          [localId],
          [periodo.desde, ...comoEse].map((d): FechaOperativa => fechaOperativa(d)),
        )
      ).get(localId);
      const elTipo = (dia: string) => elIvaDeUnosDias(entre(dia, dia), deLaCasa);
      const enMedias = (dia: string) =>
        enMediasHoras(cuartos?.get(dia) ?? []).map((v) => sinIva(v, elTipo(dia)));
      ritmo = elRitmoDelDia(
        local.corte,
        enMedias(periodo.desde),
        comoEse.filter((d) => cuartos?.has(d) === true).map(enMedias),
        periodo.desde === hoy
          ? elMinutoDeLaJornada(contexto.ahora, local.zonaHoraria, local.corte)
          : null,
      );
    }

    // La cocina: la media y los que más han tardado.
    const tiempos = losTiempos(lineas);
    const porPlato = new Map<string, number[]>();
    for (const t of tiempos) {
      const suyos = porPlato.get(t.nombre);
      if (suyos === undefined) porPlato.set(t.nombre, [t.minutos]);
      else suyos.push(t.minutos);
    }
    // En un día basta con que saliera una vez; en una semana o un mes, tres: uno suelto no dice nada.
    const lasQueHacenFalta = unDia ? 1 : 3;

    // Lo que más ha salido, de comida: cada plato una vez, se vendiera en la mesa o en una plataforma.
    const vendidas = await conSuPlato(contexto, localId, lineas.filter(seVendio));
    const porId = new Map<string, { nombre: string; uds: number }>();
    for (const l of vendidas) {
      if (l.destino === 'barra') continue;
      const id = l.platoId ?? l.menuId ?? `nombre:${l.nombre}`;
      const uno = porId.get(id) ?? { nombre: l.nombre, uds: 0 };
      porId.set(id, { nombre: uno.nombre, uds: uno.uds + cantidadVendida(l) });
    }
    const losCinco = [...porId.entries()]
      .map(([id, p]) => ({ id, ...p }))
      .filter((p) => p.uds > 0)
      .sort((a, b) => b.uds - a.uds || a.nombre.localeCompare(b.nombre, 'es'))
      .slice(0, 5);
    const conId = losCinco.map((p) => p.id).filter((id) => /^[0-9a-f-]{36}$/.test(id));
    const claves =
      conId.length === 0
        ? []
        : await contexto.sql<{ id: string; clave: string | null }[]>`
            select id::text as id, coalesce(miniatura_clave, foto_clave) as clave
              from estook.plato
             where local_id = ${localId}::uuid and id = any(${comoLista(conId)}::text::uuid[])
          `;
    const firmadas = await firmarLasFotos(
      contexto,
      claves.map((c) => c.clave),
    );
    const claveDe = new Map(claves.map((c) => [c.id, c.clave]));

    const devueltos = lineas.filter((l) => l.vuelveEn !== null);
    const cambiados = lineas.filter((l) => l.cambiada);
    const quitados = lineas.filter(
      (l) => l.quitadaEn !== null && l.mandadaEn !== null && !l.cambiada,
    );
    const anuladas = mesas.filter((m) => m.anuladaEn !== null);

    return {
      periodo: pedido.periodo,
      desde: periodo.desde,
      hasta: periodo.hasta,
      antesDesde: periodo.antesDesde,
      hoy,
      enCurso: periodo.enCurso,
      anteriorDel: periodo.anteriorDel,
      siguienteDel: periodo.siguienteDel,
      origen: ahora.origen,
      cifras: {
        ventas: { ahora: ahora.ventas, antes: antes.ventas },
        personas: { ahora: ahora.personas, antes: antes.personas },
        platos: { ahora: ahora.platos, antes: antes.platos },
        ticketMedio: {
          ahora:
            ahora.ticketMedio === null
              ? null
              : sinIva(ahora.ticketMedio, elIvaDeUnosDias(deAhora, deLaCasa)),
          antes:
            antes.ticketMedio === null
              ? null
              : sinIva(antes.ticketMedio, elIvaDeUnosDias(deLoDeAntes, deLaCasa)),
        },
      },
      ahoraMismo:
        unDia && periodo.desde === hoy && mesas.length > 0
          ? await loDeAhora(contexto, localId, local.zonaHoraria, hoy, lineas, mesas)
          : null,
      ritmo,
      dias: unDia
        ? []
        : jornadasEntre(desde, masDias(fechaOperativa(periodo.hasta), 1)).map((dia) => ({
            dia,
            ventas: dia > hoy ? null : vendidoEl(dia),
            normal: loNormalEseDia(losDiasComoEse(dia).map(vendidoEl)),
            porLlegar: dia > hoy,
          })),
      cocina: {
        conTiempo: tiempos.length,
        media: mediaConUnDecimal(tiempos.map((t) => t.minutos)),
        normal: mediaConUnDecimal(deAntes.flatMap((x) => losTiempos(x)).map((t) => t.minutos)),
        tarde: tiempos.filter((t) => t.minutos > MINUTOS_PARA_IR_TARDE).length,
        masLentos: [...porPlato.entries()]
          .filter(([, m]) => m.length >= lasQueHacenFalta)
          .map(([nombre, m]) => ({ nombre, minutos: mediaConUnDecimal(m) ?? 0 }))
          .sort((a, b) => b.minutos - a.minutos)
          .slice(0, 3),
      },
      incidencias: [
        {
          cual: 'devueltos',
          cuantas: devueltos.length,
          loMas: loMasRepetido(devueltos.map((l) => l.motivoDeVuelve)),
        },
        {
          cual: 'cambiados',
          cuantas: cambiados.length,
          loMas: loMasRepetido(cambiados.map((l) => l.nombre)),
        },
        {
          cual: 'quitados',
          cuantas: quitados.length,
          loMas: loMasRepetido(quitados.map((l) => l.motivoDeQuitar)),
        },
        {
          cual: 'anuladas',
          cuantas: anuladas.length,
          loMas: loMasRepetido(anuladas.map((m) => m.motivoDeAnular)),
        },
      ],
      loQueMasSale: losCinco.map((p) => ({ ...p, foto: laFirmada(firmadas, claveDe.get(p.id)) })),
    };
  },
});

/** Lo que pasa en el local en este momento. Sale de las comandas, cobradas o no: lo que no se quitó. */
async function loDeAhora(
  contexto: Contexto,
  localId: string,
  zona: string,
  hoy: string,
  lineas: readonly LineaVendida[],
  mesas: Awaited<ReturnType<typeof lasMesasDelServicio>>,
): Promise<LasJornadas['ahoraMismo']> {
  const abiertas = mesas.filter(
    (m) => m.tipo === 'mesa' && m.liberadaEn === null && m.anuladaEn === null,
  );
  const pedidas = lineas.filter((l) => l.quitadaEn === null);
  const tiempos = losTiempos(pedidas).map((t) => t.minutos);
  const primera = pedidas.map((l) => l.pedidaEn).sort()[0];
  const [delLocal, dia] = await Promise.all([
    contexto.sql<{ cuantas: number }[]>`
      select count(*)::integer as cuantas from estook.mesa
       where local_id = ${localId}::uuid and archivada_en is null
    `,
    comoEstaElDia(contexto, localId, hoy),
  ]);
  return {
    hora: horaEnElLocal(contexto.ahora, zona),
    desde: primera === undefined ? null : horaEnElLocal(new Date(primera), zona),
    mesas: abiertas.length,
    mesasDelLocal: delLocal[0]?.cuantas ?? 0,
    personas: abiertas.reduce((s, m) => s + (m.personas ?? 0), 0),
    enCocina: pedidas
      .filter((l) => l.destino === 'cocina' && l.mandadaEn !== null && l.salioEn === null)
      .reduce((s, l) => s + l.cantidad, 0),
    minutosDeCocina:
      tiempos.length === 0 ? null : alCentimo(tiempos.reduce((s, m) => s + m, 0) / tiempos.length),
    cerradaEn:
      dia.estado === 'cerrada' && dia.cerradaEn !== null
        ? horaEnElLocal(new Date(dia.cerradaEn), zona)
        : null,
    cerradaPor: dia.estado === 'cerrada' ? dia.cerradaPor : null,
  };
}
