import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { apuntarLaCancelacion } from './lo-de-las-plataformas.ts';
import {
  GlovoNoContesta,
  GlovoNoLoAcepta,
  elPedidoDeGlovo,
  laCancelacionDeGlovo,
  type Glovo,
  type PlatoDeGlovo,
  type QuienLoLlevaEnGlovo,
} from '../infraestructura/glovo.ts';
import { tocarElServicio } from './al-segundo.ts';
import { laBebidaSaleConElPedido } from './la-bebida-sale-con-el-pedido.ts';
import { apuntarQueHayQueDecir } from './por-decir-a-las-plataformas.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { yaNoTrabaja } from './cerrar-un-local.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Glovo, los pedidos** (M29 · Glovo · 1; decisión 0184). Lo que hacen sus avisos, el reloj y los
 * comandos con Glovo; lo de hablar con Glovo, en `infraestructura/glovo.ts`.
 *
 *   1. Llega un aviso con la clave de Estook → se apunta una vez (por pedido y tipo) y se contesta
 *      al momento, como pide Glovo (200 en menos de diez segundos).
 *   2. Justo después se atiende: **el pedido viene entero en el aviso** y entra en **Nuevos**. Si
 *      falla, el reloj de cada minuto lo vuelve a intentar. Atendido, el aviso se borra.
 *   3. **Aceptarlo** abre una cuenta de tipo `reparto` y la manda a cocina. **La cocina no espera a
 *      Glovo**: si Glovo no contesta, el reloj se lo vuelve a decir. Lo mismo con «listo» y
 *      «entregado».
 *   4. Lo que cancela Glovo se tacha y, si ya estaba aceptado, su cuenta se anula: la cocina la ve
 *      anulada. Lo recoge su repartidor (su aviso): la cuenta sale de En curso.
 *
 * **Su ticket llega con Glovo · 2** (0184, apartado 7): hasta entonces, cuenta en Ventas sin documento.
 */

/** Lo que dice la cuenta de un pedido de Glovo en la cocina y en Tickets. */
export const NOMBRE_DE_LA_LINEA_DE_GLOVO = 'Pedido de Glovo';

/** El motivo con el que se anula la cuenta de lo que cancela Glovo. */
export const LO_CANCELO_GLOVO = 'Lo ha cancelado Glovo.';

/** Lo que no se acepta en esta media hora ya no sale en Nuevos: Glovo lo habrá resuelto. */
export const MINUTOS_EN_NUEVOS = 30;

/** Glovo, o el aviso de que todavía no está abierto. */
export function elGlovo(contexto: Contexto): Glovo {
  const glovo = contexto.glovo ?? null;
  if (glovo === null) {
    throw new FalloDeAplicacion('glovo_sin_abrir', {
      porque: 'Glovo todavía no está abierto en Estook.',
    });
  }
  return glovo;
}

/** Lo que se estaba haciendo cuando Glovo dijo que no: cada fallo habla de lo suyo (0189). */
const LO_QUE_SE_HACIA = {
  cancelar: ['cancelar este pedido', 'Puede que ya no esté en Glovo: míralo en su panel.'],
  'mover la hora de': [
    'mover la hora de este pedido',
    'Puede que ya no esté en Glovo: míralo en su panel.',
  ],
  cerrar: ['cerrar la tienda', 'Míralo en el panel de Glovo.'],
  abrir: ['abrir la tienda', 'Míralo en el panel de Glovo.'],
} as const;

/**
 * Lo que dice Glovo, en cristiano para la sala, **con su código y su texto**, y apuntado en el
 * registro (lo mismo que con Uber, 0189). Lo demás sigue su camino.
 */
