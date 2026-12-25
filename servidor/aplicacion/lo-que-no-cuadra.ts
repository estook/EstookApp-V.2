import {
  esUnidadDeUso,
  fechaOperativa,
  horaDeCorte,
  jornadaDe,
  loQueBajaUnPlato,
  masDias,
  porQueNoCuadra,
  type FechaOperativa,
  type LoQueSeSabeDelNegativo,
  type PorQueNoCuadra,
} from '@estook/dominio';
import { porQueNoSeAnula } from './almacen.ts';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';
import { elLibroQueBaja } from './lo-vendido.ts';

/**
 * Lo que no cuadra (0199, 27, la B): los productos en negativo, con lo que hace falta para decir por
 * qué. **La causa la decide el dominio** (`no-cuadra.ts`); aquí se lee el libro.
 *
 * ── Desde cuándo se mira ─────────────────────────────────────────────────────
 *
 * Desde **la última vez que se contó**: lo de antes ya lo corrigió ese recuento, y arreglarlo ahora
 * lo contaría dos veces. Por eso una salida enorme de antes de contar no se propone anular, ni se
 * propone recibir un pedido que ya había llegado cuando se contó.
 */

/** Más negativos que estos no se investigan de una vez: nadie arregla sesenta en un rato. */
const COMO_MUCHO = 60;
/** Cuánto atrás se mira lo vendido de un producto que nunca se ha contado. */
const DIAS_SIN_CONTAR = 60;
const DIAS_DE_COMPRAS = 120;

/** Una línea de la cuenta: «Contado el lunes 14 · 6 kg», «Vendido desde entonces · 10 kg». */
export interface LineaDeLaCuenta {
  readonly que: 'contado' | 'comprado' | 'vendido' | 'sacado' | 'merma' | 'ajustado';
  /** Con signo, en unidad de uso. Todas juntas dan lo que consta. */
  readonly cuanto: number;
}

export interface NegativoExplicado {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly miniaturaClave: string | null;
  readonly fotoClave: string | null;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly hay: number;
  /** El día en que se contó por última vez. Nulo: nunca. */
  readonly contadoEl: string | null;
  readonly cuenta: readonly LineaDeLaCuenta[];
  readonly porQue: PorQueNoCuadra;
}

interface FilaDelNegativo {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly miniatura_clave: string | null;
  readonly foto_clave: string | null;
  readonly formato: string | null;
  readonly factor: string;
  readonly unidad: string;
  readonly hay: string;
  readonly desde: string | null;
  readonly contado: string | null;
  readonly contado_el: string | null;
  readonly comprado: string;
  readonly vendido: string;
  readonly sacado: string;
  readonly merma: string;
  readonly ajustado: string;
  readonly con_origen: boolean;
}

