import { congelarLoQueSeLleva } from '../lo-de-las-plataformas.ts';
import { z } from 'zod';
import { PAUSAS_DE_UBER, hastaCuandoSePausa, type PausaDeUber } from '@estook/dominio';
import {
  MOTIVOS_DE_CANCELAR,
  type MotivoDeCancelar,
  type PlatoDeGlovo,
} from '../../infraestructura/glovo.ts';
import { adondeVaLoDelReparto } from '../adonde-va-lo-del-reparto.ts';
import { tocarElServicio } from '../al-segundo.ts';
import { laBebidaSaleConElPedido } from '../la-bebida-sale-con-el-pedido.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  NOMBRE_DE_LA_LINEA_DE_GLOVO,
  decirloAGlovo,
  elGlovo,
  enCristianoConGlovo,
  hayGlovoEnLaBase,
  laTiendaDeGlovo,
  laTiendaDeGlovoConectada,
  unCodigoParaGlovo,
  type LaTiendaDeGlovo,
} from '../glovo.ts';
import { alPapelSinPararElServicio } from '../impresion.ts';
import { enNombreDelSistema } from '../pago.ts';
import { apuntarEnLaMesa, elLocalDelServicio, laCuentaAbierta } from '../sala.ts';
import { laJornadaSiguiente } from './uber-eats.ts';
import { apuntarLaPausaSinFin } from '../las-pausas.ts';
import { laNotaConSuAlergia, laNotaDelPedido, loQueCabeEnUnaNota } from '../la-nota-del-reparto.ts';

/**
 * **Glovo** (M29 · Glovo · 1; decisión 0184): lo que se hace desde Estook TPV. Conectarlo, soltarlo y
 * «Aceptar solos», también desde Estook (0272): Ajustes → Ventas y canales.
 *
 *   conectar_glovo                  el código del local para Glovo («EST-7K2QX9»), el mismo siempre
 *   desconectar_glovo               Estook deja de recibir sus pedidos
 *   guardar_lo_de_glovo             «Aceptar solos»
 *   aceptar_pedido_de_glovo         abre su cuenta de reparto y la manda a cocina, sin esperar a Glovo
 *   cancelar_pedido_de_glovo        antes de aceptarlo, con uno de los cuatro motivos
 *   mas_tiempo_para_glovo           «+5»: la hora de recogida, cinco minutos más, dentro de su ventana
 *   salio_el_pedido_de_glovo        «Pedido recogido» o «Pedido entregado»: sale de Por recoger
 *   cerrar_la_tienda_de_glovo       15 min, 30, 1 hora, hasta mañana o hasta que la abra el local (0265)
 *   abrir_la_tienda_de_glovo        vuelve a su horario
 *
 * «Pedido listo» es el de siempre (`listo_para_llevar`), que con un pedido de Glovo se lo dice a Glovo.
 */

const id = z.guid();
const pedidoId = z.string().trim().min(1).max(40);
const MOTIVOS = Object.keys(MOTIVOS_DE_CANCELAR) as [MotivoDeCancelar, ...MotivoDeCancelar[]];

// ═══ Conectar ══════════════════════════════════════════════════════════════════

export const conectarGlovo = comando<Record<string, never>, { codigo: string }>({
  nombre: 'conectar_glovo',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],
  deEstookTpv: true,

  async ejecutar(contexto) {
    const glovo = elGlovo(contexto);
    const localId = elLocalDelServicio(contexto);
    if (!(await hayGlovoEnLaBase(contexto))) {
      throw new FalloDeAplicacion('glovo_sin_abrir', {
        porque: 'Glovo todavía no está abierto en Estook.',
      });
    }
    // **El código no cambia**: es el que tiene Glovo. Si ya lo tiene, es el mismo.
    const ya = await laTiendaDeGlovo(contexto, localId);
    if (ya !== null) return { codigo: ya.codigo };
    for (let intento = 0; intento < 5; intento += 1) {
      const codigo = unCodigoParaGlovo();
      const hecho = await enNombreDelSistema(
        contexto,
        () => contexto.sql<{ codigo: string }[]>`
          insert into estook.tienda_de_glovo (local_id, codigo, entorno, conectada_en, conectada_por)
          values (${localId}::uuid, ${codigo}, ${glovo.entorno},
                  ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId}::uuid)
          on conflict do nothing
          returning codigo
        `,
      );
      if (hecho[0] !== undefined) {
        await tocarElServicio(contexto, localId);
        return { codigo: hecho[0].codigo };
      }
    }
    throw new FalloDeAplicacion('ya_hecho', { porque: 'Vuelve a darle: el código ya existía.' });
  },
});

