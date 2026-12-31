import { z } from 'zod';
import {
  PERIODOS_DEL_SERVICIO,
  elPeriodoDeNegocio,
  esUnSuplementoDelPedido,
  fechaOperativa,
  horaEnElLocal,
  jornadaDe,
  laHoraDeSalida,
  mediaConUnDecimal,
  type PeriodoDelServicio,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { comoLista } from '../listas.ts';
import { elIvaDeLoVendido, elRelojYElFisco } from '../desviacion.ts';
import { laTiendaDeGlovo } from '../glovo.ts';
import {
  juntasPorPlataforma,
  loDeLasPlataformas,
  loQueSeLlevan,
  sinIvaDeLasPlataformas,
} from '../lo-de-las-plataformas.ts';
import {
  importeSinLoDevuelto,
  lasLineasVendidas,
  lasMesasDelServicio,
  seVendio,
  sinIva,
} from '../lo-que-se-vende.ts';
import { enNombreDelSistema } from '../pago.ts';
import { esLaLineaDelTotal } from '../que-plato-es.ts';
import { laTiendaDeUber } from '../uber-eats.ts';
import { losMinutosDeLlevar } from '../los-minutos-de-llevar.ts';

/**
 * **Servicio › Delivery** (0240): lo que ha entrado por Uber Eats, Glovo y para llevar, lo que llega de verdad
 * de cada uno, lo que tarda en salir y los pedidos. **Solo para consultar**: se aceptan y se marcan en Estook TPV.
 *
 * Lo vendido sale de los mismos sitios que en Negocio (0193): lo de las plataformas, de sus pedidos con la
 * comisión y el envase de su día; lo de llevar, de lo cobrado. Sin IVA. Cada pedido, con lo que pagó el cliente.
 */

export const CANALES_DEL_DELIVERY = ['uber_eats', 'glovo', 'para_llevar'] as const;
export type CanalDelDelivery = (typeof CANALES_DEL_DELIVERY)[number];

export const PEDIDOS_DE_CADA_VEZ = 25;
/** Hasta donde se alarga la lista de una vez: para más, el Excel de Negocio. */
const PEDIDOS_COMO_MUCHO = 500;

const entrada = z
  .object({
    periodo: z.enum(PERIODOS_DEL_SERVICIO),
    del: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-11-04.')
      .optional(),
    canal: z.enum(CANALES_DEL_DELIVERY).optional(),
    // Va por la dirección: llega como texto.
    cuantos: z.coerce.number().int().min(1).max(PEDIDOS_COMO_MUCHO).optional(),
  })
  .strict();

export interface UnCanalDelDelivery {
  readonly canal: CanalDelDelivery;
  /** Las plataformas, si están conectadas; para llevar, siempre. */
  readonly conectado: boolean;
  /** La tienda, cerrada un rato desde Estook TPV: «Hasta las 21:30». */
  readonly cerradaHasta: string | null;
  /** Hasta que la abra el local: sin hora que enseñar (0265). */
  readonly cerradaSinFin: boolean;
  readonly pedidos: number;
  /** Sin IVA, en céntimos. */
  readonly vendido: number;
  /** La comisión y los envases. */
  readonly seLlevan: number;
  readonly teLlega: number;
  /** Los minutos que tarda un pedido desde que se manda a cocina. Nulo si no se sabe de ninguno. */
  readonly minutos: number | null;
  readonly cancelados: number;
}

export interface UnPedidoDelDelivery {
  readonly id: string;
  readonly canal: CanalDelDelivery;
  /** El de la plataforma, o el nombre de quien lo recoge. */
  readonly codigo: string;
  /** «28 dic», si no es de hoy. */
  readonly dia: string;
  readonly hora: string;
  readonly platos: readonly { readonly nombre: string; readonly cantidad: number }[];
  /** Con IVA: lo que pagó el cliente. */
  readonly total: number;
  readonly estado: 'en_curso' | 'por_recoger' | 'entregado' | 'cancelado';
  /** La hora que toca en su estado: la de salir, la de estar listo, la de entregarse. */
  readonly aLas: string | null;
  readonly porQue: string | null;
}

export interface ElDelivery {
  readonly periodo: PeriodoDelServicio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly canales: readonly UnCanalDelDelivery[];
  readonly pedidos: readonly UnPedidoDelDelivery[];
  /** Cuántos quedan por enseñar, con el canal elegido. */
  readonly quedan: number;
}

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver sus pedidos. Elige uno primero.',
    });
  }
  return localId;
}

