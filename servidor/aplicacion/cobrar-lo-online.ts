import {
  centimos,
  conSimbolo,
  MINUTOS_PARA_ACEPTAR_ONLINE,
  MINUTOS_PARA_AVISAR_DEL_PEDIDO,
  MINUTOS_PARA_PAGAR_ONLINE,
  loQueTocaConElPago,
  type ElPedidoParaElPago,
  type EstadoDelPagoOnline,
} from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { TapayaSinPreparar, type Tapaya } from '../infraestructura/tapaya.ts';
import { tocarElServicio } from './al-segundo.ts';
import { avisar, losQueLoQuieren, quienesPuedenRecibir } from './avisos.ts';
import { hacerElCobro } from './comandos/caja.ts';
import type { Contexto } from './contrato.ts';
import { hayPagoOnlineEnLaBase } from './hay-pago-online.ts';
import { comoSiFuera } from './lo-que-avisa-el-reloj.ts';
import { enNombreDelSistema } from './pago.ts';
import { volverAMirar } from './pagos-online.ts';
import { escribirAlCliente, programar } from './pedidos-online.ts';

/**
 * **Cobrar, soltar y devolver lo de los pedidos online** (0267): lo único que habla con Tapaya de un pago ya
 * abierto. Las reglas, en `pagos-online.ts` y en el dominio.
 */

const MINUTO = 60_000;
/** Pasada la media hora de su página, un poco más: el que pagó en el último segundo. */
const MARGEN_PARA_PAGAR = 3;

// ── Un paso ──────────────────────────────────────────────────────────────────────

/** Cómo sigue: hay otro paso que dar ya, hay que volver a mirar luego, o no queda nada por hacer. */
export type ComoSigue = 'otro_paso' | 'luego' | 'nada';

interface FilaDelPago {
  local_id: string;
  organizacion_id: string;
  estado: EstadoDelPagoOnline;
  importe: number;
  entorno: string;
  sesion: string;
  tapaya_pago: string | null;
  creado_en: string;
  vence_en: string | null;
  cobro_id: string | null;
  pedido: ElPedidoParaElPago;
  correo: string | null;
  cuenta_id: string | null;
  aceptado_por: string | null;
  devuelto_sin_ticket: boolean;
}

async function elPagoBloqueado(contexto: Contexto, pedidoId: string): Promise<FilaDelPago | null> {
  // El pedido primero, como quien lo acepta o lo rechaza: así van siempre de uno en uno.
  await contexto.sql`select 1 from estook.pedido_online where id = ${pedidoId}::uuid for update`;
  await contexto.sql`select 1 from estook.pago_online where pedido_id = ${pedidoId}::uuid for update`;
  const [fila] = await contexto.sql<FilaDelPago[]>`
    select g.local_id::text as local_id, l.organizacion_id::text as organizacion_id, g.estado, g.importe,
           g.entorno, g.sesion, g.tapaya_pago, g.cobro_id::text as cobro_id,
           to_char(g.creado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as creado_en,
           to_char(g.vence_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as vence_en,
           p.estado as pedido, p.correo, p.cuenta_id::text as cuenta_id,
           p.aceptado_por::text as aceptado_por,
           exists (select 1 from estook.devolucion_online d
                    where d.pedido_id = g.pedido_id and d.documento_id is null) as devuelto_sin_ticket
      from estook.pago_online g
      join estook.pedido_online p on p.id = g.pedido_id
      join estook.local l on l.id = g.local_id
     where g.pedido_id = ${pedidoId}::uuid
  `;
  return fila ?? null;
}

/**
 * **El paso que toca con el dinero de un pedido.** Lo llaman el aviso de Tapaya, la página del cliente, la
 * caja y el reloj, y a todos les da igual quién llegue antes: el pedido se bloquea y se mira cómo está.
 */
