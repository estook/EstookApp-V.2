import { z } from 'zod';
import { aCentimos, horaDeCorte, jornadaDe, masDias, type FechaOperativa } from '@estook/dominio';
import { consulta, type Contexto } from '../contrato.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import { puedeVerPrecios } from './almacen.ts';

/**
 * **Lo que han restado las ventas** (0203; la 0199, punto 19): Almacén › Movimientos › Ventas.
 *
 *   ventas_del_almacen   una fila por producto: cuánto se ha ido, en cuántos platos y en cuáles
 *
 * Son las mismas líneas del libro que «Por cobro», leídas de otra manera: no se guarda ni se cambia
 * ninguna. En qué platos lo dice cada línea (`referencia.lineas`). **Cada venta cuenta en su día**: lo
 * anulado no está, y lo que volvió con «Se cobró de más» se le quita a la venta de la que volvió,
 * aunque volviera otro día.
 */

export const CUANDO_SE_VENDIO = ['hoy', 'ayer', 'semana', 'mes'] as const;
export type CuandoSeVendio = (typeof CUANDO_SE_VENDIO)[number];

/** Lo que cada periodo mira hacia atrás, hasta hoy (ayer, solo ese día). */
function elTramo(cuando: CuandoSeVendio, hoy: FechaOperativa) {
  if (cuando === 'hoy') return { desde: hoy, hasta: hoy };
  if (cuando === 'ayer') return { desde: masDias(hoy, -1), hasta: masDias(hoy, -1) };
  return { desde: masDias(hoy, cuando === 'semana' ? -7 : -30), hasta: hoy };
}

async function laJornada(contexto: Contexto, localId: string): Promise<FechaOperativa> {
  const [local] = await contexto.sql<{ zona_horaria: string; hora_de_corte: string }[]>`
    select zona_horaria, to_char(hora_de_corte, 'HH24:MI') as hora_de_corte
      from estook.local where id = ${localId}::uuid
  `;
  return jornadaDe(
    contexto.ahora,
    local?.zona_horaria ?? 'Europe/Madrid',
    horaDeCorte(local?.hora_de_corte ?? '05:00'),
  );
}

export interface PlatoQueSeLoLlevo {
  /** Nulo si ese plato ya no está en la carta. */
  readonly platoId: string | null;
  readonly nombre: string;
  readonly miniatura: string | null;
  readonly cantidad: number;
  readonly vendidos: number;
}

export interface ProductoQueSeHaIdo {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly miniatura: string | null;
  readonly unidadDeUso: string;
  readonly cantidad: number;
  /** En cuántos platos. */
  readonly vendidos: number;
  /** Lo que costó, al coste de cada momento. Solo a quien ve precios; nulo si no tenía coste. */
  readonly valorCentimos?: number | null;
  /** De más a menos. */
  readonly platos: readonly PlatoQueSeLoLlevo[];
}

export interface SalidaVentasDelAlmacen {
  readonly desde: FechaOperativa;
  readonly hasta: FechaOperativa;
  readonly hoy: FechaOperativa;
  readonly puedeVerPrecios: boolean;
  /** Cuántos platos se cobraron: cada uno, una vez. */
  readonly platos: number;
  readonly productos: readonly ProductoQueSeHaIdo[];
}

