import { z } from 'zod';
import { loDeLasPlataformas, loVendidoPorTodas } from '../lo-de-las-plataformas.ts';
import {
  CANALES_DEL_PANEL,
  FORMAS_DE_PAGO,
  SEMANAS_DE_HISTORIAL,
  alCentimo,
  dondeDeberiasIr,
  elCanalDeLaCuenta,
  elObjetivoDelDia,
  jornadaDe,
  laParteDelDiaQueSueleIrVendida,
  laPrevisionDelCierre,
  losPesosDeLaSemana,
  elLunesDe,
  minutosDeCocina,
  sinElIva,
  type CanalDeVentaDelPanel,
  type DiaDeLaSemana,
  type FormaDePago,
  type HoraDeLaCurva,
} from '@estook/dominio';
import { consulta, type Contexto } from '../contrato.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { enNombreDelSistema } from '../pago.ts';
import { losCobrosAnulados } from '../lo-anulado.ts';
import { loDevueltoDeCadaDia, NADA_DEVUELTO } from '../lo-devuelto-por-forma.ts';
import { elIvaDeLoVendido, elRelojYElFisco } from '../desviacion.ts';
import {
  importeDe,
  lasLineasVendidas,
  lasMesasDelServicio,
  loDevueltoEn,
  seVendio,
  type LineaVendida,
  type MesaDelServicio,
} from '../lo-que-se-vende.ts';
import { lasCuentasAbiertasEnElPlano } from './sala.ts';

/**
 * **Cómo va hoy** · las cifras vivas del Panel (el rediseño, entrega 3 · decisión 0148).
 *
 * Lo que el Panel pide de un vistazo y ninguna otra consulta daba junto:
 *
 *   · **Las ventas de hoy y las del mismo día de la semana pasada a esta misma hora** (Richi,
 *     21-nov): a las 15:00 no se compara con el miércoles pasado entero, que siempre saldría en
 *     rojo hasta la noche.
 *   · **El objetivo de hoy**, el semanal repartido según lo que vende cada día; **dónde debería ir
 *     la semana**; y **la previsión al cierre**, con la curva de ese mismo día de la semana.
 *   · **Ventas según canal**, **cómo se cobra**, **las mesas ahora** (con las que esperan la
 *     cuenta) y **la cocina**: la espera media, lo que más tarda y lo que espera ahora.
 *
 * **Sin IVA, y lo devuelto restado** (Richi, 28-nov, la Auditoría 3, 16.2 y 16.3; antes, con IVA,
 * 21-nov): las ventas, el ticket medio, el objetivo, la previsión, la curva y los canales, como Negocio
 * y el food cost. El objetivo se escribe con IVA (lo que dice la caja) y aquí se compara sin él. **Lo
 * cobrado por forma de pago sigue con IVA**: es el dinero de la caja, y el efectivo resta lo que salió
 * del cajón al devolver. El ticket medio, por mesa servida, como en Información.
 *
 * De dónde sale cada cosa: lo de hoy, de las mesas de Estook TPV; si no las hay, del cierre de caja
 * de hoy, si ya está hecho. El historial (el reparto del objetivo), de los cierres de caja, que
 * también escribe la caja del TPV al cerrar (0144). La curva del día, de las mesas.
 */

export type ComoVaHoyOrigen = 'tpv' | 'cierre' | 'nada';