interface FilaDelPedido {
  readonly id: string;
  readonly canal: CanalDelDelivery;
  readonly codigo: string | null;
  readonly dia: string;
  readonly entro: string;
  readonly mandado: string | null;
  readonly listo: string | null;
  readonly liberado: string | null;
  readonly anulado: string | null;
  readonly para_las: string | null;
  readonly por_que: string | null;
  readonly total: number;
}

interface LoQueDaLaBase {
  readonly minutos:
    readonly { readonly canal: CanalDelDelivery; readonly minutos: number }[] | null;
  readonly lista: readonly FilaDelPedido[] | null;
  readonly cuantos: number;
}

/**
 * Los pedidos del periodo, por su índice (local y cuándo acabó): la lista de los últimos y la media de lo que
 * tardan en salir todos. Un pedido está listo cuando se da por listo o, si no, cuando la cocina tacha lo último.
 *
 * Como el sistema, porque quien ve las ventas puede no tomar nota; ya mirado que las ve, y solo de este local.
 */
async function losPedidos(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  canal: CanalDelDelivery | null,
  cuantos: number,
): Promise<LoQueDaLaBase> {
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<LoQueDaLaBase[]>`
      with el_local as (
        select l.zona_horaria, l.hora_de_corte,
               ((${desde}::date + l.hora_de_corte) at time zone l.zona_horaria) as desde,
               ((${hasta}::date + 1 + l.hora_de_corte) at time zone l.zona_horaria) as hasta
          from estook.local l where l.id = ${localId}::uuid
      ), pedidos as (
        select c.id,
               case when u.id is not null then 'uber_eats' when g.id is not null then 'glovo'
                    else 'para_llevar' end as canal,
               coalesce(u.codigo, g.codigo, c.nombre) as codigo,
               coalesce(u.llego_en, g.llego_en, c.abierta_en) as entro,
               c.liberada_en, c.anulada_en, c.para_las, c.motivo_de_anular,
               coalesce(u.total_centimos, g.total_centimos) as total,
               coalesce(u.listo_en, g.listo_en, e.lista_en, x.tachado) as listo,
               x.mandado
          from el_local el
          join estook.cuenta c
            on c.local_id = ${localId}::uuid
           and coalesce(c.liberada_en, c.anulada_en, c.abierta_en) >= el.desde
           and coalesce(c.liberada_en, c.anulada_en, c.abierta_en) < el.hasta
          left join estook.pedido_de_uber u on u.cuenta_id = c.id
          left join estook.pedido_de_glovo g on g.cuenta_id = c.id
          left join estook.entrega_de_la_cuenta e on e.cuenta_id = c.id
          left join lateral (
            select min(l.mandada_en) as mandado,
                   case when bool_and(l.salio_en is not null) then max(l.salio_en) end as tachado
              from estook.linea_de_cuenta l
             where l.cuenta_id = c.id and l.quitada_en is null and l.destino <> 'ninguno'
               and l.mandada_en is not null
          ) x on true
         where c.tipo in ('para_llevar', 'reparto') and c.unida_a is null
      ), suyos as (
        select * from pedidos p where ${canal}::text is null or p.canal = ${canal}::text
      ), ultimos as (
        select * from suyos order by entro desc, id limit ${cuantos}
      )
      select
        (select jsonb_agg(jsonb_build_object('canal', m.canal, 'minutos', m.minutos))
           from (select canal, extract(epoch from listo - mandado)::integer / 60 as minutos
                   from pedidos
                  where anulada_en is null and listo > mandado
                    and listo - mandado < interval '6 hours') m) as minutos,
        (select jsonb_agg(jsonb_build_object(
                  'id', v.id, 'canal', v.canal, 'codigo', v.codigo,
                  'dia', to_char(v.entro at time zone el.zona_horaria, 'YYYY-MM-DD'),
                  'entro', v.entro, 'mandado', v.mandado, 'listo', v.listo,
                  'liberado', v.liberada_en, 'anulado', v.anulada_en, 'para_las', v.para_las,
                  'por_que', v.motivo_de_anular,
                  'total', coalesce(v.total,
                    (select sum(b.importe - b.descuento) from estook.cobro b
                      where b.cuenta_id = v.id and b.local_id = ${localId}::uuid),
                    (select sum(l.precio_centimos * l.cantidad) from estook.linea_de_cuenta l
                      where l.cuenta_id = v.id and l.quitada_en is null), 0)::integer
                ) order by v.entro desc, v.id)
           from ultimos v, el_local el) as lista,
        (select count(*) from suyos)::integer as cuantos
    `,
  );
  return fila ?? { minutos: null, lista: null, cuantos: 0 };
}

