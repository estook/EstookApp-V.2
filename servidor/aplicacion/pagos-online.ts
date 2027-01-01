import { cuandoSeVuelveAMirar } from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import type { EnQueVaInternet, LineaDelPago, LoQueSePaga } from '../infraestructura/tapaya.ts';
import type { Contexto } from './contrato.ts';
import { FalloDeAplicacion } from './contrato.ts';
import { hayPagoOnlineEnLaBase } from './hay-pago-online.ts';
import { loQueFaltaParaVender } from './las-puertas.ts';
import { enNombreDelSistema } from './pago.ts';
import { programar } from './pedidos-online.ts';

/**
 * **El dinero de los pedidos que se pagan online** (0267), con Tapaya.
 *
 *   el cliente paga      →  se retiene en su tarjeta, y entonces el pedido entra en la caja
 *   el local lo acepta   →  se cobra, y nacen el cobro y su ticket
 *   no lo acepta         →  se suelta: ni cobro, ni ticket, ni devolución
 *
 * **Nadie espera a Tapaya** (0214): aceptar manda la comanda a la cocina en el momento, y el dinero se cobra
 * justo después, por detrás. Lo que falle lo repite el reloj, y nunca deja de mirarse.
 *
 * Aquí está lo que piden los comandos; **quien habla con Tapaya y cobra**, en `cobrar-lo-online.ts`.
 *
 * Cada pago avanza **de un paso en un paso, y cada paso en su transacción**: si después de cobrar falla hacer
 * el ticket, lo cobrado queda apuntado y solo se repite el ticket. Qué paso toca lo dice el dominio
 * (`loQueTocaConElPago`), y si de verdad se ha cobrado, Tapaya: nunca la página del cliente.
 */

const MINUTO = 60_000;

// ── Quién puede cobrar por internet ──────────────────────────────────────────────

/**
 * Si este local puede cobrar por internet: con Estook Pay y con el sí de Tapaya. Con el Tapaya de pruebas,
 * solo las cuentas que lo prueban (0161): **a ningún cliente se le ofrece un cobro de mentira**.
 */
export async function seCobraPorInternet(contexto: Contexto, localId: string): Promise<boolean> {
  return (await comoVaElCobroPorInternet(contexto, localId)) === 'activado';
}

/**
 * `sin_plan`: el local no tiene Estook Pay (o el de pruebas no es para él). `sin_alta`: no la ha empezado.
 * `falta_algo`: se está revisando, y le toca al dueño dar algo. `sin_facturacion`: Tapaya le deja, pero no puede
 * hacer el ticket de lo que cobre, y sin ticket no se cobra (0275). Lo demás, su alta en Tapaya.
 */
export type ComoVaElCobroPorInternet =
  'sin_plan' | 'sin_alta' | 'falta_algo' | 'sin_facturacion' | EnQueVaInternet;

export async function comoVaElCobroPorInternet(
  contexto: Contexto,
  localId: string,
): Promise<ComoVaElCobroPorInternet> {
  const tapaya = contexto.cobroConTarjeta ?? null;
  if (tapaya === null || !(await hayPagoOnlineEnLaBase(contexto))) return 'sin_plan';
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        internet: EnQueVaInternet | null;
        falta: boolean | null;
        entorno: string | null;
        cuenta: string;
        plan: string | null;
      }[]
    >`
      select c.internet, c.entorno, q.cuenta, q.plan,
             jsonb_array_length(c.lo_que_falta) > 0 as falta
        from estook.quien_cobra_por_internet(${localId}::uuid) q
        left join estook.cobro_con_tarjeta c on c.local_id = ${localId}::uuid
    `,
  );
  const leToca =
    tapaya.entorno === 'pruebas'
      ? tapaya.pruebanEn.includes(fila?.cuenta ?? '')
      : fila?.plan === 'pay';
  if (!leToca) return 'sin_plan';
  if (fila?.internet == null || fila.entorno !== tapaya.entorno) return 'sin_alta';
  if (fila.internet === 'revisando' && fila.falta === true) return 'falta_algo';
  // **Ni un cobro sin su ticket** (RD 1619/2012; LGT, art. 201 bis). Si la facturación se quita después, se
  // apaga solo: lo pregunta cada vez.
  if (fila.internet === 'activado' && (await loQueFaltaParaVender(contexto, localId)) !== null) {
    return 'sin_facturacion';
  }
  return fila.internet;
}

// ── Lo que queda por hacer al acabar la petición ─────────────────────────────────

