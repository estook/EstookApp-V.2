import {
  enMilesimasEnteras,
  esUnSuplementoDelPedido,
  esUnidadDeUso,
  horaDeCorte,
  jornadaDe,
  loQueBajaUnPlato,
  loQueVuelve,
  type LibroQueBaja,
  type OpcionQueBaja,
  type ProductoQueBaja,
} from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { apuntar, elProductoBloqueado, loQueHay } from './almacen.ts';
import { apuntarUnaMerma } from './comandos/merma.ts';
import { comoLista } from './listas.ts';
import type { Contexto } from './contrato.ts';
import { elLibroDelLocal } from './escandallos.ts';
import { enNombreDelSistema } from './pago.ts';
import { enUnPuntoDeGuardado } from './punto-de-guardado.ts';
import { elTituloDeLaCuenta } from './sala.ts';

/**
 * **Lo vendido baja del almacén** (M20 · 1, decisión 0149; Richi, 10-nov: «un reloj suizo»).
 *
 * Al cobrar en Estook TPV, cada plato resta lo que lleva su escandallo (la cuenta, en
 * `@estook/dominio`, `loQueBajaUnPlato`). Lo hace **el mismo cobro**, así:
 *
 *   1. El cobro deja lo suyo en la cola (`ponerEnLaCola`), dentro de su transacción: si el cobro se
 *      guarda, la cola también.
 *   2. Y restar va **en un punto de guardado aparte** (`bajarLoPendiente`): si algo falla —una receta
 *      rara, un fallo de la base—, se vuelve a ese punto, el cobro sigue entero, la fila se queda en la
 *      cola con su fallo (y en Sentry), y **el siguiente cobro del local la vuelve a intentar** antes
 *      que lo suyo. `bd:comprobar-api` avisa si algo lleva más de una hora.
 *
 * **Nada se resta dos veces**: cada plato cobrado se apunta una vez en `linea_bajada` (es su clave),
 * y un plato que ya está ahí no vuelve a restar aunque su cobro se repita.
 *
 * Quien cobra (un camarero) no lleva Almacén: lo que se escribe en el libro, en los lotes y en
 * `linea_bajada` va **como el sistema** (0121), con la persona que cobró puesta en cada línea. Lo que
 * se lee va con esa persona y sus políticas: de un local que no ve, no resta nada.
 *
 * Y la anulación y la devolución por «Se cobró de más», al revés: vuelve lo que salió, con una línea
 * nueva en el libro que lo dice. Nunca se borra nada.
 */

export type QueSeBaja = 'cobro' | 'anulacion' | 'devolucion' | 'reparto' | 'reparto_cancelado';

/**
 * **Lo de cada plato de un pedido de una plataforma** (0193), congelado al aceptarlo: su plato de la
 * carta (si se sabe), lo elegido como lo congela la sala y su parte del total del pedido. La línea de
 * la cuenta no se toca: sigue a 0 € con el total aparte.
 */
export interface ParteDelReparto {
  readonly linea: string;
  readonly plato: string | null;
  readonly opciones: readonly unknown[];
  readonly importe: number;
}

/** Lo que se le pasa a la cola en una devolución: qué líneas del ticket y cuántas. */
export interface PartesDevueltas {
  readonly documentoId: string;
  readonly partes: readonly { readonly linea: number; readonly cantidad: number }[];
}

/** Los días hacia atrás que se miran para saber si las ventas de un local ya restan solas. */
export const DIAS_QUE_SE_MIRAN = 30;

/**
 * **Si lo vendido ya resta solo en este local** (0149; m20, 3.1): algún cobro de Estook TPV ha restado
 * su escandallo en los últimos treinta días. Entonces «Vendido a un cliente» y «Gastado en cocina»
 * salen de «Sacar género», para no restar dos veces lo mismo. Sin eso (sin Estook TPV, o con todo sin
 * escandallo), todo sigue como siempre.
 */
export async function loVendidoBaja(contexto: Contexto, localId: string): Promise<boolean> {
  const filas = await contexto.sql<{ baja: boolean }[]>`
    select exists (
      select 1 from estook.linea_bajada b
       where b.local_id = ${localId}::uuid and b.estado = 'bajada'
         -- El día, para ir por su índice a lo último y no empezar por el primer año (0225). Con una
         -- semana de más, por lo cobrado sin internet que baja después.
         and b.jornada > (${contexto.ahora.toISOString()}::timestamptz)::date - ${DIAS_QUE_SE_MIRAN + 7}::int
         and b.bajada_en > ${contexto.ahora.toISOString()}::timestamptz - make_interval(days => ${DIAS_QUE_SE_MIRAN})
    ) as baja
  `;
  return filas[0]?.baja === true;
}

/** Cuántas filas de la cola se hacen en un cobro, como mucho: el cobro no se alarga por un atasco. */
const DE_UNA_VEZ = 10;

/**
 * Deja en la cola lo que hay que restar o devolver. Dos veces lo mismo (la respuesta del cobro se
 * perdió y se repite) no entra dos veces.
 */
export async function ponerEnLaCola(
  contexto: Contexto,
  localId: string,
  que: QueSeBaja,
  cobroId: string,
  devolucion?: PartesDevueltas,
): Promise<void> {
  // La cola es del sistema (0125): quien cobra no la toca, la apunta el cobro por él.
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.lo_vendido_por_bajar (local_id, que, cobro_id, documento_id, partes)
      values (${localId}::uuid, ${que}, ${cobroId}::uuid, ${devolucion?.documentoId ?? null}::uuid,
              ${devolucion === undefined ? null : JSON.stringify(devolucion.partes)}::text::jsonb)
      on conflict do nothing
    `,
  );
}

/**
 * **Un pedido de una plataforma, a la cola** (0193): al aceptarlo, sus platos bajan (`reparto`, con lo de
 * cada uno); si la plataforma lo cancela y ya se dijo qué se hizo, todo vuelve y lo hecho sale a merma
 * (`reparto_cancelado`). Solo con la 0169: quien lo llama ya lo ha mirado.
 */
export async function ponerElRepartoEnLaCola(
  contexto: Contexto,
  localId: string,
  que: 'reparto' | 'reparto_cancelado',
  cuentaId: string,
  partes: readonly ParteDelReparto[] | null = null,
): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.lo_vendido_por_bajar (local_id, que, cuenta_id, partes)
      values (${localId}::uuid, ${que}, ${cuentaId}::uuid,
              ${partes === null ? null : JSON.stringify(partes)}::text::jsonb)
      on conflict do nothing
    `,
  );
}