export function enCristianoConGlovo(
  contexto: Contexto,
  fallo: unknown,
  que: keyof typeof LO_QUE_SE_HACIA,
): never {
  const [accion, pista] = LO_QUE_SE_HACIA[que];
  if (fallo instanceof GlovoNoContesta || fallo instanceof GlovoNoLoAcepta) {
    // Sin esperar: avisar de un fallo no puede parar la respuesta a la sala.
    void apuntarUnFallo(fallo, {
      mensaje: `Glovo no ha dejado ${accion}`,
      correlacionId: contexto.correlacionId,
    });
  }
  if (fallo instanceof GlovoNoContesta) {
    throw new FalloDeAplicacion('glovo_no_contesta', {
      porque: `Glovo no ha contestado al ${que}. Vuelve a probar en un minuto.`,
    });
  }
  if (fallo instanceof GlovoNoLoAcepta) {
    const codigo = [String(fallo.estado), fallo.codigo].filter((c) => c !== null).join(' · ');
    const dice = fallo.porque.trim();
    throw new FalloDeAplicacion('glovo_no_acepta', {
      porque: `Glovo no deja ${accion} (${codigo}${dice === '' ? '' : `: «${dice}»`}). ${pista}`,
    });
  }
  throw fallo;
}

/** Si la API ya tiene la 0162 en la base: desplegada antes de migrar, lo de Glovo no existe aún. */
export async function hayGlovoEnLaBase(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.pedido_de_glovo') is not null as si
  `;
  return fila?.si === true;
}

// ── La tienda del local ───────────────────────────────────────────────────────

export interface LaTiendaDeGlovo {
  readonly codigo: string;
  readonly entorno: 'pruebas' | 'real';
  readonly aceptarSolos: boolean;
  readonly conectadaEn: string;
  readonly conectadaPor: string | null;
  /** Cuándo llegó el primer pedido; nulo: «Esperando a Glovo». */
  readonly activaEn: string | null;
  readonly cerradaHasta: string | null;
  /** «Hasta que la abra yo» (0265): el reloj la renueva en Glovo. */
  readonly cerradaSinFin: boolean;
}

/** La tienda de Glovo del local, o nula. Con la API antes de migrar, nula. */
export async function laTiendaDeGlovo(
  contexto: Contexto,
  localId: string,
): Promise<LaTiendaDeGlovo | null> {
  if (!(await hayGlovoEnLaBase(contexto))) return null;
  const [t] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        codigo: string;
        entorno: 'pruebas' | 'real';
        aceptar_solos: boolean;
        conectada_en: string;
        conectada_por: string | null;
        activa_en: string | null;
        cerrada_hasta: string | null;
        pausada_sin_fin: boolean;
      }[]
    >`
      select t.codigo, t.entorno, t.aceptar_solos,
             to_char(t.conectada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as conectada_en,
             p.nombre as conectada_por,
             to_char(t.activa_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as activa_en,
             to_char(t.cerrada_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cerrada_hasta,
             -- De la fila entera: con la API antes que la 0215 no hay columna (lección 225).
             coalesce((to_jsonb(t) ->> 'pausada_sin_fin')::boolean, false) as pausada_sin_fin
        from estook.tienda_de_glovo t
        left join estook.persona p on p.id = t.conectada_por
       where t.local_id = ${localId}::uuid
    `,
  );
  if (t === undefined) return null;
  return {
    codigo: t.codigo,
    entorno: t.entorno,
    aceptarSolos: t.aceptar_solos,
    conectadaEn: t.conectada_en,
    conectadaPor: t.conectada_por,
    activaEn: t.activa_en,
    cerradaHasta: t.cerrada_hasta,
    cerradaSinFin: t.pausada_sin_fin && t.cerrada_hasta !== null,
  };
}

/** La tienda del local, o el aviso de que no hay ninguna conectada. */
export async function laTiendaDeGlovoConectada(
  contexto: Contexto,
  localId: string,
): Promise<LaTiendaDeGlovo> {
  const tienda = await laTiendaDeGlovo(contexto, localId);
  if (tienda === null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Este local no tiene Glovo conectado: conéctalo en Ajustes › Integraciones.',
    });
  }
  return tienda;
}

/** Sin letras que se confunden al dictarlas (0 y O, 1 e I). */
const CIFRAS_DEL_CODIGO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Un código para Glovo, corto y fácil de dictar: «EST-7K2QX9» (0184, apartado 4.6). */
export function unCodigoParaGlovo(): string {
  const azar = crypto.getRandomValues(new Uint8Array(6));
  return `EST-${[...azar].map((b) => CIFRAS_DEL_CODIGO[b % CIFRAS_DEL_CODIGO.length]).join('')}`;
}

// ── Los avisos ────────────────────────────────────────────────────────────────

export type TipoDeAvisoDeGlovo = 'pedido' | 'recogido' | 'cancelado';

/**
 * **Un aviso de Glovo**, apuntado una vez por pedido y tipo. Devuelve el aviso que hay que atender, o
 * nulo si no hay nada que hacer: repetido, sin pedido o de un código que no es de ningún local (a
 * Glovo se le contesta 200 igual: repetirlo no lo arregla).
 */
export async function apuntarElAvisoDeGlovo(
  contexto: Contexto,
  tipo: TipoDeAvisoDeGlovo,
  leido: unknown,
): Promise<string | null> {
  const datos = tipo === 'cancelado' ? laCancelacionDeGlovo(leido) : elPedidoDeGlovo(leido);
  if (datos === null) return null;
  const aviso = `${tipo}:${datos.id}`;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      insert into plataforma.aviso_de_glovo (id, tipo, pedido, tienda, cuerpo, recibido_en)
      select ${aviso}, ${tipo}, ${datos.id}, ${datos.tienda},
             ${JSON.stringify(leido)}::text::jsonb, ${contexto.ahora.toISOString()}::timestamptz
       where exists (select 1 from estook.tienda_de_glovo t where t.codigo = ${datos.tienda})
      on conflict (id) do nothing
      returning id
    `,
  );
  return filas[0]?.id ?? null;
}

/** Los avisos que quedan por atender (los últimos de un día, con menos de diez intentos). */
export async function losAvisosDeGlovoSinAtender(contexto: Contexto): Promise<string[]> {
  if (!(await hayGlovoEnLaBase(contexto))) return [];
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select id from plataforma.aviso_de_glovo
       where atendido_en is null and intentos < 10
         and recibido_en > ${contexto.ahora.toISOString()}::timestamptz - interval '1 day'
       order by recibido_en
       limit 20
    `,
  );
  return filas.map((f) => f.id);
}

/** Un intento que falló: se cuenta y se apunta el porqué, para el reloj y para soporte. */
export async function apuntarElFalloDelAvisoDeGlovo(
  contexto: Contexto,
  avisoId: string,
  porque: string,
): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update plataforma.aviso_de_glovo
         set intentos = intentos + 1, fallo = ${porque.slice(0, 300)}
       where id = ${avisoId}
    `,
  );
}

interface FilaDelPedido {
  id: string;
  local_id: string;
  cuenta_id: string | null;
  estado: 'nuevo' | 'aceptado' | 'rechazado' | 'cancelado';
  recogido_en: string | null;
}

async function elPedidoDeGlovoGuardado(contexto: Contexto, pedidoId: string) {
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<FilaDelPedido[]>`
      select id, local_id::text as local_id, cuenta_id::text as cuenta_id, estado,
             recogido_en::text as recogido_en
        from estook.pedido_de_glovo where id = ${pedidoId}
    `,
  );
  return fila ?? null;
}