export const ventasDelAlmacen = consulta<{ cuando: CuandoSeVendio }, SalidaVentasDelAlmacen>({
  nombre: 'ventas_del_almacen',
  noEnGestion: true,
  entrada: z.object({ cuando: z.enum(CUANDO_SE_VENDIO) }).strict(),
  exige: 'app.almacen',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const conPrecios = await puedeVerPrecios(contexto, localId);
    const hoy = await laJornada(contexto, localId);
    const { desde, hasta } = elTramo(entrada.cuando, hoy);

    const filas = await contexto.sql<
      {
        id: string;
        nombre: string;
        categoria: string | null;
        miniatura_clave: string | null;
        unidad_de_uso: string;
        plato_id: string | null;
        plato: string;
        foto_del_plato: string | null;
        cantidad: string;
        vendidos: number;
        valor: string;
        sin_coste: boolean;
        platos: number;
      }[]
    >`
      with vueltas as (
        select v.referencia ->> 'vuelve_de' as de, sum(v.cantidad) as cuanto
          from estook.movimiento_de_stock v
         where v.local_id = ${localId}::uuid and v.fecha_operativa >= ${desde}::date
           and v.tipo = 'consumo' and v.origen = 'venta' and v.cantidad > 0
           and v.referencia ? 'vuelve_de'
         group by 1
      ),
      ventas as (
        select m.producto_id, m.coste_medio_despues as coste, m.referencia -> 'lineas' as lineas,
               -- Lo que queda de esa venta: 1 si no volvió nada.
               1 - coalesce(v.cuanto, 0) / -m.cantidad as queda
          from estook.movimiento_que_cuenta m
          left join vueltas v on v.de = m.id::text
         where m.local_id = ${localId}::uuid
           and m.fecha_operativa between ${desde}::date and ${hasta}::date
           and m.tipo = 'consumo' and m.origen = 'venta' and m.cantidad < 0
      ),
      de_cada_plato as materialized (
        select v.producto_id, b.linea_id, b.plato_id, b.nombre, v.coste,
               l.value::numeric * v.queda as cantidad, b.cantidad * v.queda as vendidos
          from ventas v
          cross join lateral jsonb_each_text(v.lineas) l
          -- Con su local y sus días: solo por el plato, la base recorría lo vendido por todos (0225).
          join estook.linea_bajada b on b.linea_id = l.key::uuid
               and b.local_id = ${localId}::uuid
               and b.jornada between ${desde}::date - 2 and ${hasta}::date + 2
      ),
      por_plato as (
        select producto_id, plato_id, min(nombre) as nombre, sum(cantidad) as cantidad,
               sum(vendidos) as vendidos, sum(cantidad * coste) as valor,
               bool_or(coste = 0) as sin_coste
          from de_cada_plato
         group by producto_id, plato_id, case when plato_id is null then nombre end
      )
      select p.id::text as id, p.nombre, c.nombre as categoria, p.miniatura_clave,
             p.unidad_de_uso::text as unidad_de_uso, x.plato_id::text as plato_id,
             coalesce(pl.nombre, x.nombre) as plato, pl.miniatura_clave as foto_del_plato,
             x.cantidad::text as cantidad, round(x.vendidos)::int as vendidos, x.valor::text as valor,
             x.sin_coste,
             -- Cada plato, una vez, aunque lleve varios productos.
             (select round(sum(u.vendidos)) from (select max(vendidos) as vendidos from de_cada_plato
                                            group by linea_id) u)::int as platos
        from por_plato x
        join estook.producto p on p.id = x.producto_id
        left join estook.categoria_de_producto c on c.id = p.categoria_id
        left join estook.plato pl on pl.id = x.plato_id
       where x.cantidad > 0
       order by x.cantidad desc, plato
    `;

    const fotos = await firmarLasFotos(
      contexto,
      filas.flatMap((f) => [f.miniatura_clave, f.foto_del_plato]),
    );
    const porProducto = new Map<string, (typeof filas)[number][]>();
    for (const f of filas) {
      const suyas = porProducto.get(f.id);
      if (suyas === undefined) porProducto.set(f.id, [f]);
      else suyas.push(f);
    }
    const suma = (de: readonly string[]) => de.reduce((s, x) => s + Number(x), 0);
    const conSuValor = [...porProducto.values()].flatMap((suyas) => {
      const [p] = suyas;
      if (p === undefined) return [];
      const valor = suyas.some((f) => f.sin_coste)
        ? null
        : Number(aCentimos(suma(suyas.map((f) => f.valor))));
      const producto: ProductoQueSeHaIdo = {
        id: p.id,
        nombre: p.nombre,
        categoria: p.categoria,
        miniatura: laFirmada(fotos, p.miniatura_clave),
        unidadDeUso: p.unidad_de_uso,
        cantidad: Number(suma(suyas.map((f) => f.cantidad)).toFixed(4)),
        vendidos: suyas.reduce((s, f) => s + f.vendidos, 0),
        platos: suyas.map((f) => ({
          platoId: f.plato_id,
          nombre: f.plato,
          miniatura: laFirmada(fotos, f.foto_del_plato),
          cantidad: Number(Number(f.cantidad).toFixed(4)),
          vendidos: f.vendidos,
        })),
      };
      return [{ producto, valor }];
    });
    // **Lo que más dinero se lleva, primero**; a quien no ve precios, en lo que más platos ha salido:
    // el orden tampoco le dice lo que cuesta nada.
    conSuValor.sort(
      (a, b) =>
        (conPrecios ? (b.valor ?? 0) - (a.valor ?? 0) : 0) ||
        b.producto.vendidos - a.producto.vendidos ||
        a.producto.nombre.localeCompare(b.producto.nombre, 'es'),
    );
    return {
      desde,
      hasta,
      hoy,
      puedeVerPrecios: conPrecios,
      platos: filas[0]?.platos ?? 0,
      productos: conSuValor.map(({ producto, valor }) =>
        conPrecios ? { ...producto, valorCentimos: valor } : producto,
      ),
    };
  },
});
