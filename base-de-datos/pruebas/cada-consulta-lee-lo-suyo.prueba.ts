import { afterAll, beforeAll, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { montarLaApi, type ApiDePrueba } from './despachador.ts';
import { comoTexto, generar, lasOperaciones, recogerLoDeLaVictima } from './el-barrido.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarUnServicio, type ElServicio } from './un-servicio-de-verdad.ts';

/**
 * **Ninguna consulta lee lo de los demás** (0225). Con un restaurante no se nota; con mil, una consulta que
 * mira las mesas de todos tarda mil veces más, y no lo dice ninguna otra prueba porque contesta bien.
 *
 * Bar Centro trabaja con lo suyo, y a otros restaurantes se les ponen miles de filas en cada tabla. Se lanza
 * cada consulta de la app y del TPV y se cuentan **las filas que la base ha leído de verdad**: si lee miles,
 * está leyendo las de otros. Las del panel de administración miran a todos los clientes a propósito y no
 * entran aquí.
 */
const DE_OTROS = 4000;
/** Lo suyo son decenas; con las relecturas de una misma consulta, unos cientos. */
const COMO_MUCHO = 2000;

let base: BaseDePrueba;
let api: ApiDePrueba;
let bar: ElServicio;
let vigiladas: ReadonlySet<string>;

const q = async <T = Record<string, unknown>>(t: string, p: unknown[] = []) =>
  (await base.bd.query<T>(t, p)).rows;

/** Miles de filas de otros restaurantes en cada tabla que ya tiene alguna, con las mismas formas. */
async function llenarLoDeOtros(): Promise<ReadonlySet<string>> {
  const llenas = new Set<string>();
  const columnas = await q<{
    tabla: string;
    columna: string;
    tipo: string;
    unica: boolean;
    generada: boolean;
  }>(`
    select n.nspname || '.' || c.relname as tabla, a.attname as columna, t.typname as tipo,
           a.attgenerated <> '' as generada,
           exists (select 1 from pg_index i where i.indrelid = c.oid and i.indisunique
                      and a.attnum = any (i.indkey)) as unica
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      join pg_type t on t.oid = a.atttypid
     where c.relkind = 'r' and n.nspname in ('estook', 'facturacion')
     order by 1, a.attnum`);
  await base.bd.exec('set session_replication_role = replica');
  for (const tabla of new Set(columnas.map((c) => c.tabla))) {
    const suyas = columnas.filter((c) => c.tabla === tabla && !c.generada);
    if (!suyas.some((c) => c.tipo === 'uuid')) continue;
    // Cada identificador, uno nuevo; y lo que no se puede repetir, distinto en cada fila.
    const valores = suyas.map((c) => {
      const x = `x.${c.columna}`;
      if (c.tipo === 'uuid') return `case when ${x} is null then null else gen_random_uuid() end`;
      if (!c.unica) return x;
      if (c.tipo === 'date') return `${x} - 100 - g`;
      if (c.tipo === 'timestamptz') return `${x} - g * interval '1 hour'`;
      if (/^int|^numeric/.test(c.tipo)) return c.tipo === 'int2' ? x : `${x} + 100000 + g`;
      if (c.tipo !== 'text') return x;
      return /correo/.test(c.columna)
        ? `g || md5(${x}) || '@otro.com'`
        : /huella/.test(c.columna)
          ? `md5(${x} || g) || md5(g::text)`
          : `${x} || g`;
    });
    await base.bd.exec('savepoint_de_nada' === tabla ? '' : 'begin');
    try {
      await base.bd.exec(`
        insert into ${tabla} (${suyas.map((c) => c.columna).join(', ')}) overriding system value
        select ${valores.join(', ')}
          from generate_series(1, ${String(DE_OTROS)}) g
         cross join lateral (select * from ${tabla} offset 0 limit 1) x
        on conflict do nothing`);
      await base.bd.exec('commit');
    } catch {
      await base.bd.exec('rollback');
      continue;
    }
    const [n] = await q<{ n: number }>(`select count(*)::int as n from ${tabla}`);
    if ((n?.n ?? 0) >= DE_OTROS) llenas.add(tabla);
  }
  await base.bd.exec('set session_replication_role = origin');
  await base.bd.exec('analyze');
  return llenas;
}

/** Las filas que la base lleva leídas de cada tabla, por índice o a pelo. */
async function leidas(): Promise<ReadonlyMap<string, number>> {
  const filas = await q<{ tabla: string; n: number }>(
    `select schemaname || '.' || relname as tabla,
            (seq_tup_read + coalesce(idx_tup_fetch, 0))::int as n
       from pg_stat_xact_all_tables where schemaname in ('estook', 'facturacion')`,
  );
  return new Map(filas.map((f) => [f.tabla, f.n]));
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), almacen: almacenEnMemoria() });
  bar = await montarUnServicio(api, base, {
    local: 'bar-centro',
    gerente: 'rosa@ejemplo.estook.com',
    sala: 'sara@ejemplo.estook.com',
    trabajador: 'sara@ejemplo.estook.com',
    series: 'BC',
  });
  vigiladas = await llenarLoDeOtros();
}, 300_000);

afterAll(async () => {
  await base.cerrar();
});

it('están llenas las tablas que más crecen', () => {
  console.log(vigiladas.size, [...vigiladas].sort().join(' '));
  for (const tabla of [
    'estook.cuenta',
    'estook.linea_de_cuenta',
    'estook.cobro',
    'estook.pago',
    'estook.movimiento_de_stock',
    'estook.trabajo_de_impresion',
    'estook.producto',
    'estook.plato',
    'estook.fichaje',
    'facturacion.documento',
    'facturacion.registro',
  ]) {
    expect([...vigiladas], tabla).toContain(tabla);
  }
});

it('ninguna consulta de la app ni del TPV lee las filas de otros', async () => {
  const org = (
    await q<{ id: string }>(`select organizacion_id::text as id from estook.local where id = $1`, [
      bar.local,
    ])
  )[0]?.id;
  const suyo = await recogerLoDeLaVictima(q, { org: org ?? '', local: bar.local, soloElLocal: false });
  const enLaApp = await api.entrar('rosa@ejemplo.estook.com');
  await api.ejecutar(enLaApp, 'cambiar_de_contexto', { local_id: bar.local });
  const enLaCaja = await bar.enLaCaja('rosa@ejemplo.estook.com');

  const leenDeMas: string[] = [];
  const callan: string[] = [];
  for (const o of lasOperaciones()) {
    if (o.tipo !== 'consulta' || o.nombre.startsWith('admin_')) continue;
    const quienes = o.enElTpv === 'solo' ? [enLaCaja] : [enLaApp, enLaCaja];
    const entrada = comoTexto(generar('', o.entrada, suyo));
    let contesto = false;
    for (const quien of quienes) {
      for (const con of [entrada, {}]) {
        const antes = await leidas();
        const r = await api.consultar(quien, o.nombre, con).catch(() => null);
        const despues = await leidas();
        for (const tabla of vigiladas) {
          const n = (despues.get(tabla) ?? 0) - (antes.get(tabla) ?? 0);
          if (n > COMO_MUCHO) leenDeMas.push(`${o.nombre}: ${String(n)} filas de ${tabla}`);
        }
        if (r?.estado === 'ok') contesto = true;
        if (contesto) break;
      }
      if (contesto) break;
    }
    if (!contesto) callan.push(o.nombre);
  }
  console.log('sin contestar', callan.length, callan.join(' '));
  expect([...new Set(leenDeMas)]).toEqual([]);
}, 170_000);
