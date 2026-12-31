import {
  MINUTOS_DE_REPARTO,
  elTelefonoParaLeer,
  esUnaLenguaDeLaCarta,
  horaEnElLocal,
  laHoraDeLlegada,
  laHoraDeSalida,
  type FraseDeLaTienda,
  type LenguaDeLaCarta,
  type PuertaDeLaTienda,
} from '@estook/dominio';
import { tocarElServicio } from './al-segundo.ts';
import type { Contexto } from './contrato.ts';
import { losMinutosDeLlevar } from './los-minutos-de-llevar.ts';
import { correoDelPedidoOnline, type CorreoDelPedido } from './correos-de-pedidos-online.ts';
import { hayPedidosOnlineEnLaBase } from './el-envase.ts';
import { laTiendaGuardada } from './la-tienda-online.ts';
import { losQuePaganAlPedir } from './hay-pago-online.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Los pedidos de la tienda online** (0262 y 0265), desde que entran hasta que nace su cuenta: lo que
 * comparten la página del cliente, Estook TPV y el reloj.
 *
 * **Los correos no los espera nadie** (0214): se apuntan con la petición y los manda el reloj, dentro del
 * minuto. Mientras, el cliente lo ve en su página.
 */

/** «sin_pagar» y «no_pagado» (0267): está en la página de pago, o no llegó a pagar. La caja no los ve. */
export type EstadoDelPedidoOnline =
  'sin_pagar' | 'no_pagado' | 'nuevo' | 'aceptado' | 'rechazado' | 'cancelado' | 'caducado';

export const MOTIVOS_DE_RECHAZO_ONLINE = [
  'falta_un_plato',
  'cocina_a_tope',
  'vamos_a_cerrar',
  'otro',
] as const;
export type MotivoDeRechazoOnline = (typeof MOTIVOS_DE_RECHAZO_ONLINE)[number];

/** Un plato como se pidió, con todo lo que la cuenta congela al aceptarlo. */
export interface PlatoPedidoOnline {
  readonly platoId: string;
  readonly nombre: string;
  /** Como lo leyó el cliente, si pidió en otro idioma. */
  readonly enSuIdioma: string | null;
  readonly cantidad: number;
  /** La unidad, con sus opciones. */
  readonly precioCentimos: number;
  readonly opciones: readonly {
    readonly opcionId: string;
    readonly grupo: string;
    readonly nombre: string;
    /** Como la leyó el cliente. Un pedido de antes de la 0266 no lo lleva. */
    readonly enSuIdioma?: string | null;
    readonly precioCentimos: number;
    readonly anade: unknown;
    readonly quita: string | null;
  }[];
  readonly alergenos: readonly string[];
}

export interface PedidoOnline {
  readonly id: string;
  readonly localId: string;
  readonly estado: EstadoDelPedidoOnline;
  readonly cuentaId: string | null;
  readonly como: 'recoge' | 'domicilio';
  readonly nombre: string | null;
  readonly telefono: string | null;
  readonly correo: string | null;
  readonly direccion: string | null;
  readonly piso: string | null;
  readonly codigoPostal: string | null;
  readonly nota: string | null;
  readonly formaPrevista: 'efectivo' | 'tarjeta' | 'bizum' | null;
  readonly pagaCon: number | null;
  readonly paraLas: string | null;
  readonly platos: readonly PlatoPedidoOnline[];
  readonly platosCentimos: number;
  readonly envaseCantidad: number;
  readonly envaseCentimos: number;
  readonly envioCentimos: number;
  readonly totalCentimos: number;
  readonly lengua: LenguaDeLaCarta;
  readonly puerta: PuertaDeLaTienda;
  readonly llegoEn: string;
  readonly caducaEn: string;
  readonly motivo: MotivoDeRechazoOnline | null;
  readonly canceladoEn: string | null;
}