interface FilaDeLaCola {
  readonly id: string;
  readonly que: QueSeBaja;
  readonly cobro_id: string | null;
  /** La cuenta de un reparto (0169). Leída de la fila entera: sin la 0169 no hay columna. */
  readonly cuenta_id: string | null;
  readonly partes: unknown;
  readonly intentos: number;
}

export interface LoQueSeBajo {
  readonly hechos: number;
  readonly fallidos: number;
}

/**
 * **Resta (o devuelve) lo que esté en la cola del local**, lo más viejo primero. Nunca lanza: lo que
 * falla se queda en la cola, se apunta en Sentry y lo intenta el siguiente.
 */
export async function bajarLoPendiente(contexto: Contexto, localId: string): Promise<LoQueSeBajo> {
  // La cola es del sistema (0125): tomarla, mirarla y apuntar un fallo, también.
  return enNombreDelSistema(contexto, () => bajarLoPendienteComoSistema(contexto, localId));
}

async function bajarLoPendienteComoSistema(
  contexto: Contexto,
  localId: string,
): Promise<LoQueSeBajo> {
  // **Lo que no ha fallado, primero**: si algo falla siempre, no ocupa el sitio de lo nuevo y se
  // reintenta detrás. Dentro de cada grupo, lo más viejo primero.
  const cola = await contexto.sql<FilaDeLaCola[]>`
    select c.id::text as id, c.que, c.cobro_id::text as cobro_id,
           to_jsonb(c) ->> 'cuenta_id' as cuenta_id, c.partes, c.intentos
      from estook.lo_vendido_por_bajar c
     where c.local_id = ${localId}::uuid
     order by c.intentos > 0, c.id
     limit ${DE_UNA_VEZ}
     for update of c skip locked
  `;
  let hechos = 0;
  let fallidos = 0;
  for (const fila of cola) {
    // Una anulación o una devolución esperan a que su cobro haya restado: si no, devolverían nada
    // y después el cobro restaría lo que ya no se vendió. Se mira en la base, no solo en esta vuelta.
    if (fila.que === 'reparto_cancelado') {
      // Lo mismo con un pedido cancelado: espera a que sus platos hayan bajado.
      const [espera] = await contexto.sql<{ si: boolean }[]>`
        select exists (
          select 1 from estook.lo_vendido_por_bajar
           where que = 'reparto' and cuenta_id = ${fila.cuenta_id}::uuid
        ) as si
      `;
      if (espera?.si === true) continue;
    } else if (fila.que !== 'cobro' && fila.que !== 'reparto') {
      const [espera] = await contexto.sql<{ si: boolean }[]>`
        select exists (
          select 1 from estook.lo_vendido_por_bajar
           where que = 'cobro' and cobro_id = ${fila.cobro_id}::uuid
        ) as si
      `;
      if (espera?.si === true) continue;
    }
    try {
      await enUnPuntoDeGuardado(contexto, (aparte) =>
        enNombreDelSistema(aparte, async () => {
          if (fila.que === 'reparto') {
            await restarUnReparto(aparte, localId, fila.cuenta_id ?? '', fila.partes);
          } else if (fila.que === 'reparto_cancelado') {
            await deshacerUnReparto(aparte, localId, fila.cuenta_id ?? '');
          } else if (fila.que === 'cobro')
            await restarUnCobro(aparte, localId, fila.cobro_id ?? '');
          else if (fila.que === 'anulacion') await devolverUnCobro(aparte, fila.cobro_id ?? '');
          else {
            await devolverLoCobradoDeMas(aparte, fila.cobro_id ?? '', lasPartes(fila.partes));
          }
          await aparte.sql`delete from estook.lo_vendido_por_bajar where id = ${fila.id}::bigint`;
        }),
      );
      hechos += 1;
    } catch (fallo) {
      fallidos += 1;
      const porque = fallo instanceof Error ? fallo.message : String(fallo);
      await contexto.sql`
        update estook.lo_vendido_por_bajar
           set intentos = least(intentos + 1, 32000), ultimo_fallo = ${porque.slice(0, 500)}
         where id = ${fila.id}::bigint
      `;
      await apuntarUnFallo(fallo, {
        mensaje: 'lo vendido no ha bajado del almacén: se reintenta con el siguiente cobro',
        correlacionId: contexto.correlacionId,
        extra: {
          cola: fila.id,
          que: fila.que,
          cobro: fila.cobro_id,
          cuenta: fila.cuenta_id,
          intentos: fila.intentos + 1,
        },
      });
    }
  }
  return { hechos, fallidos };
}

/** Las partes devueltas, como las guardó la cola. Lo que no tiene forma de parte, no cuenta. */
function lasPartes(guardadas: unknown): PartesDevueltas['partes'] {
  if (!Array.isArray(guardadas)) return [];
  return guardadas.filter(
    (p): p is { linea: number; cantidad: number } =>
      typeof p === 'object' &&
      p !== null &&
      Number.isInteger((p as { linea?: unknown }).linea) &&
      Number.isInteger((p as { cantidad?: unknown }).cantidad),
  );
}

// ═══ Restar un cobro ═══════════════════════════════════════════════════════════════

interface ElCobro {
  readonly cuenta_id: string;
  readonly cobrado_en: Date | string;
  readonly tipo: string;
  readonly mesa: string | null;
  readonly nombre: string | null;
  readonly numero_de_llevar: number | null;
  readonly zona_horaria: string;
  readonly hora_de_corte: string;
  readonly queda: number;
}