export interface ComoVaHoy {
  /** La jornada de hoy y la hora del local, `HH:MM`. */
  readonly hoy: string;
  readonly hora: string;
  readonly origen: ComoVaHoyOrigen;
  readonly ventas: {
    /** Lo vendido hoy hasta ahora, sin IVA y sin lo devuelto; nulo si no se sabe. */
    readonly hoy: number | null;
    /** El mismo día de la semana pasada. */
    readonly elOtroDia: string;
    /** Lo de aquel día hasta esta misma hora (solo con mesas); nulo si no se sabe. */
    readonly aEstaHora: number | null;
    /** Aquel día entero. */
    readonly entero: number | null;
  };
  readonly tickets: {
    readonly hoy: number | null;
    /** Sin IVA, por mesa servida. */
    readonly medio: number | null;
    /** El de aquel día a esta hora (o entero, sin mesas). */
    readonly medioAntes: number | null;
  };
  /** Nulo si el local no tiene objetivo de ventas semanal. */
  readonly objetivo: {
    readonly semanal: number;
    /** Lo vendido esta semana, de lunes a hoy (hoy, hasta ahora). */
    readonly llevas: number;
    readonly deberiasIr: number;
    readonly hoy: number;
    readonly reparto: 'historial' | 'igual';
  } | null;
  /** Lo que se venderá hoy al ritmo de un día normal; nulo si no hay con qué preverlo. */
  readonly prevision: number | null;
  /** Lo mismo con IVA, como se cobra: para la caja de hoy, en Cierres de caja (0240). */
  readonly previsionConIva: number | null;
  /**
   * Lo que se suele vender en cada hora este día de la semana, de media, en el orden de la
   * jornada (de la hora de corte en adelante). Vacío sin mesas.
   */
  readonly curva: readonly HoraDeLaCurva[];
  readonly semanasDeCurva: number;
  /** Lo vendido hoy en cada canal (solo con mesas). */
  readonly canales: readonly {
    readonly canal: CanalDeVentaDelPanel;
    readonly ventas: number;
    readonly tickets: number;
  }[];
  /**
   * Lo cobrado hoy por cada forma, **con IVA** (es la caja) y menos lo devuelto en ella.
   * Nulo si quien mira no ve la caja.
   */
  readonly cobros: Readonly<Record<FormaDePago, number>> | null;
  /** Lo que pasa en la sala ahora (solo con mesas hoy). */
  readonly sala: {
    readonly mesas: number;
    readonly porCobrar: number | null;
    readonly personas: number;
  } | null;
  readonly cocina: {
    /** Minutos de media desde que le llega la comanda hasta que sale, hoy. */
    readonly media: number | null;
    /** La de ayer, para decir si va más rápida o más lenta. */
    readonly mediaAyer: number | null;
    /** El plato que más tarda esta semana, con dos raciones o más. */
    readonly masLenta: { readonly nombre: string; readonly media: number } | null;
    readonly sacados: number;
    /** Platos en la cocina ahora, y las mesas que los esperan. */
    readonly esperando: number;
    readonly mesasEsperando: number;
  } | null;
}

/** La hora y el minuto del local, de un instante. */
function laHoraDelLocal(instante: Date, zona: string): { hora: number; minuto: number } {
  const partes = new Intl.DateTimeFormat('es-ES', {
    timeZone: zona,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante);
  const leer = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value ?? '0');
  return { hora: leer('hour') % 24, minuto: leer('minute') };
}

/** Los minutos desde la hora de corte: el reloj de la jornada, que pasa la medianoche. */
function minutosDeLaJornada(hora: number, minuto: number, corte: string): number {
  const [h, m] = corte.split(':').map(Number);
  return (hora * 60 + minuto - ((h ?? 5) * 60 + (m ?? 0)) + 24 * 60) % (24 * 60);
}

function masDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function diaDeLaSemana(fecha: string): DiaDeLaSemana {
  return (((new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7) + 1) as DiaDeLaSemana;
}

function media(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  return alCentimo(valores.reduce((s, v) => s + v, 0) / valores.length);
}

/** Las mesas servidas (no anuladas) que tienen algo vendido. */
function servidas(mesas: readonly MesaDelServicio[], vendidas: readonly LineaVendida[]) {
  const conAlgo = new Set(vendidas.map((l) => l.cuentaId));
  return mesas.filter((m) => m.anuladaEn === null && conAlgo.has(m.cuentaId));
}

/** Lo cobrado menos lo devuelto (con IVA) y las mesas; de las dos sale el ticket medio. */
function lasCifrasDe(
  lineas: readonly LineaVendida[],
  mesas: readonly MesaDelServicio[],
  devuelto: number,
) {
  const vendidas = lineas.filter(seVendio);
  if (vendidas.length === 0) return null;
  const conIva = Math.max(0, vendidas.reduce((s, l) => s + importeDe(l), 0) - devuelto);
  const tickets = servidas(mesas, vendidas).length;
  return { ventas: conIva, tickets };
}

// La cocina sale de las comandas, se hayan cobrado o no (0156): lo que no se quitó.
const DE_LA_COCINA = (l: LineaVendida) => l.destino === 'cocina' && l.quitadaEn === null;

function laMediaDeCocina(lineas: readonly LineaVendida[]): number | null {
  return media(
    lineas
      .filter(DE_LA_COCINA)
      .map((l) => minutosDeCocina(l.mandadaEn, l.marchadoEn, l.salioEn))
      .filter((m): m is number => m !== null),
  );
}

async function laCurva(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  dia: DiaDeLaSemana,
): Promise<{ porHora: Map<number, number>; jornadas: number }> {
  const filas = await contexto.sql<{ hora: number; ventas: string; jornadas: string }[]>`
    -- Una vez, y no dos (0205): las horas y los días salen de las mismas líneas.
    with vendidas as materialized (
      select l.hora, l.jornada,
             -- Lo que se cobró, con su descuento (0212). Leído de la fila entera: sin la 0184 no están.
             l.precio_centimos * coalesce((to_jsonb(l) ->> 'cobradas')::integer, l.cantidad)
               - coalesce((to_jsonb(l) ->> 'descuento')::integer, 0) as importe
        -- Solo alrededor de ese día de cada semana, y no las ocho enteras (0225). El de antes y el de
        -- después también: lo pedido pasada la medianoche es de una jornada y de otro día de la semana.
        from generate_series(${desde}::date, ${hasta}::date, interval '1 day') d
       cross join lateral estook.las_lineas_vendidas(
               ${localId}::uuid,
               greatest(d::date - 1, ${desde}::date), least(d::date + 1, ${hasta}::date)
             ) l
       -- Lo cobrado (0156), como el resto del Panel.
       where extract(isodow from d) = ${dia}
         and l.quitada_en is null and l.cobrada and l.dia_de_semana = ${dia}
    )
    select v.hora::integer as hora, sum(v.importe)::text as ventas,
           (select count(distinct x.jornada) from vendidas x)::text as jornadas
      from vendidas v
     group by v.hora
  `;
  const jornadas = Number(filas[0]?.jornadas ?? '0');
  return {
    porHora: new Map(filas.map((f) => [f.hora, Number(f.ventas)])),
    jornadas,
  };
}

/**
 * **Un bigint de la base, a número** (0170, lección 300): postgres.js lo da como texto, y un texto
 * sumado se pega («0» + «8105» + «51544»). Si no es un entero que JavaScript cuente bien, mejor un
 * fallo claro que una cifra falsa en el Panel.
 */
function elEntero(texto: string | number): number {
  const n = Number(texto);
  if (!Number.isSafeInteger(n))
    throw new Error(`Una cifra de la base no es un entero: «${String(texto)}».`);
  return n;
}

export const comoVaHoy = consulta<Record<string, never>, ComoVaHoy>({
  nombre: 'como_va_hoy',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const { hora, minuto } = laHoraDelLocal(contexto.ahora, local.zonaHoraria);
    const ahoraEnLaJornada = minutosDeLaJornada(hora, minuto, local.corte);
    const elOtroDia = masDias(hoy, -7);
    const ayer = masDias(hoy, -1);
    const lunes = elLunesDe(hoy);
    const hoyEs = diaDeLaSemana(hoy);
    const desdeLaSemanaOAyer = lunes < ayer ? lunes : ayer;
    const desdeElHistorial = masDias(hoy, -7 * SEMANAS_DE_HISTORIAL);

    const [lineas, mesas, lineasDeAntes, mesasDeAntes, losCierres, objetivos, curva, devuelto] =
      await Promise.all([
        lasLineasVendidas(contexto, localId, desdeLaSemanaOAyer, hoy),
        lasMesasDelServicio(contexto, localId, hoy, hoy),
        lasLineasVendidas(contexto, localId, elOtroDia, elOtroDia),
        lasMesasDelServicio(contexto, localId, elOtroDia, elOtroDia),
        // **El total es bigint, y postgres.js lo da como texto** (0170, lección 300): sumado tal cual
        // pegaba los cierres («73.686.504 €» y un objetivo de hoy de 0,04 €). Como texto y a número.
        contexto.sql<{ fecha: string; total: string; tickets: number | null }[]>`
          select to_char(c.fecha_operativa, 'YYYY-MM-DD') as fecha, c.total_centimos::text as total,
                 c.tickets
            from estook.cierre_de_caja c
           where c.local_id = ${localId}::uuid
             and c.fecha_operativa between ${desdeElHistorial}::date and ${hoy}::date
        `,
        contexto.sql<{ importe: string | null }[]>`
          select importe_centimos::text as importe from estook.objetivo
           where local_id = ${localId}::uuid and clave = 'ventas_semanales' and hasta is null
        `,
        laCurva(contexto, localId, desdeElHistorial, ayer, hoyEs),
        // Las dos jornadas, con lo de en medio, que no se mira.
        loDevueltoEn(contexto, localId, elOtroDia, hoy),
      ]);
    // **Las plataformas, también en el historial** (0193): lo de hoy sale de las líneas, que ya cuentan
    // los pedidos de Uber Eats y Glovo; los días de antes, del cierre de caja, que no los tiene. Se
    // suman, para que la semana y el objetivo comparen lo mismo. Un día con pedidos y sin caja, también.
    const plataformas = await loDeLasPlataformas(contexto, localId, desdeElHistorial, hoy);
    const conCierre = losCierres.map((c) => ({
      ...c,
      total: elEntero(c.total) + loVendidoPorTodas(plataformas.get(c.fecha) ?? []),
    }));
    const cierres = [
      ...conCierre,
      ...[...plataformas.entries()]
        .filter(([fecha]) => fecha < hoy && !conCierre.some((c) => c.fecha === fecha))
        .map(([fecha, suyas]) => ({ fecha, total: loVendidoPorTodas(suyas), tickets: null })),
    ].sort((a, b) => a.fecha.localeCompare(b.fecha));
    // **El IVA, el de lo que se cobró** (0185, 1 · 2): para llevar, cada plato con el suyo. Fuera del
    // Promise.all: la suma de los tickets se hace como sistema, y no debe tocar lo de al lado.
    const iva = await elIvaDeLoVendido(contexto, localId, local, desdeElHistorial, hoy);
    /** Sin IVA (16.3): lo de las mesas y el cierre va con IVA, que es lo que se cobra. */
    const sin = (conIva: number) => sinElIva(conIva, iva.delPeriodo);
    /**
     * **Lo de un día, con el IVA de ese día** (0212), como Servicio y los cierres: con el de las ocho
     * semanas juntas, un día de mucha botella para llevar daba una cifra en el Panel y otra en Servicio.
     */
    const sinElDe = (fecha: string, conIva: number) => sinElIva(conIva, iva.delDia(fecha));
    const sinElDeONulo = (fecha: string, conIva: number | null) =>
      conIva === null ? null : sinElDe(fecha, conIva);
    // Las ventas sin IVA entre las mesas, y se redondea una vez (0212): con el medio ya redondeado, el
    // Panel daba un céntimo menos que Negocio.
    const elMedio = (
      fecha: string,
      conIva: number | undefined,
      mesas: number | null | undefined,
    ) =>
      conIva === undefined || (mesas ?? 0) === 0
        ? null
        : alCentimo(sinElDe(fecha, conIva) / (mesas ?? 1));

    // ── Las ventas de hoy y las de aquel día a esta hora ─────────────────────────────────
    const deHoy = lineas.filter((l) => l.jornada === hoy);
    const cierreDe = new Map(cierres.map((c) => [c.fecha, c]));
    const cierreDeHoy = cierreDe.get(hoy);
    // Lo devuelto se resta de lo vendido ese día (16.2). El cierre del TPV ya lo resta al cerrar.
    const devueltoDe = (jornada: string, hasta?: number) =>
      devuelto
        .filter((d) => d.jornada === jornada)
        .filter((d) => {
          if (hasta === undefined) return true;
          const h = laHoraDelLocal(d.en, local.zonaHoraria);
          return minutosDeLaJornada(h.hora, h.minuto, local.corte) <= hasta;
        })
        .reduce((s, d) => s + d.importe, 0);
    const cifrasDeHoy = lasCifrasDe(deHoy, mesas, devueltoDe(hoy));
    const origen: ComoVaHoyOrigen =
      cifrasDeHoy !== null ? 'tpv' : cierreDeHoy !== undefined ? 'cierre' : 'nada';
    const ventasDeHoy = cifrasDeHoy !== null ? cifrasDeHoy.ventas : (cierreDeHoy?.total ?? null);

    const zona = local.zonaHoraria;
    const hastaEstaHora = (l: LineaVendida) => {
      const h = laHoraDelLocal(new Date(l.pedidaEn), zona);
      return minutosDeLaJornada(h.hora, h.minuto, local.corte) <= ahoraEnLaJornada;
    };
    const aquelDia = lasCifrasDe(lineasDeAntes, mesasDeAntes, devueltoDe(elOtroDia));
    const aquelDiaAEstaHora = lasCifrasDe(
      lineasDeAntes.filter(hastaEstaHora),
      mesasDeAntes,
      devueltoDe(elOtroDia, ahoraEnLaJornada),
    );
    const cierreDeAquel = cierreDe.get(elOtroDia);
    const aEstaHora =
      origen === 'tpv'
        ? aquelDiaAEstaHora !== null
          ? aquelDiaAEstaHora.ventas
          : aquelDia === null
            ? null
            : 0
        : null;
    const aquelDiaEntero = aquelDia !== null ? aquelDia.ventas : (cierreDeAquel?.total ?? null);

    // ── El objetivo, dónde debería ir la semana y la previsión ──────────────────────────
    const delHistorial = cierres
      .filter((c) => c.fecha < hoy)
      .map((c) => ({ fecha: c.fecha, diaDeLaSemana: diaDeLaSemana(c.fecha), ventas: c.total }));
    const pesos = losPesosDeLaSemana(delHistorial);
    const elDeLaJornada = (h: number) => (h - Number(local.corte.slice(0, 2)) + 24) % 24;
    const curvaEnOrden: HoraDeLaCurva[] =
      curva.jornadas === 0
        ? []
        : [...curva.porHora.entries()]
            .map(([h, total]) => ({ hora: h, media: alCentimo(total / curva.jornadas) }))
            .sort((a, b) => elDeLaJornada(a.hora) - elDeLaJornada(b.hora));
    // La parte del día se cuenta en el reloj de la jornada, que pasa la medianoche.
    const parteDelDia = laParteDelDiaQueSueleIrVendida(
      curvaEnOrden.map((h) => ({ hora: elDeLaJornada(h.hora), media: h.media })),
      elDeLaJornada(hora),
      minuto,
    );
    const prevision =
      origen === 'tpv' && ventasDeHoy !== null
        ? laPrevisionDelCierre(ventasDeHoy, parteDelDia, curva.jornadas)
        : null;

    const semanal = objetivos[0]?.importe == null ? null : elEntero(objetivos[0].importe);
    let objetivo: ComoVaHoy['objetivo'] = null;
    if (semanal !== null && semanal > 0) {
      // Cada día, con el IVA de ese día (0212), como en los cierres de Negocio.
      const deLaSemana = cierres
        .filter((c) => c.fecha >= lunes && c.fecha < hoy)
        .reduce((s, c) => s + sinElDe(c.fecha, c.total), 0);
      objetivo = {
        semanal,
        llevas: deLaSemana + (sinElDeONulo(hoy, ventasDeHoy) ?? 0),
        deberiasIr: dondeDeberiasIr(semanal, pesos, hoyEs, parteDelDia, hora, minuto),
        hoy: elObjetivoDelDia(semanal, pesos, hoyEs),
        reparto: pesos.reparto,
      };
    }

    // ── Ventas según canal ─────────────────────────────────────────────────────────────
    const tipoDe = new Map(mesas.map((m) => [m.cuentaId, m.tipo]));
    const canales = CANALES_DEL_PANEL.map((canal) => {
      const suyas = deHoy.filter(
        (l) => seVendio(l) && elCanalDeLaCuenta(tipoDe.get(l.cuentaId) ?? 'mesa') === canal,
      );
      return {
        canal,
        // Lo devuelto resta en su canal (0212): los canales suman lo mismo que las ventas.
        ventas: Math.max(
          0,
          suyas.reduce((s, l) => s + importeDe(l), 0) -
            devuelto
              .filter((d) => d.jornada === hoy && elCanalDeLaCuenta(d.tipo ?? 'mesa') === canal)
              .reduce((s, d) => s + d.importe, 0),
        ),
        tickets: new Set(suyas.map((l) => l.cuentaId)).size,
      };
    }).filter((c) => c.ventas > 0);

    // ── Cómo se cobra: solo quien ve la caja ─────────────────────────────────────────────
    const veLaCaja = await contexto.sql<{ ve: boolean }[]>`
      select estook.ve_la_caja(${localId}::uuid) as ve
    `;
    let cobros: ComoVaHoy['cobros'] = null;
    if (veLaCaja[0]?.ve === true) {
      // Lo de un ticket anulado no se ha cobrado (0214), como en la caja y en Cobros.
      const anulados = (await losCobrosAnulados(contexto, { localId, desde: hoy, hasta: hoy })).map(
        (c) => c.cobroId,
      );
      const filas = await enNombreDelSistema(
        contexto,
        () => contexto.sql<{ forma: string; importe: string }[]>`
          select p.forma, sum(p.importe)::text as importe
            from estook.pago_vigente p
            join estook.cobro c on c.id = p.cobro_id
            join estook.local l on l.id = c.local_id
           -- El día del cobro, no el de su caja (lección 277): igual que Negocio › Dinero › Cobros.
           where c.local_id = ${localId}::uuid and c.id <> all(${anulados}::uuid[])
             -- Antes de la jornada exacta, los de esos días con holgura, por su índice (0205).
             and c.cobrado_en >= (${hoy}::date::timestamp at time zone 'UTC') - interval '2 days'
             and c.cobrado_en < (${hoy}::date::timestamp at time zone 'UTC') + interval '3 days'
             and ((c.cobrado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
                   = ${hoy}::date
           group by p.forma
        `,
      );
      const deCada = new Map(filas.map((f) => [f.forma, Number(f.importe)]));
      // Lo devuelto resta de la forma con que se pagó (0213), como en Tickets, Cobros y el cierre.
      const devueltoHoy =
        (await loDevueltoDeCadaDia(contexto, localId, hoy, hoy)).get(hoy) ?? NADA_DEVUELTO;
      cobros = Object.fromEntries(
        FORMAS_DE_PAGO.map((f) => [f, Math.max(0, (deCada.get(f) ?? 0) - devueltoHoy[f])]),
      ) as Record<FormaDePago, number>;
    }

    // ── La sala y la cocina, ahora ───────────────────────────────────────────────────────
    let sala: ComoVaHoy['sala'] = null;
    let cocina: ComoVaHoy['cocina'] = null;
    if (mesas.length > 0) {
      const abiertas = mesas.filter(
        (m) => m.tipo === 'mesa' && m.liberadaEn === null && m.anuladaEn === null,
      );
      // Las que esperan la cuenta, contadas como en el plano. Quien no puede leer el plano
      // (no toma nota) ve las mesas sin ese número.
      let porCobrar: number | null = null;
      try {
        const { enPlano } = await lasCuentasAbiertasEnElPlano(contexto, localId);
        porCobrar = enPlano.filter(
          (c) => c.fila.mesa_id !== null && c.cuenta.comoVa === 'para_cobrar',
        ).length;
      } catch {
        porCobrar = null;
      }
      sala = {
        mesas: abiertas.length,
        porCobrar,
        personas: abiertas.reduce((s, m) => s + (m.personas ?? 0), 0),
      };

      const enCocina = deHoy.filter(
        (l) => DE_LA_COCINA(l) && l.mandadaEn !== null && l.salioEn === null,
      );
      const lentos = new Map<string, number[]>();
      for (const l of lineas.filter((x) => x.jornada >= lunes && DE_LA_COCINA(x))) {
        const m = minutosDeCocina(l.mandadaEn, l.marchadoEn, l.salioEn);
        if (m === null || l.parteDe !== null) continue;
        lentos.set(l.nombre, [...(lentos.get(l.nombre) ?? []), m]);
      }
      const masLenta =
        [...lentos.entries()]
          .filter(([, tiempos]) => tiempos.length >= 2)
          .map(([nombre, tiempos]) => ({ nombre, media: media(tiempos) ?? 0 }))
          .sort((a, b) => b.media - a.media)[0] ?? null;
      cocina = {
        media: laMediaDeCocina(deHoy),
        mediaAyer: laMediaDeCocina(lineas.filter((l) => l.jornada === ayer)),
        masLenta,
        sacados: deHoy
          .filter((l) => DE_LA_COCINA(l) && l.salioEn !== null)
          .reduce((s, l) => s + l.cantidad, 0),
        esperando: enCocina.reduce((s, l) => s + l.cantidad, 0),
        mesasEsperando: new Set(enCocina.map((l) => l.cuentaId)).size,
      };
    }

    return {
      hoy,
      hora: `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`,
      origen,
      ventas: {
        hoy: sinElDeONulo(hoy, ventasDeHoy),
        elOtroDia,
        aEstaHora: sinElDeONulo(elOtroDia, aEstaHora),
        entero: sinElDeONulo(elOtroDia, aquelDiaEntero),
      },
      tickets: {
        hoy: cifrasDeHoy?.tickets ?? cierreDeHoy?.tickets ?? null,
        medio: elMedio(
          hoy,
          cifrasDeHoy?.ventas ?? cierreDeHoy?.total,
          cifrasDeHoy?.tickets ?? cierreDeHoy?.tickets,
        ),
        medioAntes:
          origen === 'tpv'
            ? elMedio(elOtroDia, aquelDiaAEstaHora?.ventas, aquelDiaAEstaHora?.tickets)
            : elMedio(elOtroDia, cierreDeAquel?.total, cierreDeAquel?.tickets),
      },
      objetivo:
        objetivo === null
          ? null
          : {
              ...objetivo,
              semanal: sin(objetivo.semanal),
              deberiasIr: sin(objetivo.deberiasIr),
              hoy: sin(objetivo.hoy),
            },
      prevision: sinElDeONulo(hoy, prevision),
      previsionConIva: prevision,
      curva: curvaEnOrden.map((h) => ({ ...h, media: sin(h.media) })),
      semanasDeCurva: curva.jornadas,
      canales: canales.map((c) => ({ ...c, ventas: sinElDe(hoy, c.ventas) })),
      cobros,
      sala,
      cocina,
    };
  },
});
