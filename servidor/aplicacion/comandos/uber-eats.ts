import { lasPartesDelPedido } from '../el-almacen-de-las-plataformas.ts';
import { congelarLoQueSeLleva, hayLoDeLasPlataformas } from '../lo-de-las-plataformas.ts';
import { bajarLoPendiente, ponerElRepartoEnLaCola } from '../lo-vendido.ts';
import { z } from 'zod';
import {
  MINUTOS_QUE_DURA_EL_RETRASO,
  MOTIVOS_DE_RECHAZO_DE_UBER,
  PAUSAS_DE_UBER,
  RETRASOS_DE_UBER,
  hastaCuandoSePausa,
  type MotivoDeRechazoDeUber,
  type PausaDeUber,
} from '@estook/dominio';
import type { PlatoDeUberGuardado, Uber } from '../../infraestructura/uber.ts';
import { adondeVaLoDelReparto } from '../adonde-va-lo-del-reparto.ts';
import { tocarElServicio } from '../al-segundo.ts';
import { laBebidaSaleConElPedido } from '../la-bebida-sale-con-el-pedido.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elNombreDeQuien, alPapelSinPararElServicio } from '../impresion.ts';
import { enNombreDelSistema } from '../pago.ts';
import { apuntarEnLaMesa, elLocalDelServicio, laCuentaAbierta, laJornadaDeHoy } from '../sala.ts';
import { losMinutosDeLlevar } from '../los-minutos-de-llevar.ts';
import { lasIntegracionesDelLocal, type LasIntegraciones } from '../consultas/para-llevar.ts';
import {
  NOMBRE_DE_LA_LINEA_DEL_TOTAL,
  activarEnUber,
  borrarLasConexiones,
  elTokenDeEstook,
  elTokenDelDueno,
  elUber,
  enCristiano,
  hayUberEnLaBase,
  laTiendaConectada,
  laTiendaDeUber,
  mandarElTiempoAUber,
  sePuedeVolverA,
  unEstadoAlAzar,
} from '../uber-eats.ts';
import { apuntarLaPausaSinFin } from '../las-pausas.ts';
import { olvidarQueSeSolto } from '../uber-soltado.ts';
import { laNotaConSuAlergia, laNotaDelPedido, loQueCabeEnUnaNota } from '../la-nota-del-reparto.ts';

/**
 * **Uber Eats** (M29 · 1 · 2; decisiones 0180 y 0183): lo que se hace desde Estook TPV y desde Estook.
 *
 *   empezar_a_conectar_uber      «Entrar en Uber Eats»: la dirección de Uber para decir que sí
 *   conectar_la_tienda_de_uber   «Conectar esta tienda»: Estook pasa a aceptar sus pedidos
 *   desconectar_uber             la suelta en Uber y aquí
 *   guardar_lo_de_uber           «Aceptar solos»
 *   aceptar_pedido_de_uber       abre su cuenta de reparto y la manda a cocina
 *   rechazar_pedido_de_uber      con uno de los cuatro motivos
 *   recogido_por_uber            «Ya lo recogió»: sale de Acabados
 *   pausar_la_tienda_de_uber     15 min, 30, 1 hora, hasta mañana o hasta que la abra el local (0265)
 *   abrir_la_tienda_de_uber      «Volver a abrir»
 *   retrasar_la_tienda_de_uber   «Vamos con retraso»: +10, +20 o +30 min durante una hora
 *   guardar_el_aviso_de_llevar   dónde suena y si se imprime al aceptar
 *
 * «Listo» es el de siempre (`listo_para_llevar`), que con un pedido de Uber se lo dice a Uber.
 */

const id = z.guid();
const pedidoId = z.string().trim().min(1).max(80);

// ═══ Conectar ══════════════════════════════════════════════════════════════════