/** Los productos en negativo de las zonas que ve quien pregunta, con su causa. */
export async function losQueNoCuadran(
  contexto: Contexto,
  localId: string,
): Promise<NegativoExplicado[]> {
  const [reloj] = await contexto.sql<{ zona_horaria: string; hora_de_corte: string }[]>`
    select zona_horaria, to_char(hora_de_corte, 'HH24:MI') as hora_de_corte
      from estook.local where id = ${localId}::uuid
  `;
  const zona = reloj?.zona_horaria ?? 'Europe/Madrid';
  const hoy = fechaOperativa(
    jornadaDe(contexto.ahora, zona, horaDeCorte(reloj?.hora_de_corte ?? '05:00')),
  );

  const filas = await contexto.sql<FilaDelNegativo[]>`
    with negativos as (
      select p.id, p.nombre, p.categoria_id, p.miniatura_clave, p.foto_clave, p.formato, p.factor,
             p.unidad_de_uso, e.cantidad_despues as hay
        from estook.producto p
        join lateral (
          select m.cantidad_despues from estook.movimiento_de_stock m
           where m.producto_id = p.id order by m.id desc limit 1
        ) e on true
       where p.local_id = ${localId}::uuid and p.activo and not p.es_ejemplo
         and e.cantidad_despues < 0
         and p.zona = any ((select estook.zonas_que_ve(${localId}::uuid))::estook.zona_del_producto[])
       order by p.nombre
       limit ${COMO_MUCHO}
    )
    select n.id::text as id, n.nombre, c.nombre as categoria, n.miniatura_clave, n.foto_clave, n.formato,
           n.factor::text as factor, n.unidad_de_uso::text as unidad, n.hay::text as hay,
           b.desde::text as desde, b.hay::text as contado,
           to_char(b.en at time zone ${zona}, 'YYYY-MM-DD') as contado_el,
           f.comprado::text as comprado, f.vendido::text as vendido, f.sacado::text as sacado,
           f.merma::text as merma, f.ajustado::text as ajustado,
           exists (
             select 1 from estook.movimiento_de_stock x
              where x.producto_id = n.id and x.tipo in ('entrada', 'ajuste', 'recuento')
           ) as con_origen
      from negativos n
      left join estook.categoria_de_producto c on c.id = n.categoria_id
      -- La última vez que se contó: en un inventario cerrado, o diciendo cuánto hay.
      left join lateral (
        select * from (
          (select li.hasta_movimiento as desde, li.hay, li.contado_en as en, li.inventario_id
             from estook.linea_de_inventario li
             join estook.inventario i on i.id = li.inventario_id
            where li.producto_id = n.id and i.estado = 'cerrado' and not li.recontar
            order by li.contado_en desc limit 1)
          union all
          (select m.id, m.cantidad_despues, m.ocurrido_en, null::uuid
             from estook.movimiento_de_stock m
            where m.producto_id = n.id and m.tipo = 'ajuste'
            order by m.id desc limit 1)
        ) x order by x.en desc limit 1
      ) b on true
      -- Y lo que ha pasado desde entonces. La corrección de ese mismo inventario ya está en lo
      -- contado, y una compra que «ya estaba» entra y sale: ninguna de las dos se suma.
      left join lateral (
        select coalesce(sum(m.cantidad) filter (
                 where m.tipo = 'entrada' or coalesce(o.origen, m.origen) = 'devolucion'), 0) as comprado,
               coalesce(sum(m.cantidad) filter (where m.tipo in ('consumo', 'venta')), 0) as vendido,
               coalesce(sum(m.cantidad) filter (
                 where m.tipo = 'salida' and coalesce(o.origen, m.origen, '') <> 'devolucion'), 0) as sacado,
               coalesce(sum(m.cantidad) filter (where m.tipo = 'merma'), 0) as merma,
               coalesce(sum(m.cantidad) filter (where m.tipo in ('ajuste', 'recuento')), 0) as ajustado
          from estook.movimiento_de_stock m
          -- El número, sacado antes: si no, la base no usa su índice y lee el libro de todos (0205).
          left join lateral (
            select (m.referencia ->> 'anula')::bigint as id offset 0
          ) lo_que_anula on true
          left join estook.movimiento_de_stock o on o.id = lo_que_anula.id
         where m.producto_id = n.id and m.id > coalesce(b.desde, 0)
           and not coalesce(m.referencia ? 'ya_contado', false)
           and (b.inventario_id is null
                or m.referencia ->> 'inventario' is distinct from b.inventario_id::text)
      ) f on true
     order by n.nombre
  `;
  if (filas.length === 0) return [];

  const ids = filas.map((f) => f.id);
  const desde = new Map(filas.map((f) => [f.id, f.desde ?? '0']));
  const contado = new Map(filas.map((f) => [f.id, f.contado_el]));
  // De una en una: van todas por la misma conexión, dentro de la misma transacción.
  const pedidos = await losPedidosSinRecibir(contexto, localId, ids, hoy);
  const salidas = await lasSalidasAMano(contexto, ids, desde, zona, hoy);
  const platos = await losPlatosQueLoRestan(contexto, localId, desde, hoy);
  const compras = await losDiasDeCompra(contexto, localId, ids, hoy);

  return filas.map((f): NegativoExplicado => {
    const hay = Number(f.hay);
    const contadoEl = contado.get(f.id) ?? null;
    const loQueSeSabe: LoQueSeSabeDelNegativo = {
      hay,
      unidad: esUnidadDeUso(f.unidad) ? f.unidad : 'ud',
      hoy,
      // Uno que ya había llegado cuando se contó no explica nada: eso ya se contó.
      pedidos: (pedidos.get(f.id) ?? []).filter(
        (p) => contadoEl === null || p.llegaba === null || p.llegaba >= contadoEl,
      ),
      salidas: salidas.get(f.id) ?? [],
      nuncaContado: !f.con_origen && f.desde === null,
      platos: platos.get(f.id) ?? [],
      compras: compras.get(f.id) ?? [],
    };
    const cuenta: LineaDeLaCuenta[] = [
      { que: 'contado', cuanto: f.contado === null ? 0 : Number(f.contado) },
      ...(['comprado', 'vendido', 'sacado', 'merma', 'ajustado'] as const)
        .map((que) => ({ que, cuanto: Number(f[que]) }))
        .filter((l) => l.cuanto !== 0),
    ];
    return {
      id: f.id,
      nombre: f.nombre,
      categoria: f.categoria,
      miniaturaClave: f.miniatura_clave,
      fotoClave: f.foto_clave,
      formato: f.formato,
      factor: Number(f.factor),
      unidadDeUso: f.unidad,
      hay,
      contadoEl,
      cuenta,
      porQue: porQueNoCuadra(loQueSeSabe),
    };
  });
}

