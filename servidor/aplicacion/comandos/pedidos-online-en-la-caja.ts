import { z } from 'zod';
import {
  MINUTOS_DE_REPARTO,
  PAUSAS_DE_UBER,
  elDestinoDeLaLinea,
  enSuOrden,
  esAlergeno,
  hastaCuandoSePausa,
  laHoraDeSalirParaLlegar,
  type PausaDeUber,
} from '@estook/dominio';
import { tocarElServicio } from '../al-segundo.ts';
import { loQueValeParaElPlato } from '../botonera.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { losMinutosDeLlevar } from '../los-minutos-de-llevar.ts';
import { hayPedidosOnlineEnLaBase, ponerLaLineaDelEnvase } from '../el-envase.ts';
import { ponerLaLineaDelEnvio } from '../el-envio.ts';
import { ponerElNumeroDeLlevar } from '../el-numero-de-llevar.ts';
import { guardarLaEntrega, ponerLaHoraDeLlegar } from '../la-entrega.ts';
import { comoLista } from '../listas.ts';
import { enNombreDelSistema } from '../pago.ts';
import {
  MOTIVOS_DE_RECHAZO_ONLINE,
  elPedidoOnline,
  escribirAlCliente,
  type MotivoDeRechazoOnline,
  type PedidoOnline,
} from '../pedidos-online.ts';
import { apuntarEnLaMesa, elLocalDelServicio } from '../sala.ts';
import { mandarLoQueFalta } from './sala.ts';
import { laJornadaSiguiente } from './uber-eats.ts';

/**
 * **Los pedidos online en Estook TPV** (0262 y 0265):
 *
 *   aceptar_pedido_online     nace su cuenta de «Para llevar», como la que abre un camarero, y va a la cocina
 *   rechazar_pedido_online    con su motivo, que lee el cliente
 *   pausar_la_tienda_online   15, 30, 60 minutos o hasta mañana; también desde el móvil del encargado
 *   abrir_la_tienda_online    quita la pausa
 *
 * **No hay otro sistema de pedidos**: desde que se acepta, todo lo demás (la cocina, el almacén, cobrarlo, el
 * ticket, repartirlo y el cierre) es lo de siempre.
 */

const id = z.guid();

/** El pedido, bloqueado, si es de este local y todavía espera. */
async function elQueEspera(
  contexto: Contexto,
  localId: string,
  pedidoId: string,
): Promise<PedidoOnline> {
  const pedido = (await hayPedidosOnlineEnLaBase(contexto))
    ? await elPedidoOnline(contexto, pedidoId, true)
    : null;
  if (pedido === null || pedido.localId !== localId) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese pedido no está en este local.' });
  }
  return pedido;
}

/** Lo que ya no se puede aceptar ni rechazar, dicho. */
function yaNoEspera(estado: PedidoOnline['estado']): FalloDeAplicacion {
  return new FalloDeAplicacion('ya_hecho', {
    porque: {
      aceptado: 'Ese pedido ya está aceptado: lo tienes en «En curso».',
      rechazado: 'Ese pedido ya se rechazó.',
      cancelado: 'El cliente ha cancelado el pedido.',
      caducado: 'Nadie lo aceptó a tiempo y se ha anulado. Si lo quieres hacer, llama al cliente.',
      nuevo: 'Ese pedido todavía espera.',
    }[estado],
  });
}