/**
 * **Atender un aviso**: guardar el pedido nuevo, sacar de En curso lo que recogió su repartidor o
 * tachar lo que cancela Glovo. Atendido, se borra lo que mandó Glovo.
 */
export async function atenderElAvisoDeGlovo(contexto: Contexto, avisoId: string): Promise<void> {
  const [aviso] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      { tipo: TipoDeAvisoDeGlovo; pedido: string; tienda: string; cuerpo: unknown }[]
    >`
      select tipo, pedido, tienda, cuerpo from plataforma.aviso_de_glovo
       where id = ${avisoId} and atendido_en is null
    `,
  );
  if (aviso === undefined) return;
  const [tienda] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ local_id: string; entorno: string }[]>`
      select local_id::text as local_id, entorno from estook.tienda_de_glovo
       where codigo = ${aviso.tienda}
    `,
  );
  if (tienda !== undefined) {
    if (aviso.tipo === 'pedido') {
      const suyo = elPedidoDeGlovo(aviso.cuerpo);
      const glovo = contexto.glovo ?? null;
      // El local ya se ha cerrado en Estook (0234): se le dice a Glovo, y el cliente no espera.
      if (suyo !== null && glovo !== null && (await yaNoTrabaja(contexto, tienda.local_id))) {
        await glovo.cancelar(aviso.tienda, suyo.id, 'vamos_a_cerrar');
      } else {
        await guardarElPedidoDeGlovo(contexto, tienda.local_id, aviso.cuerpo);
      }
    }
    if (aviso.tipo === 'recogido') await recogidoPorSuRepartidor(contexto, aviso.pedido);
    if (aviso.tipo === 'cancelado') await cancelarElPedidoDeGlovo(contexto, aviso.cuerpo);
  }
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update plataforma.aviso_de_glovo
         set atendido_en = ${contexto.ahora.toISOString()}::timestamptz, cuerpo = null,
             intentos = intentos + 1, fallo = null
       where id = ${avisoId}
    `,
  );
}

async function guardarElPedidoDeGlovo(
  contexto: Contexto,
  localId: string,
  cuerpo: unknown,
): Promise<void> {
  const p = elPedidoDeGlovo(cuerpo);
  if (p === null) return;
  const ahora = contexto.ahora.toISOString();
  await enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      insert into estook.pedido_de_glovo
        (id, local_id, codigo, codigo_de_recogida, quien_lo_lleva, paga_el_repartidor, cliente,
         telefono, direccion, alergia, notas, cubiertos, platos, total_centimos,
         paga_el_cliente_centimos, paga_con_centimos, hecho_en, llega_en, ventana_desde,
         ventana_hasta, llego_en)
      values (
        ${p.id}, ${localId}::uuid, ${p.codigo}, ${p.codigoDeRecogida}, ${p.quienLoLleva},
        ${p.pagaElRepartidor}, ${p.cliente}, ${p.telefono}, ${p.direccion}, ${p.alergia},
        ${p.notas}, ${p.cubiertos}, ${JSON.stringify(p.platos)}::text::jsonb, ${p.totalCentimos},
        ${p.pagaElClienteCentimos}, ${p.pagaConCentimos},
        ${p.hechoEn?.toISOString() ?? null}::timestamptz, ${p.llegaEn?.toISOString() ?? null}::timestamptz,
        ${p.ventana?.desde.toISOString() ?? null}::timestamptz,
        ${p.ventana?.hasta.toISOString() ?? null}::timestamptz, ${ahora}::timestamptz
      )
      on conflict (id) do nothing
    `;
    // El primer pedido dice que Glovo ya lo activó: en Integraciones sale en verde.
    await contexto.sql`
      update estook.tienda_de_glovo set activa_en = ${ahora}::timestamptz
       where local_id = ${localId}::uuid and activa_en is null
    `;
  });
  await tocarElServicio(contexto, localId);
}