interface FilaDelPedido {
  id: string;
  local_id: string;
  estado: EstadoDelPedidoOnline;
  cuenta_id: string | null;
  como: 'recoge' | 'domicilio';
  nombre: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  piso: string | null;
  codigo_postal: string | null;
  nota: string | null;
  forma_prevista: 'efectivo' | 'tarjeta' | 'bizum' | null;
  paga_con: number | null;
  para_las: string | null;
  platos: PlatoPedidoOnline[];
  platos_centimos: number;
  envase_cantidad: number;
  envase_centimos: number;
  envio_centimos: number;
  total_centimos: number;
  idioma: string;
  puerta: PuertaDeLaTienda;
  llego_en: string;
  caduca_en: string;
  motivo: MotivoDeRechazoOnline | null;
  cancelado_en: string | null;
}

const comoPedido = (f: FilaDelPedido): PedidoOnline => ({
  id: f.id,
  localId: f.local_id,
  estado: f.estado,
  cuentaId: f.cuenta_id,
  como: f.como,
  nombre: f.nombre,
  telefono: f.telefono,
  correo: f.correo,
  direccion: f.direccion,
  piso: f.piso,
  codigoPostal: f.codigo_postal,
  nota: f.nota,
  formaPrevista: f.forma_prevista,
  pagaCon: f.paga_con,
  paraLas: f.para_las,
  platos: f.platos,
  platosCentimos: f.platos_centimos,
  envaseCantidad: f.envase_cantidad,
  envaseCentimos: f.envase_centimos,
  envioCentimos: f.envio_centimos,
  totalCentimos: f.total_centimos,
  lengua: esUnaLenguaDeLaCarta(f.idioma) ? f.idioma : 'es',
  puerta: f.puerta,
  llegoEn: f.llego_en,
  caducaEn: f.caduca_en,
  motivo: f.motivo,
  canceladoEn: f.cancelado_en,
});

/**
 * Los pedidos que se piden, enteros: uno (por su id) o los del tablero de un local (lo que espera y lo que el
 * cliente canceló o caducó hace menos de veinte minutos). Con la llave de nadie: la clave no sale.
 */
async function leer(
  contexto: Contexto,
  cuales: { readonly id: string } | { readonly delTablero: string },
  paraCambiarlo: boolean,
): Promise<readonly PedidoOnline[]> {
  const id = 'id' in cuales ? cuales.id : null;
  const delTablero = 'delTablero' in cuales ? cuales.delTablero : null;
  const ahora = contexto.ahora.toISOString();
  // Bloqueado: dos que lo aceptan a la vez, o el cliente que lo cancela en ese momento, van de uno en uno.
  if (paraCambiarlo) {
    await contexto.sql`select 1 from estook.pedido_online where id = ${id}::uuid for update`;
  }
  const filas = await contexto.sql<FilaDelPedido[]>`
    select id::text as id, local_id::text as local_id, estado, cuenta_id::text as cuenta_id, como, nombre,
           telefono, correo, direccion, piso, codigo_postal, nota, forma_prevista, paga_con,
           to_char(para_las at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as para_las,
           platos, platos_centimos, envase_cantidad, envase_centimos, envio_centimos, total_centimos,
           idioma::text as idioma, puerta,
           to_char(llego_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llego_en,
           to_char(caduca_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as caduca_en,
           motivo_de_rechazo as motivo,
           to_char(coalesce(cancelado_en, caducado_en) at time zone 'UTC',
                   'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cancelado_en
      from estook.pedido_online
     where id = ${id}::uuid
        or (local_id = ${delTablero}::uuid and estado = 'nuevo' and caduca_en > ${ahora}::timestamptz)
        or (local_id = ${delTablero}::uuid and estado in ('cancelado', 'caducado')
            and llego_en > ${ahora}::timestamptz - interval '1 hour'
            and coalesce(cancelado_en, caducado_en) > ${ahora}::timestamptz - interval '20 minutes')
     order by llego_en
  `;
  return filas.map(comoPedido);
}

export async function elPedidoOnline(
  contexto: Contexto,
  id: string,
  paraCambiarlo = false,
): Promise<PedidoOnline | null> {
  return (await leer(contexto, { id }, paraCambiarlo))[0] ?? null;
}

export function losDelTablero(
  contexto: Contexto,
  localId: string,
): Promise<readonly PedidoOnline[]> {
  return leer(contexto, { delTablero: localId }, false);
}