interface LineaQueSeVendio {
  readonly id: string;
  readonly plato_id: string | null;
  readonly menu_id: string | null;
  readonly parte_de: string | null;
  readonly nombre: string;
  readonly precio_centimos: number;
  readonly cantidad: number;
  readonly peso_gramos: number | null;
  /** Lo elegido al pedir, congelado en la línea (jsonb): se lee sin fiarse de su forma. */
  readonly opciones: unknown;
}

async function restarUnCobro(contexto: Contexto, localId: string, cobroId: string): Promise<void> {
  const [cobro] = await contexto.sql<ElCobro[]>`
    select c.cuenta_id::text as cuenta_id, c.cobrado_en, cu.tipo, m.nombre as mesa, cu.nombre,
           (to_jsonb(cu) ->> 'numero_de_llevar')::integer as numero_de_llevar, l.zona_horaria,
           to_char(l.hora_de_corte, 'HH24:MI') as hora_de_corte,
           (coalesce((select sum(x.precio_centimos * x.cantidad) from estook.linea_de_cuenta x
                       where x.cuenta_id = c.cuenta_id and x.quitada_en is null), 0)
            - coalesce((select sum(y.importe) from estook.cobro y
                         where y.cuenta_id = c.cuenta_id), 0))::integer as queda
      from estook.cobro c
      join estook.cuenta cu on cu.id = c.cuenta_id
      join estook.local l on l.id = c.local_id
      left join estook.mesa m on m.id = cu.mesa_id
     where c.id = ${cobroId}::uuid
  `;
  if (cobro === undefined) return;

  // **Lo que cubre este cobro**: sus platos y los de dentro de sus menús. Y si con él la cuenta queda
  // pagada, también lo que quede sin restar de la cuenta: la cobrada a partes iguales no dice platos,
  // y es la última parte la que se los lleva todos.
  const lineas = await contexto.sql<LineaQueSeVendio[]>`
    with suyas as (
      select cl.linea_id from estook.cobro_de_linea cl where cl.cobro_id = ${cobroId}::uuid
    )
    select x.id::text as id, x.plato_id::text as plato_id, x.menu_id::text as menu_id,
           x.parte_de::text as parte_de, x.nombre, x.precio_centimos, x.cantidad, x.peso_gramos,
           x.opciones
      from estook.linea_de_cuenta x
     where x.cuenta_id = ${cobro.cuenta_id}::uuid
       and x.quitada_en is null
       and not exists (select 1 from estook.linea_bajada b where b.linea_id = x.id)
       and (
         ${cobro.queda <= 0}
         or x.id in (select linea_id from suyas)
         or x.parte_de in (select linea_id from suyas)
       )
     order by x.pedida_en, x.id
  `;
  // El envío y el envase no son platos: no bajan nada ni salen en «Por producto» (0257, 0265).
  const deLaCarta = lineas.filter(
    (l) => !esUnSuplementoDelPedido({ platoId: l.plato_id, menuId: l.menu_id, nombre: l.nombre }),
  );
  if (deLaCarta.length === 0) return;

  const titulo = elTituloDeLaCuenta(cobro);
  const cuando = new Date(cobro.cobrado_en);
  await bajarLasLineas(
    contexto,
    localId,
    deLaCarta.map((l) => ({ ...l, importe: l.precio_centimos * l.cantidad })),
    {
      cobroId,
      cuentaId: cobro.cuenta_id,
      titulo,
      cuando,
      jornada: jornadaDe(cuando, cobro.zona_horaria, horaDeCorte(cobro.hora_de_corte)),
    },
  );
}

/** De dónde baja lo que baja: un cobro, o un pedido de una plataforma (sin cobro, 0193). */
interface LaBajada {
  readonly cobroId: string | null;
  readonly cuentaId: string;
  readonly titulo: string;
  readonly cuando: Date;
  readonly jornada: string;
}

/**
 * **Baja lo que llevan unas líneas**: cada producto, un movimiento en el libro, y cada línea, una vez en
 * `linea_bajada` con su importe. Lo mismo para un cobro que para un pedido de una plataforma.
 */