/** **Lo recogió el repartidor de Glovo** (su aviso): la cuenta sale de Por recoger. */
async function recogidoPorSuRepartidor(contexto: Contexto, pedidoId: string): Promise<void> {
  const pedido = await elPedidoDeGlovoGuardado(contexto, pedidoId);
  if (pedido === null || pedido.recogido_en !== null) return;
  const ahora = contexto.ahora.toISOString();
  await enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      update estook.pedido_de_glovo set recogido_en = ${ahora}::timestamptz where id = ${pedidoId}
    `;
    if (pedido.cuenta_id !== null) {
      await contexto.sql`
        update estook.cuenta set liberada_en = ${ahora}::timestamptz
         where id = ${pedido.cuenta_id}::uuid and tipo = 'reparto'
           and liberada_en is null and anulada_en is null
      `;
      await laBebidaSaleConElPedido(contexto, pedido.cuenta_id);
    }
  });
  await tocarElServicio(contexto, pedido.local_id);
}

/**
 * **Lo que cancela Glovo**: sin aceptar, se tacha en Nuevos; aceptado, su cuenta se anula con su
 * motivo y la cocina la ve anulada. Lo ya recogido no se toca.
 */
async function cancelarElPedidoDeGlovo(contexto: Contexto, cuerpo: unknown): Promise<void> {
  const c = laCancelacionDeGlovo(cuerpo);
  if (c === null) return;
  const pedido = await elPedidoDeGlovoGuardado(contexto, c.id);
  if (pedido === null || pedido.estado === 'cancelado' || pedido.estado === 'rechazado') return;
  const ahora = contexto.ahora.toISOString();
  await enNombreDelSistema(contexto, async () => {
    const [cancelado] = await contexto.sql<{ codigo: string }[]>`
      update estook.pedido_de_glovo
         set estado = 'cancelado', cancelado_en = ${ahora}::timestamptz,
             motivo_de_cancelacion = ${c.motivo}, paga_los_platos = ${c.pagaLosPlatos}
       where id = ${c.id}
      returning codigo
    `;
    if (pedido.cuenta_id !== null && pedido.recogido_en === null) {
      const anuladas = await contexto.sql`
        update estook.cuenta
           set anulada_en = ${ahora}::timestamptz, motivo_de_anular = ${LO_CANCELO_GLOVO}
         where id = ${pedido.cuenta_id}::uuid and tipo = 'reparto'
           and anulada_en is null and liberada_en is null
        returning id
      `;
      // La cocina lo sigue viendo hasta su «OK» (0193).
      if (anuladas.length > 0) {
        await apuntarLaCancelacion(
          contexto,
          pedido.local_id,
          'glovo',
          pedido.cuenta_id,
          cancelado?.codigo ?? c.id.slice(0, 8),
        );
      }
    }
  });
  await tocarElServicio(contexto, pedido.local_id);
}

// ── Listo ─────────────────────────────────────────────────────────────────────

/**
 * **Listo, apuntado**: desde el tablero o al tachar la cocina lo último. A Glovo se le dice aparte
 * (`decirloAGlovo`), para que la cocina no espere a Glovo.
 */
export async function apuntarElListoDeGlovo(
  contexto: Contexto,
  cuentaId: string,
): Promise<boolean> {
  if (!(await hayGlovoEnLaBase(contexto))) return false;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      update estook.pedido_de_glovo
         set listo_en = ${contexto.ahora.toISOString()}::timestamptz
       where cuenta_id = ${cuentaId}::uuid and estado = 'aceptado' and listo_en is null
      returning id
    `,
  );
  // Se le dice a Glovo nada más guardar (`por-decir-a-las-plataformas.ts`), no con el reloj.
  if (filas.length > 0) apuntarQueHayQueDecir(contexto.correlacionId);
  return filas.length > 0;
}