export async function darUnPasoConElPago(contexto: Contexto, pedidoId: string): Promise<ComoSigue> {
  const tapaya = contexto.cobroConTarjeta ?? null;
  if (tapaya === null || !(await hayPagoOnlineEnLaBase(contexto))) return 'nada';
  return enNombreDelSistema(contexto, async () => {
    const p = await elPagoBloqueado(contexto, pedidoId);
    // Uno hecho con el Tapaya de pruebas no se mira en el real, ni al revés.
    if (p === null || p.entorno !== tapaya.entorno) return 'nada';
    let cuentaAnulada = false;
    if (p.cuenta_id !== null) {
      const [cuenta] = await contexto.sql<{ anulada: boolean }[]>`
        select anulada_en is not null as anulada from estook.cuenta
         where id = ${p.cuenta_id}::uuid for update
      `;
      cuentaAnulada = cuenta?.anulada === true;
    }
    const toca = loQueTocaConElPago({
      pago: p.estado,
      pedido: p.pedido,
      cuentaAnulada,
      enLaCaja: p.cobro_id !== null || p.devuelto_sin_ticket,
    });
    switch (toca) {
      case 'nada':
        return devolverLoQueToque(contexto, tapaya, pedidoId, p);
      case 'mirar':
        return mirarSiHaPagado(contexto, tapaya, pedidoId, p);
      case 'cobrar':
        return cobrarLoRetenido(contexto, tapaya, pedidoId, p);
      case 'soltar':
        return soltarLoRetenido(contexto, tapaya, pedidoId, p);
      case 'apuntar':
        await apuntarloEnLaCaja(contexto, pedidoId, p);
        return 'otro_paso';
      case 'devolver':
        await contexto.sql`
          insert into estook.devolucion_online (pedido_id, local_id, importe, pedida_en)
          values (${pedidoId}::uuid, ${p.local_id}::uuid, ${p.importe},
                  ${contexto.ahora.toISOString()}::timestamptz)
          on conflict do nothing
        `;
        return 'otro_paso';
    }
  });
}

/** El pago que dice Tapaya tiene que ser el de este pedido, por lo que costaba y en euros. */
function esElSuyo(
  pago: { readonly pedidoId: string; readonly importe: number; readonly moneda: string },
  pedidoId: string,
  p: FilaDelPago,
): void {
  if (pago.pedidoId === pedidoId && pago.importe === p.importe && pago.moneda === 'EUR') return;
  throw new Error('El pago que dice Tapaya no es el de este pedido: no se da por bueno.');
}

async function mirarSiHaPagado(
  contexto: Contexto,
  tapaya: Tapaya,
  pedidoId: string,
  p: FilaDelPago,
): Promise<ComoSigue> {
  const pago = await tapaya.porInternet.elPago(p.local_id, pedidoId);
  if (pago !== null && (pago.estado === 'authorized' || pago.estado === 'successful')) {
    esElSuyo(pago, pedidoId, p);
    await retenido(contexto, pedidoId, pago);
    // **Ahora sí entra en la caja**: los diez minutos para aceptarlo empiezan al pagar, no al pedir.
    const ahora = contexto.ahora;
    const caduca = new Date(ahora.getTime() + MINUTOS_PARA_ACEPTAR_ONLINE * MINUTO);
    await contexto.sql`
      update estook.pedido_online
         set estado = 'nuevo', llego_en = ${ahora.toISOString()}::timestamptz,
             caduca_en = ${caduca.toISOString()}::timestamptz
       where id = ${pedidoId}::uuid
    `;
    await programar(
      contexto,
      p.local_id,
      'pedido_online.espera',
      pedidoId,
      new Date(ahora.getTime() + MINUTOS_PARA_AVISAR_DEL_PEDIDO * MINUTO),
    );
    await programar(contexto, p.local_id, 'pedido_online.caduca', pedidoId, caduca);
    await escribirAlCliente(
      contexto,
      { id: pedidoId, localId: p.local_id, correo: p.correo },
      'nuevo',
    );
    await tocarElServicio(contexto, p.local_id);
    return 'nada';
  }
  const seAcaba =
    Date.parse(p.creado_en) + (MINUTOS_PARA_PAGAR_ONLINE + MARGEN_PARA_PAGAR) * MINUTO;
  if (contexto.ahora.getTime() < seAcaba) return 'luego';
  // No ha pagado. Se cierra su página antes de darlo por perdido, por si está pagando en este momento.
  if (!(await tapaya.porInternet.cerrar(p.local_id, p.sesion))) return 'luego';
  await contexto.sql`
    update estook.pedido_online set estado = 'no_pagado' where id = ${pedidoId}::uuid
  `;
  // El paso siguiente mira otra vez: si pagó justo antes de cerrarla, se suelta.
  return 'otro_paso';
}