export const elDelivery = consulta<z.infer<typeof entrada>, ElDelivery>({
  nombre: 'el_delivery',
  noEnGestion: true,
  entrada,
  exige: 'dato.ventas',

  async ejecutar(contexto, pedido) {
    const localId = elLocal(contexto);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const periodo = elPeriodoDeNegocio(pedido.periodo, pedido.del ?? null, hoy);
    const [desde, hasta] = [periodo.desde, periodo.hastaHoy];

    const [plataformas, iva, uber, glovo, preparar, lineas, cuentas, base] = await Promise.all([
      loDeLasPlataformas(contexto, localId, desde, hasta),
      elIvaDeLoVendido(contexto, localId, local, desde, hasta),
      laTiendaDeUber(contexto, localId),
      laTiendaDeGlovo(contexto, localId),
      losMinutosDeLlevar(contexto, localId),
      lasLineasVendidas(contexto, localId, desde, hasta),
      lasMesasDelServicio(contexto, localId, desde, hasta),
      losPedidos(
        contexto,
        localId,
        desde,
        hasta,
        pedido.canal ?? null,
        pedido.cuantos ?? PEDIDOS_DE_CADA_VEZ,
      ),
    ]);

    const tardan = (canal: CanalDelDelivery) =>
      mediaConUnDecimal(
        (base.minutos ?? []).filter((m) => m.canal === canal).map((m) => m.minutos),
      );
    const enElLocal = (momento: string | null) =>
      momento === null ? null : horaEnElLocal(new Date(momento), local.zonaHoraria);

    // Lo de las plataformas, cada día con el IVA de ese día cuando la plataforma no lo da.
    const juntas = juntasPorPlataforma(plataformas.values());
    const canales: UnCanalDelDelivery[] = (['uber_eats', 'glovo'] as const).map((plataforma) => {
      const una = juntas.find((p) => p.plataforma === plataforma);
      const vendido = [...plataformas.entries()].reduce(
        (s, [dia, suyas]) =>
          s +
          sinIvaDeLasPlataformas(
            suyas.filter((p) => p.plataforma === plataforma),
            iva.delDia(fechaOperativa(dia)),
          ),
        0,
      );
      const seLlevan = una === undefined ? 0 : loQueSeLlevan([una]);
      const hastaCuando =
        plataforma === 'uber_eats' ? (uber?.pausadaHasta ?? null) : (glovo?.cerradaHasta ?? null);
      const sinFin =
        plataforma === 'uber_eats' ? uber?.pausadaSinFin === true : glovo?.cerradaSinFin === true;
      return {
        canal: plataforma,
        conectado: (plataforma === 'uber_eats' ? uber : glovo) !== null,
        cerradaHasta:
          hastaCuando !== null && Date.parse(hastaCuando) > contexto.ahora.getTime()
            ? enElLocal(hastaCuando)
            : null,
        cerradaSinFin: sinFin,
        pedidos: una?.pedidos ?? 0,
        vendido,
        seLlevan,
        teLlega: vendido - seLlevan,
        minutos: tardan(plataforma),
        cancelados: una?.cancelados ?? 0,
      };
    });

    // Lo de llevar: lo cobrado, menos lo devuelto de sus platos.
    const deLlevar = cuentas.filter((c) => c.tipo === 'para_llevar');
    const suyas = new Set(deLlevar.map((c) => c.cuentaId));
    const vendidoParaLlevar = sinIva(
      lineas
        .filter((l) => suyas.has(l.cuentaId) && seVendio(l))
        .reduce((s, l) => s + importeSinLoDevuelto(l), 0),
      iva.delPeriodo,
    );
    canales.push({
      canal: 'para_llevar',
      conectado: true,
      cerradaHasta: null,
      cerradaSinFin: false,
      pedidos: deLlevar.filter((c) => c.cobrada).length,
      vendido: vendidoParaLlevar,
      seLlevan: 0,
      teLlega: vendidoParaLlevar,
      minutos: tardan('para_llevar'),
      cancelados: deLlevar.filter((c) => c.anuladaEn !== null).length,
    });

    const lista = base.lista ?? [];
    const platos = await losPlatosDe(
      contexto,
      localId,
      lista.map((p) => p.id),
    );
    return {
      periodo: pedido.periodo,
      desde: periodo.desde,
      hasta: periodo.hasta,
      hoy,
      anteriorDel: periodo.anteriorDel,
      siguienteDel: periodo.siguienteDel,
      canales,
      pedidos: lista.map((p) => {
        const estado =
          p.anulado !== null
            ? 'cancelado'
            : p.liberado !== null
              ? 'entregado'
              : p.listo !== null
                ? 'por_recoger'
                : 'en_curso';
        const saleALas = new Date(
          laHoraDeSalida(
            { paraLas: p.para_las, mandadoEn: p.mandado, abiertoEn: p.entro },
            preparar.preparacion,
          ),
        ).toISOString();
        return {
          id: p.id,
          canal: p.canal,
          codigo: p.codigo ?? 'Para llevar',
          dia: p.dia,
          hora: enElLocal(p.entro) ?? '',
          platos: platos.get(p.id) ?? [],
          total: p.total,
          estado,
          aLas: enElLocal(
            estado === 'cancelado'
              ? p.anulado
              : estado === 'entregado'
                ? p.liberado
                : estado === 'por_recoger'
                  ? p.listo
                  : saleALas,
          ),
          porQue: p.por_que,
        };
      }),
      quedan: Math.max(0, base.cuantos - lista.length),
    };
  },
});