export const aceptarPedidoOnline = comando<{ id: string }, { cuentaId: string; yaEstaba: boolean }>(
  {
    nombre: 'aceptar_pedido_online',
    entrada: z.object({ id }).strict(),
    exige: 'accion.tomar_nota',
    enElTpv: 'solo',

    async ejecutar(contexto, entrada) {
      const localId = elLocalDelServicio(contexto);
      const pedido = await elQueEspera(contexto, localId, entrada.id);
      // Dos aparatos a la vez: el segundo ve el que ya aceptó el primero, y no nacen dos cuentas.
      if (pedido.estado === 'aceptado' && pedido.cuentaId !== null) {
        return { cuentaId: pedido.cuentaId, yaEstaba: true };
      }
      if (pedido.estado !== 'nuevo') throw yaNoEspera(pedido.estado);
      if (Date.parse(pedido.caducaEn) <= contexto.ahora.getTime()) throw yaNoEspera('caducado');

      const cuentaId = crypto.randomUUID();
      const ahora = contexto.ahora.toISOString();
      const aCasa = pedido.como === 'domicilio';
      // Lo que se lleva a casa sale antes de la hora que quiere el cliente (0253).
      const minutos = await losMinutosDeLlevar(contexto, localId);
      const sale =
        pedido.paraLas === null
          ? null
          : aCasa
            ? new Date(
                laHoraDeSalirParaLlegar(
                  Date.parse(pedido.paraLas),
                  minutos.reparto ?? MINUTOS_DE_REPARTO,
                  contexto.ahora.getTime(),
                ),
              ).toISOString()
            : pedido.paraLas;

      await contexto.sql`
      insert into estook.cuenta
        (id, local_id, tipo, nombre, camarero_id, por_pases, abierta_en, abierta_por, para_las)
      values (${cuentaId}::uuid, ${localId}::uuid, 'para_llevar', ${pedido.nombre},
              ${contexto.personaId}::uuid, false, ${ahora}::timestamptz, ${contexto.personaId}::uuid,
              ${sale}::timestamptz)
    `;
      const entrega = {
        como: pedido.como,
        ...(pedido.telefono === null ? {} : { telefono: pedido.telefono }),
        ...(pedido.direccion === null ? {} : { direccion: laCalle(pedido) }),
        ...(pedido.piso === null ? {} : { piso: pedido.piso }),
        ...(pedido.nota === null ? {} : { nota: pedido.nota }),
        ...(pedido.formaPrevista === null ? {} : { forma_prevista: pedido.formaPrevista }),
        ...(pedido.pagaCon === null ? {} : { paga_con: pedido.pagaCon }),
        ...(aCasa && pedido.paraLas !== null ? { llega_a_las: pedido.paraLas } : {}),
      };
      await guardarLaEntrega(contexto, localId, cuentaId, entrega);
      if (entrega.llega_a_las !== undefined) await ponerLaHoraDeLlegar(contexto, cuentaId, entrega);
      await ponerElNumeroDeLlevar(contexto, localId, cuentaId, false);

      // Los platos, con los precios que leyó el cliente. Quién los prepara, lo de ahora de la botonera.
      const destinos = new Map<string, 'cocina' | 'barra' | 'ninguno'>();
      for (const p of pedido.platos) {
        if (destinos.has(p.platoId)) continue;
        const vale = await loQueValeParaElPlato(contexto, localId, p.platoId);
        destinos.set(p.platoId, elDestinoDeLaLinea(vale.quienLoPrepara));
      }
      // Un plato borrado mientras esperaba entra igual, con su nombre: el cliente ya lo ha pedido.
      const siguen = new Set(
        (
          await contexto.sql<{ id: string }[]>`
          select id::text as id from estook.plato
           where local_id = ${localId}::uuid
             and id = any (${comoLista([...destinos.keys()])}::text::uuid[])
        `
        ).map((f) => f.id),
      );
      for (const p of pedido.platos) {
        const destino = destinos.get(p.platoId) ?? 'cocina';
        await contexto.sql`
        insert into estook.linea_de_cuenta
          (id, cuenta_id, local_id, plato_id, nombre, cantidad, precio_centimos, destino, pase,
           pedida_en, pedida_por, opciones, alergenos)
        values (
          ${crypto.randomUUID()}::uuid, ${cuentaId}::uuid, ${localId}::uuid,
          ${siguen.has(p.platoId) ? p.platoId : null}::uuid, ${p.nombre}, ${p.cantidad},
          ${p.precioCentimos}, ${destino}, ${destino === 'cocina' ? 1 : null},
          ${ahora}::timestamptz, ${contexto.personaId}::uuid, ${JSON.stringify(p.opciones)}::text::jsonb,
          ${comoLista(enSuOrden(p.alergenos.filter(esAlergeno)))}::text::text[]
        )
      `;
      }
      await ponerLaLineaDelEnvio(contexto, localId, cuentaId, pedido.envioCentimos);
      await ponerLaLineaDelEnvase(
        contexto,
        localId,
        cuentaId,
        pedido.envaseCantidad,
        pedido.envaseCentimos,
      );
      await contexto.sql`
      update estook.pedido_online
         set estado = 'aceptado', cuenta_id = ${cuentaId}::uuid, aceptado_en = ${ahora}::timestamptz,
             aceptado_por = ${contexto.personaId}::uuid
       where id = ${pedido.id}::uuid
    `;
      // En la auditoría, por dónde entró y cómo se lleva; el teléfono y la dirección, no.
      await apuntarEnLaMesa(contexto, 'aceptar_pedido_online', cuentaId, localId, {
        puerta: pedido.puerta,
        entrega: pedido.como,
        platos: pedido.platos.length,
        total_centimos: pedido.totalCentimos,
      });
      await mandarLoQueFalta(contexto, localId, { id: cuentaId, por_pases: false });
      await escribirAlCliente(contexto, pedido, 'aceptado');
      await tocarElServicio(contexto, localId);
      return { cuentaId, yaEstaba: false };
    },
  },
);