async function retenido(
  contexto: Contexto,
  pedidoId: string,
  pago: { readonly id: string; readonly venceEn: string | null },
): Promise<void> {
  await contexto.sql`
    update estook.pago_online
       set estado = 'retenido', tapaya_pago = ${pago.id},
           retenido_en = ${contexto.ahora.toISOString()}::timestamptz, vence_en = ${pago.venceEn}::timestamptz
     where pedido_id = ${pedidoId}::uuid
  `;
}

async function cobrarLoRetenido(
  contexto: Contexto,
  tapaya: Tapaya,
  pedidoId: string,
  p: FilaDelPago,
): Promise<ComoSigue> {
  // Diga lo que diga al pedirle que cobre, lo que ha pasado lo dice el pago.
  const queja = await tapaya.porInternet
    .cobrar(p.local_id, p.tapaya_pago ?? '', p.importe, `cobrar-${pedidoId}`)
    .then(() => null)
    .catch((fallo: unknown) => {
      if (fallo instanceof TapayaSinPreparar) return fallo;
      throw fallo;
    });
  const pago = await tapaya.porInternet.elPago(p.local_id, pedidoId);
  if (pago !== null && pago.estado === 'successful') {
    esElSuyo(pago, pedidoId, p);
    if (pago.cobrado !== p.importe) {
      throw new Error('Tapaya ha cobrado otro importe: no se da por bueno.');
    }
    await contexto.sql`
      update estook.pago_online
         set estado = 'cobrado', cobrado_en = ${contexto.ahora.toISOString()}::timestamptz
       where pedido_id = ${pedidoId}::uuid
    `;
    return 'otro_paso';
  }
  const vencido = p.vence_en !== null && Date.parse(p.vence_en) <= contexto.ahora.getTime();
  if (pago === null || ['declined', 'cancelled'].includes(pago.estado) || vencido) {
    // Su banco no lo ha dado. La comida ya está en marcha: la caja lo ve como «Falta cobrar» y lo cobra
    // al recogerlo o en la puerta, como cualquier otro.
    await soltado(contexto, pedidoId, 'su banco no ha dejado cobrar lo retenido');
    await tocarElServicio(contexto, p.local_id);
    return 'nada';
  }
  if (queja !== null) throw queja;
  return 'luego';
}

async function soltarLoRetenido(
  contexto: Contexto,
  tapaya: Tapaya,
  pedidoId: string,
  p: FilaDelPago,
): Promise<ComoSigue> {
  // Con lo retenido ya hecho, Tapaya da su página por completada y no la deja cerrar: **hay que mirar el pago
  // igual**. Antes se esperaba a poder cerrarla, que no pasaba nunca, y el dinero se quedaba retenido.
  const cerrada = p.estado !== 'abierto' || (await tapaya.porInternet.cerrar(p.local_id, p.sesion));
  let pago = await tapaya.porInternet.elPago(p.local_id, pedidoId);
  if (pago?.estado === 'authorized') {
    await tapaya.porInternet.soltar(p.local_id, pago.id, `soltar-${pedidoId}`);
    pago = await tapaya.porInternet.elPago(p.local_id, pedidoId);
  }
  // Ya se había cobrado: no se suelta, se devuelve entero (el paso siguiente).
  if (pago?.estado === 'successful') {
    await contexto.sql`
      update estook.pago_online
         set estado = 'cobrado', tapaya_pago = ${pago.id},
             cobrado_en = ${contexto.ahora.toISOString()}::timestamptz
       where pedido_id = ${pedidoId}::uuid
    `;
    return 'otro_paso';
  }
  // Soltado, su página ya no vale para pagar otra vez. Sin cerrar y sin pago retenido, puede estar pagando
  // en este momento (en la pantalla de su banco): se vuelve a mirar.
  if (pago?.estado !== 'cancelled' && !cerrada) return 'luego';
  if (pago !== null && !['cancelled', 'declined', 'ready'].includes(pago.estado)) return 'luego';
  await soltado(contexto, pedidoId, null);
  return 'nada';
}