/** Los platos de cada pedido, sin la línea del total de las plataformas ni lo de dentro de un menú. */
async function losPlatosDe(contexto: Contexto, localId: string, cuentas: readonly string[]) {
  const porCuenta = new Map<string, { nombre: string; cantidad: number }[]>();
  if (cuentas.length === 0) return porCuenta;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        cuenta_id: string;
        nombre: string;
        cantidad: number;
        destino: string;
        plato_id: string | null;
        menu_id: string | null;
      }[]
    >`
      select cuenta_id::text as cuenta_id, nombre, sum(cantidad)::integer as cantidad, destino,
             plato_id::text as plato_id, menu_id::text as menu_id
        from estook.linea_de_cuenta
       where local_id = ${localId}::uuid and cuenta_id = any(${comoLista(cuentas)}::text::uuid[])
         and quitada_en is null and parte_de is null
       group by cuenta_id, nombre, destino, plato_id, menu_id
       order by min(pedida_en), nombre
    `,
  );
  for (const f of filas) {
    const linea = { ...f, platoId: f.plato_id, menuId: f.menu_id };
    if (esLaLineaDelTotal(linea) || esUnSuplementoDelPedido(linea)) continue;
    porCuenta.set(f.cuenta_id, [
      ...(porCuenta.get(f.cuenta_id) ?? []),
      { nombre: f.nombre, cantidad: f.cantidad },
    ]);
  }
  return porCuenta;
}
