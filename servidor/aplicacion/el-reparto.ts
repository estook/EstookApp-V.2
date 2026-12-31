import { elNumeroEntero, type LaParteDelReparto, type MotivoDeNoEntregar } from '@estook/dominio';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';
import { siSeEstaCobrandoEnLaWeb } from './hay-pago-online.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Quién lo lleva y su dinero** (el reparto del local, entrega 2; decisiones 0253 y 0255): lo que leen los
 * demás del reparto. Quién lleva cada pedido, qué ticket va en su bolsa y qué tiene que traer cada uno.
 *
 * Lo que se escribe, en `comandos/reparto.ts`.
 */

/** Si la 0212 ya está puesta: la API puede desplegarse antes que la migración (lección 225). */
export async function hayReparto(contexto: Contexto): Promise<boolean> {
  const [esta] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.pedido_en_reparto') is not null as si
  `;
  return esta?.si === true;
}

// ── El ticket de la bolsa ─────────────────────────────────────────────────────────

export interface ElTicketDeLaBolsa {
  readonly id: string;
  readonly numero: string;
  readonly total: number;
}

/**
 * **El ticket que ya salió con el pedido y sigue sin cobrar**, o nulo. El cobro se une a él: nunca nace otro.
 * Como sistema: quien cobra puede no tener permiso para hojear los tickets, y aquí solo se mira el de esta
 * cuenta de este local.
 */
export async function elTicketDeLaBolsa(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<ElTicketDeLaBolsa | null> {
  if (!(await hayReparto(contexto))) return null;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; serie: string; numero: number; total: number }[]>`
      select d.id::text as id, d.serie, d.numero, d.total
        from facturacion.ticket_del_reparto t
        join facturacion.documento d on d.id = t.documento_id
       where t.cuenta_id = ${cuentaId}::uuid and d.local_id = ${localId}::uuid
         and not exists (select 1 from estook.cobro c where c.documento_id = d.id)
    `,
  );
  return fila === undefined
    ? null
    : { id: fila.id, numero: elNumeroEntero(fila.serie, fila.numero), total: fila.total };
}

/**
 * **Lo que ya salió no se cambia** (0253, apartado 4): su ticket está hecho y va en la bolsa. Un plato más es
 * un pedido nuevo.
 */
export async function siYaSalioNoSeToca(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<void> {
  if ((await elTicketDeLaBolsa(contexto, localId, cuentaId)) === null) return;
  throw new FalloDeAplicacion('faltan_datos', {
    porque:
      'Este pedido ya ha salido con su ticket y no se puede cambiar. Si quieren algo más, hazlo como un pedido nuevo.',
  });
}

/** Ni lo que ya salió, ni lo que se está cobrando en la web en este momento (0267). */
export async function siNoSePuedeTocar(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<void> {
  await siYaSalioNoSeToca(contexto, localId, cuentaId);
  await siSeEstaCobrandoEnLaWeb(contexto, cuentaId);
}

/** Si ese ticket es el de la bolsa de un pedido que sigue abierto y sin cobrar. */
export async function esDeUnPedidoSinCobrar(
  contexto: Contexto,
  documentoId: string,
): Promise<boolean> {
  if (!(await hayReparto(contexto))) return false;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ si: boolean }[]>`
      select exists (
        select 1 from facturacion.ticket_del_reparto t
          join estook.cuenta c on c.id = t.cuenta_id
         where t.documento_id = ${documentoId}::uuid
           and c.anulada_en is null and c.liberada_en is null
           and not exists (select 1 from estook.cobro o where o.documento_id = t.documento_id)
      ) as si
    `,
  );
  return fila?.si === true;
}

/**
 * Lo que cuesta, para quien lo lleva: arriba del ticket de la bolsa. Nulo si el documento no es de un reparto,
 * **o si ya está cobrado**: una copia de después no dice «a cobrar», ni lleva la calle ni el teléfono.
 */
export async function laParteDelRepartoDe(
  contexto: Contexto,
  documentoId: string,
): Promise<LaParteDelReparto | null> {
  if (!(await hayReparto(contexto))) return null;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        numero: number | null;
        nombre: string | null;
        telefono: string | null;
        direccion: string | null;
        piso: string | null;
        nota: string | null;
        forma: 'efectivo' | 'tarjeta' | 'bizum' | null;
        paga_con: number | null;
        total: number;
      }[]
    >`
      select c.numero_de_llevar as numero, c.nombre, e.telefono, e.direccion, e.piso, e.nota,
             e.forma_prevista as forma, e.paga_con, d.total
        from facturacion.ticket_del_reparto t
        join facturacion.documento d on d.id = t.documento_id
        join estook.cuenta c on c.id = t.cuenta_id
        left join estook.entrega_de_la_cuenta e on e.cuenta_id = c.id
       where t.documento_id = ${documentoId}::uuid
         and not exists (select 1 from estook.cobro o where o.documento_id = t.documento_id)
    `,
  );
  if (fila === undefined) return null;
  return {
    numero: fila.numero,
    direccion: fila.direccion,
    piso: fila.piso,
    nota: fila.nota,
    nombre: fila.nombre,
    telefono: fila.telefono,
    importeCentimos: fila.total,
    forma:
      fila.forma === null
        ? null
        : { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' }[fila.forma],
    pagaConCentimos: fila.paga_con,
  };
}

// ── Quién lleva cada uno ──────────────────────────────────────────────────────────

/**
 * De esos efectivos pendientes, **los que trae quien reparte**. No son «efectivo por cobrar» que un camarero
 * haya dejado en la caja: el dinero aún viene de camino, y se recibe todo junto («Trae 51,00 €»).
 */
export async function losQueTraeElReparto(
  contexto: Contexto,
  pendientes: readonly string[],
): Promise<ReadonlySet<string>> {
  if (pendientes.length === 0 || !(await hayReparto(contexto))) return new Set();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select pendiente_id::text as id from estook.pedido_en_reparto
       where pendiente_id = any (${comoLista(pendientes)}::text::uuid[]) and cobro_id is null
    `,
  );
  return new Set(filas.map((f) => f.id));
}