async function soltado(contexto: Contexto, pedidoId: string, porque: string | null): Promise<void> {
  await contexto.sql`
    update estook.pago_online
       set estado = 'soltado', soltado_en = ${contexto.ahora.toISOString()}::timestamptz,
           ultimo_fallo = ${porque}
     where pedido_id = ${pedidoId}::uuid
  `;
}

/**
 * **El cobro y su ticket**, a nombre de quien aceptó el pedido. Es el cobro de siempre (el ticket, el almacén
 * y el cierre), con la marca de que ese dinero no está en el datáfono.
 */
async function apuntarloEnLaCaja(
  contexto: Contexto,
  pedidoId: string,
  p: FilaDelPago,
): Promise<void> {
  const cuentaId = p.cuenta_id;
  const persona = p.aceptado_por;
  if (cuentaId === null || persona === null) {
    throw new Error(
      'Un pedido aceptado y pagado se ha quedado sin su cuenta o sin quien lo aceptó.',
    );
  }
  const cobroId = crypto.randomUUID();
  const cobrar = (suyo: Contexto) =>
    enNombreDelSistema(suyo, () =>
      hacerElCobro(
        suyo,
        {
          cobro_id: cobroId,
          cuenta_id: cuentaId,
          que: 'toda',
          importe: p.importe,
          pagos: [{ forma: 'tarjeta', importe: p.importe }],
        },
        { cobradoPor: persona, enLaWeb: true },
      ),
    );
  // Justo al aceptarlo, con su sesión: el ticket sale por la impresora de su caja. Si lo hace el reloj, a su
  // nombre y sin aparato: va a la caja abierta del local, y el ticket se reimprime desde Tickets.
  if (contexto.personaId === persona && contexto.sesion?.localId === p.local_id) {
    await cobrar(contexto);
  } else {
    await comoSiFuera(
      contexto,
      { personaId: persona, organizacionId: p.organizacion_id, localId: p.local_id },
      cobrar,
    );
  }
  await contexto.sql`
    update estook.pago_online set cobro_id = ${cobroId}::uuid where pedido_id = ${pedidoId}::uuid
  `;
}

// ── Devolver ─────────────────────────────────────────────────────────────────────

interface FilaDeDevolucion {
  id: string;
  importe: number;
  tapaya_devolucion: string | null;
}

/** Las devoluciones pendientes de un pedido, una a una: se piden una vez, y se mira cómo quedan. */
async function devolverLoQueToque(
  contexto: Contexto,
  tapaya: Tapaya,
  pedidoId: string,
  p: FilaDelPago,
): Promise<ComoSigue> {
  if (p.estado !== 'cobrado' || p.tapaya_pago === null) return 'nada';
  const [d] = await contexto.sql<FilaDeDevolucion[]>`
    select id::text as id, importe, tapaya_devolucion from estook.devolucion_online
     where pedido_id = ${pedidoId}::uuid and estado = 'pendiente'
     order by tapaya_devolucion nulls first, pedida_en, id
     limit 1 for update
  `;
  if (d === undefined) return 'nada';
  const de = tapaya.porInternet;
  const queda =
    d.tapaya_devolucion === null
      ? await de.devolver(p.local_id, p.tapaya_pago, d.importe, `devolver-${d.id}`)
      : {
          id: d.tapaya_devolucion,
          como: await de.laDevolucion(p.local_id, p.tapaya_pago, d.tapaya_devolucion),
        };
  await contexto.sql`
    update estook.devolucion_online
       set tapaya_devolucion = ${queda.id}, estado = ${queda.como}, intentos = intentos + 1,
           hecha_en = ${queda.como === 'hecha' ? contexto.ahora.toISOString() : null}::timestamptz
     where id = ${d.id}::uuid
  `;
  if (queda.como === 'pendiente') return d.tapaya_devolucion === null ? 'otro_paso' : 'luego';
  if (queda.como === 'fallida') {
    await apuntarUnFallo(new Error('Tapaya no ha podido devolver un pago'), {
      mensaje: 'una devolución de un pedido online no ha salido: hay que mirarla',
      correlacionId: contexto.correlacionId,
    });
    await avisarDeQueNoHaSalido(contexto, p, d);
  }
  await tocarElServicio(contexto, p.local_id);
  return 'otro_paso';
}