export const empezarAConectarUber = comando<{ volver_a: string }, { direccion: string }>({
  nombre: 'empezar_a_conectar_uber',
  entrada: z.object({ volver_a: z.string().trim().min(8).max(300) }).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],
  deEstookTpv: true,

  async ejecutar(contexto, entrada) {
    const uber = elUber(contexto);
    const localId = elLocalDelServicio(contexto);
    if (!sePuedeVolverA(entrada.volver_a)) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Solo se vuelve a Estook o a Estook TPV.',
      });
    }
    const estado = unEstadoAlAzar();
    await borrarLasConexiones(contexto, localId);
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        insert into estook.conexion_con_uber (estado, local_id, persona_id, volver_a, creada_en)
        values (${estado}, ${localId}::uuid, ${contexto.personaId}::uuid, ${entrada.volver_a},
                ${contexto.ahora.toISOString()}::timestamptz)
      `,
    );
    return { direccion: uber.direccionParaConectar(uber.vuelta, estado) };
  },
});

export interface TiendaConectada {
  readonly nombre: string;
}

export const conectarLaTiendaDeUber = comando<{ tienda_id: string }, TiendaConectada>({
  nombre: 'conectar_la_tienda_de_uber',
  entrada: z.object({ tienda_id: z.string().trim().min(1).max(80) }).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],
  deEstookTpv: true,

  async ejecutar(contexto, entrada) {
    const uber = elUber(contexto);
    const localId = elLocalDelServicio(contexto);
    const { token, tiendas } = await elTokenDelDueno(contexto, localId);
    const tienda = tiendas.find((t) => t.id === entrada.tienda_id);
    if (tienda === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa tienda no es de tu cuenta de Uber Eats.',
      });
    }
    const [deOtro] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ local_id: string }[]>`
        select local_id::text as local_id from estook.tienda_de_uber
         where tienda_id = ${tienda.id} and entorno = ${uber.entorno}
           and local_id <> ${localId}::uuid
      `,
    );
    if (deOtro !== undefined) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Esa tienda ya está conectada a otro local de Estook: cada local conecta la suya.',
      });
    }
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        insert into estook.tienda_de_uber
          (local_id, tienda_id, entorno, nombre, conectada_en, conectada_por)
        values (${localId}::uuid, ${tienda.id}, ${uber.entorno}, ${tienda.nombre},
                ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId}::uuid)
        on conflict (local_id) do update
           set tienda_id = excluded.tienda_id, entorno = excluded.entorno,
               nombre = excluded.nombre, conectada_en = excluded.conectada_en,
               conectada_por = excluded.conectada_por, pausada_hasta = null,
               retraso_minutos = null, retraso_hasta = null, tiempo_mandado = null
      `,
    );
    await olvidarQueSeSolto(contexto, localId);
    // El token del dueño se usa aquí y se tira con la conexión a medias.
    await borrarLasConexiones(contexto, localId);
    // Si Uber dice que no, el fallo deshace lo de arriba: la tienda y el token siguen para reintentar.
    await activarEnUber(contexto, uber, token, tienda.id, localId);
    // El tiempo de Ajustes, a Uber: con él manda al repartidor.
    await mandarElTiempoAUber(
      contexto,
      localId,
      (await losMinutosDeLlevar(contexto, localId)).preparacion,
    );
    await tocarElServicio(contexto, localId);
    return { nombre: tienda.nombre };
  },
});

export const desconectarUber = comando<Record<string, never>, { desconectada: boolean }>({
  nombre: 'desconectar_uber',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaDeUber(contexto, localId);
    // «Ya no lo uso»: la que se soltó sola deja de salir en Ajustes (0272).
    await olvidarQueSeSolto(contexto, localId);
    if (tienda === null) return { desconectada: false };
    // Se suelta aquí antes de decírselo a Uber: así, cuando Uber avisa de que se ha soltado, ya no está y
    // nadie recibe un «se ha desconectado» de algo que acaba de pedir. Si Uber no contesta, se deshace.
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`delete from estook.tienda_de_uber where local_id = ${localId}::uuid`,
    );
    const uber = contexto.uber ?? null;
    if (uber !== null && uber.entorno === tienda.entorno) {
      try {
        await uber.desactivar(tienda.tiendaId);
      } catch (fallo) {
        // Si Uber ya no la tenía, ya está suelta: aquí se suelta igual.
        if (!(fallo instanceof Error && fallo.name === 'UberNoLoAcepta')) {
          enCristiano(contexto, fallo, 'desconectar');
        }
      }
    }
    await tocarElServicio(contexto, localId);
    return { desconectada: true };
  },
});

