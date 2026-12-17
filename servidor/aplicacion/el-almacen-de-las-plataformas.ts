import { repartirElTotalDelPedido } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';
import { hayLoDeLasPlataformas, type Plataforma } from './lo-de-las-plataformas.ts';
import { ponerElRepartoEnLaCola, type ParteDelReparto } from './lo-vendido.ts';
import { losGruposDeLosPlatos } from './opciones.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Lo que sale del almacén por un pedido de plataforma** (0193): lo de cada plato, para la cola de
 * lo vendido, y lo del pedido cancelado. Aparte de lo-de-las-plataformas.ts, que solo lee lo vendido:
 * así lo que lee las cuentas no depende del almacén.
 */
const ES_UN_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un plato del pedido, como llega: su identificador en la carta, sus unidades y lo elegido. */
export interface PlatoDelPedido {
  readonly lineaId: string;
  readonly id?: string | null | undefined;
  readonly cantidad: number;
  readonly elegidas?: readonly { readonly id: string; readonly cantidad: number }[] | undefined;
}

/**
 * **Lo de cada plato de un pedido, para que baje del almacén** (0193): su plato de Estook (el
 * identificador que sube «Subir a Uber Eats» es el del plato), lo elegido como lo congela la sala (con
 * lo que añade y lo que quita cada opción) y su parte del total, por su precio en la plataforma (el que
 * se subió; si no, el de sala). Un plato que no es de este local va sin plato: cuenta en dinero y no
 * resta nada.
 */
export async function lasPartesDelPedido(
  contexto: Contexto,
  localId: string,
  plataforma: Plataforma,
  platos: readonly PlatoDelPedido[],
  totalCentimos: number,
): Promise<ParteDelReparto[]> {
  if (platos.length === 0) return [];
  const ids = [
    ...new Set(platos.flatMap((p) => (p.id != null && ES_UN_UUID.test(p.id) ? [p.id] : []))),
  ];
  // El plato y su precio subido: como el sistema, acotado al local (lo subido es de la carta).
  const deLaCarta = new Map(
    (ids.length === 0
      ? []
      : await enNombreDelSistema(
          contexto,
          () => contexto.sql<{ id: string; precio: number | null; subido: number | null }[]>`
            select p.id::text as id, p.precio_centimos as precio,
                   case when jsonb_typeof(pp.subido -> 'precio') = 'number'
                        then (pp.subido ->> 'precio')::numeric::integer end as subido
              from estook.plato p
              left join estook.plato_en_plataforma pp
                     on pp.plato_id = p.id and pp.canal = ${plataforma}::estook.canal_de_venta
             where p.local_id = ${localId}::uuid
               and p.id = any (${comoLista(ids)}::text::uuid[])
          `,
        )
    ).map((f) => [f.id, f]),
  );
  const grupos = await losGruposDeLosPlatos(contexto, localId, [...deLaCarta.keys()]);
  const importes = repartirElTotalDelPedido(
    totalCentimos,
    platos.map((p) => {
      const suyo = p.id == null ? undefined : deLaCarta.get(p.id);
      return (suyo?.subido ?? suyo?.precio ?? 0) * p.cantidad;
    }),
  );
  return platos.map((p, i) => {
    const platoId = p.id != null && deLaCarta.has(p.id) ? p.id : null;
    const opciones: unknown[] = [];
    if (platoId !== null) {
      for (const elegida of p.elegidas ?? []) {
        for (const grupo of grupos.get(platoId) ?? []) {
          const opcion = grupo.opciones.find((o) => o.id === elegida.id);
          if (opcion === undefined) continue;
          for (let n = 0; n < Math.min(Math.max(elegida.cantidad, 1), 20); n++) {
            opciones.push({
              opcionId: opcion.id,
              grupo: grupo.nombre,
              nombre: opcion.nombre,
              precioCentimos: opcion.precioCentimos,
              anade: opcion.anade,
              quita: opcion.quita,
            });
          }
          break;
        }
      }
    }
    return { linea: p.lineaId, plato: platoId, opciones, importe: importes[i] ?? 0 };
  });
}
/**
 * **Lo que nadie dijo, al cerrar el día** (0193): cada pedido cancelado sin guardar se guarda tal como
 * estaba marcado, lo que salió de la cocina como hecho (a merma) y lo demás de vuelta al almacén. Nada
 * para el servicio por no haberlo contestado. Devuelve cuántos guardó.
 */
export async function guardarLasCancelacionesPendientes(
  contexto: Contexto,
  localId: string,
): Promise<number> {
  if (!(await hayLoDeLasPlataformas(contexto))) return 0;
  const guardadas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cuenta_id: string }[]>`
      update estook.cancelacion_de_reparto c
         set hechas = coalesce((
               select jsonb_agg(x.id::text order by x.id)
                 from estook.linea_de_cuenta x
                where x.cuenta_id = c.cuenta_id and x.salio_en is not null
                  and x.quitada_en is null and x.destino <> 'ninguno'
             ), '[]'::jsonb),
             guardada_en = ${contexto.ahora.toISOString()}::timestamptz,
             sola = true
       where c.local_id = ${localId}::uuid and c.guardada_en is null
      returning c.cuenta_id::text as cuenta_id
    `,
  );
  for (const g of guardadas) {
    await ponerElRepartoEnLaCola(contexto, localId, 'reparto_cancelado', g.cuenta_id);
  }
  return guardadas.length;
}