// ═══ A qué hora ══════════════════════════════════════════════════════════════

export interface LasHorasDelPedido {
  /** Cuándo sale de la cocina. */
  readonly sale: string;
  /** Cuándo está en su casa; lo que se recoge, lo mismo que al salir. */
  readonly llega: string;
}

/** A qué hora se recoge o llega, con los minutos del local: lo mismo que dice «Para llevar» del TPV. */
export async function lasHorasDelPedido(
  contexto: Contexto,
  localId: string,
  p: {
    readonly como: 'recoge' | 'domicilio';
    readonly desde: string;
    readonly saleALas: string | null;
    readonly llegaALas: string | null;
  },
): Promise<LasHorasDelPedido> {
  const minutos = await losMinutosDeLlevar(contexto, localId);
  const sale = laHoraDeSalida(
    { paraLas: p.saleALas, mandadoEn: null, abiertoEn: p.desde },
    minutos.preparacion,
  );
  const llega = laHoraDeLlegada(
    { como: p.como, saleALas: sale, llegaALas: p.llegaALas },
    minutos.reparto ?? MINUTOS_DE_REPARTO,
  );
  return { sale: new Date(sale).toISOString(), llega: new Date(llega).toISOString() };
}

// ═══ Lo que hace el reloj ════════════════════════════════════════════════════

type LoProgramado =
  'pedido_online.espera' | 'pedido_online.caduca' | 'pedido_online.correo' | 'pedido_online.pago';

/** Lo apunta para el reloj de cada minuto. Con la misma clave no se apunta dos veces. */
export async function programar(
  contexto: Contexto,
  localId: string,
  tipo: LoProgramado,
  clave: string,
  cuando: Date,
): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.al_movil_programado (local_id, persona_id, tipo, clave, cuando)
      values (${localId}::uuid, null, ${tipo}, ${clave}, ${cuando.toISOString()}::timestamptz)
      on conflict (tipo, clave) do nothing
    `,
  );
}

/** Un correo de este pedido, si el cliente dejó el suyo. */
export async function escribirAlCliente(
  contexto: Contexto,
  pedido: Pick<PedidoOnline, 'id' | 'localId' | 'correo'>,
  que: CorreoDelPedido,
): Promise<void> {
  if (pedido.correo === null) return;
  await programar(
    contexto,
    pedido.localId,
    'pedido_online.correo',
    `${pedido.id}:${que}`,
    contexto.ahora,
  );
}

/**
 * **La cocina lo ha sacado todo, o la sala lo ha dado por listo**: si es un pedido online que se recoge y el
 * cliente dejó su correo, se le escribe. Una escritura y nada más: la cocina no espera a nadie.
 */
export async function siEstaListoUnPedidoOnline(
  contexto: Contexto,
  cuentaId: string,
): Promise<void> {
  if (!(await hayPedidosOnlineEnLaBase(contexto))) return;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.al_movil_programado (local_id, persona_id, tipo, clave, cuando)
      select p.local_id, null, 'pedido_online.correo', p.id::text || ':listo',
             ${contexto.ahora.toISOString()}::timestamptz
        from estook.pedido_online p
       where p.cuenta_id = ${cuentaId}::uuid and p.como = 'recoge' and p.correo is not null
         and not exists (
           select 1 from estook.linea_de_cuenta l
            where l.cuenta_id = p.cuenta_id and l.quitada_en is null and l.mandada_en is not null
              and l.salio_en is null
              -- Con comida manda la cocina; si solo hay bebidas, la barra (0217).
              and (l.destino = 'cocina' or (l.destino = 'barra' and not exists (
                    select 1 from estook.linea_de_cuenta k
                     where k.cuenta_id = p.cuenta_id and k.destino = 'cocina'
                       and k.quitada_en is null))))
      on conflict (tipo, clave) do nothing
    `,
  );
}

/**
 * **Nadie lo aceptó a tiempo**: se anula solo, el cliente lo sabe y la caja deja de enseñarlo. Lo llama el
 * reloj, y también quien lo lee pasado su plazo, por si el reloj va con retraso. Ya dentro del sistema.
 */