export const guardarLoDeUber = comando<{ aceptar_solos: boolean }, { aceptarSolos: boolean }>({
  nombre: 'guardar_lo_de_uber',
  entrada: z.object({ aceptar_solos: z.boolean() }).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    await laTiendaConectada(contexto, localId);
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.tienda_de_uber set aceptar_solos = ${entrada.aceptar_solos}
         where local_id = ${localId}::uuid
      `,
    );
    await tocarElServicio(contexto, localId);
    return { aceptarSolos: entrada.aceptar_solos };
  },
});

// ═══ Aceptar y rechazar ════════════════════════════════════════════════════════

interface ElPedidoNuevo {
  readonly id: string;
  readonly codigo: string;
  readonly estado: string;
  readonly cuentaId: string | null;
  readonly cliente: string | null;
  readonly programado: boolean;
  readonly paraCuando: string | null;
  readonly platos: readonly PlatoDeUberGuardado[];
  readonly notas: string | null;
  readonly totalCentimos: number | null;
}

async function elPedidoDelLocal(
  contexto: Contexto,
  localId: string,
  pedido: string,
): Promise<ElPedidoNuevo> {
  if (!(await hayUberEnLaBase(contexto))) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese pedido no está en este local.' });
  }
  const [fila] = await contexto.sql<
    {
      id: string;
      codigo: string;
      estado: string;
      cuenta_id: string | null;
      cliente: string | null;
      programado: boolean;
      para_cuando: string | null;
      platos: PlatoDeUberGuardado[];
      notas: string | null;
      total_centimos: number | null;
    }[]
  >`
    select id, codigo, estado, cuenta_id::text as cuenta_id, cliente, programado,
           to_char(para_cuando at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as para_cuando,
           platos, notas, total_centimos
      from estook.pedido_de_uber
     where id = ${pedido} and local_id = ${localId}::uuid
       for update
  `;
  if (fila === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese pedido no está en este local.' });
  }
  return {
    id: fila.id,
    codigo: fila.codigo,
    estado: fila.estado,
    cuentaId: fila.cuenta_id,
    cliente: fila.cliente,
    programado: fila.programado,
    paraCuando: fila.para_cuando,
    platos: fila.platos,
    notas: fila.notas,
    totalCentimos: fila.total_centimos,
  };
}

/** Lo que la cocina lee de cada plato: sus opciones, la nota del cliente y su alergia. */
export function laNotaDelPlato(plato: PlatoDeUberGuardado, cabe: number): string | null {
  const partes = [...plato.opciones, ...(plato.nota === null ? [] : [`«${plato.nota}»`])];
  return laNotaConSuAlergia(partes, plato.alergia, cabe);
}

/** El nombre de la cuenta: el del cliente y el código que se canta («Laura G. · #4F2C1»). */
export function elNombreDeLaCuenta(cliente: string | null, codigo: string): string {
  const quien = (cliente ?? 'Cliente').slice(0, 30);
  return `${quien} · #${codigo}`.slice(0, 40);
}

export interface PedidoAceptado {
  readonly cuentaId: string;
  readonly yaEstaba: boolean;
}

/** Lo que dice Uber de un pedido que ya se aceptó (0183): `OFFERED` es que aún no. */
const YA_ACEPTADO_EN_UBER: ReadonlySet<string> = new Set(['ACCEPTED', 'HANDED_OFF', 'SUCCEEDED']);

/**
 * **La respuesta que se pierde** (0216): Uber lo aceptó y su contestación no llegó. Se le pregunta cómo está
 * antes de darlo por fallado; si no, el cliente espera un pedido que la cocina no sabe que tiene.
 */
async function yaLoTeniaAceptado(uber: Uber, token: string, pedido: string): Promise<boolean> {
  try {
    return YA_ACEPTADO_EN_UBER.has((await uber.traerPedido(token, pedido)).estado);
  } catch {
    return false;
  }
}

export const aceptarPedidoDeUber = comando<{ pedido_id: string }, PedidoAceptado>({
  nombre: 'aceptar_pedido_de_uber',
  empiezaServicio: true,
  entrada: z.object({ pedido_id: pedidoId }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const uber = elUber(contexto);
    const localId = elLocalDelServicio(contexto);
    const pedido = await elPedidoDelLocal(contexto, localId, entrada.pedido_id);
    // Dos aparatos a la vez (o «Aceptar solos» en dos cajas): el segundo ya lo encuentra aceptado.
    if (pedido.estado === 'aceptado' && pedido.cuentaId !== null) {
      return { cuentaId: pedido.cuentaId, yaEstaba: true };
    }
    if (pedido.estado !== 'nuevo') {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          pedido.estado === 'cancelado'
            ? 'Este pedido lo ha cancelado el cliente en Uber Eats.'
            : 'Este pedido ya se rechazó.',
      });
    }
    const cabe = await loQueCabeEnUnaNota(contexto);
    const cuentaId = crypto.randomUUID();
    const ahora = contexto.ahora.toISOString();
    const quien = contexto.personaId;

    // **Primero aquí, después Uber**: si Uber dice que no, todo esto se deshace con la transacción.
    await contexto.sql`
      insert into estook.cuenta
        (id, local_id, tipo, nombre, camarero_id, por_pases, abierta_en, abierta_por, para_las,
         nota_para_cocina)
      values (${cuentaId}::uuid, ${localId}::uuid, 'reparto',
              ${elNombreDeLaCuenta(pedido.cliente, pedido.codigo)}, ${quien}::uuid, false,
              ${ahora}::timestamptz, ${quien}::uuid,
              ${pedido.programado ? pedido.paraCuando : null}::timestamptz,
              ${laNotaDelPedido(pedido.notas, cabe)})
    `;
    // Los platos van **tal como los manda Uber** hasta M29 · 2, sin precio: lo que pagó el cliente
    // va en una línea aparte, que no se cocina, para que las ventas cuenten lo de verdad.
    const lineaIds: string[] = [];
    // Cada uno, a donde ya va en la sala (0217): la bebida a la barra, y la cocina no la ve.
    const destinos = await adondeVaLoDelReparto(contexto, localId, pedido.platos);
    for (const [i, plato] of pedido.platos.entries()) {
      const destino = destinos[i] ?? 'cocina';
      const lineaId = crypto.randomUUID();
      lineaIds.push(lineaId);
      await contexto.sql`
        insert into estook.linea_de_cuenta
          (id, cuenta_id, local_id, nombre, cantidad, precio_centimos, destino, pase, nota,
           pedida_en, pedida_por, mandada_en, mandada_por)
        values (${lineaId}::uuid, ${cuentaId}::uuid, ${localId}::uuid,
                ${plato.nombre.slice(0, 120)}, ${Math.min(Math.max(plato.cantidad, 1), 999)}, 0,
                ${destino}, ${destino === 'cocina' ? 1 : null}, ${laNotaDelPlato(plato, cabe)}, ${ahora}::timestamptz, ${quien}::uuid,
                ${ahora}::timestamptz, ${quien}::uuid)
      `;
    }
    await contexto.sql`
      insert into estook.linea_de_cuenta
        (id, cuenta_id, local_id, nombre, cantidad, precio_centimos, destino, nota,
         pedida_en, pedida_por, mandada_en, mandada_por)
      values (${crypto.randomUUID()}::uuid, ${cuentaId}::uuid, ${localId}::uuid,
              ${`${NOMBRE_DE_LA_LINEA_DEL_TOTAL} · #${pedido.codigo}`.slice(0, 120)}, 1,
              ${pedido.totalCentimos ?? 0}, 'ninguno',
              ${laNotaDelPedido(pedido.notas, cabe)},
              ${ahora}::timestamptz, ${quien}::uuid, ${ahora}::timestamptz, ${quien}::uuid)
    `;
    if (destinos.includes('cocina')) {
      // Todo junto y en marcha: la cocina lo empieza ya (o, si es programado, a su hora).
      await contexto.sql`
        insert into estook.pase (cuenta_id, numero, local_id, marchado_en, marchado_por)
        values (${cuentaId}::uuid, 1, ${localId}::uuid, ${ahora}::timestamptz, ${quien}::uuid)
      `;
    }
    await contexto.sql`
      update estook.pedido_de_uber
         set estado = 'aceptado', cuenta_id = ${cuentaId}::uuid, aceptado_en = ${ahora}::timestamptz,
             aceptado_por = ${quien}::uuid
       where id = ${pedido.id} and local_id = ${localId}::uuid
    `;
    // **Lo que se lleva Uber, el de hoy** (0193): cambiar la comisión mañana no reescribe este pedido.
    await congelarLoQueSeLleva(contexto, localId, 'uber_eats', pedido.id);
    // **Sus platos bajan del almacén al aceptarlo** (0193, la A de Richi), sin cobro: cada uno con su
    // plato de la carta y su parte del total. Sin la 0169, como antes.
    const conLaCola = await hayLoDeLasPlataformas(contexto);
    if (conLaCola) {
      const partes = await lasPartesDelPedido(
        contexto,
        localId,
        'uber_eats',
        pedido.platos.map((p, i) => ({
          lineaId: lineaIds[i] ?? '',
          id: p.id,
          cantidad: Math.min(Math.max(p.cantidad, 1), 999),
          elegidas: p.elegidas,
        })),
        pedido.totalCentimos ?? 0,
      );
      await ponerElRepartoEnLaCola(contexto, localId, 'reparto', cuentaId, partes);
    }
    await apuntarEnLaMesa(contexto, 'aceptar_pedido_de_uber', cuentaId, localId, {
      codigo: pedido.codigo,
      platos: pedido.platos.length,
    });

    const [ajustes] = await contexto.sql<{ fila: { imprimir_al_aceptar?: boolean } }[]>`
      select to_jsonb(a) as fila from estook.ajustes_del_tpv a where a.local_id = ${localId}::uuid
    `;
    if (ajustes?.fila.imprimir_al_aceptar !== false) {
      await alPapelSinPararElServicio(contexto, localId, cuentaId, { que: 'nueva', lineaIds });
    }

    const token = await elTokenDeEstook(contexto, uber);
    try {
      await uber.aceptar(token, pedido.id, cuentaId, (await elNombreDeQuien(contexto)) ?? 'Estook');
    } catch (fallo) {
      if (!(await yaLoTeniaAceptado(uber, token, pedido.id)))
        enCristiano(contexto, fallo, 'aceptar');
    }
    // Restar, en su punto de guardado: si algo falla, el pedido sigue aceptado y lo reintenta el
    // siguiente (como el cobro, 0149).
    if (conLaCola) await bajarLoPendiente(contexto, localId);
    await tocarElServicio(contexto, localId);
    return { cuentaId, yaEstaba: false };
  },
});

export const rechazarPedidoDeUber = comando<
  { pedido_id: string; motivo: MotivoDeRechazoDeUber },
  { pedidoId: string }
>({
  nombre: 'rechazar_pedido_de_uber',
  entrada: z.object({ pedido_id: pedidoId, motivo: z.enum(MOTIVOS_DE_RECHAZO_DE_UBER) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const uber = elUber(contexto);
    const localId = elLocalDelServicio(contexto);
    const pedido = await elPedidoDelLocal(contexto, localId, entrada.pedido_id);
    if (pedido.estado === 'rechazado') return { pedidoId: pedido.id };
    if (pedido.estado !== 'nuevo') {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          pedido.estado === 'cancelado'
            ? 'Este pedido ya lo ha cancelado el cliente: no hace falta rechazarlo.'
            : 'Este pedido ya está aceptado: si no se puede hacer, cancélalo en Uber Eats.',
      });
    }
    await contexto.sql`
      update estook.pedido_de_uber
         set estado = 'rechazado', rechazado_en = ${contexto.ahora.toISOString()}::timestamptz,
             rechazado_por = ${contexto.personaId}::uuid, motivo_de_rechazo = ${entrada.motivo}
       where id = ${pedido.id} and local_id = ${localId}::uuid
    `;
    try {
      await uber.rechazar(await elTokenDeEstook(contexto, uber), pedido.id, entrada.motivo);
    } catch (fallo) {
      enCristiano(contexto, fallo, 'rechazar');
    }
    await tocarElServicio(contexto, localId);
    return { pedidoId: pedido.id };
  },
});

export const recogidoPorUber = comando<{ cuenta_id: string }, { cuentaId: string }>({
  nombre: 'recogido_por_uber',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo !== 'reparto') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Solo un pedido de una plataforma se da por recogido: lo del local se cobra.',
      });
    }
    const ahora = contexto.ahora.toISOString();
    // Lo pagó el cliente a Uber: sale sin cobro, como sale de la cocina.
    await contexto.sql`
      update estook.cuenta set liberada_en = ${ahora}::timestamptz, liberada_por = ${contexto.personaId}::uuid
       where id = ${cuenta.id}::uuid and liberada_en is null and anulada_en is null
    `;
    await laBebidaSaleConElPedido(contexto, cuenta.id);
    await contexto.sql`
      update estook.pedido_de_uber set recogido_en = ${ahora}::timestamptz
       where cuenta_id = ${cuenta.id}::uuid and local_id = ${localId}::uuid
    `;
    await apuntarEnLaMesa(contexto, 'recogido_por_uber', cuenta.id, localId, {});
    await tocarElServicio(contexto, localId);
    return { cuentaId: cuenta.id };
  },
});

// ═══ La tienda ═════════════════════════════════════════════════════════════════

export interface LaTiendaAhora {
  readonly pausadaHasta: string | null;
  readonly pausadaSinFin: boolean;
  readonly retrasoMinutos: number | null;
  readonly retrasoHasta: string | null;
}

/** Cuándo empieza la jornada siguiente del local: «hasta mañana». */
export async function laJornadaSiguiente(contexto: Contexto, localId: string): Promise<number> {
  const hoy = await laJornadaDeHoy(contexto, localId);
  const [fila] = await contexto.sql<{ empieza: string }[]>`
    select to_char(((${hoy}::date + 1 + l.hora_de_corte) at time zone l.zona_horaria) at time zone 'UTC',
                   'YYYY-MM-DD"T"HH24:MI:SS"Z"') as empieza
      from estook.local l where l.id = ${localId}::uuid
  `;
  return Date.parse(fila?.empieza ?? '');
}

async function cambiarLaTienda(
  contexto: Contexto,
  localId: string,
  como: LaTiendaAhora,
): Promise<LaTiendaAhora> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.tienda_de_uber
         set pausada_hasta = ${como.pausadaHasta}::timestamptz,
             retraso_minutos = ${como.retrasoMinutos}::smallint,
             retraso_hasta = ${como.retrasoHasta}::timestamptz
       where local_id = ${localId}::uuid
    `,
  );
  const sinFin = await apuntarLaPausaSinFin(contexto, 'uber_eats', localId, como.pausadaSinFin);
  await tocarElServicio(contexto, localId);
  return { ...como, pausadaSinFin: sinFin };
}

