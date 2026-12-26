import {
  CUARTOS_DEL_DIA,
  alCentimo,
  elCuartoDeHora,
  elMinutoDeLaJornada,
  fechaOperativa,
  jornadaDe,
  jornadasEntre,
  masDias,
  type FechaOperativa,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';
import {
  elRelojYElFisco,
  elTipoDeLasSumas,
  elTipoDeRestauracion,
  lasSumasDelIva,
} from './desviacion.ts';
import {
  cantidadVendida,
  importeDe,
  lasLineasVendidas,
  lasMesasDelServicio,
  loDevueltoEn,
  seCobro,
  seVendio,
  sinIva,
  type LineaVendida,
  type MesaDelServicio,
} from './lo-que-se-vende.ts';

/**
 * **Las cifras de cada día y de cada local, ya hechas** (0225, migración 0192).
 *
 * Para ver un mes de veinte locales había que sumar plato a plato todo lo vendido. Aquí se guarda lo que da
 * cada día y se suman los días. **Hay una sola forma de contar**: Negocio y lo guardado salen de las mismas
 * funciones (`loDeUnasMesas` y `lasCifrasDe`), así que no pueden decir dos cosas.
 *
 * **Lo guardado nunca se queda viejo**: lo que cambia un día (un cobro que sube tarde, una devolución, una
 * anulación, un cierre) lo apunta la base en `dia_cambiado`, y ese día se vuelve a hacer antes de darlo.
 */

/** Lo de un trozo de tiempo, sin redondear nada: se puede sumar con lo de otro. */
export interface LoDeUnTrozo {
  readonly lineas: number;
  /** Con IVA, en céntimos. */
  readonly cobrado: number;
  readonly devuelto: number;
  readonly mesas: number;
  readonly personas: number;
  readonly platos: number;
  readonly cierre: LoDelCierre | null;
}

export interface LoDelCierre {
  readonly total: number;
  readonly comensales: number | null;
  readonly tickets: number | null;
  readonly platos: number | null;
}

export interface LoDeUnDia extends LoDeUnTrozo {
  readonly dia: string;
  readonly ivaTotal: number;
  readonly ivaSin: number;
}

/** Y lo de cada cuarto de hora (0230), para guardarlo. Nulo sin mesas: el cierre solo da el total. */
interface LoDeUnDiaConSusHoras extends LoDeUnDia {
  readonly porCuartos: readonly number[] | null;
}

export interface LasCifras {
  readonly origen: 'tpv' | 'cierre' | 'nada';
  /** Sin IVA, en céntimos. */
  readonly ventas: number | null;
  readonly platos: number | null;
  /** Con IVA, como lo paga el cliente: «la mesa sale a 27 €». */
  readonly ticketMedio: number | null;
  readonly personas: number | null;
}

/** Lo que dan unas mesas, contado como en Negocio. */
export function loDeUnasMesas(
  lineas: readonly LineaVendida[],
  mesas: readonly MesaDelServicio[],
  devuelto: number,
): Omit<LoDeUnTrozo, 'cierre'> {
  const vendidas = lineas.filter(seVendio);
  const servidas = mesas.filter(seCobro);
  return {
    lineas: vendidas.length,
    cobrado: vendidas.reduce((s, l) => s + importeDe(l), 0),
    devuelto,
    mesas: servidas.length,
    personas: servidas.reduce((s, m) => s + (m.personas ?? 0), 0),
    platos: vendidas
      .filter((l) => l.destino === 'cocina')
      .reduce((s, l) => s + cantidadVendida(l), 0),
  };
}

/**
 * Las cifras de un trozo: de las mesas si vendieron algo; si no, del cierre de caja. En varios días juntos
 * (`juntarLosDias`) puede haber de los dos, y se suman: el mes en que se pasa a Estook TPV (0231).
 */
export function lasCifrasDe(lo: LoDeUnTrozo, iva: number | null): LasCifras {
  if (lo.lineas > 0) {
    // Lo cobrado menos lo devuelto (0156): la misma cifra que la caja y que Tickets.
    const conIva = Math.max(0, lo.cobrado - lo.devuelto);
    return {
      origen: 'tpv',
      ventas: sinIva(conIva + (lo.cierre?.total ?? 0), iva),
      platos: lo.platos + (lo.cierre?.platos ?? 0),
      ticketMedio: lo.mesas === 0 ? null : alCentimo(conIva / lo.mesas),
      personas: sumaONulo(lo.personas === 0 ? null : lo.personas, lo.cierre?.comensales ?? null),
    };
  }
  if (lo.cierre === null) {
    return { origen: 'nada', ventas: null, platos: null, ticketMedio: null, personas: null };
  }
  const { total, comensales, tickets, platos } = lo.cierre;
  return {
    origen: 'cierre',
    ventas: sinIva(total, iva),
    platos: platos === null ? null : alCentimo(platos),
    ticketMedio: tickets === null || tickets === 0 ? null : alCentimo(total / tickets),
    personas: comensales,
  };
}

const sumaONulo = (a: number | null, b: number | null): number | null =>
  a === null ? b : b === null ? a : a + b;

function sumarLosCierres(a: LoDelCierre | null, b: LoDelCierre | null): LoDelCierre | null {
  if (a === null || b === null) return a ?? b;
  return {
    total: a.total + b.total,
    comensales: sumaONulo(a.comensales, b.comensales),
    tickets: sumaONulo(a.tickets, b.tickets),
    platos: sumaONulo(a.platos, b.platos),
  };
}

const NADA: LoDeUnTrozo = {
  lineas: 0,
  cobrado: 0,
  devuelto: 0,
  mesas: 0,
  personas: 0,
  platos: 0,
  cierre: null,
};

/**
 * Varios días juntos. **Cada día sale de un solo sitio**: si tuvo ventas en las mesas, su cierre es el mismo
 * dinero y no se suma otra vez; si no las tuvo, cuenta lo de su cierre.
 */
export function juntarLosDias(dias: readonly LoDeUnTrozo[]): LoDeUnTrozo {
  return dias.reduce<LoDeUnTrozo>(
    (s, d) => ({
      lineas: s.lineas + d.lineas,
      cobrado: s.cobrado + d.cobrado,
      devuelto: s.devuelto + d.devuelto,
      mesas: s.mesas + d.mesas,
      personas: s.personas + d.personas,
      platos: s.platos + d.platos,
      cierre: d.lineas > 0 ? s.cierre : sumarLosCierres(s.cierre, d.cierre),
    }),
    NADA,
  );
}

/** Lo del cierre de caja de cada día, de quien no cobra con las mesas. */
async function losCierresDeCadaDia(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<ReadonlyMap<string, LoDelCierre>> {
  const filas = await contexto.sql<
    {
      dia: string;
      total: string;
      comensales: string | null;
      tickets: string | null;
      platos: string | null;
    }[]
  >`
    select to_char(c.fecha_operativa, 'YYYY-MM-DD') as dia, sum(c.total_centimos)::text as total,
           sum(c.comensales)::text as comensales, sum(c.tickets)::text as tickets,
           sum((select sum(l.unidades) from estook.linea_de_cierre l where l.cierre_id = c.id))::text
             as platos
      from estook.cierre_de_caja c
     where c.local_id = ${localId}::uuid
       and c.fecha_operativa between ${desde}::date and ${hasta}::date
     group by c.fecha_operativa
  `;
  const oNulo = (texto: string | null) => (texto === null ? null : Number(texto));
  return new Map(
    filas.map((f) => [
      f.dia,
      {
        total: Number(f.total),
        comensales: oNulo(f.comensales),
        tickets: oNulo(f.tickets),
        platos: oNulo(f.platos),
      },
    ]),
  );
}

/** Lo del cierre de un periodo, sin los días que ya cuentan por sus mesas. */
export async function loDelCierreEntre(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  conMesas: ReadonlySet<string>,
): Promise<LoDelCierre | null> {
  const dias = await losCierresDeCadaDia(contexto, localId, desde, hasta);
  return [...dias]
    .filter(([dia]) => !conMesas.has(dia))
    .reduce<LoDelCierre | null>((s, [, cierre]) => sumarLosCierres(s, cierre), null);
}

/** Lo cobrado menos lo devuelto en cada cuarto de hora, desde la hora de corte. */
function loDeCadaCuarto(
  lineas: readonly LineaVendida[],
  devuelto: readonly { readonly en: Date; readonly importe: number }[],
  minutoDe: (instante: Date) => number,
): readonly number[] | null {
  const vendidas = lineas.filter(seVendio);
  if (vendidas.length === 0) return null;
  const cuartos = Array.from({ length: CUARTOS_DEL_DIA }, () => 0);
  const sumar = (instante: Date, importe: number) => {
    const i = elCuartoDeHora(minutoDe(instante));
    cuartos[i] = (cuartos[i] ?? 0) + importe;
  };
  for (const l of vendidas) sumar(new Date(l.pedidaEn), importeDe(l));
  for (const d of devuelto) sumar(d.en, -d.importe);
  return cuartos;
}

/** Se cuenta de una lectura, y se reparte por días. */
async function contarConSusHoras(
  contexto: Contexto,
  localId: string,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<readonly LoDeUnDiaConSusHoras[]> {
  const local = await elRelojYElFisco(contexto, localId);
  const [lineas, mesas, cierres] = await Promise.all([
    lasLineasVendidas(contexto, localId, desde, hasta),
    lasMesasDelServicio(contexto, localId, desde, hasta),
    losCierresDeCadaDia(contexto, localId, desde, hasta),
  ]);
  // Estas dos leen como el sistema: van solas, para que lo de al lado lea siempre como quien pregunta.
  const devuelto = await loDevueltoEn(contexto, localId, desde, hasta);
  const iva = new Map(
    (await lasSumasDelIva(contexto, localId, local, desde, hasta)).map((d) => [d.fecha, d]),
  );
  const porDia = <T extends { readonly jornada: string }>(cosas: readonly T[]) => {
    const dias = new Map<string, T[]>();
    for (const cosa of cosas) {
      const suyas = dias.get(cosa.jornada);
      if (suyas === undefined) dias.set(cosa.jornada, [cosa]);
      else suyas.push(cosa);
    }
    return dias;
  };
  const [lineasDe, mesasDe, devueltoDe] = [porDia(lineas), porDia(mesas), porDia(devuelto)];
  return jornadasEntre(desde, masDias(hasta, 1)).map((dia) => ({
    dia,
    ...loDeUnasMesas(
      lineasDe.get(dia) ?? [],
      mesasDe.get(dia) ?? [],
      (devueltoDe.get(dia) ?? []).reduce((s, d) => s + d.importe, 0),
    ),
    cierre: cierres.get(dia) ?? null,
    ivaTotal: Number(iva.get(dia)?.total ?? 0),
    ivaSin: Number(iva.get(dia)?.sin ?? 0),
    porCuartos: loDeCadaCuarto(lineasDe.get(dia) ?? [], devueltoDe.get(dia) ?? [], (instante) =>
      elMinutoDeLaJornada(instante, local.zonaHoraria, local.corte),
    ),
  }));
}

const sinSusHoras = ({ porCuartos: _, ...dia }: LoDeUnDiaConSusHoras): LoDeUnDia => dia;

export async function contarLosDias(
  contexto: Contexto,
  localId: string,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<readonly LoDeUnDia[]> {
  return (await contarConSusHoras(contexto, localId, desde, hasta)).map(sinSusHoras);
}

/** Si está la tabla de la 0192. La API puede ir antes que la migración (lección 225). */
let estaLaTabla = false;
export async function hayCifrasGuardadas(contexto: Contexto): Promise<boolean> {
  if (estaLaTabla) return true;
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.cifra_del_dia') is not null as si
  `;
  estaLaTabla = fila?.si === true;
  return estaLaTabla;
}

/** Si está la columna de la 0196. */
let estanLosCuartos = false;
async function hayCuartosGuardados(contexto: Contexto): Promise<boolean> {
  if (estanLosCuartos) return true;
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select exists (select 1 from pg_attribute
                    where attrelid = to_regclass('estook.cifra_del_dia')
                      and attname = 'por_cuartos' and not attisdropped) as si
  `;
  estanLosCuartos = fila?.si === true;
  return estanLosCuartos;
}

/**
 * **Lo de cada cuarto de hora de unos días** de varios locales (0230). Se pide después de `loDeCadaDia`, que
 * es quien los pone al día. Vacío sin la migración: entonces no se compara con nada, y se dice.
 */
export async function losCuartosDeEsosDias(
  contexto: Contexto,
  locales: readonly string[],
  dias: readonly FechaOperativa[],
): Promise<ReadonlyMap<string, ReadonlyMap<string, readonly number[]>>> {
  const salida = new Map<string, Map<string, readonly number[]>>();
  if (!(await hayCifrasGuardadas(contexto)) || !(await hayCuartosGuardados(contexto)))
    return salida;
  const filas = await contexto.sql<{ local_id: string; dia: string; cuartos: string }[]>`
    select c.local_id::text as local_id, to_char(c.dia, 'YYYY-MM-DD') as dia,
           c.por_cuartos::text as cuartos
      from estook.cifra_del_dia c
     where c.local_id = any (${comoLista(locales)}::text::uuid[])
       and c.dia = any (${comoLista(dias)}::text::date[])
       and c.por_cuartos is not null
  `;
  for (const f of filas) {
    const suyos = salida.get(f.local_id) ?? new Map<string, readonly number[]>();
    salida.set(f.local_id, suyos.set(f.dia, JSON.parse(f.cuartos) as number[]));
  }
  return salida;
}

/**
 * Hace de nuevo unos días y los guarda. **Primero se quita el apunte de lo que cambió, y luego se cuenta**:
 * lo que cambie mientras tanto deja otro apunte, y la próxima vez se vuelve a contar.
 */
async function hacerLosDias(
  contexto: Contexto,
  localId: string,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<readonly LoDeUnDia[]> {
  // Si otro ya está haciendo los de este local, no se le espera: se cuenta y no se guarda.
  const [turno] = await contexto.sql<{ mio: boolean }[]>`
    select pg_try_advisory_xact_lock(hashtextextended('cifras:' || ${localId}::text, 0)) as mio
  `;
  if (turno?.mio !== true) return contarLosDias(contexto, localId, desde, hasta);
  await contexto.sql`
    delete from estook.dia_cambiado
     where local_id = ${localId}::uuid and dia between ${desde}::date and ${hasta}::date
  `;
  const conSusHoras = await contarConSusHoras(contexto, localId, desde, hasta);
  const dias = conSusHoras.map(sinSusHoras);
  const filas = dias.map((d) => ({
    dia: d.dia,
    lineas: d.lineas,
    cobrado: d.cobrado,
    devuelto: d.devuelto,
    mesas: d.mesas,
    personas: d.personas,
    platos: d.platos,
    cierre_total: d.cierre?.total ?? null,
    cierre_comensales: d.cierre?.comensales ?? null,
    cierre_tickets: d.cierre?.tickets ?? null,
    cierre_platos: d.cierre?.platos ?? null,
    iva_total: d.ivaTotal,
    iva_sin: d.ivaSin,
  }));
  await contexto.sql`
    insert into estook.cifra_del_dia as c
      (local_id, dia, lineas, cobrado, devuelto, mesas, personas, platos, cierre_total,
       cierre_comensales, cierre_tickets, cierre_platos, iva_total, iva_sin, hecha_en)
    select ${localId}::uuid, x.dia, x.lineas, x.cobrado, x.devuelto, x.mesas, x.personas, x.platos,
           x.cierre_total, x.cierre_comensales, x.cierre_tickets, x.cierre_platos, x.iva_total,
           x.iva_sin, ${contexto.ahora.toISOString()}::timestamptz
      from jsonb_to_recordset(${JSON.stringify(filas)}::text::jsonb) as x (
             dia date, lineas integer, cobrado bigint, devuelto bigint, mesas integer,
             personas integer, platos numeric, cierre_total bigint, cierre_comensales integer,
             cierre_tickets integer, cierre_platos numeric, iva_total numeric, iva_sin numeric)
        on conflict (local_id, dia) do update
       set lineas = excluded.lineas, cobrado = excluded.cobrado, devuelto = excluded.devuelto,
           mesas = excluded.mesas, personas = excluded.personas, platos = excluded.platos,
           cierre_total = excluded.cierre_total, cierre_comensales = excluded.cierre_comensales,
           cierre_tickets = excluded.cierre_tickets, cierre_platos = excluded.cierre_platos,
           iva_total = excluded.iva_total, iva_sin = excluded.iva_sin, hecha_en = excluded.hecha_en
  `;
  if (await hayCuartosGuardados(contexto)) {
    const cuartos = conSusHoras.map((d) => ({ dia: d.dia, por_cuartos: d.porCuartos }));
    await contexto.sql`
      update estook.cifra_del_dia c
         set por_cuartos = nullif(x.por_cuartos, 'null'::jsonb)
        from jsonb_to_recordset(${JSON.stringify(cuartos)}::text::jsonb)
               as x (dia date, por_cuartos jsonb)
       where c.local_id = ${localId}::uuid and c.dia = x.dia
    `;
  }
  return dias;
}

/** Los días seguidos, juntos: contar una semana cuesta casi lo mismo que contar un día. */
export function enTramos(dias: readonly string[]): readonly (readonly [string, string])[] {
  const tramos: [string, string][] = [];
  for (const dia of [...dias].sort()) {
    const ultimo = tramos.at(-1);
    if (ultimo !== undefined && masDias(fechaOperativa(ultimo[1]), 1) === dia) ultimo[1] = dia;
    else tramos.push([dia, dia]);
  }
  return tramos;
}

/** Lo que hay guardado y al día, por local y día. Lo que falta o ha cambiado no sale. */
export async function loGuardadoDeCadaDia(
  contexto: Contexto,
  locales: readonly string[],
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<ReadonlyMap<string, Map<string, LoDeUnDia>>> {
  const guardadas = await contexto.sql<
    {
      local_id: string;
      dia: string;
      lineas: number;
      cobrado: string;
      devuelto: string;
      mesas: number;
      personas: number;
      platos: string;
      cierre_total: string | null;
      cierre_comensales: number | null;
      cierre_tickets: number | null;
      cierre_platos: string | null;
      iva_total: string;
      iva_sin: string;
    }[]
  >`
    select c.local_id::text as local_id, to_char(c.dia, 'YYYY-MM-DD') as dia, c.lineas,
           c.cobrado::text as cobrado, c.devuelto::text as devuelto, c.mesas, c.personas,
           c.platos::text as platos, c.cierre_total::text as cierre_total, c.cierre_comensales,
           c.cierre_tickets, c.cierre_platos::text as cierre_platos, c.iva_total::text as iva_total,
           c.iva_sin::text as iva_sin
      from estook.cifra_del_dia c
     where c.local_id = any (${comoLista(locales)}::text::uuid[])
       and c.dia between ${desde}::date and ${hasta}::date
       and not exists (select 1 from estook.dia_cambiado x
                        where x.local_id = c.local_id and x.dia = c.dia)
  `;
  const porLocal = new Map<string, Map<string, LoDeUnDia>>(locales.map((id) => [id, new Map()]));
  for (const f of guardadas) {
    porLocal.get(f.local_id)?.set(f.dia, {
      dia: f.dia,
      lineas: f.lineas,
      cobrado: Number(f.cobrado),
      devuelto: Number(f.devuelto),
      mesas: f.mesas,
      personas: f.personas,
      platos: Number(f.platos),
      cierre:
        f.cierre_total === null
          ? null
          : {
              total: Number(f.cierre_total),
              comensales: f.cierre_comensales,
              tickets: f.cierre_tickets,
              platos: f.cierre_platos === null ? null : Number(f.cierre_platos),
            },
      ivaTotal: Number(f.iva_total),
      ivaSin: Number(f.iva_sin),
    });
  }
  return porLocal;
}

/**
 * **Lo de cada día de unos locales**, para quien ve sus ventas. Sale de lo guardado, y se cuenta solo lo que
 * falta o ha cambiado. Sin la migración, se cuenta todo.
 */
export async function loDeCadaDia(
  contexto: Contexto,
  locales: readonly string[],
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<ReadonlyMap<string, readonly LoDeUnDia[]>> {
  const salida = new Map<string, readonly LoDeUnDia[]>();
  if (!(await hayCifrasGuardadas(contexto))) {
    for (const id of locales) {
      salida.set(id, await contarLosDias(contexto, id, desde, hasta));
    }
    return salida;
  }
  const porLocal = await loGuardadoDeCadaDia(contexto, locales, desde, hasta);
  const todos = jornadasEntre(desde, masDias(hasta, 1));
  for (const [id, dias] of porLocal) {
    for (const [a, b] of enTramos(todos.filter((dia) => !dias.has(dia)))) {
      for (const hecho of await hacerLosDias(contexto, id, fechaOperativa(a), fechaOperativa(b))) {
        dias.set(hecho.dia, hecho);
      }
    }
    salida.set(
      id,
      todos.flatMap((dia) => dias.get(dia) ?? []),
    );
  }
  return salida;
}

/** Las cifras de un periodo entero de un local, sumando sus días: las mismas que da Negocio. */
export async function lasCifrasDelPeriodo(
  contexto: Contexto,
  localId: string,
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<LasCifras> {
  const dias = (await loDeCadaDia(contexto, [localId], desde, hasta)).get(localId) ?? [];
  const local = await elRelojYElFisco(contexto, localId);
  const iva =
    elTipoDeLasSumas(
      dias.reduce((s, d) => s + d.ivaTotal, 0),
      dias.reduce((s, d) => s + d.ivaSin, 0),
    ) ?? (await elTipoDeRestauracion(contexto, local, hasta));
  return lasCifrasDe(juntarLosDias(dias), iva);
}

/** Hasta dónde se guarda hacia atrás: para comparar un año con el anterior (0230). */
export const DIAS_HACIA_ATRAS = 750;
/** De cada vez, un mes. */
const DIAS_DE_CADA_VEZ = 31;

/**
 * **Lo que toca hacer de un local de noche**, o nulo si está al día: primero lo que ha cambiado, luego lo que
 * falta hasta ayer y, si sobra tiempo, un mes más hacia atrás. **Hoy no**: se hace al mirarlo.
 */
export async function loQueTocaHacer(
  contexto: Contexto,
  localId: string,
): Promise<readonly [FechaOperativa, FechaOperativa] | null> {
  if (!(await hayCifrasGuardadas(contexto))) return null;
  const local = await elRelojYElFisco(contexto, localId);
  const ayer = masDias(jornadaDe(contexto.ahora, local.zonaHoraria, local.corte), -1);
  const [fila] = await contexto.sql<
    { cambiado: string | null; primero: string | null; ultimo: string | null; desde: string }[]
  >`
    select (select to_char(min(x.dia), 'YYYY-MM-DD') from estook.dia_cambiado x
             where x.local_id = l.id and x.dia between ${ayer}::date - ${DIAS_HACIA_ATRAS}::int
                                                   and ${ayer}::date) as cambiado,
           (select to_char(min(c.dia), 'YYYY-MM-DD') from estook.cifra_del_dia c
             where c.local_id = l.id) as primero,
           (select to_char(max(c.dia), 'YYYY-MM-DD') from estook.cifra_del_dia c
             where c.local_id = l.id and c.dia <= ${ayer}::date) as ultimo,
           to_char(greatest(l.creado_en::date, ${ayer}::date - ${DIAS_HACIA_ATRAS}::int),
                   'YYYY-MM-DD') as desde
      from estook.local l
     where l.id = ${localId}::uuid
  `;
  if (fila === undefined) return null;
  const tope = fechaOperativa(fila.desde);
  const nuncaAntes = (dia: FechaOperativa) => (dia < tope ? tope : dia);
  if (fila.cambiado !== null) {
    const dia = fechaOperativa(fila.cambiado);
    return [dia, dia];
  }
  if (fila.ultimo === null || fila.primero === null) {
    return ayer < tope ? null : [nuncaAntes(masDias(ayer, 1 - DIAS_DE_CADA_VEZ)), ayer];
  }
  if (fila.ultimo < ayer) {
    const siguiente = masDias(fechaOperativa(fila.ultimo), 1);
    const mes = masDias(siguiente, DIAS_DE_CADA_VEZ - 1);
    return [siguiente, mes < ayer ? mes : ayer];
  }
  if (fila.primero > tope) {
    const antes = masDias(fechaOperativa(fila.primero), -1);
    return [nuncaAntes(masDias(antes, 1 - DIAS_DE_CADA_VEZ)), antes];
  }
  return null;
}

/** Hace lo que toca, un tramo de cada vez, hasta que esté al día o se acabe el tiempo. */
export async function ponerAlDiaLasCifras(
  contexto: Contexto,
  localId: string,
  quedaTiempo: () => boolean,
): Promise<number> {
  let hechos = 0;
  while (quedaTiempo()) {
    const toca = await loQueTocaHacer(contexto, localId);
    if (toca === null) return hechos;
    await hacerLosDias(contexto, localId, toca[0], toca[1]);
    hechos += 1;
  }
  return hechos;
}