/** Por dónde va un pedido que se lleva alguien del local. */
export interface PedidoEnReparto {
  readonly personaId: string;
  readonly nombre: string;
  readonly salioEn: string;
  /** Lo que se cobra en la puerta. Cero si ya estaba pagado. */
  readonly importeCentimos: number;
  readonly entregadoEn: string | null;
  readonly forma: 'efectivo' | 'tarjeta' | 'bizum' | null;
  /** Cobrado en efectivo y todavía en el bolsillo de quien lo llevó. */
  readonly porTraer: boolean;
  /** Vuelve sin entregar, y la caja aún no ha dicho qué hacer con él. */
  readonly noEntregado: { readonly en: string; readonly motivo: MotivoDeNoEntregar } | null;
}

const EN_ISO = 'YYYY-MM-DD"T"HH24:MI:SS"Z"';

/** El nombre de pila, como en la sala. */
function dePila(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

/** Lo último de cada pedido: en la calle, entregado, o de vuelta sin entregar. Lo demás no sale. */
export async function elRepartoDe(
  contexto: Contexto,
  cuentas: readonly string[],
): Promise<ReadonlyMap<string, PedidoEnReparto>> {
  const deCada = new Map<string, PedidoEnReparto>();
  if (cuentas.length === 0 || !(await hayReparto(contexto))) return deCada;
  const filas = await contexto.sql<
    {
      cuenta_id: string;
      persona_id: string;
      nombre: string;
      salio_en: string;
      importe: number;
      entregado_en: string | null;
      forma: PedidoEnReparto['forma'];
      por_traer: boolean;
      no_entregado_en: string | null;
      motivo: MotivoDeNoEntregar | null;
    }[]
  >`
    select distinct on (r.cuenta_id)
           r.cuenta_id::text as cuenta_id, r.persona_id::text as persona_id, p.nombre, r.importe, r.forma,
           to_char(r.salio_en at time zone 'UTC', ${EN_ISO}) as salio_en,
           to_char(r.entregado_en at time zone 'UTC', ${EN_ISO}) as entregado_en,
           to_char(r.no_entregado_en at time zone 'UTC', ${EN_ISO}) as no_entregado_en,
           r.motivo, r.pendiente_id is not null and r.cobro_id is null as por_traer
      from estook.pedido_en_reparto r
      join estook.persona p on p.id = r.persona_id
     where r.cuenta_id = any (${comoLista(cuentas)}::text::uuid[])
       and r.dejado_en is null and r.resuelto_en is null
     order by r.cuenta_id, r.salio_en desc
  `;
  for (const f of filas) {
    deCada.set(f.cuenta_id, {
      personaId: f.persona_id,
      nombre: dePila(f.nombre),
      salioEn: f.salio_en,
      importeCentimos: f.importe,
      entregadoEn: f.entregado_en,
      forma: f.forma,
      porTraer: f.por_traer,
      noEntregado:
        f.no_entregado_en === null || f.motivo === null
          ? null
          : { en: f.no_entregado_en, motivo: f.motivo },
    });
  }
  return deCada;
}

// ── Lo que lleva cada persona ─────────────────────────────────────────────────────

export interface LoQueLlevaUnaPersona {
  readonly salidaId: string;
  readonly personaId: string;
  readonly nombre: string;
  /** Cuántos pedidos tiene en la calle. */
  readonly enLaCalle: number;
  /** El cambio con el que salió, en céntimos. */
  readonly cambio: number;
  /** De ese cambio, lo que la caja aún no le ha dado: «Dale 20,00 € de cambio». */
  readonly porDar: number;
  /** Lo que ha cobrado en efectivo y todavía lleva encima. */
  readonly cobrado: readonly {
    readonly cuentaId: string;
    readonly numero: number | null;
    readonly nombre: string | null;
    readonly importeCentimos: number;
  }[];
  /** Lo que tiene que entregar: el cambio más lo cobrado en efectivo. */
  readonly tieneQueEntregar: number;
}

/**
 * **Quien tiene pedidos en la calle o dinero de la caja** (0253). Quien no lleva nada no sale: no hace falta
 * en la cabecera de nadie.
 */
export async function laGenteDelReparto(
  contexto: Contexto,
  localId: string,
  de: { readonly personaId?: string; readonly salidaId?: string } = {},
): Promise<readonly LoQueLlevaUnaPersona[]> {
  if (!(await hayReparto(contexto))) return [];
  const [salidas, cobrado] = await Promise.all([
    contexto.sql<
      {
        id: string;
        persona_id: string;
        nombre: string;
        en_la_calle: number;
        cambio: number;
        por_dar: number;
      }[]
    >`
      select s.id::text as id, s.persona_id::text as persona_id, p.nombre,
             (select count(*)::integer from estook.pedido_en_reparto r
               where r.salida_id = s.id and r.entregado_en is null and r.no_entregado_en is null
                 and r.dejado_en is null) as en_la_calle,
             coalesce((select sum(c.importe)::integer from estook.cambio_del_reparto c
                        where c.salida_id = s.id), 0) as cambio,
             coalesce((select sum(c.importe)::integer from estook.cambio_del_reparto c
                        where c.salida_id = s.id and c.dado_en is null), 0) as por_dar
        from estook.salida_de_reparto s
        join estook.persona p on p.id = s.persona_id
       where s.local_id = ${localId}::uuid and s.acabo_en is null
         and (${de.personaId ?? null}::uuid is null or s.persona_id = ${de.personaId ?? null}::uuid)
         and (${de.salidaId ?? null}::uuid is null or s.id = ${de.salidaId ?? null}::uuid)
       order by s.empezo_en, s.id
    `,
    contexto.sql<
      {
        salida_id: string;
        cuenta_id: string;
        numero: number | null;
        nombre: string | null;
        importe: number;
      }[]
    >`
      select r.salida_id::text as salida_id, r.cuenta_id::text as cuenta_id,
             c.numero_de_llevar as numero, c.nombre, r.importe
        from estook.pedido_en_reparto r
        join estook.salida_de_reparto s on s.id = r.salida_id and s.acabo_en is null
        join estook.cuenta c on c.id = r.cuenta_id
       where r.local_id = ${localId}::uuid and r.pendiente_id is not null and r.cobro_id is null
       order by r.entregado_en, r.id
    `,
  ]);
  return salidas
    .map((s) => {
      const suyo = cobrado
        .filter((c) => c.salida_id === s.id)
        .map((c) => ({
          cuentaId: c.cuenta_id,
          numero: c.numero,
          nombre: c.nombre,
          importeCentimos: c.importe,
        }));
      return {
        salidaId: s.id,
        personaId: s.persona_id,
        nombre: dePila(s.nombre),
        enLaCalle: s.en_la_calle,
        cambio: s.cambio,
        porDar: Math.max(0, s.por_dar),
        cobrado: suyo,
        tieneQueEntregar: s.cambio + suyo.reduce((t, c) => t + c.importeCentimos, 0),
      };
    })
    .filter((s) => s.enLaCalle > 0 || s.tieneQueEntregar > 0 || s.cobrado.length > 0);
}

// ── Lo que apunta quien cobra ─────────────────────────────────────────────────────

/**
 * **El pedido que iba por la calle queda entregado al cobrarse** (0255), lo cobre quien lo lleva o la caja
 * desde su cuenta: así no se cobra dos veces ni se queda en la calle para siempre. Lo que ya se entregó en
 * efectivo solo recibe su cobro. Como sistema: quien cobra puede no ser quien lo llevó.
 */
export async function apuntarQueSeCobro(
  contexto: Contexto,
  que: {
    readonly cuentaId: string;
    readonly cobroId: string;
    readonly por: string;
    readonly cuando: Date;
    readonly forma: string | null;
  },
): Promise<void> {
  if (!(await hayReparto(contexto))) return;
  const forma =
    que.forma === 'efectivo' || que.forma === 'tarjeta' || que.forma === 'bizum' ? que.forma : null;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.pedido_en_reparto
         set entregado_en = coalesce(entregado_en, ${que.cuando.toISOString()}::timestamptz),
             entregado_por = coalesce(entregado_por, ${que.por}::uuid),
             forma = coalesce(forma, ${forma}),
             cobro_id = ${que.cobroId}::uuid
       where cuenta_id = ${que.cuentaId}::uuid and dejado_en is null and no_entregado_en is null
    `,
  );
}