async function bajarLasLineas(
  contexto: Contexto,
  localId: string,
  lineas: readonly (LineaQueSeVendio & { readonly importe: number })[],
  de: LaBajada,
): Promise<void> {
  if (lineas.length === 0) return;
  const { titulo, cuando, jornada } = de;
  const libro = await elLibroQueBaja(contexto, localId);
  const aPeso = await losPlatosAPeso(contexto, localId);

  // ── Lo de cada plato, y lo de cada producto sumando los platos ─────────────────────
  const deCadaLinea = new Map<
    string,
    { estado: 'bajada' | 'sin_escandallo' | 'sin_plato'; faltan: number; platoId: string | null }
  >();
  const porProducto = new Map<string, { total: number; deCadaLinea: Map<string, number> }>();
  for (const linea of lineas) {
    if (linea.plato_id === null) {
      deCadaLinea.set(linea.id, { estado: 'sin_plato', faltan: 0, platoId: null });
      continue;
    }
    const receta = libro.recetaDelPlato.get(linea.plato_id);
    const baja = loQueBajaUnPlato(
      {
        cantidad: linea.cantidad,
        receta: receta === undefined ? null : { lineas: receta.lineas, raciones: receta.raciones },
        aPeso: aPeso.has(linea.plato_id),
        pesoGramos: linea.peso_gramos,
        opciones: lasOpciones(linea.opciones),
      },
      libro.libro,
    );
    deCadaLinea.set(linea.id, {
      estado: baja.sinEscandallo ? 'sin_escandallo' : 'bajada',
      faltan: Math.min(baja.faltan, 999),
      platoId: linea.plato_id,
    });
    for (const [productoId, cuanto] of baja.porProducto) {
      const suyo = porProducto.get(productoId) ?? {
        total: 0,
        deCadaLinea: new Map<string, number>(),
      };
      suyo.total += cuanto;
      suyo.deCadaLinea.set(linea.id, (suyo.deCadaLinea.get(linea.id) ?? 0) + cuanto);
      porProducto.set(productoId, suyo);
    }
  }

  // ── Al libro, un movimiento por producto. En orden de id: dos cobros a la vez no se cruzan ─────
  const costeDeCadaLinea = new Map<string, number | null>();
  for (const productoId of [...porProducto.keys()].sort()) {
    const suyo = porProducto.get(productoId);
    if (suyo === undefined) continue;
    const total = Number(suyo.total.toFixed(4));
    if (total <= 0) continue;
    const producto = await elProductoBloqueado(contexto, productoId);
    const lineasDelMovimiento = Object.fromEntries(
      [...suyo.deCadaLinea].map(([id, cuanto]) => [id, Number(cuanto.toFixed(4))]),
    );
    const apuntado = await apuntar(contexto, producto, {
      tipo: 'consumo',
      cantidad: -total,
      motivo: `Vendido · ${titulo}`,
      origen: 'venta',
      // Un pedido de una plataforma no tiene cobro: va por su cuenta (0193).
      referencia:
        de.cobroId === null
          ? { reparto: de.cuentaId, cuenta: de.cuentaId, lineas: lineasDelMovimiento }
          : { cobro: de.cobroId, cuenta: de.cuentaId, lineas: lineasDelMovimiento },
      esEjemplo: producto.esEjemplo,
      cuando,
    });
    // Lo que costó: lo que salió, al coste medio de ese momento. Sin coste, no se inventa.
    const coste = apuntado.antes.coste;
    for (const [lineaId, cuanto] of suyo.deCadaLinea) {
      const antes = costeDeCadaLinea.get(lineaId);
      if (antes === null) continue;
      costeDeCadaLinea.set(lineaId, coste > 0 ? (antes ?? 0) + cuanto * coste : null);
    }
  }

  for (const linea of lineas) {
    const suya = deCadaLinea.get(linea.id);
    if (suya === undefined) continue;
    const coste = suya.estado === 'bajada' ? (costeDeCadaLinea.get(linea.id) ?? null) : null;
    const costeEntero = coste === null ? null : enMilesimasEnteras(coste);
    const ahora = contexto.ahora.toISOString();
    if (de.cobroId !== null) {
      await contexto.sql`
        insert into estook.linea_bajada
          (linea_id, local_id, cobro_id, plato_id, menu_id, menu_de, nombre, cantidad,
           importe_centimos, estado, coste_milesimas, faltan, jornada, bajada_en)
        values (${linea.id}::uuid, ${localId}::uuid, ${de.cobroId}::uuid, ${suya.platoId}::uuid,
                ${linea.menu_id}::uuid, ${linea.parte_de}::uuid, ${linea.nombre}, ${linea.cantidad},
                ${linea.importe}, ${suya.estado}, ${costeEntero}, ${suya.faltan},
                ${jornada}::date, ${ahora}::timestamptz)
        on conflict (linea_id) do nothing
      `;
    } else {
      // Sin cobro, con su cuenta de reparto (0169).
      await contexto.sql`
        insert into estook.linea_bajada
          (linea_id, local_id, cuenta_id, plato_id, nombre, cantidad, importe_centimos, estado,
           coste_milesimas, faltan, jornada, bajada_en)
        values (${linea.id}::uuid, ${localId}::uuid, ${de.cuentaId}::uuid, ${suya.platoId}::uuid,
                ${linea.nombre}, ${linea.cantidad}, ${linea.importe}, ${suya.estado},
                ${costeEntero}, ${suya.faltan}, ${jornada}::date, ${ahora}::timestamptz)
        on conflict (linea_id) do nothing
      `;
    }
  }
}

// ═══ El pedido de una plataforma (0193) ═════════════════════════════════════════════

/** Lo de cada línea, como lo dejó la cola. Lo que no tiene forma, no cuenta. */
function lasPartesDelReparto(guardadas: unknown): ReadonlyMap<string, ParteDelReparto> {
  const partes = new Map<string, ParteDelReparto>();
  if (!Array.isArray(guardadas)) return partes;
  for (const cruda of guardadas as unknown[]) {
    const p = comoObjeto(cruda);
    const linea = p?.['linea'];
    const plato = p?.['plato'];
    const importe = Number(p?.['importe']);
    const opciones = p?.['opciones'];
    if (typeof linea !== 'string' || !Number.isInteger(importe) || importe < 0) continue;
    partes.set(linea, {
      linea,
      plato: typeof plato === 'string' ? plato : null,
      opciones: Array.isArray(opciones) ? (opciones as unknown[]) : [],
      importe,
    });
  }
  return partes;
}

interface LaCuentaDelReparto {
  readonly abierta_en: Date | string;
  readonly tipo: string;
  readonly nombre: string | null;
  readonly zona_horaria: string;
  readonly hora_de_corte: string;
}

