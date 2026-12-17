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

/** Un plato del pedido cancelado, en la hoja de la caja (0193). */
export interface PlatoCancelado {
  /** La línea de la cuenta: lo que se marca «Hecho». */
  readonly lineaId: string;
  readonly nombre: string;
  readonly cantidad: number;
  /** Cuándo lo sacó la cocina: sale marcado «Hecho». Nulo si no salió. */
  readonly salioEn: string | null;
  /** Si llegó a la cocina: «En marcha» o «Sin servir». */
  readonly mandado: boolean;
  /** Lo que costó lo que bajó del almacén por él, si se hizo. Nulo si no baja nada (no tiene ficha). */
  readonly costeCentimos: number | null;
}

/** **Un pedido cancelado por decir** en la caja (0193): «¿Se llegó a hacer algo?». */
export interface PedidoCanceladoPorDecir {
  readonly cuentaId: string;
  readonly plataforma: Plataforma;
  readonly codigo: string;
  /** El nombre del cliente, como sale en la cocina. */
  readonly titulo: string;
  readonly canceladoEn: string;
  /** Lo que dijo la plataforma: «Lo ha cancelado el cliente». */
  readonly motivo: string;
  readonly platos: readonly PlatoCancelado[];
}

/**
 * **Los pedidos cancelados que esperan a la caja** (0193): los que bajaron algo del almacén y nadie ha
 * guardado. Como el sistema, acotado al local: quien está en la caja los ve. Sin la 0169, ninguno.
 */
export async function losCanceladosPorDecir(
  contexto: Contexto,
  localId: string,
): Promise<PedidoCanceladoPorDecir[]> {
  if (!(await hayLoDeLasPlataformas(contexto))) return [];
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        cuenta_id: string;
        plataforma: Plataforma;
        codigo: string;
        titulo: string | null;
        cancelado_en: string;
        motivo: string | null;
        platos: PlatoCancelado[] | null;
      }[]
    >`
      select cr.cuenta_id::text as cuenta_id, cr.plataforma, cr.codigo, c.nombre as titulo,
             to_char(cr.cancelada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cancelado_en,
             c.motivo_de_anular as motivo,
             (select jsonb_agg(jsonb_build_object(
                       'lineaId', l.id::text, 'nombre', l.nombre, 'cantidad', l.cantidad,
                       'salioEn', to_char(l.salio_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
                       'mandado', l.mandada_en is not null,
                       'costeCentimos', (
                         select round(sum(b.coste_milesimas) / 1000)::integer
                           from estook.linea_bajada b
                          where b.linea_id = l.id and b.coste_milesimas is not null
                       )
                     ) order by l.pedida_en, l.id)
                from estook.linea_de_cuenta l
               where l.cuenta_id = cr.cuenta_id and l.quitada_en is null
                 and l.destino <> 'ninguno') as platos
        from estook.cancelacion_de_reparto cr
        join estook.cuenta c on c.id = cr.cuenta_id
       where cr.local_id = ${localId}::uuid and cr.pregunta and cr.guardada_en is null
       order by cr.cancelada_en
    `,
  );
  return filas.map((f) => ({
    cuentaId: f.cuenta_id,
    plataforma: f.plataforma,
    codigo: f.codigo,
    titulo: f.titulo ?? f.codigo,
    canceladoEn: f.cancelado_en,
    motivo: f.motivo ?? '',
    platos: f.platos ?? [],
  }));
}

/**
 * **La caja dice qué se llegó a hacer** (0193): lo marcado «Hecho» va a merma, «Pedido cancelado», y
 * lo demás vuelve al almacén. Solo líneas de ese pedido, y una vez: lo guardado no se cambia. Devuelve
 * si lo guardó (falso si ya estaba guardado, por otra caja o por el cierre).
 */
export async function guardarElPedidoCancelado(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  hechas: readonly string[],
  personaId: string | null,
): Promise<boolean> {
  if (!(await hayLoDeLasPlataformas(contexto))) return false;
  const guardada = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cuenta_id: string }[]>`
      update estook.cancelacion_de_reparto c
         set hechas = coalesce((
               select jsonb_agg(x.id::text order by x.id)
                 from estook.linea_de_cuenta x
                where x.cuenta_id = c.cuenta_id and x.quitada_en is null
                  and x.destino <> 'ninguno'
                  and x.id = any (${comoLista([...hechas])}::text::uuid[])
             ), '[]'::jsonb),
             guardada_en = ${contexto.ahora.toISOString()}::timestamptz,
             guardada_por = ${personaId}::uuid
       where c.cuenta_id = ${cuentaId}::uuid and c.local_id = ${localId}::uuid
         and c.guardada_en is null
      returning c.cuenta_id::text as cuenta_id
    `,
  );
  if (guardada.length === 0) return false;
  await ponerElRepartoEnLaCola(contexto, localId, 'reparto_cancelado', cuentaId);
  return true;
}

/**
 * **«OK, visto» en la cocina** (0193): el pedido cancelado deja de estar en rojo en su sitio y pasa a
 * Acabados. Solo una vez; devuelve si lo marcó.
 */
export async function vistoElPedidoCancelado(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<boolean> {
  if (!(await hayLoDeLasPlataformas(contexto))) return false;
  const vista = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cuenta_id: string }[]>`
      update estook.cancelacion_de_reparto
         set vista_en = ${contexto.ahora.toISOString()}::timestamptz
       where cuenta_id = ${cuentaId}::uuid and local_id = ${localId}::uuid and vista_en is null
      returning cuenta_id::text as cuenta_id
    `,
  );
  return vista.length > 0;
}

/** Los pedidos cancelados que la cocina aún no ha visto, de estas cuentas (0193). */
export async function losCanceladosSinVer(
  contexto: Contexto,
  localId: string,
  cuentas: readonly string[],
): Promise<ReadonlyMap<string, Plataforma>> {
  if (cuentas.length === 0 || !(await hayLoDeLasPlataformas(contexto))) return new Map();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cuenta_id: string; plataforma: Plataforma }[]>`
      select cuenta_id::text as cuenta_id, plataforma from estook.cancelacion_de_reparto
       where local_id = ${localId}::uuid and vista_en is null
         and cuenta_id = any (${comoLista([...cuentas])}::text::uuid[])
    `,
  );
  return new Map(filas.map((f) => [f.cuenta_id, f.plataforma]));
}
