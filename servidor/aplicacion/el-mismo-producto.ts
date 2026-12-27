import {
  cantidad,
  comoPrecioPorUnidad,
  costeDeLinea,
  milesimas,
  type FechaOperativa,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/**
 * **El mismo producto, a dos precios** (0230): «Casa Pura compra el aceite a 9,40 €/l; Bar Norte, a 7,90 €/l».
 *
 * Solo si es seguro que es el mismo: **el mismo código de barras** y contado en la misma unidad. Dos «pulpo»
 * con el nombre igual pueden ser dos calidades, y compararlos sería decir algo falso. Sin código, no sale.
 */
export interface ElMismoADosPrecios {
  readonly producto: string;
  readonly caro: { readonly localId: string; readonly nombre: string; readonly precio: string };
  readonly barato: { readonly localId: string; readonly nombre: string; readonly precio: string };
  /** Si los dos se lo compran a quien se llama igual. */
  readonly mismoProveedor: boolean;
  /** Lo que se habría ahorrado con lo comprado estos días al otro precio. En céntimos. */
  readonly diferencia: number;
}

/** Por debajo de esto no se dice: son céntimos, y no cambia a quién se le compra. */
const DESDE_CUANTO_SE_DICE = 500;

export async function elMismoADosPrecios(
  contexto: Contexto,
  locales: readonly { readonly id: string; readonly nombre: string }[],
  desde: FechaOperativa,
  hasta: FechaOperativa,
): Promise<ElMismoADosPrecios | null> {
  if (locales.length < 2) return null;
  const ids = locales.map((l) => l.id);
  const filas = await contexto.sql<
    {
      codigo: string;
      unidad: string;
      local_id: string;
      nombre: string;
      coste: string;
      proveedor: string;
      comprado: string;
    }[]
  >`
    with suyos as (
      select p.id, p.local_id, p.nombre, p.unidad_de_uso, p.proveedor_id,
             btrim(p.codigo_de_barras) as codigo
        from estook.producto p
       where p.local_id = any (${comoLista(ids)}::text::uuid[])
         and p.activo and not p.es_ejemplo and length(btrim(p.codigo_de_barras)) >= 8
    ), repetidos as (
      select codigo, unidad_de_uso from suyos
       group by codigo, unidad_de_uso having count(distinct local_id) > 1
    )
    select s.codigo, s.unidad_de_uso::text as unidad, s.local_id::text as local_id, s.nombre,
           pr.coste_milesimas::text as coste, pv.nombre as proveedor,
           coalesce((
             select sum(case when a.tipo = 'devolucion' then -l.cantidad else l.cantidad end)
               from estook.linea_de_albaran l
               join estook.albaran a on a.id = l.albaran_id
              where l.producto_id = s.id and a.proveedor_id = pr.proveedor_id and not a.es_ejemplo
                and a.fecha between ${desde}::date and ${hasta}::date), 0)::text as comprado
      from suyos s
      join repetidos r on r.codigo = s.codigo and r.unidad_de_uso = s.unidad_de_uso
      join lateral (
        select x.coste_milesimas, x.proveedor_id from estook.precio_de_producto x
         where x.producto_id = s.id and x.hasta is null and x.unidad_de_uso = s.unidad_de_uso
           and x.coste_milesimas > 0
         order by (x.proveedor_id = s.proveedor_id) desc nulls last, x.desde desc
         limit 1
      ) pr on true
      join estook.proveedor pv on pv.id = pr.proveedor_id
  `;
  const nombreDe = (id: string) => locales.find((l) => l.id === id)?.nombre ?? '';
  const comoSeLlama = (texto: string) => texto.trim().toLocaleLowerCase('es-ES');
  let mejor: ElMismoADosPrecios | null = null;
  for (const caro of filas) {
    const comprado = Number(caro.comprado);
    if (comprado <= 0) continue;
    const barato = filas
      .filter(
        (f) => f.codigo === caro.codigo && f.unidad === caro.unidad && f.local_id !== caro.local_id,
      )
      .sort((a, b) => Number(a.coste) - Number(b.coste))[0];
    if (barato === undefined || Number(barato.coste) >= Number(caro.coste)) continue;
    const diferencia = costeDeLinea(
      milesimas(Number(caro.coste) - Number(barato.coste)),
      cantidad(comprado),
    );
    if (diferencia < DESDE_CUANTO_SE_DICE || diferencia <= (mejor?.diferencia ?? 0)) continue;
    const lado = (f: (typeof filas)[number]) => ({
      localId: f.local_id,
      nombre: nombreDe(f.local_id),
      precio: comoPrecioPorUnidad(milesimas(Number(f.coste)), f.unidad),
    });
    mejor = {
      producto: caro.nombre,
      caro: lado(caro),
      barato: lado(barato),
      mismoProveedor: comoSeLlama(caro.proveedor) === comoSeLlama(barato.proveedor),
      diferencia,
    };
  }
  return mejor;
}