export const desconectarGlovo = comando<Record<string, never>, { desconectada: boolean }>({
  nombre: 'desconectar_glovo',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    if ((await laTiendaDeGlovo(contexto, localId)) === null) return { desconectada: false };
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`delete from estook.tienda_de_glovo where local_id = ${localId}::uuid`,
    );
    await tocarElServicio(contexto, localId);
    return { desconectada: true };
  },
});

export const guardarLoDeGlovo = comando<{ aceptar_solos: boolean }, { aceptarSolos: boolean }>({
  nombre: 'guardar_lo_de_glovo',
  entrada: z.object({ aceptar_solos: z.boolean() }).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],
  deEstookTpv: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    await laTiendaDeGlovoConectada(contexto, localId);
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.tienda_de_glovo set aceptar_solos = ${entrada.aceptar_solos}
         where local_id = ${localId}::uuid
      `,
    );
    await tocarElServicio(contexto, localId);
    return { aceptarSolos: entrada.aceptar_solos };
  },
});

// ═══ Aceptar y cancelar ════════════════════════════════════════════════════════

interface ElPedido {
  readonly id: string;
  readonly codigo: string;
  readonly estado: string;
  readonly cuentaId: string | null;
  readonly cliente: string | null;
  readonly alergia: string | null;
  readonly notas: string | null;
  readonly platos: readonly PlatoDeGlovo[];
  readonly totalCentimos: number;
  readonly quienLoLleva: 'glovo' | 'cliente' | 'local';
  readonly llegaEn: string | null;
  readonly ventanaHasta: string | null;
  readonly listoEn: string | null;
}

async function elPedidoDelLocal(
  contexto: Contexto,
  localId: string,
  donde: { readonly pedido: string } | { readonly cuenta: string },
): Promise<ElPedido> {
  if (!(await hayGlovoEnLaBase(contexto))) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese pedido no está en este local.' });
  }
  const porPedido = 'pedido' in donde ? donde.pedido : null;
  const porCuenta = 'cuenta' in donde ? donde.cuenta : null;
  const [fila] = await contexto.sql<
    {
      id: string;
      codigo: string;
      estado: string;
      cuenta_id: string | null;
      cliente: string | null;
      alergia: string | null;
      notas: string | null;
      platos: PlatoDeGlovo[];
      total_centimos: number;
      quien_lo_lleva: 'glovo' | 'cliente' | 'local';
      llega_en: string | null;
      ventana_hasta: string | null;
      listo_en: string | null;
    }[]
  >`
    select id, codigo, estado, cuenta_id::text as cuenta_id, cliente, alergia, notas, platos,
           total_centimos, quien_lo_lleva,
           to_char(llega_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llega_en,
           to_char(ventana_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ventana_hasta,
           listo_en::text as listo_en
      from estook.pedido_de_glovo
     where local_id = ${localId}::uuid
       and (${porPedido}::text is null or id = ${porPedido}::text)
       and (${porCuenta}::uuid is null or cuenta_id = ${porCuenta}::uuid)
     limit 1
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
    alergia: fila.alergia,
    notas: fila.notas,
    platos: fila.platos,
    totalCentimos: fila.total_centimos,
    quienLoLleva: fila.quien_lo_lleva,
    llegaEn: fila.llega_en,
    ventanaHasta: fila.ventana_hasta,
    listoEn: fila.listo_en,
  };
}

/** Lo que la cocina lee de cada plato: sus extras, lo que lleva dentro y la alergia del pedido. */
export function laNotaDelPlatoDeGlovo(
  plato: PlatoDeGlovo,
  alergia: string | null,
  cabe: number,
): string | null {
  const partes = [
    ...plato.extras.map((e) => (e.cantidad > 1 ? `${String(e.cantidad)} × ${e.nombre}` : e.nombre)),
    ...plato.dentro,
  ];
  return laNotaConSuAlergia(partes, alergia, cabe);
}

/** El nombre de la cuenta: el del cliente y el código de Glovo («A M · #BA7DWBUL»). */
export function elNombreDeLaCuentaDeGlovo(cliente: string | null, codigo: string): string {
  const quien = (cliente ?? 'Cliente').slice(0, 30);
  return `${quien} · #${codigo}`.slice(0, 40);
}

export const aceptarPedidoDeGlovo = comando<
  { pedido_id: string },
  { cuentaId: string; yaEstaba: boolean }
>({
  nombre: 'aceptar_pedido_de_glovo',
  empiezaServicio: true,
  entrada: z.object({ pedido_id: pedidoId }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const pedido = await elPedidoDelLocal(contexto, localId, { pedido: entrada.pedido_id });
    // Dos aparatos a la vez (o «Aceptar solos» en dos cajas): el segundo ya lo encuentra aceptado.
    if (pedido.estado === 'aceptado' && pedido.cuentaId !== null) {
      return { cuentaId: pedido.cuentaId, yaEstaba: true };
    }
    if (pedido.estado !== 'nuevo') {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          pedido.estado === 'cancelado'
            ? 'Este pedido lo ha cancelado Glovo.'
            : 'Este pedido ya se canceló.',
      });
    }
    const cabe = await loQueCabeEnUnaNota(contexto);
    const cuentaId = crypto.randomUUID();
    const ahora = contexto.ahora.toISOString();
    const quien = contexto.personaId;
    await contexto.sql`
      insert into estook.cuenta
        (id, local_id, tipo, nombre, camarero_id, por_pases, abierta_en, abierta_por, nota_para_cocina)
      values (${cuentaId}::uuid, ${localId}::uuid, 'reparto',
              ${elNombreDeLaCuentaDeGlovo(pedido.cliente, pedido.codigo)}, ${quien}::uuid, false,
              ${ahora}::timestamptz, ${quien}::uuid, ${laNotaDelPedido(pedido.notas, cabe)})
    `;
    // Los platos van **tal como los manda Glovo** hasta Glovo · 2, sin precio: lo del pedido va en
    // una línea aparte, que no se cocina, para que las ventas cuenten lo de verdad.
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
                ${destino}, ${destino === 'cocina' ? 1 : null}, ${laNotaDelPlatoDeGlovo(plato, pedido.alergia, cabe)},
                ${ahora}::timestamptz, ${quien}::uuid, ${ahora}::timestamptz, ${quien}::uuid)
      `;
    }
    await contexto.sql`
      insert into estook.linea_de_cuenta
        (id, cuenta_id, local_id, nombre, cantidad, precio_centimos, destino, nota,
         pedida_en, pedida_por, mandada_en, mandada_por)
      values (${crypto.randomUUID()}::uuid, ${cuentaId}::uuid, ${localId}::uuid,
              ${`${NOMBRE_DE_LA_LINEA_DE_GLOVO} · #${pedido.codigo}`.slice(0, 120)}, 1,
              ${pedido.totalCentimos}, 'ninguno',
              ${laNotaDelPedido(pedido.notas, cabe)},
              ${ahora}::timestamptz, ${quien}::uuid, ${ahora}::timestamptz, ${quien}::uuid)
    `;
    if (destinos.includes('cocina')) {
      await contexto.sql`
        insert into estook.pase (cuenta_id, numero, local_id, marchado_en, marchado_por)
        values (${cuentaId}::uuid, 1, ${localId}::uuid, ${ahora}::timestamptz, ${quien}::uuid)
      `;
    }
    await contexto.sql`
      update estook.pedido_de_glovo
         set estado = 'aceptado', cuenta_id = ${cuentaId}::uuid, aceptado_en = ${ahora}::timestamptz,
             aceptado_por = ${quien}::uuid
       where id = ${pedido.id} and local_id = ${localId}::uuid
    `;
    // **Lo que se lleva Glovo, el de hoy** (0193): cambiar la comisión mañana no reescribe este pedido.
    await congelarLoQueSeLleva(contexto, localId, 'glovo', pedido.id);
    await apuntarEnLaMesa(contexto, 'aceptar_pedido_de_glovo', cuentaId, localId, {
      codigo: pedido.codigo,
      platos: pedido.platos.length,
    });
    const [ajustes] = await contexto.sql<{ fila: { imprimir_al_aceptar?: boolean } }[]>`
      select to_jsonb(a) as fila from estook.ajustes_del_tpv a where a.local_id = ${localId}::uuid
    `;
    if (ajustes?.fila.imprimir_al_aceptar !== false) {
      await alPapelSinPararElServicio(contexto, localId, cuentaId, { que: 'nueva', lineaIds });
    }
    await tocarElServicio(contexto, localId);
    // **La cocina no espera a Glovo** (0184): si no contesta, el reloj se lo vuelve a decir.
    await decirloAGlovo(contexto, cuentaId);
    return { cuentaId, yaEstaba: false };
  },
});

export const cancelarPedidoDeGlovo = comando<
  { pedido_id: string; motivo: MotivoDeCancelar },
  { pedidoId: string }
>({
  nombre: 'cancelar_pedido_de_glovo',
  entrada: z.object({ pedido_id: pedidoId, motivo: z.enum(MOTIVOS) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const glovo = elGlovo(contexto);
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaDeGlovoConectada(contexto, localId);
    const pedido = await elPedidoDelLocal(contexto, localId, { pedido: entrada.pedido_id });
    if (pedido.estado === 'rechazado') return { pedidoId: pedido.id };
    if (pedido.estado !== 'nuevo') {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          pedido.estado === 'cancelado'
            ? 'Este pedido ya lo ha cancelado Glovo.'
            : 'Este pedido ya está aceptado: si no se puede hacer, llama a Glovo.',
      });
    }
    // **Primero aquí, después Glovo**: si Glovo dice que no, esto se deshace con la transacción y el
    // pedido sigue en Nuevos.
    await contexto.sql`
      update estook.pedido_de_glovo
         set estado = 'rechazado', rechazado_en = ${contexto.ahora.toISOString()}::timestamptz,
             rechazado_por = ${contexto.personaId}::uuid, motivo_de_rechazo = ${entrada.motivo}
       where id = ${pedido.id} and local_id = ${localId}::uuid
    `;
    try {
      await glovo.cancelar(tienda.codigo, pedido.id, entrada.motivo);
    } catch (fallo) {
      enCristianoConGlovo(contexto, fallo, 'cancelar');
    }
    await tocarElServicio(contexto, localId);
    return { pedidoId: pedido.id };
  },
});

/** Cinco minutos más, cada vez (0184, apartado 4.4). */
const CINCO_MINUTOS = 5 * 60_000;

export const masTiempoParaGlovo = comando<{ cuenta_id: string }, { llegaEn: string }>({
  nombre: 'mas_tiempo_para_glovo',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const glovo = elGlovo(contexto);
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaDeGlovoConectada(contexto, localId);
    const pedido = await elPedidoDelLocal(contexto, localId, { cuenta: entrada.cuenta_id });
    if (pedido.estado !== 'aceptado' || pedido.llegaEn === null || pedido.ventanaHasta === null) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Glovo no deja mover la hora de este pedido.',
      });
    }
    const nueva = new Date(Date.parse(pedido.llegaEn) + CINCO_MINUTOS);
    if (nueva.getTime() > Date.parse(pedido.ventanaHasta)) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Glovo no deja más tiempo para este pedido.',
      });
    }
    await contexto.sql`
      update estook.pedido_de_glovo set llega_en = ${nueva.toISOString()}::timestamptz
       where id = ${pedido.id} and local_id = ${localId}::uuid
    `;
    try {
      await glovo.moverLaHora(tienda.codigo, pedido.id, nueva);
    } catch (fallo) {
      enCristianoConGlovo(contexto, fallo, 'mover la hora de');
    }
    await tocarElServicio(contexto, localId);
    return { llegaEn: nueva.toISOString() };
  },
});

/**
 * **«Pedido recogido» o «Pedido entregado»**: la cuenta sale de Por recoger, sin cobro (Glovo · 2
 * traerá «Cobrar»). Con el cliente o con el repartidor del local, se le dice a Glovo; con el suyo,
 * Glovo ya lo sabe por su aviso.
 */
export const salioElPedidoDeGlovo = comando<{ cuenta_id: string }, { cuentaId: string }>({
  nombre: 'salio_el_pedido_de_glovo',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const pedido = await elPedidoDelLocal(contexto, localId, { cuenta: cuenta.id });
    const ahora = contexto.ahora.toISOString();
    await contexto.sql`
      update estook.cuenta set liberada_en = ${ahora}::timestamptz, liberada_por = ${contexto.personaId}::uuid
       where id = ${cuenta.id}::uuid and liberada_en is null and anulada_en is null
    `;
    await laBebidaSaleConElPedido(contexto, cuenta.id);
    await contexto.sql`
      update estook.pedido_de_glovo
         set recogido_en = coalesce(recogido_en, ${ahora}::timestamptz),
             entregado_en = case when quien_lo_lleva <> 'glovo' then ${ahora}::timestamptz end
       where id = ${pedido.id} and local_id = ${localId}::uuid
    `;
    await apuntarEnLaMesa(contexto, 'salio_el_pedido_de_glovo', cuenta.id, localId, {
      quien: pedido.quienLoLleva,
    });
    await tocarElServicio(contexto, localId);
    await decirloAGlovo(contexto, cuenta.id);
    return { cuentaId: cuenta.id };
  },
});

// ═══ La tienda ═════════════════════════════════════════════════════════════════

type LaTiendaDeGlovoAhora = Pick<LaTiendaDeGlovo, 'cerradaHasta' | 'cerradaSinFin'>;

async function cambiarLaTienda(
  contexto: Contexto,
  localId: string,
  cerradaHasta: string | null,
  sinFin: boolean,
): Promise<LaTiendaDeGlovoAhora> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.tienda_de_glovo set cerrada_hasta = ${cerradaHasta}::timestamptz
       where local_id = ${localId}::uuid
    `,
  );
  const cerradaSinFin = await apuntarLaPausaSinFin(contexto, 'glovo', localId, sinFin);
  await tocarElServicio(contexto, localId);
  return { cerradaHasta, cerradaSinFin };
}