const porAtender = new Map<string, Set<string>>();

/** El dinero de este pedido se atiende en cuanto lo de ahora quede guardado. */
export function dejarElPagoPorAtender(correlacionId: string, pedidoId: string): void {
  const suyos = porAtender.get(correlacionId) ?? new Set<string>();
  suyos.add(pedidoId);
  porAtender.set(correlacionId, suyos);
}

/** Los que dejó esta petición. Pregunta y olvida. */
export function losPagosPorAtender(correlacionId: string): readonly string[] {
  const hay = [...(porAtender.get(correlacionId) ?? [])];
  porAtender.delete(correlacionId);
  return hay;
}

/** Lo mismo, si ese pedido se pagó online: lo de pagar en el local no tiene nada que atender. */
export async function atenderSuPago(contexto: Contexto, pedidoId: string): Promise<void> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select pedido_id::text as id from estook.pago_online where pedido_id = ${pedidoId}::uuid
    `,
  );
  if (filas.length > 0) dejarElPagoPorAtender(contexto.correlacionId, pedidoId);
}

/** Y si esa cuenta viene de un pedido pagado online: al anularla en la caja. */
export async function atenderElPagoDeLaCuenta(contexto: Contexto, cuentaId: string): Promise<void> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select g.pedido_id::text as id
        from estook.pago_online g join estook.pedido_online p on p.id = g.pedido_id
       where p.cuenta_id = ${cuentaId}::uuid
    `,
  );
  for (const { id } of filas) dejarElPagoPorAtender(contexto.correlacionId, id);
}

/** Los que se atienden de una vez en cada vuelta del reloj. */
const DE_UNA_VEZ = 20;

/**
 * **Los que se quedaron sueltos**: el servidor se paró después de guardar lo suyo (un pedido aceptado, una
 * devolución) y antes de atender el dinero, así que nadie dejó apuntado volver. El reloj los recoge: nunca se
 * queda el dinero de alguien reservado, ni una comida sin cobrar, porque se cortara una petición.
 */