/** Junta por producto lo que ha leído una consulta, en el orden en que viene. */
function porProducto<F extends { readonly producto_id: string }, T>(
  filas: readonly F[],
  como: (fila: F) => T,
): ReadonlyMap<string, T[]> {
  const junto = new Map<string, T[]>();
  for (const fila of filas) {
    const suyos = junto.get(fila.producto_id) ?? [];
    suyos.push(como(fila));
    junto.set(fila.producto_id, suyos);
  }
  return junto;
}

/** Los pedidos enviados que ya tenían que haber llegado y nadie ha recibido. */
async function losPedidosSinRecibir(
  contexto: Contexto,
  localId: string,
  ids: readonly string[],
  hoy: FechaOperativa,
): Promise<ReadonlyMap<string, LoQueSeSabeDelNegativo['pedidos'][number][]>> {
  const filas = await contexto.sql<
    {
      producto_id: string;
      pedido_id: string;
      numero: number;
      proveedor: string;
      cuanto: string;
      llegaba: string | null;
    }[]
  >`
    select l.producto_id::text as producto_id, pe.id::text as pedido_id, pe.numero::int as numero,
           pv.nombre as proveedor, sum(l.cantidad * l.factor)::text as cuanto,
           to_char(pe.llega_el, 'YYYY-MM-DD') as llegaba
      from estook.pedido_de_compra pe
      join estook.linea_de_pedido l on l.pedido_id = pe.id
      join estook.proveedor pv on pv.id = pe.proveedor_id
     where pe.local_id = ${localId}::uuid and pe.estado = 'enviado' and not pe.es_ejemplo
       and l.producto_id = any (${comoLista(ids)}::text::uuid[])
       and (pe.llega_el <= ${hoy}::date
            or (pe.llega_el is null
                and pe.enviado_en < ${contexto.ahora.toISOString()}::timestamptz - interval '1 day'))
     group by l.producto_id, pe.id, pe.numero, pv.nombre, pe.llega_el
  `;
  return porProducto(filas, (f) => ({
    pedidoId: f.pedido_id,
    numero: f.numero,
    proveedor: f.proveedor,
    cuanto: Number(f.cuanto),
    llegaba: f.llegaba,
  }));
}

/** Las salidas y las mermas a mano desde que se contó, solo las que se pueden anular. */
async function lasSalidasAMano(
  contexto: Contexto,
  ids: readonly string[],
  desde: ReadonlyMap<string, string>,
  zona: string,
  hoy: FechaOperativa,
): Promise<ReadonlyMap<string, LoQueSeSabeDelNegativo['salidas'][number][]>> {
  const filas = await contexto.sql<
    {
      producto_id: string;
      id: string;
      tipo: string;
      origen: string | null;
      lote_id: string | null;
      cuanto: string;
      despues: string;
      fecha: string;
      hora: string;
      quien: string | null;
    }[]
  >`
    select m.producto_id::text as producto_id, m.id::text as id, m.tipo::text as tipo, m.origen,
           m.lote_id::text as lote_id, (-m.cantidad)::text as cuanto,
           m.cantidad_despues::text as despues,
           to_char(m.fecha_operativa, 'YYYY-MM-DD') as fecha,
           to_char(m.ocurrido_en at time zone ${zona}, 'HH24:MI') as hora, pe.nombre as quien
      from estook.movimiento_que_cuenta m
      left join estook.persona pe on pe.id = m.persona_id
     where m.producto_id = any (${comoLista(ids)}::text::uuid[])
       and m.cantidad < 0 and m.tipo in ('salida', 'venta', 'merma') and m.origen = 'a_mano'
       and m.fecha_operativa >= ${masDias(hoy, -31)}::date
  `;
  const deAhora = filas.filter(
    (f) =>
      BigInt(f.id) > BigInt(desde.get(f.producto_id) ?? '0') &&
      porQueNoSeAnula(
        {
          tipo: f.tipo,
          origen: f.origen,
          loteId: f.lote_id,
          fechaOperativa: f.fecha,
          esAnulacion: false,
          yaAnulado: false,
        },
        hoy,
      ) === null,
  );
  return porProducto(deAhora, (f) => ({
    movimientoId: f.id,
    cuanto: Number(f.cuanto),
    habia: Number(f.despues) + Number(f.cuanto),
    fecha: f.fecha,
    hora: f.hora,
    quien: f.quien,
  }));
}

