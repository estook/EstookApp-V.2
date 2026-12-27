import {
  QUE_ES_CADA_SALIDA,
  fechaOperativa,
  jornadaDe,
  jornadasEntre,
  masDias,
  type FechaOperativa,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { DIAS_HACIA_ATRAS } from './cifras-del-dia.ts';
import { elRelojYElFisco } from './desviacion.ts';
import { comoLista } from './listas.ts';

/**
 * **El género de cada día y de cada local, ya sumado** (0230, migración 0196): lo gastado, lo tirado y lo
 * comprado. Son las mismas cuentas que el semáforo de los objetivos (`losDias` de `indicador.ts`), y una
 * prueba compara las dos.
 *
 * Como las ventas (`cifras-del-dia.ts`): lo que cambia un día queda apuntado, y ese día se vuelve a sumar
 * antes de darlo. Aquí se hace **de varios locales a la vez**, que es como lo pide el Centro de control.
 */
export interface ElGeneroDeUnDia {
  /** Lo que ha salido del almacén para vender, para la casa o a la basura, a coste medio y en céntimos. */
  readonly gastado: number;
  readonly merma: number;
  readonly comprado: number;
}

type PorLocalYDia = Map<string, Map<string, ElGeneroDeUnDia>>;

interface UnDiaDeUnLocal {
  readonly localId: string;
  readonly dia: string;
}

/** Se suma de los movimientos, día a día. Los días sin ninguno salen a cero. */
async function contarElGenero(
  contexto: Contexto,
  dias: readonly UnDiaDeUnLocal[],
): Promise<PorLocalYDia> {
  const salida: PorLocalYDia = new Map();
  if (dias.length === 0) return salida;
  const filas = await contexto.sql<
    { local_id: string; dia: string; gastado: string; merma: string; comprado: string }[]
  >`
    select x.local_id::text as local_id, to_char(x.dia, 'YYYY-MM-DD') as dia,
           coalesce(s.gastado, 0)::text as gastado, coalesce(s.merma, 0)::text as merma,
           coalesce(s.comprado, 0)::text as comprado
      from unnest(${comoLista(dias.map((d) => d.localId))}::text::uuid[],
                  ${comoLista(dias.map((d) => d.dia))}::text::date[]) as x(local_id, dia)
      left join (
       -- Todos los días de una vez: día a día, la base volvía a leer el libro entero en cada uno.
       select m.local_id, m.fecha_operativa,
              sum(round(-m.cantidad * m.coste_medio_despues / 1000)) filter (
                where m.tipo in ('salida', 'merma', 'venta', 'consumo')
                  -- Lo devuelto al proveedor y lo que se lleva otro local no se ha gastado (0213).
                  and not (m.tipo = 'salida' and (
                    coalesce(m.origen, '') = 'devolucion'
                    or coalesce(m.motivo, '') like ${QUE_ES_CADA_SALIDA.traspaso.nombre} || '%'))
              ) as gastado,
              sum(round(abs(m.cantidad) * m.coste_medio_despues / 1000))
                filter (where m.tipo = 'merma') as merma,
              sum(round(m.cantidad * coalesce(nullif(m.coste_milesimas, 0), m.coste_medio_despues)
                        / 1000))
                filter (where m.tipo = 'entrada' and m.origen <> 'alta' and m.cantidad > 0) as comprado
         from estook.movimiento_que_cuenta m
         join estook.producto p on p.id = m.producto_id
        where m.local_id = any (${comoLista([...new Set(dias.map((d) => d.localId))])}::text::uuid[])
          and m.fecha_operativa = any (${comoLista([...new Set(dias.map((d) => d.dia))])}::text::date[])
          and not p.es_ejemplo
        group by 1, 2
     ) s on s.local_id = x.local_id and s.fecha_operativa = x.dia
  `;
  for (const f of filas) {
    const suyos = salida.get(f.local_id) ?? new Map<string, ElGeneroDeUnDia>();
    salida.set(
      f.local_id,
      suyos.set(f.dia, {
        gastado: Number(f.gastado),
        merma: Number(f.merma),
        comprado: Number(f.comprado),
      }),
    );
  }
  return salida;
}

/** Si está la tabla de la 0196. La API puede ir antes que la migración (lección 225). */
let estaLaTabla = false;
export async function hayGeneroGuardado(contexto: Contexto): Promise<boolean> {
  if (estaLaTabla) return true;
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.genero_del_dia') is not null as si
  `;
  estaLaTabla = fila?.si === true;
  return estaLaTabla;
}

/**
 * Vuelve a sumar unos días y los guarda. **Primero se quita el apunte de lo que cambió, y luego se suma**,
 * como en las ventas. Los de un local que ya está haciendo otro se suman y no se guardan: no se le espera.
 */
async function hacerElGenero(
  contexto: Contexto,
  dias: readonly UnDiaDeUnLocal[],
): Promise<PorLocalYDia> {
  const locales = [...new Set(dias.map((d) => d.localId))];
  const turnos = await contexto.sql<{ local_id: string; mio: boolean }[]>`
    select l::text as local_id,
           pg_try_advisory_xact_lock(hashtextextended('genero:' || l::text, 0)) as mio
      from unnest(${comoLista(locales)}::text::uuid[]) as l
  `;
  const mios = new Set(turnos.filter((t) => t.mio).map((t) => t.local_id));
  const queGuardo = dias.filter((d) => mios.has(d.localId));
  await contexto.sql`
    delete from estook.genero_cambiado g
     using unnest(${comoLista(queGuardo.map((d) => d.localId))}::text::uuid[],
                  ${comoLista(queGuardo.map((d) => d.dia))}::text::date[]) as x(local_id, dia)
     where g.local_id = x.local_id and g.dia = x.dia
  `;
  const hechos = await contarElGenero(contexto, dias);
  const filas = queGuardo.flatMap(({ localId, dia }) => {
    const lo = hechos.get(localId)?.get(dia);
    return lo === undefined ? [] : [{ local_id: localId, dia, ...lo }];
  });
  await contexto.sql`
    insert into estook.genero_del_dia (local_id, dia, gastado, merma, comprado, hecho_en)
    select x.local_id, x.dia, x.gastado, x.merma, x.comprado,
           ${contexto.ahora.toISOString()}::timestamptz
      from jsonb_to_recordset(${JSON.stringify(filas)}::text::jsonb)
             as x (local_id uuid, dia date, gastado bigint, merma bigint, comprado bigint)
        on conflict (local_id, dia) do update
       set gastado = excluded.gastado, merma = excluded.merma, comprado = excluded.comprado,
           hecho_en = excluded.hecho_en
  `;
  return hechos;
}

/** Lo que hay guardado y al día. Lo que falta o ha cambiado no sale. */
async function loGuardado(
  contexto: Contexto,
  locales: readonly string[],
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<PorLocalYDia> {
  const filas = await contexto.sql<
    { local_id: string; dia: string; gastado: string; merma: string; comprado: string }[]
  >`
    select g.local_id::text as local_id, to_char(g.dia, 'YYYY-MM-DD') as dia,
           g.gastado::text as gastado, g.merma::text as merma, g.comprado::text as comprado
      from estook.genero_del_dia g
     where g.local_id = any (${comoLista(locales)}::text::uuid[])
       and g.dia between ${desde}::date and ${hasta}::date
       and not exists (select 1 from estook.genero_cambiado x
                        where x.local_id = g.local_id and x.dia = g.dia)
  `;
  const salida: PorLocalYDia = new Map(
    locales.map((id) => [id, new Map<string, ElGeneroDeUnDia>()]),
  );
  for (const f of filas) {
    salida.get(f.local_id)?.set(f.dia, {
      gastado: Number(f.gastado),
      merma: Number(f.merma),
      comprado: Number(f.comprado),
    });
  }
  return salida;
}

/**
 * El género de cada día de unos locales, para quien ve los precios de compra. Lo que falte **desde
 * `seHaceDesde`** se suma ahora; lo de más atrás, si aún no está hecho, no sale: lo hace el reloj.
 */
export async function elGeneroDeCadaDia(
  contexto: Contexto,
  locales: readonly string[],
  desde: FechaOperativa,
  hasta: FechaOperativa,
  seHaceDesde: FechaOperativa = desde,
): Promise<ReadonlyMap<string, ReadonlyMap<string, ElGeneroDeUnDia>>> {
  if (locales.length === 0) return new Map();
  const deCadaUno = (dias: readonly FechaOperativa[]) =>
    locales.flatMap((localId) => dias.map((dia) => ({ localId, dia })));
  const recientes = jornadasEntre(seHaceDesde > desde ? seHaceDesde : desde, masDias(hasta, 1));
  if (!(await hayGeneroGuardado(contexto))) return contarElGenero(contexto, deCadaUno(recientes));
  const salida = await loGuardado(contexto, locales, desde, hasta);
  const faltan = deCadaUno(recientes).filter((d) => salida.get(d.localId)?.has(d.dia) !== true);
  if (faltan.length > 0) {
    for (const [localId, dias] of await hacerElGenero(contexto, faltan)) {
      for (const [dia, lo] of dias) salida.get(localId)?.set(dia, lo);
    }
  }
  return salida;
}

/** De cada vez, un mes. */
const DIAS_DE_CADA_VEZ = 31;

/**
 * De noche: los días de un local que faltan o han cambiado, del más nuevo al más viejo y un mes de cada vez,
 * hasta que esté al día o se acabe el tiempo. **Hoy no**: se suma al mirarlo.
 */
export async function ponerAlDiaElGenero(
  contexto: Contexto,
  localId: string,
  quedaTiempo: () => boolean,
): Promise<number> {
  if (!(await hayGeneroGuardado(contexto))) return 0;
  const local = await elRelojYElFisco(contexto, localId);
  const ayer = masDias(jornadaDe(contexto.ahora, local.zonaHoraria, local.corte), -1);
  let hechos = 0;
  while (quedaTiempo()) {
    const filas = await contexto.sql<{ dia: string }[]>`
      select to_char(d, 'YYYY-MM-DD') as dia
        from estook.local l
       cross join lateral generate_series(
               greatest(l.creado_en::date, ${ayer}::date - ${DIAS_HACIA_ATRAS}::int)::timestamp,
               ${ayer}::date::timestamp, interval '1 day') as d
       where l.id = ${localId}::uuid
         and (not exists (select 1 from estook.genero_del_dia g
                           where g.local_id = l.id and g.dia = d::date)
              or exists (select 1 from estook.genero_cambiado x
                          where x.local_id = l.id and x.dia = d::date))
       order by d desc
       limit ${DIAS_DE_CADA_VEZ}
    `;
    if (filas.length === 0) return hechos;
    await hacerElGenero(
      contexto,
      filas.map((f) => ({ localId, dia: fechaOperativa(f.dia) })),
    );
    hechos += 1;
  }
  return hechos;
}