/** **La cocina lo ha sacado todo** (o la barra, si solo lleva bebidas, 0217): si es un pedido de Glovo, está listo. */
export async function siLaCocinaAcaboUnPedidoDeGlovo(
  contexto: Contexto,
  cuentaId: string,
): Promise<void> {
  if (!(await hayGlovoEnLaBase(contexto))) return;
  const [cuenta] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ acabado: boolean }[]>`
      select not exists (
               select 1 from estook.linea_de_cuenta l
                where l.cuenta_id = c.id and l.quitada_en is null and l.salio_en is null
                  and (l.destino = 'cocina' or (l.destino = 'barra' and not exists (
                        select 1 from estook.linea_de_cuenta k
                         where k.cuenta_id = c.id and k.destino = 'cocina' and k.quitada_en is null
                      )))
             ) as acabado
        from estook.cuenta c
       where c.id = ${cuentaId}::uuid and c.tipo = 'reparto'
    `,
  );
  if (cuenta?.acabado === true) await apuntarElListoDeGlovo(contexto, cuentaId);
}

// ── Lo que Glovo aún no sabe ──────────────────────────────────────────────────

interface FilaPorDecir {
  id: string;
  codigo_de_tienda: string;
  quien_lo_lleva: QuienLoLlevaEnGlovo;
  aceptado: boolean;
  listo: boolean;
  entregado: boolean;
}

/**
 * **Le dice a Glovo lo que aún no sabe**: aceptado, listo (con su repartidor: «listo para recoger»;
 * con el del local: «sale a repartir») y entregado (o recogido por el cliente). Lo que no contesta se
 * queda para el reloj; lo que Glovo no acepta (un 4xx) no se repite, como pide su guía, y se apunta.
 */
