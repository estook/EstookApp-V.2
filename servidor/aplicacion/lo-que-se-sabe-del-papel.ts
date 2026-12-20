import { comoLoEscribe, limpiaLaUnidad, type LoAprendido } from '@estook/dominio';
import type { Contexto } from './contrato.ts';

/**
 * Lo que Estook ya sabe antes de leer un albarán (0199, apartado 18): cómo llama ese
 * proveedor a tus productos, lo más que suele llegar de cada uno y si ese papel ya está
 * registrado.
 */

/** La API puede ir por delante de la migración 0174: sin la tabla, no se sabe nada y ya está. */
async function hayMemoria(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.como_lo_llama_el_proveedor') is not null as si
  `;
  return fila?.si === true;
}

export async function loAprendidoDe(
  contexto: Contexto,
  localId: string,
  proveedorId: string,
): Promise<LoAprendido[]> {
  if (!(await hayMemoria(contexto))) return [];
  const filas = await contexto.sql<
    { texto: string; unidad: string; producto_id: string; por_unidad: string | null }[]
  >`
    select texto, unidad, producto_id, por_unidad::text as por_unidad
      from estook.como_lo_llama_el_proveedor
     where local_id = ${localId}::uuid and proveedor_id = ${proveedorId}::uuid
  `;
  return filas.map((f) => ({
    texto: f.texto,
    unidad: f.unidad,
    productoId: f.producto_id,
    porUnidad: f.por_unidad === null ? null : Number(f.por_unidad),
  }));
}

/** Lo que una persona ha dado por bueno al apuntar el albarán. Lo último que se dice, manda. */
export async function aprenderDelPapel(
  contexto: Contexto,
  localId: string,
  proveedorId: string,
  dicho: readonly {
    readonly texto: string;
    readonly unidad: string;
    readonly productoId: string;
    readonly porUnidad: number | null;
  }[],
): Promise<void> {
  const limpios = new Map(
    dicho
      .map((d) => ({ ...d, texto: comoLoEscribe(d.texto), unidad: limpiaLaUnidad(d.unidad) }))
      .filter((d) => d.texto !== '' && d.unidad.length <= 20)
      .map((d) => [`${d.texto}|${d.unidad}`, d] as const),
  );
  if (limpios.size === 0 || !(await hayMemoria(contexto))) return;
  // En un orden fijo: dos albaranes del mismo proveedor a la vez no se esperan el uno al otro.
  const filas = [...limpios.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, d]) => d);
  await contexto.sql`
    insert into estook.como_lo_llama_el_proveedor
      (local_id, proveedor_id, texto, unidad, producto_id, por_unidad, dicho_en)
    select ${localId}::uuid, ${proveedorId}::uuid, d.texto, d.unidad, d.producto_id, d.por_unidad,
           ${contexto.ahora.toISOString()}::timestamptz
      from jsonb_to_recordset(${JSON.stringify(
        filas.map((d) => ({
          texto: d.texto,
          unidad: d.unidad,
          producto_id: d.productoId,
          por_unidad: d.porUnidad,
        })),
      )}::text::jsonb)
        as d(texto text, unidad text, producto_id uuid, por_unidad numeric)
    on conflict (proveedor_id, texto, unidad) do update
       set producto_id = excluded.producto_id,
           por_unidad = excluded.por_unidad,
           dicho_en = excluded.dicho_en
  `;
}

/** Con menos llegadas no se sabe qué es lo normal, y no se avisa de nada. */
const LLEGADAS_PARA_SABERLO = 3;

/** Lo más que ha llegado de una vez de cada producto, en el último año. */
export async function loMasQueHaLlegado(
  contexto: Contexto,
  localId: string,
): Promise<ReadonlyMap<string, number>> {
  const filas = await contexto.sql<{ producto_id: string; lo_mas: string }[]>`
    select l.producto_id, max(l.cantidad)::text as lo_mas
      from estook.linea_de_albaran l
      join estook.albaran a on a.id = l.albaran_id
     where a.local_id = ${localId}::uuid and a.tipo = 'entrega' and l.cantidad > 0
       and a.fecha > (${contexto.ahora.toISOString()}::timestamptz - interval '1 year')::date
     group by l.producto_id
    having count(*) >= ${LLEGADAS_PARA_SABERLO}
  `;
  return new Map(filas.map((f) => [f.producto_id, Number(f.lo_mas)] as const));
}

/** «A-26/004512», «a26 4512»… Sin signos ni ceros delante: como se compara un número. */
function comoSeCompara(numero: string): string {
  return numero
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^0+/, '');
}

export interface AlbaranYaRegistrado {
  readonly id: string;
  readonly numero: string;
  /** El día en que se apuntó, AAAA-MM-DD. */
  readonly fecha: string;
  readonly quien: string | null;
}

/**
 * Si ese albarán de ese proveedor ya está apuntado (0199, apartado 15: nada dos veces). Se
 * mira un año atrás: hay proveedores que vuelven a empezar a contar en enero.
 */
export async function elAlbaranYaRegistrado(
  contexto: Contexto,
  localId: string,
  proveedorId: string,
  numero: string | null,
): Promise<AlbaranYaRegistrado | null> {
  const buscado = comoSeCompara(numero ?? '');
  if (buscado === '') return null;
  const filas = await contexto.sql<
    { id: string; numero: string; fecha: string; quien: string | null }[]
  >`
    select a.id::text as id, a.numero, to_char(a.fecha, 'YYYY-MM-DD') as fecha, p.nombre as quien
      from estook.albaran a
      left join estook.persona p on p.id = a.recibido_por
     where a.local_id = ${localId}::uuid and a.proveedor_id = ${proveedorId}::uuid
       and a.tipo = 'entrega'
       and ltrim(regexp_replace(upper(a.numero), '[^A-Z0-9]', '', 'g'), '0') = ${buscado}
       and a.fecha > (${contexto.ahora.toISOString()}::timestamptz - interval '1 year')::date
     order by a.recibido_en desc
     limit 1
  `;
  return filas[0] ?? null;
}

/**
 * Una compra de ese proveedor, de ese día, **con lo mismo**: los mismos productos y las mismas
 * cantidades. Es como se reconoce un tique, que casi nunca se apunta con su número (0199,
 * apartado 20). Si las dos traen precio y no suman igual, no es la misma.
 */
export async function laCompraIgual(
  contexto: Contexto,
  localId: string,
  proveedorId: string,
  fecha: string,
  lineas: readonly { readonly productoId: string; readonly cantidad: number }[],
  /** Lo que suma, en céntimos. Nulo: alguna línea va sin precio. */
  suma: number | null,
): Promise<AlbaranYaRegistrado | null> {
  const lista = JSON.stringify(
    lineas.map((l) => ({ producto_id: l.productoId, cantidad: l.cantidad })),
  );
  const filas = await contexto.sql<
    { id: string; numero: string; fecha: string; quien: string | null }[]
  >`
    with nueva as (
      select l.producto_id, round(sum(l.cantidad), 3) as cantidad
        from jsonb_to_recordset(${lista}::text::jsonb) as l(producto_id uuid, cantidad numeric)
       group by l.producto_id
    )
    select a.id::text as id, coalesce(a.numero, '') as numero,
           to_char(a.fecha, 'YYYY-MM-DD') as fecha, p.nombre as quien
      from estook.albaran a
      left join estook.persona p on p.id = a.recibido_por
     where a.local_id = ${localId}::uuid and a.proveedor_id = ${proveedorId}::uuid
       and a.tipo = 'entrega' and a.fecha = ${fecha}::date
       and not exists (
         select 1
           from (select l.producto_id, round(sum(l.cantidad), 3) as cantidad
                   from estook.linea_de_albaran l
                  where l.albaran_id = a.id
                  group by l.producto_id) ya
           full join nueva n on n.producto_id = ya.producto_id
          where ya.cantidad is distinct from n.cantidad
       )
       and (
         ${suma}::bigint is null
         or exists (select 1 from estook.linea_de_albaran l
                     where l.albaran_id = a.id and l.importe_centimos is null)
         or ${suma}::bigint = (select sum(l.importe_centimos)
                                from estook.linea_de_albaran l where l.albaran_id = a.id)
       )
     order by a.recibido_en desc
     limit 1
  `;
  return filas[0] ?? null;
}

/** La API puede ir por delante de la 0175: sin la columna, todo son albaranes. */
export async function hayPapel(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select exists (
      select 1 from pg_attribute
       where attrelid = 'estook.albaran'::regclass and attname = 'papel' and not attisdropped
    ) as si
  `;
  return fila?.si === true;
}