export async function caducarElPedido(contexto: Contexto, id: string): Promise<boolean> {
  const ahora = contexto.ahora.toISOString();
  const [p] = await contexto.sql<{ local_id: string; correo: string | null }[]>`
    update estook.pedido_online set estado = 'caducado', caducado_en = ${ahora}::timestamptz
     where id = ${id}::uuid and estado = 'nuevo' and caduca_en <= ${ahora}::timestamptz
    returning local_id::text as local_id, correo
  `;
  if (p === undefined) return false;
  await escribirAlCliente(contexto, { id, localId: p.local_id, correo: p.correo }, 'no');
  await tocarElServicio(contexto, p.local_id);
  return true;
}

/** Por qué no se aceptó, dicho al cliente. */
export function laFraseDelNo(
  estado: EstadoDelPedidoOnline,
  motivo: MotivoDeRechazoOnline | null,
): FraseDeLaTienda | null {
  if (estado === 'caducado') return 'caducado';
  return estado === 'rechazado' ? (motivo ?? 'otro') : null;
}

// ═══ Quién vende ═════════════════════════════════════════════════════════════

export interface QuienVende {
  /** Su nombre para Hacienda; sin la facturación puesta, el del local. */
  readonly nombre: string;
  readonly nif: string | null;
  readonly direccion: string | null;
  readonly telefono: string | null;
}

/**
 * **Quién vende** (LGDCU, art. 97.1 b, y Ley 34/2002, art. 10): la empresa del local, su NIF y su dirección.
 * Los mismos que salen en sus tickets. Ya dentro del sistema.
 */
export async function quienVendeEnElLocal(
  contexto: Contexto,
  localId: string,
): Promise<QuienVende> {
  const [l] = await contexto.sql<
    {
      local: string;
      telefono: string | null;
      nombre: string | null;
      nif: string | null;
      calle: string | null;
      numero: string | null;
      codigo_postal: string | null;
      municipio: string | null;
      suya: string | null;
    }[]
  >`
    select l.nombre as local, coalesce(l.telefono, l.google_telefono) as telefono,
           e.nombre, e.nif, e.calle, e.numero, e.codigo_postal, e.municipio,
           nullif(concat_ws(', ', l.direccion, nullif(concat_ws(' ', l.codigo_postal, l.poblacion), '')), '')
             as suya
      from estook.local l left join estook.empresa e on e.id = l.empresa_id
     where l.id = ${localId}::uuid
  `;
  return {
    nombre: l?.nombre ?? l?.local ?? '',
    nif: l?.nif ?? null,
    direccion:
      l?.calle == null
        ? (l?.suya ?? null)
        : `${l.calle} ${l.numero ?? ''}, ${l.codigo_postal ?? ''} ${l.municipio ?? ''}`
            .replace(/\s+/g, ' ')
            .trim(),
    telefono: l?.telefono == null ? null : elTelefonoParaLeer(l.telefono),
  };
}

export function quienVendeEnUnaLinea(v: QuienVende): string {
  return [v.nombre, v.nif, v.direccion, v.telefono]
    .filter((x) => x !== null && x !== '')
    .join(' · ');
}

// ═══ El correo ═══════════════════════════════════════════════════════════════

/** `estook.com/pedir/<local>#/mi-pedido?…`: la llave va tras la almohadilla y no viaja a ningún registro. */
export function elEnlaceDelPedido(direccion: string, id: string, clave: string): string {
  return `https://estook.com/pedir/${encodeURIComponent(direccion)}#/mi-pedido?p=${id}&c=${clave}`;
}

/**
 * El correo apuntado, cuando le llega su minuto. **Si ya no es verdad, no sale**: un «recibido» de algo que ya
 * se aceptó solo confunde. Ya dentro del sistema.
 */