export const pausarLaTiendaDeUber = comando<{ pausa: PausaDeUber }, LaTiendaAhora>({
  nombre: 'pausar_la_tienda_de_uber',
  entrada: z.object({ pausa: z.enum(PAUSAS_DE_UBER) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const uber = elUber(contexto);
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaConectada(contexto, localId);
    const hasta = new Date(
      hastaCuandoSePausa(
        entrada.pausa,
        contexto.ahora.getTime(),
        await laJornadaSiguiente(contexto, localId),
      ),
    );
    try {
      await uber.pausar(await elTokenDeEstook(contexto, uber), tienda.tiendaId, hasta);
    } catch (fallo) {
      enCristiano(contexto, fallo, 'pausar');
    }
    return cambiarLaTienda(contexto, localId, {
      pausadaHasta: hasta.toISOString(),
      pausadaSinFin: entrada.pausa === 'a_mano',
      retrasoMinutos: tienda.retrasoMinutos,
      retrasoHasta: tienda.retrasoHasta,
    });
  },
});

export const abrirLaTiendaDeUber = comando<Record<string, never>, LaTiendaAhora>({
  nombre: 'abrir_la_tienda_de_uber',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const uber = elUber(contexto);
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaConectada(contexto, localId);
    try {
      await uber.abrir(await elTokenDeEstook(contexto, uber), tienda.tiendaId);
    } catch (fallo) {
      enCristiano(contexto, fallo, 'abrir');
    }
    // El retraso se queda: no se puede quitar antes de su hora (0183, [VERIFICAR] su cuerpo).
    return cambiarLaTienda(contexto, localId, {
      pausadaHasta: null,
      pausadaSinFin: false,
      retrasoMinutos: tienda.retrasoMinutos,
      retrasoHasta: tienda.retrasoHasta,
    });
  },
});

