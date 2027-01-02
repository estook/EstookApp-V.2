import { afterAll, beforeAll, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { comoTexto, generar, HOY, lasOperaciones, recogerLoDeLaVictima } from './el-barrido.ts';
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
const DE_OTROS = 10_000;
/** Lo suyo son decenas; con las relecturas de una misma consulta, unos cientos. */
const COMO_MUCHO = 4000;

/** Buscan una cosa suelta por su clave (un código, una petición, un papel) y en este local no la hay. */
const BUSCAN_LO_QUE_NO_HAY: ReadonlySet<string> = new Set([
  'un_dia_de_caja',
  'el_codigo_de_vendedor',
  'la_respuesta_de_la_caja',
  'la_carta_que_hay_en_uber',
  'la_copa',
  'un_albaran',
  'compra_en_pdf',
  'una_factura',
  'un_canal',
  'abrir_un_documento_de_persona',
  'la_web_de_reservas',
  'la_tienda_online',
  'la_tienda_online_ahora',
  'horas_en_la_web',
  'el_aparato_para_fichar',
  'el_horario_en_pdf',
]);

let base: BaseDePrueba;
let api: ApiDePrueba;
let bar: ElServicio;
let vigiladas: ReadonlySet<string>;
let entradas: Readonly<Record<string, Record<string, unknown>>>;

const q = async <T = Record<string, unknown>>(t: string, p: unknown[] = []) =>
  (await base.bd.query<T>(t, p)).rows;

/** Lo que es igual para todos los restaurantes: no crece con ellos, y leerlo entero es lo suyo. */
const DE_TODOS =
  /^estook\.(regla_fiscal|politica_de_catalogo|producto_de_referencia|receta_de_referencia|linea_de_receta_de_referencia)$/;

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
  // Son filas de relleno: no hace falta que un texto cambiado siga teniendo la forma de un NIF.
  await base.bd.exec(`do $$ declare c record; begin
    for c in select conrelid::regclass as tabla, conname from pg_constraint
              where contype = 'c' and connamespace in ('estook'::regnamespace, 'facturacion'::regnamespace)
    loop execute format('alter table %s drop constraint %I', c.tabla, c.conname); end loop; end $$`);
  await base.bd.exec('set session_replication_role = replica');
  for (const tabla of new Set(columnas.map((c) => c.tabla))) {
    const suyas = columnas.filter((c) => c.tabla === tabla && !c.generada);
    if (DE_TODOS.test(tabla) || !suyas.some((c) => c.tipo === 'uuid')) continue;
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
    try {
      await base.bd.exec('begin');
      await base.bd.exec(`
        insert into ${tabla} (${suyas.map((c) => c.columna).join(', ')}) overriding system value
        select ${valores.join(', ')}
          from generate_series(1, ${String(DE_OTROS)}) g
         cross join lateral (select * from ${tabla} offset 0 limit 1) x
        on conflict do nothing`);
      await base.bd.exec('commit');
    } catch {
      // Una tabla que no se deja rellenar así no se vigila; las que más crecen, abajo, tienen que estar.
      await base.bd.exec('rollback');
      continue;
    }
    const [n] = await q<{ n: number }>(`select count(*)::int as n from ${tabla}`);
    if ((n?.n ?? 0) >= DE_OTROS) llenas.add(tabla);
  }
  await base.bd.exec('set session_replication_role = origin');
  await base.bd.exec('analyze');
  // PGlite trae prohibidas las lecturas enteras, y con eso elige mal entre dos índices. Como en Supabase:
  await base.bd.exec('set enable_seqscan = on');
  return llenas;
}