async function laCuentaDelReparto(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<LaCuentaDelReparto | undefined> {
  const [cuenta] = await contexto.sql<LaCuentaDelReparto[]>`
    select cu.abierta_en, cu.tipo, cu.nombre, l.zona_horaria,
           to_char(l.hora_de_corte, 'HH24:MI') as hora_de_corte
      from estook.cuenta cu
      join estook.local l on l.id = cu.local_id
     where cu.id = ${cuentaId}::uuid and cu.local_id = ${localId}::uuid
  `;
  return cuenta;
}

/**
 * **Los platos de un pedido de una plataforma bajan al aceptarlo** (la A de Richi): lo de cada uno, con
 * su parte del total del pedido. Va en la jornada en que se aceptó.
 */
async function restarUnReparto(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  guardadas: unknown,
): Promise<void> {
  const cuenta = await laCuentaDelReparto(contexto, localId, cuentaId);
  if (cuenta === undefined) return;
  const partes = lasPartesDelReparto(guardadas);
  if (partes.size === 0) return;
  const filas = await contexto.sql<{ id: string; nombre: string; cantidad: number }[]>`
    select x.id::text as id, x.nombre, x.cantidad
      from estook.linea_de_cuenta x
     where x.cuenta_id = ${cuentaId}::uuid
       and x.quitada_en is null
       and x.id = any (${comoLista([...partes.keys()])}::text::uuid[])
       and not exists (select 1 from estook.linea_bajada b where b.linea_id = x.id)
     order by x.pedida_en, x.id
  `;
  const lineas = filas.flatMap((f) => {
    const parte = partes.get(f.id);
    if (parte === undefined) return [];
    return [
      {
        id: f.id,
        plato_id: parte.plato,
        menu_id: null,
        parte_de: null,
        nombre: f.nombre,
        precio_centimos: 0,
        cantidad: f.cantidad,
        peso_gramos: null,
        opciones: parte.opciones,
        importe: parte.importe,
      },
    ];
  });
  const cuando = new Date(cuenta.abierta_en);
  await bajarLasLineas(contexto, localId, lineas, {
    cobroId: null,
    cuentaId,
    titulo: elTituloDeLaCuenta({ tipo: cuenta.tipo, mesa: null, nombre: cuenta.nombre }),
    cuando,
    jornada: jornadaDe(cuando, cuenta.zona_horaria, horaDeCorte(cuenta.hora_de_corte)),
  });
}

/**
 * **El pedido que canceló la plataforma** (Richi, 17-dic: «el gris»): todo lo que bajó vuelve, porque
 * no fue una venta; y lo que la caja dice que se llegó a hacer sale a merma, «Pedido cancelado», en la
 * misma cantidad que bajó. Nunca más de lo que hay.
 */
async function deshacerUnReparto(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<void> {
  const cuenta = await laCuentaDelReparto(contexto, localId, cuentaId);
  if (cuenta === undefined) return;
  const [cancelacion] = await contexto.sql<{ hechas: unknown }[]>`
    select hechas from estook.cancelacion_de_reparto
     where cuenta_id = ${cuentaId}::uuid and local_id = ${localId}::uuid
  `;
  const hechas = new Set(
    Array.isArray(cancelacion?.hechas)
      ? (cancelacion.hechas as unknown[]).filter((h): h is string => typeof h === 'string')
      : [],
  );
  const movimientos = await contexto.sql<MovimientoDelCobro[]>`
    select m.id::text as id, m.producto_id::text as producto_id, m.cantidad::text as cantidad,
           m.referencia -> 'lineas' as lineas
      from estook.movimiento_de_stock m
     where m.local_id = ${localId}::uuid
       and m.ocurrido_en >= ${new Date(cuenta.abierta_en).toISOString()}::timestamptz - interval '1 day'
       and m.tipo = 'consumo' and m.origen = 'venta' and m.cantidad < 0
       and m.referencia ? 'reparto' and m.referencia ->> 'reparto' = ${cuentaId}
       and not exists (
         select 1 from estook.movimiento_de_stock a
          where a.producto_id = m.producto_id
            and a.referencia ? 'anula' and a.referencia ->> 'anula' = m.id::text
       )
     order by m.producto_id, m.id
  `;
  const aMerma = new Map<string, number>();
  for (const m of movimientos) {
    const vuelve = Number((-Number(m.cantidad)).toFixed(4));
    if (vuelve <= 0) continue;
    const producto = await elProductoBloqueado(contexto, m.producto_id);
    await apuntar(contexto, producto, {
      tipo: 'consumo',
      cantidad: vuelve,
      motivo: 'Vuelve · pedido cancelado',
      origen: 'venta',
      referencia: { anula: m.id, reparto: cuentaId },
      esEjemplo: producto.esEjemplo,
    });
    for (const [lineaId, cuanto] of Object.entries(m.lineas ?? {})) {
      if (hechas.has(lineaId)) aMerma.set(m.producto_id, (aMerma.get(m.producto_id) ?? 0) + cuanto);
    }
  }
  const titulo = elTituloDeLaCuenta({ tipo: cuenta.tipo, mesa: null, nombre: cuenta.nombre });
  let merma = 0;
  for (const productoId of [...aMerma.keys()].sort()) {
    const cuanto = Number((aMerma.get(productoId) ?? 0).toFixed(4));
    if (cuanto <= 0) continue;
    const producto = await elProductoBloqueado(contexto, productoId);
    const hay = await loQueHay(contexto, producto.id);
    const sale = Math.min(cuanto, Number(hay.cantidad));
    if (!(sale > 0)) continue;
    const { valor } = await apuntarUnaMerma(contexto, producto, {
      cuanto: sale,
      motivo: 'pedido_cancelado',
      detalle: `Pedido cancelado · ${titulo}`.slice(0, 400),
      costeMilesimas: hay.coste,
      origen: 'sala',
    });
    merma += valor;
  }
  // Lo que costó, en su cancelación: la lista de pedidos del día lo enseña sin buscar en el almacén.
  await contexto.sql`
    update estook.cancelacion_de_reparto set merma_centimos = ${merma}
     where cuenta_id = ${cuentaId}::uuid and local_id = ${localId}::uuid
  `;
}

// ═══ Lo hecho y no cobrado (0199, 27) ═══════════════════════════════════════════════

/** Un plato de la cuenta y cuántas de sus unidades estaban hechas. */
export interface LoHechoDeUnaLinea {
  readonly linea: {
    readonly id: string;
    readonly plato_id: string | null;
    readonly nombre: string;
    readonly peso_gramos: number | null;
    /** Lo elegido al pedir, congelado en la línea: «sin cebolla» no gasta cebolla. */
    readonly opciones: unknown;
  };
  readonly cuantas: number;
}

/**
 * **Lo que ya estaba hecho y no se cobra, a merma**: al quitar un plato, al cambiarlo (0132) y al anular
 * una mesa. Como baja lo vendido: lo que lleva su escandallo, con lo elegido al pedir, y **aunque el
 * almacén diga que no queda** (se gastó igual; que conste en negativo es la pista de que falta algo por
 * apuntar). Un movimiento por producto, en orden de id: dos a la vez no se cruzan.
 *
 * **Nada para el servicio**: va en un punto de guardado aparte. Si falla —una receta rara, o la API antes
 * que la 0178—, el plato se quita igual, queda dicho que estaba hecho y el fallo se apunta en Sentry.
 *
 * Devuelve cuántos productos ha apuntado.
 */
export async function aMermaLoHecho(
  contexto: Contexto,
  localId: string,
  hecho: readonly LoHechoDeUnaLinea[],
  lo: { readonly motivo: 'hecho_y_no_cobrado' | 'cambio_del_cliente'; readonly donde: string },
): Promise<number> {
  if (hecho.length === 0) return 0;
  try {
    return await enUnPuntoDeGuardado(contexto, (aparte) =>
      // Como el sistema (0178): quien lo quita no tiene por qué llevar las mermas.
      enNombreDelSistema(aparte, () => apuntarLoHecho(aparte, localId, hecho, lo)),
    );
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'lo hecho y no cobrado no se ha apuntado en merma',
      correlacionId: contexto.correlacionId,
      extra: { motivo: lo.motivo, lineas: hecho.map((h) => h.linea.id).join(', ') },
    });
    return 0;
  }
}