export async function decirloAGlovo(contexto: Contexto, cuentaId?: string): Promise<number> {
  const glovo = contexto.glovo ?? null;
  if (glovo === null || !(await hayGlovoEnLaBase(contexto))) return 0;
  const pendientes = await enNombreDelSistema(
    contexto,
    () => contexto.sql<FilaPorDecir[]>`
      select p.id, t.codigo as codigo_de_tienda, p.quien_lo_lleva,
             (p.aceptado_en is not null and p.aceptado_dicho_en is null) as aceptado,
             (p.listo_en is not null and p.listo_dicho_en is null) as listo,
             (p.entregado_en is not null and p.entregado_dicho_en is null) as entregado
        from estook.pedido_de_glovo p
        join estook.tienda_de_glovo t on t.local_id = p.local_id
       where p.estado = 'aceptado'
         and p.llego_en > ${contexto.ahora.toISOString()}::timestamptz - interval '1 day'
         and ((p.aceptado_en is not null and p.aceptado_dicho_en is null)
           or (p.listo_en is not null and p.listo_dicho_en is null)
           or (p.entregado_en is not null and p.entregado_dicho_en is null))
         and (${cuentaId ?? null}::uuid is null or p.cuenta_id = ${cuentaId ?? null}::uuid)
       order by p.llego_en
       limit 20
    `,
  );
  let dichos = 0;
  for (const p of pendientes) {
    const pasos: {
      columna: 'aceptado_dicho_en' | 'listo_dicho_en' | 'entregado_dicho_en';
      hacer: () => Promise<void>;
    }[] = [];
    if (p.aceptado) {
      pasos.push({
        columna: 'aceptado_dicho_en',
        hacer: () => glovo.aceptar(p.codigo_de_tienda, p.id),
      });
    }
    // «Listo» con el cliente no se dice hasta verlo con Glovo (0184, apartado 5).
    if (p.listo && p.quien_lo_lleva !== 'cliente') {
      pasos.push({
        columna: 'listo_dicho_en',
        hacer: () =>
          p.quien_lo_lleva === 'local'
            ? glovo.enReparto(p.codigo_de_tienda, p.id)
            : glovo.listo(p.codigo_de_tienda, p.id),
      });
    }
    if (p.entregado) {
      pasos.push({
        columna: 'entregado_dicho_en',
        hacer: () =>
          p.quien_lo_lleva === 'cliente'
            ? glovo.recogidoPorElCliente(p.codigo_de_tienda, p.id)
            : glovo.entregado(p.codigo_de_tienda, p.id),
      });
    }
    for (const paso of pasos) {
      try {
        await paso.hacer();
      } catch (fallo) {
        await apuntarUnFallo(fallo, {
          mensaje:
            fallo instanceof GlovoNoLoAcepta
              ? 'Glovo no ha aceptado un cambio de un pedido: no se repite'
              : 'un cambio de un pedido no ha llegado a Glovo: lo vuelve a intentar el reloj',
          correlacionId: contexto.correlacionId,
        });
        // Sin contestar, se para aquí: lo de después va en orden, con el reloj.
        if (!(fallo instanceof GlovoNoLoAcepta)) break;
      }
      const ahora = contexto.ahora.toISOString();
      await enNombreDelSistema(
        contexto,
        () => contexto.sql`
          update estook.pedido_de_glovo
             set aceptado_dicho_en = case when ${paso.columna === 'aceptado_dicho_en'} then ${ahora}::timestamptz else aceptado_dicho_en end,
                 listo_dicho_en = case when ${paso.columna === 'listo_dicho_en'} then ${ahora}::timestamptz else listo_dicho_en end,
                 entregado_dicho_en = case when ${paso.columna === 'entregado_dicho_en'} then ${ahora}::timestamptz else entregado_dicho_en end
           where id = ${p.id}
        `,
      );
      dichos += 1;
    }
  }
  return dichos;
}

// ── Lo que se borra ───────────────────────────────────────────────────────────

/**
 * Cada hora: los avisos de más de treinta días (ya sin lo que mandó Glovo) y, a los ocho meses, el
 * nombre, el teléfono, la dirección, la alergia y las notas de los pedidos.
 */
export async function limpiarLoDeGlovo(contexto: Contexto, meses: number): Promise<void> {
  if (!(await hayGlovoEnLaBase(contexto))) return;
  await contexto.sql`
    delete from plataforma.aviso_de_glovo where recibido_en < now() - interval '30 days'
  `;
  await contexto.sql`
    update estook.pedido_de_glovo
       set cliente = null, telefono = null, direccion = null, alergia = null, notas = null,
           datos_borrados_en = now()
     where datos_borrados_en is null and llego_en < now() - make_interval(months => ${meses})
  `;
}

export type { PlatoDeGlovo };