export async function atenderLosSueltos(contexto: Contexto): Promise<void> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select g.pedido_id::text as id
        from estook.pago_online g join estook.pedido_online p on p.id = g.pedido_id
       where (g.estado = 'abierto'
              or (g.estado = 'retenido' and p.estado <> 'nuevo')
              or (g.estado = 'cobrado' and g.cobro_id is null
                  and not exists (select 1 from estook.devolucion_online d
                                   where d.pedido_id = g.pedido_id and d.documento_id is null))
              or exists (select 1 from estook.devolucion_online d
                          where d.pedido_id = g.pedido_id and d.estado = 'pendiente'))
         and not exists (select 1 from estook.al_movil_programado a
                          where a.tipo = 'pedido_online.pago' and a.hecho_en is null
                            and a.clave like g.pedido_id::text || ':%')
       order by g.actualizado_en
       limit ${DE_UNA_VEZ}
    `,
  );
  for (const { id } of filas) dejarElPagoPorAtender(contexto.correlacionId, id);
}

// ── Abrir la página de pago ──────────────────────────────────────────────────────

export interface LaPaginaDePago {
  readonly sesion: string;
  readonly enlace: string;
  readonly entorno: string;
}

/**
 * Abre su página de pago. **Antes de meter el pedido**, para no tener el local esperando a Tapaya: si después
 * no entrara, nadie tiene el enlace. Repetirla con el mismo pedido da la misma página.
 */
export async function abrirElPago(
  contexto: Contexto,
  que: LoQueSePaga & { readonly lineas: readonly LineaDelPago[] },
): Promise<LaPaginaDePago> {
  const tapaya = contexto.cobroConTarjeta ?? null;
  if (tapaya === null) throw noSeHaPodidoAbrir();
  try {
    return { ...(await tapaya.porInternet.abrir(que)), entorno: tapaya.entorno };
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'no se ha podido abrir la página de pago de un pedido online',
      correlacionId: contexto.correlacionId,
    });
    throw noSeHaPodidoAbrir();
  }
}

/** Lo apunta con el pedido recién metido, y desde ahora se mira hasta que quede cobrado o soltado. */
export async function apuntarElPago(
  contexto: Contexto,
  que: { readonly pedidoId: string; readonly localId: string; readonly importeCentimos: number },
  pagina: LaPaginaDePago,
): Promise<void> {
  await contexto.sql`
    insert into estook.pago_online (pedido_id, local_id, importe, entorno, sesion, enlace, creado_en)
    values (${que.pedidoId}::uuid, ${que.localId}::uuid, ${que.importeCentimos}, ${pagina.entorno},
            ${pagina.sesion}, ${pagina.enlace}, ${contexto.ahora.toISOString()}::timestamptz)
  `;
  await volverAMirar(contexto, que.localId, que.pedidoId, 0);
}

/** El enlace de un pedido que sigue sin pagar. Nulo si ya no hay nada que pagar. */
export async function elEnlaceParaPagar(
  contexto: Contexto,
  pedidoId: string,
): Promise<string | null> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return null;
  const [fila] = await contexto.sql<{ enlace: string }[]>`
    select g.enlace from estook.pago_online g join estook.pedido_online p on p.id = g.pedido_id
     where g.pedido_id = ${pedidoId}::uuid and g.estado = 'abierto' and p.estado = 'sin_pagar'
  `;
  return fila?.enlace ?? null;
}

/** Al cliente se le dice en su idioma, y puede volver a darle o pagar al recogerlo. */
function noSeHaPodidoAbrir(): FalloDeAplicacion {
  return new FalloDeAplicacion('faltan_datos', {
    que: 'pago',
    porque: 'La página de pago no se ha podido abrir.',
  });
}

export async function volverAMirar(
  contexto: Contexto,
  localId: string,
  pedidoId: string,
  intentos: number,
): Promise<void> {
  await programar(
    contexto,
    localId,
    'pedido_online.pago',
    `${pedidoId}:${String(intentos)}`,
    new Date(contexto.ahora.getTime() + cuandoSeVuelveAMirar(intentos) * MINUTO),
  );
}

/**
 * **Lo que se devuelve de lo pagado en la web, a su tarjeta** (0267): al hacer la rectificativa, o al anular el
 * ticket (sin importe: todo lo que quede). Dice cuánto. Si la venta junta tickets pagados de otra forma (una
 * factura de varios), no se adivina cuál es: cero, y se devuelve como siempre.
 */
export async function devolverASuTarjeta(
  contexto: Contexto,
  que: {
    readonly documentoId: string;
    /** Los tickets y facturas de esa venta. */
    readonly ventas: readonly string[];
    readonly importe: number | null;
  },
): Promise<number> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return 0;
  return enNombreDelSistema(contexto, async () => {
    const pagos = await contexto.sql<
      { pedido_id: string | null; local_id: string; importe: number; ya: number }[]
    >`
      select g.pedido_id::text as pedido_id, c.local_id::text as local_id,
             coalesce(g.importe, 0) as importe,
             coalesce((select sum(d.importe) from estook.devolucion_online d
                        where d.pedido_id = g.pedido_id and d.estado <> 'fallida'), 0)::integer as ya
        from estook.cobro c left join estook.pago_online g on g.cobro_id = c.id
       where c.documento_id = any (${que.ventas as string[]}::uuid[])
       order by c.cobrado_en, c.id
    `;
    if (pagos.length === 0 || pagos.some((p) => p.pedido_id === null)) return 0;
    let falta = que.importe ?? Number.POSITIVE_INFINITY;
    let devuelto = 0;
    for (const p of pagos) {
      // Nunca más de lo que pagó: lo ya devuelto cuenta.
      const importe = Math.min(falta, p.importe - p.ya);
      if (importe <= 0 || p.pedido_id === null) continue;
      const [hecha] = await contexto.sql<{ id: string }[]>`
        insert into estook.devolucion_online (pedido_id, local_id, documento_id, importe, pedida_en)
        values (${p.pedido_id}::uuid, ${p.local_id}::uuid, ${que.documentoId}::uuid, ${importe},
                ${contexto.ahora.toISOString()}::timestamptz)
        on conflict (documento_id, pedido_id) do nothing
        returning id::text as id
      `;
      if (hecha === undefined) continue;
      dejarElPagoPorAtender(contexto.correlacionId, p.pedido_id);
      falta -= importe;
      devuelto += importe;
    }
    return devuelto;
  });
}

/** De un aviso de Tapaya, el pedido del que habla: solo si es de un pago nuestro. */
export async function elPedidoDelAviso(
  contexto: Contexto,
  pistas: { readonly pedido: string | null; readonly pago: string | null },
): Promise<string | null> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return null;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select pedido_id::text as id from estook.pago_online
       where pedido_id::text = ${pistas.pedido} or tapaya_pago = ${pistas.pago}
       limit 1
    `,
  );
  return fila?.id ?? null;
}