async function apuntarLoHecho(
  contexto: Contexto,
  localId: string,
  hecho: readonly LoHechoDeUnaLinea[],
  lo: { readonly motivo: 'hecho_y_no_cobrado' | 'cambio_del_cliente'; readonly donde: string },
): Promise<number> {
  await contexto.sql`
    update estook.linea_de_cuenta l
       set hechas = least(x.cuantas, l.cantidad)
      from jsonb_to_recordset(${JSON.stringify(
        hecho.map((h) => ({ id: h.linea.id, cuantas: h.cuantas })),
      )}::text::jsonb) as x(id uuid, cuantas integer)
     where l.id = x.id and l.local_id = ${localId}::uuid
  `;
  const deVerdad = hecho.filter((h) => h.cuantas > 0 && h.linea.plato_id !== null);
  if (deVerdad.length === 0) return 0;

  const libro = await elLibroQueBaja(contexto, localId);
  const aPeso = await losPlatosAPeso(contexto, localId);
  const porProducto = new Map<string, { total: number; platos: string[] }>();
  for (const { linea, cuantas } of deVerdad) {
    const platoId = linea.plato_id ?? '';
    const receta = libro.recetaDelPlato.get(platoId);
    const baja = loQueBajaUnPlato(
      {
        cantidad: cuantas,
        receta: receta === undefined ? null : { lineas: receta.lineas, raciones: receta.raciones },
        aPeso: aPeso.has(platoId),
        pesoGramos: linea.peso_gramos,
        opciones: lasOpciones(linea.opciones),
      },
      libro.libro,
    );
    for (const [productoId, cuanto] of baja.porProducto) {
      const suyo = porProducto.get(productoId) ?? { total: 0, platos: [] };
      suyo.total += cuanto;
      suyo.platos.push(`${String(cuantas)} ${linea.nombre}`);
      porProducto.set(productoId, suyo);
    }
  }

  let apuntados = 0;
  for (const productoId of [...porProducto.keys()].sort()) {
    const suyo = porProducto.get(productoId);
    const cuanto = Number((suyo?.total ?? 0).toFixed(4));
    if (suyo === undefined || cuanto <= 0) continue;
    const producto = await elProductoBloqueado(contexto, productoId);
    const hay = await loQueHay(contexto, producto.id);
    await apuntarUnaMerma(contexto, producto, {
      cuanto,
      motivo: lo.motivo,
      detalle: `${lo.donde} · ${suyo.platos.join(', ')}`.slice(0, 400),
      costeMilesimas: hay.coste,
      origen: 'sala',
    });
    apuntados += 1;
  }
  return apuntados;
}

/** Un objeto leído de la base, para mirar sus campos sin fiarse de su forma. */
function comoObjeto(valor: unknown): Readonly<Record<string, unknown>> | null {
  return typeof valor === 'object' && valor !== null ? (valor as Record<string, unknown>) : null;
}

/** Lo que se eligió al pedir, como lo congeló la línea. Lo que no se entiende, no resta nada. */
function lasOpciones(opciones: unknown): OpcionQueBaja[] {
  if (!Array.isArray(opciones)) return [];
  return opciones.map((cruda: unknown) => {
    const o = comoObjeto(cruda);
    const anade = comoObjeto(o?.['anade']);
    const productoId = anade?.['productoId'];
    const unidad = anade?.['unidad'];
    const cantidad = Number(anade?.['cantidad']);
    const quita = o?.['quita'];
    return {
      anade:
        typeof productoId === 'string' && esUnidadDeUso(unidad) && cantidad > 0
          ? { productoId, cantidad, unidad }
          : null,
      quita: typeof quita === 'string' ? quita : null,
    };
  });
}