export const cerrarLaTiendaDeGlovo = comando<{ pausa: PausaDeUber }, LaTiendaDeGlovoAhora>({
  nombre: 'cerrar_la_tienda_de_glovo',
  entrada: z.object({ pausa: z.enum(PAUSAS_DE_UBER) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const glovo = elGlovo(contexto);
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaDeGlovoConectada(contexto, localId);
    const hasta = new Date(
      hastaCuandoSePausa(
        entrada.pausa,
        contexto.ahora.getTime(),
        await laJornadaSiguiente(contexto, localId),
      ),
    );
    try {
      await glovo.cerrar(tienda.codigo, hasta);
    } catch (fallo) {
      enCristianoConGlovo(contexto, fallo, 'cerrar');
    }
    // Sin milésimas, como la lee el tablero.
    return cambiarLaTienda(
      contexto,
      localId,
      `${hasta.toISOString().slice(0, 19)}Z`,
      entrada.pausa === 'a_mano',
    );
  },
});

export const abrirLaTiendaDeGlovo = comando<Record<string, never>, LaTiendaDeGlovoAhora>({
  nombre: 'abrir_la_tienda_de_glovo',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const glovo = elGlovo(contexto);
    const localId = elLocalDelServicio(contexto);
    const tienda = await laTiendaDeGlovoConectada(contexto, localId);
    try {
      await glovo.abrir(tienda.codigo);
    } catch (fallo) {
      enCristianoConGlovo(contexto, fallo, 'abrir');
    }
    return cambiarLaTienda(contexto, localId, null, false);
  },
});