/** Las que piden algo que la vuelta automática no sabe darles: un pedido, un menú, el papel de un cierre. */
async function loQuePidenAlgunas(): Promise<Readonly<Record<string, Record<string, unknown>>>> {
  // De la dirección, para que contesten también las del plan y las de la facturación.
  await q(
    `update estook.membresia set rol = 'direccion', alcance = 'organizacion', local_id = null
      where persona_id = (select id from estook.persona where correo = 'rosa@ejemplo.estook.com')`,
  );
  const rosa = await api.entrar('rosa@ejemplo.estook.com');
  await api.ejecutar(rosa, 'cambiar_de_contexto', { local_id: bar.local });
  const hacer = async <T>(comando: string, entrada: Record<string, unknown>): Promise<T> =>
    losDatos<T>(await api.ejecutar(rosa, comando, entrada));
  const uno = async (texto: string): Promise<string> =>
    (await q<{ id: string }>(texto, [bar.local]))[0]?.id ?? '';

  // Con dos restaurantes, para que el Centro de control tenga qué comparar (0230).
  await hacer('crear_local', { nombre: 'El segundo' });
  await hacer('cambiar_de_contexto', { local_id: bar.local });

  const { proveedorId } = await hacer<{ proveedorId: string }>('crear_proveedor', {
    nombre: 'Un proveedor',
  });
  const producto = await uno(
    `select id::text as id from estook.producto where local_id = $1 limit 1`,
  );
  const { pedidoId } = await hacer<{ pedidoId: string }>('crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: producto, cantidad: 2 }],
  });
  const { menuId } = await hacer<{ menuId: string }>('crear_menu', { nombre: 'Un menú' });
  const { inventarioId } = await hacer<{ inventarioId: string }>('enviar_lo_contado', {
    lineas: [{ producto_id: producto, hay: 3 }],
  });
  const plato = await uno(`select id::text as id from estook.plato where local_id = $1 limit 1`);
  const documento = await uno(
    `select id::text as id from facturacion.documento where local_id = $1 order by numero limit 1`,
  );
  // Los de la retirada del APPCC que deja hecha el servicio de verdad (0239).
  const retirada = await uno(
    `select id::text as id from estook.appcc_retirada where local_id = $1 limit 1`,
  );
  const lotes = await uno(
    `select array_to_string(lotes, ',') as id from estook.appcc_retirada where local_id = $1 limit 1`,
  );
  const direccion = await uno(`select direccion_de_la_carta as id from estook.local where id = $1`);
  const pedido = { pedido_id: pedidoId };
  return {
    el_trimestre_en_un_fichero: { formato: 'excel', que: 'iva,cobros,compras,horas' },
    un_local: { id: bar.local },
    un_pedido: pedido,
    pedido_en_pdf: pedido,
    ayuda_con_el_pedido: pedido,
    sugerencia_de_pedido: { proveedor_id: proveedorId },
    lo_de_siempre: { proveedor_id: proveedorId },
    un_proveedor: { proveedor_id: proveedorId },
    un_inventario: { inventario_id: inventarioId },
    el_menu_en_pdf: { menu_id: menuId, fecha: HOY, forma: 'cartel' },
    el_cartel_de_envases_en_pdf: { papel: 'A5' },
    una_ficha: { plato_id: plato },
    la_ficha_en_pdf: { plato_id: plato },
    appcc_el_lote: { lotes },
    appcc_la_retirada: { retirada_id: retirada },
    appcc_hoja_en_pdf: { retirada_id: retirada },
    la_carta: { direccion },
    los_agotados_de_la_carta: { direccion },
    el_documento_en_pdf: { documento_id: documento },
    el_resumen: { periodo: 'mes' },
    el_resumen_en_pdf: { periodo: 'mes' },
    lo_que_queda: { periodo: 'mes' },
    de_que_se_compone: { periodo: 'mes', parte: 'genero' },
    las_horas_fuertes: { periodo: 'mes' },
    los_platos: { periodo: 'mes' },
    la_ficha_de_un_plato: { periodo: 'mes', plato_id: plato },
    resumen_de_horas: { mes: HOY.slice(0, 7) },
    el_horario_en_pdf: { de: 'todos' },
    cuanto_se_cobra: { que: 'plan', plan: 'pro', intervalo: 'ano' },
  };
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
  api = montarLaApi(base.bd, {
    facturacion: verifactiDeMentira(),
    almacen: almacenEnMemoria(),
    pdf: pdfDeMentira(),
  });
  bar = await montarUnServicio(api, base, {
    local: 'bar-centro',
    gerente: 'rosa@ejemplo.estook.com',
    sala: 'sara@ejemplo.estook.com',
    trabajador: 'sara@ejemplo.estook.com',
    series: 'BC',
  });
  entradas = await loQuePidenAlgunas();
  vigiladas = await llenarLoDeOtros();
}, 300_000);

afterAll(async () => {
  await base.cerrar();
});

it('están llenas las tablas que más crecen', () => {
  for (const tabla of [
    'estook.cuenta',
    'estook.linea_de_cuenta',
    'estook.cobro',
    'estook.pago',
    'estook.movimiento_de_stock',
    'estook.sesion',
    'estook.membresia',
    'estook.reserva_de_mesa',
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
  const suyo = await recogerLoDeLaVictima(q, {
    org: org ?? '',
    local: bar.local,
    soloElLocal: false,
  });
  const enLaApp = await api.entrar('rosa@ejemplo.estook.com');
  await api.ejecutar(enLaApp, 'cambiar_de_contexto', { local_id: bar.local });
  const enLaCaja = await bar.enLaCaja('rosa@ejemplo.estook.com');

  const leenDeMas: string[] = [];
  const callan: string[] = [];
  for (const o of lasOperaciones()) {
    if (o.tipo !== 'consulta' || o.nombre.startsWith('admin_')) continue;
    const quienes = o.enElTpv === 'solo' ? [enLaCaja] : [enLaApp, enLaCaja];
    const entrada = comoTexto(entradas[o.nombre] ?? generar('', o.entrada, suyo));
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
  // Una consulta nueva que no contesta aquí no se está vigilando: se le da su dato en `loQuePidenAlgunas`.
  expect(callan.filter((c) => !BUSCAN_LO_QUE_NO_HAY.has(c))).toEqual([]);
  expect([...new Set(leenDeMas)]).toEqual([]);
}, 170_000);