export const retrasarLaTiendaDeUber = comando<{ minutos: number }, LaTiendaAhora>({
  nombre: 'retrasar_la_tienda_de_uber',
  entrada: z
    .object({
      minutos: z
        .number()
        .int()
        .refine((m) => (RETRASOS_DE_UBER as readonly number[]).includes(m), {
          message: 'El retraso es de 10, 20 o 30 minutos.',
        }),
    })
    .strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const uber = elUber(contexto);
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaConectada(contexto, localId);
    const hasta = new Date(contexto.ahora.getTime() + MINUTOS_QUE_DURA_EL_RETRASO * 60_000);
    try {
      await uber.retrasar(
        await elTokenDeEstook(contexto, uber),
        tienda.tiendaId,
        entrada.minutos,
        hasta,
      );
    } catch (fallo) {
      enCristiano(contexto, fallo, 'retrasar');
    }
    return cambiarLaTienda(contexto, localId, {
      pausadaHasta: tienda.pausadaHasta,
      pausadaSinFin: tienda.pausadaSinFin,
      retrasoMinutos: entrada.minutos,
      retrasoHasta: hasta.toISOString(),
    });
  },
});

// ═══ El aviso ══════════════════════════════════════════════════════════════════

export const guardarElAvisoDeLlevar = comando<
  { suena_en: 'todos' | 'caja'; imprimir_al_aceptar: boolean },
  LasIntegraciones
>({
  nombre: 'guardar_el_aviso_de_llevar',
  entrada: z
    .object({ suena_en: z.enum(['todos', 'caja']), imprimir_al_aceptar: z.boolean() })
    .strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    await contexto.sql`
      insert into estook.ajustes_del_tpv
        (local_id, aviso_de_llevar_suena_en, imprimir_al_aceptar, cambiado_por, cambiado_en)
      values (${localId}::uuid, ${entrada.suena_en}, ${entrada.imprimir_al_aceptar},
              ${contexto.personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      on conflict (local_id) do update
        set aviso_de_llevar_suena_en = excluded.aviso_de_llevar_suena_en,
            imprimir_al_aceptar = excluded.imprimir_al_aceptar,
            cambiado_por = excluded.cambiado_por,
            cambiado_en = excluded.cambiado_en
    `;
    await tocarElServicio(contexto, localId);
    return lasIntegracionesDelLocal(contexto, localId);
  },
});