/**
 * Lo que ha restado cada plato, línea a línea: el libro guarda en cada venta cuánto puso cada plato
 * (`referencia.lineas`), así que no se estima. Lo que se vende a peso no se mira: ahí manda la báscula.
 */
async function losPlatosQueLoRestan(
  contexto: Contexto,
  localId: string,
  desde: ReadonlyMap<string, string>,
  hoy: FechaOperativa,
): Promise<ReadonlyMap<string, LoQueSeSabeDelNegativo['platos'][number][]>> {
  const filas = await contexto.sql<
    {
      producto_id: string;
      plato_id: string;
      nombre: string;
      raciones: string;
      cuanto: string;
    }[]
  >`
    select m.producto_id::text as producto_id, b.plato_id::text as plato_id, max(pl.nombre) as nombre,
           sum(b.cantidad)::text as raciones, sum(x.cuanto::numeric)::text as cuanto
      from jsonb_each_text(${JSON.stringify(Object.fromEntries(desde))}::text::jsonb) d(producto, hasta)
      join estook.movimiento_que_cuenta m
        on m.producto_id = d.producto::uuid and m.id > d.hasta::bigint
     cross join lateral jsonb_each_text(
       case when jsonb_typeof(m.referencia -> 'lineas') = 'object'
            then m.referencia -> 'lineas' else '{}'::jsonb end
     ) x(linea, cuanto)
      -- Con su local y sus días, como lo vendido del almacén (0225).
      join estook.linea_bajada b on b.linea_id = x.linea::uuid
           and b.local_id = ${localId}::uuid
           and b.jornada >= ${masDias(hoy, -DIAS_SIN_CONTAR)}::date - 2
      join estook.plato pl on pl.id = b.plato_id
     where m.local_id = ${localId}::uuid
       and m.tipo = 'consumo' and m.origen = 'venta' and m.cantidad < 0
       and m.fecha_operativa >= ${masDias(hoy, -DIAS_SIN_CONTAR)}::date
       and not pl.a_peso
     group by m.producto_id, b.plato_id
  `;
  if (filas.length === 0) return new Map();
  const ahora = await loQueRestaHoy(contexto, localId, [...new Set(filas.map((f) => f.plato_id))]);
  return porProducto(filas, (f) => ({
    platoId: f.plato_id,
    nombre: f.nombre,
    raciones: Number(f.raciones),
    cuanto: Number(f.cuanto),
    ahoraPorRacion: ahora.get(f.plato_id)?.get(f.producto_id) ?? null,
  }));
}

/** Lo que resta hoy una ración de cada plato, con la misma cuenta que el cobro. */
async function loQueRestaHoy(
  contexto: Contexto,
  localId: string,
  platos: readonly string[],
): Promise<ReadonlyMap<string, ReadonlyMap<string, number>>> {
  const { libro, recetaDelPlato } = await elLibroQueBaja(contexto, localId);
  return new Map(
    platos.map((id) => {
      const receta = recetaDelPlato.get(id);
      return [
        id,
        loQueBajaUnPlato(
          {
            cantidad: 1,
            receta:
              receta === undefined ? null : { lineas: receta.lineas, raciones: receta.raciones },
            aPeso: false,
            pesoGramos: null,
            opciones: [],
          },
          libro,
        ).porProducto,
      ];
    }),
  );
}

/** Los días en que ha entrado una compra: por el día del papel, no por el que se apuntó. */
async function losDiasDeCompra(
  contexto: Contexto,
  localId: string,
  ids: readonly string[],
  hoy: FechaOperativa,
): Promise<ReadonlyMap<string, FechaOperativa[]>> {
  const filas = await contexto.sql<{ producto_id: string; dia: string }[]>`
    select l.producto_id::text as producto_id, to_char(a.fecha, 'YYYY-MM-DD') as dia
      from estook.albaran a
      join estook.linea_de_albaran l on l.albaran_id = a.id
     where a.local_id = ${localId}::uuid and a.tipo = 'entrega' and not a.es_ejemplo
       and l.cantidad > 0 and l.producto_id = any (${comoLista(ids)}::text::uuid[])
       and a.fecha between ${masDias(hoy, -DIAS_DE_COMPRAS)}::date and ${hoy}::date
     union
    select m.producto_id::text, to_char(m.fecha_operativa, 'YYYY-MM-DD')
      from estook.movimiento_que_cuenta m
     where m.producto_id = any (${comoLista(ids)}::text::uuid[])
       and m.tipo = 'entrada' and m.origen = 'a_mano'
       and m.fecha_operativa >= ${masDias(hoy, -DIAS_DE_COMPRAS)}::date
  `;
  return porProducto(filas, (f) => fechaOperativa(f.dia));
}