/**
 * **Una devolución que no sale se le dice al local** (1-ene): el documento ya dice que se devolvió, y sin esto
 * solo lo sabía soporte. A la dirección y al gerente que lleva la caja (los del descuadre), que son quienes
 * tratan con el cliente, **también si la ha hecho uno de ellos**: que no haya salido no lo sabe. Nunca rompe.
 */
async function avisarDeQueNoHaSalido(
  contexto: Contexto,
  p: FilaDelPago,
  d: FilaDeDevolucion,
): Promise<void> {
  try {
    await avisar(
      { ...contexto, personaId: null },
      {
        tipo: 'tarjeta.alta',
        organizacionId: p.organizacion_id,
        localId: p.local_id,
        clave: `devolucion:${d.id}`,
        texto: () => ({
          titulo: `No ha salido una devolución de ${conSimbolo(centimos(d.importe))}`,
          detalle:
            'Es de un pedido online, y el dinero no ha vuelto a la tarjeta del cliente. Escríbenos a info@estook.com y lo arreglamos contigo.',
        }),
        ir: '/negocio/ventas/tickets-y-facturas',
        quien: null,
      },
      await losQueLoQuieren(
        contexto,
        'tarjeta.alta',
        await quienesPuedenRecibir(contexto, p.local_id, 'caja.descuadre'),
      ),
    );
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'no se ha podido avisar de una devolución que no ha salido',
      correlacionId: contexto.correlacionId,
    });
  }
}

// ── Darle todos los pasos ────────────────────────────────────────────────────────

/** Los que hay como mucho seguidos: retenido, cobrado, apuntado, y sus devoluciones. */
const PASOS_SEGUIDOS = 8;

type EnUnaTransaccion = <T>(hacer: (contexto: Contexto) => Promise<T>) => Promise<T>;

/**
 * **Lleva el dinero de un pedido hasta donde se puede ahora**, cada paso en su transacción. Nunca lanza: lo
 * que falla se apunta y lo repite el reloj.
 */
export async function atenderElPago(
  enTransaccion: EnUnaTransaccion,
  pedidoId: string,
  correlacionId: string,
): Promise<void> {
  let porque: string | null = null;
  try {
    for (let paso = 0; paso < PASOS_SEGUIDOS; paso += 1) {
      const sigue = await enTransaccion((contexto) => darUnPasoConElPago(contexto, pedidoId));
      if (sigue === 'nada') return;
      if (sigue === 'luego') break;
    }
  } catch (fallo) {
    porque = fallo instanceof Error ? fallo.message : String(fallo);
    await apuntarUnFallo(fallo, {
      mensaje: 'el pago de un pedido online se ha quedado a medias: lo vuelve a intentar el reloj',
      correlacionId,
    });
  }
  try {
    await enTransaccion((contexto) =>
      enNombreDelSistema(contexto, async () => {
        // Con uno ya apuntado no hace falta otro: la página del cliente pregunta cada pocos segundos.
        const [fila] = await contexto.sql<{ local_id: string; intentos: number }[]>`
          update estook.pago_online g
             set intentos = intentos + 1,
                 ultimo_fallo = coalesce(${porque === null ? null : porque.slice(0, 400)}, ultimo_fallo)
           where pedido_id = ${pedidoId}::uuid
             and not exists (select 1 from estook.al_movil_programado a
                              where a.tipo = 'pedido_online.pago' and a.hecho_en is null
                                and a.clave like ${pedidoId} || ':%')
          returning local_id::text as local_id, intentos
        `;
        if (fila !== undefined) {
          await volverAMirar(contexto, fila.local_id, pedidoId, fila.intentos);
        }
      }),
    );
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'el siguiente repaso de un pago online no se ha podido apuntar',
      correlacionId,
    });
  }
}