export async function mandarElCorreoDelPedido(
  contexto: Contexto,
  apuntado: string,
): Promise<number> {
  const [id = '', que = ''] = apuntado.split(':');
  if (contexto.correo === null) return 0;
  const p = await elPedidoOnline(contexto, id);
  if (p === null || p.correo === null) return 0;
  const sigueSiendo: Readonly<Record<string, boolean>> = {
    nuevo: p.estado === 'nuevo',
    aceptado: p.estado === 'aceptado',
    listo: p.estado === 'aceptado',
    no: p.estado === 'rechazado' || p.estado === 'caducado',
    cancelado: p.estado === 'cancelado',
  };
  if (sigueSiendo[que] !== true) return 0;
  const [mas] = await contexto.sql<
    {
      clave: string;
      local: string;
      direccion: string | null;
      zona: string;
      color: string | null;
      numero: number | null;
      sale_a_las: string | null;
      llega_a_las: string | null;
      aceptado_en: string | null;
      anulada: boolean;
    }[]
  >`
    select p.clave, l.nombre as local, l.direccion_de_la_carta as direccion, l.zona_horaria as zona,
           l.color_de_marca as color, c.numero_de_llevar::integer as numero,
           to_char(c.para_las at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as sale_a_las,
           to_char(e.llega_a_las at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llega_a_las,
           to_char(p.aceptado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as aceptado_en,
           c.anulada_en is not null as anulada
      from estook.pedido_online p
      join estook.local l on l.id = p.local_id
      left join estook.cuenta c on c.id = p.cuenta_id
      left join estook.entrega_de_la_cuenta e on e.cuenta_id = c.id
     where p.id = ${id}::uuid
  `;
  if (mas === undefined || mas.direccion === null || mas.anulada) return 0;
  const [tienda, vende, horas] = await Promise.all([
    laTiendaGuardada(contexto, p.localId),
    quienVendeEnElLocal(contexto, p.localId),
    mas.aceptado_en === null
      ? Promise.resolve(null)
      : lasHorasDelPedido(contexto, p.localId, {
          como: p.como,
          desde: mas.aceptado_en,
          saleALas: mas.sale_a_las,
          llegaALas: mas.llega_a_las,
        }),
  ]);
  await contexto.correo.mandar(
    correoDelPedidoOnline({
      para: p.correo,
      que: que as CorreoDelPedido,
      lengua: p.lengua,
      local: mas.local,
      color: tienda.color ?? mas.color,
      nombre: p.nombre ?? '',
      numero: mas.numero,
      como: p.como,
      hora: horas === null ? null : horaEnElLocal(new Date(horas.llega), mas.zona),
      platos: p.platos.map((l) => ({
        nombre: l.enSuIdioma ?? l.nombre,
        cantidad: l.cantidad,
        opciones: l.opciones.map((o) => o.enSuIdioma ?? o.nombre),
        importeCentimos: l.cantidad * l.precioCentimos,
      })),
      envaseCentimos: p.envaseCantidad * p.envaseCentimos,
      envioCentimos: p.envioCentimos,
      totalCentimos: p.totalCentimos,
      pagoAlPedir: (await losQuePaganAlPedir(contexto, [p.id])).has(p.id),
      porque: laFraseDelNo(p.estado, p.motivo),
      quienVende: quienVendeEnUnaLinea(vende),
      enlace: elEnlaceDelPedido(mas.direccion, p.id, mas.clave),
    }),
  );
  return 1;
}

/**
 * **A los ocho meses, sin el nombre de nadie** (RGPD, art. 5.1 e): se quedan los platos y los importes, que
 * son las cuentas del local, y se borran la persona, su dirección, su correo y su nota.
 */
export async function limpiarLosPedidosOnline(contexto: Contexto, meses: number): Promise<void> {
  if (!(await hayPedidosOnlineEnLaBase(contexto))) return;
  await contexto.sql`
    update estook.pedido_online
       set nombre = null, telefono = null, correo = null, direccion = null, piso = null,
           codigo_postal = null, nota = null, datos_borrados_en = ${contexto.ahora.toISOString()}::timestamptz
     where datos_borrados_en is null
       and (llego_en < ${contexto.ahora.toISOString()}::timestamptz - make_interval(months => ${meses})
            -- Quien no llegó a pagar no compró nada (0267): lo suyo se borra al día siguiente.
            or (estado = 'no_pagado'
                and llego_en < ${contexto.ahora.toISOString()}::timestamptz - interval '1 day'))
  `;
}