/** La calle con su código postal, que es como la lee quien reparte. Cabe en lo que admite la entrega. */
function laCalle(pedido: PedidoOnline): string {
  const calle = pedido.direccion ?? '';
  const entera = pedido.codigoPostal === null ? calle : `${calle}, ${pedido.codigoPostal}`;
  return entera.length <= 120 ? entera : calle;
}

export const rechazarPedidoOnline = comando<
  { id: string; motivo: MotivoDeRechazoOnline },
  { rechazado: boolean }
>({
  nombre: 'rechazar_pedido_online',
  entrada: z.object({ id, motivo: z.enum(MOTIVOS_DE_RECHAZO_ONLINE) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const pedido = await elQueEspera(contexto, localId, entrada.id);
    if (pedido.estado === 'rechazado') return { rechazado: true };
    if (pedido.estado !== 'nuevo') throw yaNoEspera(pedido.estado);
    await contexto.sql`
      update estook.pedido_online
         set estado = 'rechazado', motivo_de_rechazo = ${entrada.motivo},
             rechazado_en = ${contexto.ahora.toISOString()}::timestamptz,
             rechazado_por = ${contexto.personaId}::uuid
       where id = ${pedido.id}::uuid
    `;
    await contexto.sql`
      select estook.anotar(
        (select organizacion_id from estook.local where id = ${localId}::uuid),
        'rechazar_pedido_online', 'pedido_online', ${pedido.id}, ${localId}::uuid, null,
        ${JSON.stringify({ motivo: entrada.motivo, total_centimos: pedido.totalCentimos })}::text::jsonb,
        null
      )
    `;
    await escribirAlCliente(contexto, pedido, 'no');
    await tocarElServicio(contexto, localId);
    return { rechazado: true };
  },
});

// ═══ La pausa ═════════════════════════════════════════════════════════════════

async function ponerLaPausa(
  contexto: Contexto,
  localId: string,
  hasta: string | null,
): Promise<{ pausadaHasta: string | null }> {
  const cambiadas = (await hayPedidosOnlineEnLaBase(contexto))
    ? await enNombreDelSistema(
        contexto,
        () => contexto.sql<{ local_id: string }[]>`
          update estook.tienda_online set pausada_hasta = ${hasta}::timestamptz
           where local_id = ${localId}::uuid and empezada_en is not null
          returning local_id
        `,
      )
    : [];
  if (cambiadas.length === 0) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Tu tienda online no está empezada: se empieza en Carta › Carta online.',
    });
  }
  await contexto.sql`
    select estook.anotar(
      (select organizacion_id from estook.local where id = ${localId}::uuid),
      ${hasta === null ? 'abrir_la_tienda_online' : 'pausar_la_tienda_online'}, 'local', ${localId},
      ${localId}::uuid, null, ${JSON.stringify({ hasta })}::text::jsonb, null
    )
  `;
  await tocarElServicio(contexto, localId);
  return { pausadaHasta: hasta };
}

export const pausarLaTiendaOnline = comando<
  { pausa: PausaDeUber },
  { pausadaHasta: string | null }
>({
  nombre: 'pausar_la_tienda_online',
  deEstookTpv: true,
  entrada: z.object({ pausa: z.enum(PAUSAS_DE_UBER) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'tambien',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const hasta = hastaCuandoSePausa(
      entrada.pausa,
      contexto.ahora.getTime(),
      await laJornadaSiguiente(contexto, localId),
    );
    return ponerLaPausa(contexto, localId, new Date(hasta).toISOString());
  },
});

export const abrirLaTiendaOnline = comando<Record<string, never>, { pausadaHasta: string | null }>({
  nombre: 'abrir_la_tienda_online',
  deEstookTpv: true,
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'tambien',

  async ejecutar(contexto) {
    return ponerLaPausa(contexto, elLocalDelServicio(contexto), null);
  },
});