/** Los platos que se venden a peso: su escandallo es para un kilo. */
async function losPlatosAPeso(contexto: Contexto, localId: string): Promise<ReadonlySet<string>> {
  const filas = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.plato where local_id = ${localId}::uuid and a_peso
  `;
  return new Set(filas.map((f) => f.id));
}

/** Las recetas, las elaboraciones y los productos con su unidad. */
export async function elLibroQueBaja(
  contexto: Contexto,
  localId: string,
): Promise<{
  readonly libro: LibroQueBaja;
  readonly recetaDelPlato: Awaited<ReturnType<typeof elLibroDelLocal>>['recetaDelPlato'];
}> {
  const elLibro = await elLibroDelLocal(contexto, localId, false);
  const productos = new Map<string, ProductoQueBaja>(
    [...elLibro.productos.values()].map((p) => [
      p.id,
      {
        id: p.id,
        unidad: p.unidad,
        contenido: p.contenido ?? null,
      },
    ]),
  );
  return {
    libro: { productos, elaboraciones: elLibro.libro.elaboraciones },
    recetaDelPlato: elLibro.recetaDelPlato,
  };
}

// ═══ Devolver lo que salió ═════════════════════════════════════════════════════════

interface MovimientoDelCobro {
  readonly id: string;
  readonly producto_id: string;
  readonly cantidad: string;
  readonly lineas: Record<string, number> | null;
}

/** Lo que restó un cobro, y que no se ha devuelto ya entero. */
async function loQueRestoElCobro(
  contexto: Contexto,
  cobroId: string,
): Promise<MovimientoDelCobro[]> {
  return contexto.sql<MovimientoDelCobro[]>`
    select m.id::text as id, m.producto_id::text as producto_id, m.cantidad::text as cantidad,
           m.referencia -> 'lineas' as lineas
      from estook.movimiento_de_stock m
     -- Lo de su local, desde el cobro: por dentro del texto no puede usar su índice (0205).
     where m.local_id = (select c.local_id from estook.cobro c where c.id = ${cobroId}::uuid)
       and m.ocurrido_en >= (select c.cobrado_en - interval '1 day' from estook.cobro c
                              where c.id = ${cobroId}::uuid)
       and m.tipo = 'consumo' and m.origen = 'venta' and m.cantidad < 0
       and m.referencia ? 'cobro' and m.referencia ->> 'cobro' = ${cobroId}
       and not exists (
         select 1 from estook.movimiento_de_stock a
          where a.producto_id = m.producto_id
            and a.referencia ? 'anula' and a.referencia ->> 'anula' = m.id::text
       )
     order by m.producto_id, m.id
  `;
}

/** Lo que ya volvió de un movimiento, sin anularlo entero. */
async function loQueYaVolvio(contexto: Contexto, m: MovimientoDelCobro): Promise<number> {
  const filas = await contexto.sql<{ volvio: string | null }[]>`
    select coalesce(sum(v.cantidad), 0)::text as volvio from estook.movimiento_de_stock v
     where v.producto_id = ${m.producto_id}::uuid and v.id > ${m.id}::bigint
       and v.referencia ->> 'vuelve_de' = ${m.id}
  `;
  return Number(filas[0]?.volvio ?? 0);
}

/**
 * **El ticket anulado** (Anexo 4.5): nunca debió existir —se cobró la mesa que no era—, así que todo
 * lo que restó vuelve, a sus lotes, con una línea que lo anula. Si después se cobra la mesa buena,
 * restará lo suyo una sola vez.
 */
async function devolverUnCobro(contexto: Contexto, cobroId: string): Promise<void> {
  // **Si sus platos se pagaron en varios tickets** (0212), vuelve solo lo de este: de «4 Cañas», la que
  // pagó el ticket anulado, y no las cuatro que restó el primero que se cobró.
  const lasSuyas = await loSuyoDelCobro(contexto, cobroId);
  if (lasSuyas !== null) {
    await devolverUnasUnidades(contexto, cobroId, lasSuyas, 'Vuelve · ticket anulado');
    return;
  }
  for (const m of await loQueRestoElCobro(contexto, cobroId)) {
    // Lo que ya volvió de este movimiento por «Se cobró de más» no vuelve otra vez.
    const volvio = await loQueYaVolvio(contexto, m);
    const vuelve = Number((-Number(m.cantidad) - volvio).toFixed(4));
    if (vuelve <= 0) continue;
    const producto = await elProductoBloqueado(contexto, m.producto_id);
    await apuntar(contexto, producto, {
      tipo: 'consumo',
      cantidad: vuelve,
      motivo: 'Vuelve · ticket anulado',
      origen: 'venta',
      // Entero, lo anula y vuelve a sus lotes. Si ya volvió una parte, lo que queda vuelve como
      // parte: sus lotes no se tocan, para no devolverles dos veces lo mismo.
      referencia:
        volvio > 0 ? { vuelve_de: m.id, cobro: cobroId } : { anula: m.id, cobro: cobroId },
      esEjemplo: producto.esEjemplo,
    });
  }
}

/**
 * **Lo devuelto con «Se cobró de más»** (0149, la A de Richi): se cobraron tres cañas y se sirvieron
 * dos. Lo que no salió de la barra vuelve; con los demás motivos («Mal hecho», «No lo quiso»), no: ese
 * plato salió y se gastó.
 */
async function devolverLoCobradoDeMas(
  contexto: Contexto,
  cobroId: string,
  partes: PartesDevueltas['partes'],
): Promise<void> {
  const conCantidad = partes.filter((p) => p.cantidad > 0);
  if (conCantidad.length === 0) return;

  // Qué plato es cada línea del ticket, y los de dentro de su menú que no salen en él.
  const sitios = await contexto.sql<
    { linea_id: string; posicion: number | null; parte_de: string | null; cantidad: number }[]
  >`
    select cl.linea_id::text as linea_id, cl.posicion, x.parte_de::text as parte_de, x.cantidad
      from estook.cobro_de_linea cl join estook.linea_de_cuenta x on x.id = cl.linea_id
     where cl.cobro_id = ${cobroId}::uuid
  `;
  const devueltas = new Map<string, { devueltas: number; de: number }>();
  for (const p of conCantidad) {
    const elPlato = sitios.find((s) => s.posicion === p.linea);
    if (elPlato === undefined) continue;
    devueltas.set(elPlato.linea_id, { devueltas: p.cantidad, de: elPlato.cantidad });
    // Los platos de su menú van con él, en la misma proporción.
    for (const dentro of sitios.filter(
      (s) => s.parte_de === elPlato.linea_id && s.posicion === null,
    )) {
      devueltas.set(dentro.linea_id, {
        devueltas: (p.cantidad / elPlato.cantidad) * dentro.cantidad,
        de: dentro.cantidad,
      });
    }
  }
  await devolverUnasUnidades(contexto, cobroId, devueltas, 'Vuelve · se cobró de más');
}

/** De cada línea, cuántas unidades vuelven y de cuántas se restó. */
type LoQueVuelveDeCadaLinea = ReadonlyMap<
  string,
  { readonly devueltas: number; readonly de: number }
>;

/**
 * **Lo que pagó un cobro que se anula, si sus platos se pagaron en más de uno** (0212). El almacén resta
 * un plato entero con el primer cobro que lo lleva («4 Cañas», aunque se pague una), y la cuenta a partes
 * iguales, con la última parte. Nulo si no hay nada repartido: entonces vuelve todo lo que restó, a sus
 * lotes, como siempre.
 */
async function loSuyoDelCobro(
  contexto: Contexto,
  cobroId: string,
): Promise<LoQueVuelveDeCadaLinea | null> {
  const filas = await contexto.sql<
    {
      linea_id: string;
      parte_de: string | null;
      cantidad: number;
      unidades: number | null;
      la_resto_este: boolean;
      de_otro: boolean;
      a_partes: boolean;
    }[]
  >`
    with este as (
      select c.id, c.cuenta_id, c.parte from estook.cobro c where c.id = ${cobroId}::uuid
    ), otros as (
      -- Los demás cobros de la cuenta que siguen valiendo.
      select c.id from estook.cobro c join este e on e.cuenta_id = c.cuenta_id
       where c.id <> e.id
         and not exists (select 1 from facturacion.anulacion a where a.documento_id = c.documento_id)
    )
    select x.id::text as linea_id, x.parte_de::text as parte_de, x.cantidad,
           (select coalesce(cl.cantidad, x.cantidad) from estook.cobro_de_linea cl
             where cl.linea_id = x.id and cl.cobro_id = (select id from este) and not cl.al_saldar
           ) as unidades,
           b.cobro_id = (select id from este) as la_resto_este,
           exists (select 1 from estook.cobro_de_linea cl
                    where cl.linea_id = x.id and cl.cobro_id <> (select id from este)
                      and not cl.al_saldar) as de_otro,
           -- Pagada con partes o importes: no es de ningún cobro mientras quede otro en pie.
           not exists (select 1 from estook.cobro_de_linea cl
                        where cl.linea_id = x.id and not cl.al_saldar)
             and exists (select 1 from otros) as a_partes
      from estook.linea_de_cuenta x
      join estook.linea_bajada b on b.linea_id = x.id
     where x.cuenta_id = (select cuenta_id from este)
  `;
  const repartido = filas.some(
    (f) =>
      (f.unidades !== null && (!f.la_resto_este || f.unidades < f.cantidad)) ||
      (f.unidades === null && f.la_resto_este && (f.de_otro || f.a_partes) && f.parte_de === null),
  );
  // La última parte en pie se anula y el género lo restó otra: también hay que ir a buscarlo.
  const loRestoOtro = filas.some(
    (f) => f.unidades === null && !f.de_otro && !f.a_partes && !f.la_resto_este,
  );
  if (!repartido && !loRestoOtro) return null;
  const suyas = new Map<string, { devueltas: number; de: number }>();
  for (const f of filas) {
    const cuantas = f.unidades ?? (f.de_otro || f.a_partes || f.parte_de !== null ? 0 : f.cantidad);
    if (cuantas > 0) suyas.set(f.linea_id, { devueltas: cuantas, de: f.cantidad });
  }
  // Los platos de un menú van con él, en la misma proporción.
  for (const f of filas) {
    if (f.parte_de === null || suyas.has(f.linea_id)) continue;
    const menu = suyas.get(f.parte_de);
    if (menu === undefined) continue;
    suyas.set(f.linea_id, {
      devueltas: (menu.devueltas / menu.de) * f.cantidad,
      de: f.cantidad,
    });
  }
  return suyas;
}

/**
 * Vuelven al almacén unas unidades de unos platos, lo restara el cobro que lo restara (0212): el plato
 * pagado en dos tickets lo restó el primero, y la devolución puede ser del segundo.
 */
async function devolverUnasUnidades(
  contexto: Contexto,
  cobroId: string,
  devueltas: LoQueVuelveDeCadaLinea,
  motivo: string,
): Promise<void> {
  if (devueltas.size === 0) return;
  const losQueRestaron = await contexto.sql<{ cobro_id: string }[]>`
    select distinct b.cobro_id::text as cobro_id
      from estook.linea_bajada b
     where b.linea_id = any (${comoLista([...devueltas.keys()])}::text::uuid[]) and b.cobro_id is not null
  `;
  const movimientos: MovimientoDelCobro[] = [];
  for (const { cobro_id } of losQueRestaron) {
    movimientos.push(...(await loQueRestoElCobro(contexto, cobro_id)));
  }
  // En orden de id de producto: dos devoluciones a la vez no se cruzan.
  movimientos.sort(
    (a, b) => a.producto_id.localeCompare(b.producto_id) || Number(a.id) - Number(b.id),
  );
  for (const m of movimientos) {
    let vuelve = 0;
    for (const [lineaId, cuanto] of Object.entries(m.lineas ?? {})) {
      const suya = devueltas.get(lineaId);
      if (suya !== undefined) vuelve += loQueVuelve(cuanto, suya.devueltas, suya.de);
    }
    // Nunca más de lo que se restó y no ha vuelto ya.
    vuelve = Number(
      Math.min(vuelve, -Number(m.cantidad) - (await loQueYaVolvio(contexto, m))).toFixed(4),
    );
    if (vuelve <= 0) continue;
    const producto = await elProductoBloqueado(contexto, m.producto_id);
    await apuntar(contexto, producto, {
      tipo: 'consumo',
      cantidad: vuelve,
      motivo,
      origen: 'venta',
      // Una parte: no se marca como anulado entero, y sus lotes no se tocan (un recuento lo cuadra).
      referencia: { vuelve_de: m.id, cobro: cobroId },
      esEjemplo: producto.esEjemplo,
    });
  }
}
