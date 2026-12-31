import { z } from 'zod';
import {
  LETRAS_PARA_BUSCAR_LA_CALLE,
  TOPES_DE_LOS_MINUTOS_DEL_AMBAR,
  TOPES_DE_LOS_MINUTOS_DE_PREPARACION,
  TOPES_DE_LOS_MINUTOS_DE_REPARTO,
  enEuros,
  sePuedeEntregar,
  type CalleQueSePropone,
  type Centimos,
} from '@estook/dominio';
import { tocarElServicio } from '../al-segundo.ts';
import { comoEsta, imprimirElDocumento, lasHistorias, losDocumentos } from '../emitir.ts';
import { laComandaALaCola } from '../impresion.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  MOTIVO_DE_VOLVER_SIN_COBRAR,
  apuntarEnLaMesa,
  elLocalDelServicio,
  laCuentaAbierta,
  losPlatos,
  type FilaDeLinea,
} from '../sala.ts';
import { loCobradoDeUna, loQueQuedaDe } from '../lo-cobrado.ts';
import { enNombreDelSistema } from '../pago.ts';
import { hayNumeroDeLlevar } from '../el-numero-de-llevar.ts';
import { elRepartoDe, elTicketDeLaBolsa, hayReparto } from '../el-reparto.ts';
import { esLaLineaDeUnSuplemento, quitarElEnvio, sumarElEnvio } from '../el-envio.ts';
import { centimosDeLlevar, ponerElEnvioYElMinimo } from './la-carta-online.ts';
import {
  entradaDeLaEntrega,
  guardarLaEntrega,
  mirarLaEntrega,
  mirarLaHoraProgramada,
  ponerLaHoraDeLlegar,
} from '../la-entrega.ts';
import {
  elRepartoDelLocal,
  lasIntegracionesDelLocal,
  type ElReparto,
  type LasIntegraciones,
} from '../consultas/para-llevar.ts';
import { apuntarElListoDeGlovo, decirloAGlovo } from '../glovo.ts';
import { hayPedidosOnlineEnLaBase } from '../el-envase.ts';
import { entradaDeLosCodigosPostales, entradaDelEnvioGratis } from '../hasta-donde-se-reparte.ts';
import { guardarLaTienda } from '../la-tienda-online.ts';
import { siEstaListoUnPedidoOnline } from '../pedidos-online.ts';
import { apuntarElListo, decirLosListos, mandarElTiempoAUber } from '../uber-eats.ts';

/**
 * **Para llevar** (M29 · 1 · 1; decisiones 0180 y 0181): lo que se hace desde el tablero.
 *
 *   listo_para_llevar          «Listo»: sale de la cocina y de la barra, y pasa a Acabados
 *   reimprimir_el_pedido       La impresora de cada tarjeta: la comanda y el ticket, otra vez (0185, 7)
 *   imprimir_el_ticket_de_la_mesa  El botón de imprimir de una mesa ya pagada: su ticket (0214)
 *   entregar_el_pedido         «Pedido entregado» y «Entregado»: la rápida pagada sale (0187)
 *   volver_sin_cobrar          La rápida que no se cobra vuelve al ticket sin ir a cocina (0187)
 *   cambiar_la_entrega         «Cambiar los datos» de un pedido: la calle, el teléfono, cómo paga (0253)
 *   guardar_las_integraciones  Ajustes › Integraciones: el tiempo de preparación y el ámbar
 *   buscar_la_calle            Las calles que se parecen a lo escrito, en el municipio del local (0257)
 *   guardar_el_reparto         Ajustes › Reparto: lo que se tarda en llegar, el envío y el mínimo (0253)
 *
 * Abrir un pedido para llevar con su cliente es `abrir_mesa` con su entrega; cobrarlo, el cobro de
 * siempre (0144), que lo cierra; y si ya estaba pagado, «Pedido entregado» es `entregar_el_pedido`.
 */

const id = z.guid();

/**
 * Un pedido del local, listo: sale de la cocina y de la barra. Lo usan «Listo» y quien se lo lleva a repartir
 * (0255), que también lo da por listo. Lo que no se ha mandado no se toca. Devuelve cuántas líneas salen.
 */
export async function darPorListo(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<number> {
  const salen = await sacarDeLaCocina(contexto, cuentaId);
  // Un pedido de antes, sin entrega, es uno que se recoge.
  await contexto.sql`
    insert into estook.entrega_de_la_cuenta (cuenta_id, local_id, como, lista_en, lista_por)
    values (${cuentaId}::uuid, ${localId}::uuid, 'recoge', ${contexto.ahora.toISOString()}::timestamptz,
            ${contexto.personaId}::uuid)
    on conflict (cuenta_id) do update
       set lista_en = excluded.lista_en, lista_por = excluded.lista_por
     where estook.entrega_de_la_cuenta.lista_en is null
  `;
  return salen;
}

/**
 * Lo mandado y sin salir, de la cocina y de la barra, sale ahora: la cocina deja de verlo en marcha.
 *
 * **Como el sistema, con su nombre** (0255): tachar plato a plato es de la cocina, pero dar por listo un
 * pedido para llevar es de quien lo entrega. A un camarero se lo negaba la base, con la cocina en pantalla.
 */
async function sacarDeLaCocina(contexto: Contexto, cuentaId: string): Promise<number> {
  const ahora = contexto.ahora.toISOString();
  const salen = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      update estook.linea_de_cuenta
         set salio_en = ${ahora}::timestamptz, salio_por = ${contexto.personaId}::uuid
       where cuenta_id = ${cuentaId}::uuid and destino in ('cocina', 'barra')
         and mandada_en is not null and salio_en is null and quitada_en is null
      returning id::text as id
    `,
  );
  await contexto.sql`
    update estook.pase set fuera_en = ${ahora}::timestamptz
     where cuenta_id = ${cuentaId}::uuid and marchado_en is not null and fuera_en is null
  `;
  return salen.length;
}

export const listoParaLlevar = comando<{ cuenta_id: string }, { cuentaId: string }>({
  nombre: 'listo_para_llevar',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo !== 'para_llevar' && cuenta.tipo !== 'reparto') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Solo un pedido para llevar se da por listo: una mesa se sirve.',
      });
    }
    if (cuenta.tipo === 'reparto') {
      const salen = await sacarDeLaCocina(contexto, cuenta.id);
      // **Uber Eats** (0183): su «listo» se apunta y se le dice a Uber al momento; si Uber no
      // contesta, el reloj de cada minuto lo vuelve a intentar. El tablero no espera a Uber.
      await apuntarElListo(contexto, cuenta.id);
      // **Glovo** (0184): igual, con «listo para recoger» o, si reparte el local, «sale a repartir».
      await apuntarElListoDeGlovo(contexto, cuenta.id);
      await apuntarEnLaMesa(contexto, 'listo_para_llevar', cuenta.id, localId, { salen });
      await tocarElServicio(contexto, localId);
      await decirLosListos(contexto, cuenta.id);
      await decirloAGlovo(contexto, cuenta.id);
      return { cuentaId: cuenta.id };
    }
    const salen = await darPorListo(contexto, localId, cuenta.id);
    await siEstaListoUnPedidoOnline(contexto, cuenta.id);
    await apuntarEnLaMesa(contexto, 'listo_para_llevar', cuenta.id, localId, { salen });
    await tocarElServicio(contexto, localId);
    return { cuentaId: cuenta.id };
  },
});

const entradaDeLasIntegraciones = z
  .object({
    minutos_de_preparacion: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_DE_PREPARACION.minimo)
      .max(TOPES_DE_LOS_MINUTOS_DE_PREPARACION.maximo),
    minutos_del_ambar: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_DEL_AMBAR.minimo)
      .max(TOPES_DE_LOS_MINUTOS_DEL_AMBAR.maximo),
  })
  .strict()
  .refine((e) => e.minutos_del_ambar < e.minutos_de_preparacion, {
    message: 'El ámbar avisa antes de que se acabe el tiempo: menos minutos que la preparación.',
    path: ['minutos_del_ambar'],
  });

/**
 * La copia de los tickets de una cuenta, por la impresora. Devuelve cuántos salen.
 *
 * Como sistema: quien atiende puede no tener permiso para hojear los tickets, y aquí no los ve: solo
 * sale por la impresora la copia de los de **esta cuenta de este local**.
 */
async function losTicketsOtraVez(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  /** Solo los de lo último que se pagó: una mesa que pagó, siguió y volvió a pagar tiene más (0167). */
  soloLoUltimo: boolean,
): Promise<number> {
  return enNombreDelSistema(contexto, async () => {
    // El que va en la bolsa y aún no se ha cobrado (0255), o los de lo cobrado.
    const deLaBolsa = await elTicketDeLaBolsa(contexto, localId, cuentaId);
    const cobros = await contexto.sql<{ id: string }[]>`
      select documento_id::text as id from estook.cobro c
       where cuenta_id = ${cuentaId}::uuid and local_id = ${localId}::uuid
         and (not ${soloLoUltimo}::boolean
              or c.ronda = (select max(o.ronda) from estook.cobro o
                             where o.cuenta_id = ${cuentaId}::uuid and o.local_id = ${localId}::uuid))
       order by cobrado_en
    `;
    const ids = [...cobros.map((c) => c.id), ...(deLaBolsa === null ? [] : [deLaBolsa.id])];
    const historias = await lasHistorias(contexto, ids);
    let salen = 0;
    for (const doc of await losDocumentos(contexto, ids)) {
      const h = historias.get(doc.id);
      // El que Hacienda rechazó o está anulado no se da a nadie (Anexo 4.11).
      if (h === undefined || !sePuedeEntregar(comoEsta(doc, h))) continue;
      if (await imprimirElDocumento(contexto, doc, h, true)) salen += 1;
    }
    return salen;
  });
}

/**
 * **El ticket de una mesa ya pagada, otra vez** (0214; Richi, 24-dic): «puedes sacar el ticket también
 * si le das a la comanda». Es el botón de imprimir de siempre: con algo por cobrar saca la cuenta, y
 * pagada saca su ticket, marcado «COPIA». No emite nada ni toca el documento.
 */
export const imprimirElTicketDeLaMesa = comando<
  { cuenta_id: string },
  { readonly tickets: number }
>({
  nombre: 'imprimir_el_ticket_de_la_mesa',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const tickets = await losTicketsOtraVez(contexto, localId, cuenta.id, true);
    if (tickets === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'No hay ticket que imprimir, o tu local no tiene impresora para los tickets. Se añade en Ajustes del TPV › Impresoras y cajón.',
      });
    }
    return { tickets };
  },
});

/**
 * **«Reimprimir»** (0185, apartado 7; Richi, 13-dic): la impresora de cada tarjeta de En curso y de
 * Acabados. Vuelve a sacar **la comanda** (cocina y barra, la que trabaje en papel) y **el ticket** de lo
 * cobrado, las dos marcadas «COPIA». Todo sale de lo que Estook ya tiene: no se llama a ninguna
 * plataforma ni se emite nada, y **el documento emitido no se toca** (Anexo, capítulo 9).
 *
 * Un pedido sin cobrar, o de una plataforma que no da ticket de Estook (0183), saca solo la comanda.
 */
export const reimprimirElPedido = comando<
  { cuenta_id: string },
  { readonly comanda: boolean; readonly ticket: boolean }
>({
  nombre: 'reimprimir_el_pedido',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo !== 'para_llevar' && cuenta.tipo !== 'reparto') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Solo se reimprime así un pedido para llevar: el de una mesa, desde su «⋯».',
      });
    }
    const mandados = (await losPlatos(contexto, [cuenta.id])).filter(
      (l) => l.mandada_en !== null && l.quitada_en === null,
    );
    const papeles = await laComandaALaCola(contexto, localId, cuenta.id, {
      que: 'nueva',
      lineaIds: mandados.map((l) => l.id),
      copia: true,
    });
    const tickets = await losTicketsOtraVez(contexto, localId, cuenta.id, false);
    if (papeles === 0 && tickets === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'De este pedido no hay nada que imprimir: la cocina trabaja con pantalla, o tu local no tiene impresora. Se añade en Ajustes del TPV › Impresoras y cajón.',
      });
    }
    return { comanda: papeles > 0, ticket: tickets > 0 };
  },
});

export const guardarLasIntegraciones = comando<
  z.infer<typeof entradaDeLasIntegraciones>,
  LasIntegraciones
>({
  nombre: 'guardar_las_integraciones',
  entrada: entradaDeLasIntegraciones,
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    await contexto.sql`
      insert into estook.ajustes_del_tpv
        (local_id, minutos_de_preparacion, minutos_del_ambar_para_llevar, cambiado_por, cambiado_en)
      values (${localId}::uuid, ${entrada.minutos_de_preparacion}::smallint,
              ${entrada.minutos_del_ambar}::smallint, ${contexto.personaId}::uuid,
              ${contexto.ahora.toISOString()}::timestamptz)
      on conflict (local_id) do update
        set minutos_de_preparacion = excluded.minutos_de_preparacion,
            minutos_del_ambar_para_llevar = excluded.minutos_del_ambar_para_llevar,
            cambiado_por = excluded.cambiado_por,
            cambiado_en = excluded.cambiado_en
    `;
    // La cocina empieza lo programado con el tiempo nuevo, y Para llevar cuenta con él.
    await tocarElServicio(contexto, localId);
    // Uber Eats, si está conectado, cuenta con el tiempo nuevo (0180, 4.5). Si no contesta, no para
    // nada: se le manda la próxima vez.
    await mandarElTiempoAUber(contexto, localId, entrada.minutos_de_preparacion);
    return lasIntegracionesDelLocal(contexto, localId);
  },
});

const entradaCambiarLaEntrega = z
  .object({
    cuenta_id: id,
    nombre: z.string().trim().min(1).max(40),
    entrega: entradaDeLaEntrega,
    /** A qué hora sale: sin ella, la que tuviera; nula, lo antes posible. */
    para_las: z.iso.datetime().nullable().optional(),
  })
  .strict();
export type EntradaCambiarLaEntrega = z.infer<typeof entradaCambiarLaEntrega>;

/**
 * **«Cambiar los datos» de un pedido para llevar** (Richi, 30-dic, 0253): la calle mal apuntada, otro
 * teléfono, que al final lo recoge o que paga con tarjeta. Antes, una vez mandado, no se podía. No toca lo
 * que lleva ni lo que vale: eso, en su cuenta.
 */
export const cambiarLaEntrega = comando<EntradaCambiarLaEntrega, { cuentaId: string }>({
  nombre: 'cambiar_la_entrega',
  entrada: entradaCambiarLaEntrega,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo !== 'para_llevar') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          cuenta.tipo === 'reparto'
            ? 'Los datos de un pedido de Uber Eats o de Glovo los lleva su plataforma.'
            : 'Una mesa no se recoge ni va a domicilio.',
      });
    }
    mirarLaEntrega(entrada.entrega, entrada.nombre);
    // Va por la calle: la dirección se corrige y se le llama, pero ya no lo recoge nadie en el local (0255).
    const suReparto = (await elRepartoDe(contexto, [cuenta.id])).get(cuenta.id);
    if (entrada.entrega.como === 'recoge' && suReparto?.noEntregado === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'Este pedido ya ha salido a repartir: se le puede cambiar la dirección, no que lo recoja.',
      });
    }
    const paraLas = entrada.para_las;
    if (typeof paraLas === 'string') {
      mirarLaHoraProgramada(contexto, new Date(paraLas), entrada.entrega.como);
    }
    await contexto.sql`
      update estook.cuenta
         set nombre = ${entrada.nombre},
             para_las = case when ${paraLas === undefined}::boolean then para_las
                             else ${paraLas ?? null}::timestamptz end
       where id = ${cuenta.id}::uuid
    `;
    // La base no deja una hora de llegar en lo que se recoge: se quita antes de cambiarlo. Y con otra hora
    // de salir, la de llegar es la nueva o ninguna.
    if (entrada.entrega.como === 'recoge' || paraLas !== undefined) {
      await ponerLaHoraDeLlegar(contexto, cuenta.id, { como: 'recoge' });
    }
    // **El envío va con cómo se lo lleva** (0257): se suma al pasar a domicilio y se quita al pasar a «Lo
    // recoge». Si no cambia, no se toca: a quien no se le cobró, no se le vuelve a sumar.
    const [antes] = await contexto.sql<{ como: string }[]>`
      select como from estook.entrega_de_la_cuenta where cuenta_id = ${cuenta.id}::uuid
    `;
    await guardarLaEntrega(contexto, localId, cuenta.id, entrada.entrega);
    if ((antes?.como ?? 'recoge') !== entrada.entrega.como) {
      if (entrada.entrega.como === 'domicilio') await sumarElEnvio(contexto, localId, cuenta.id);
      else await quitarElEnvio(contexto, cuenta.id);
    }
    if (entrada.entrega.llega_a_las !== undefined) {
      await ponerLaHoraDeLlegar(contexto, cuenta.id, entrada.entrega);
    }
    // Lo que se pidió en Rápida y al final va a su casa deja de ser de quien espera delante.
    if (cuenta.de_la_rapida === true && entrada.entrega.como === 'domicilio') {
      await contexto.sql`
        update estook.cuenta set de_la_rapida = false where id = ${cuenta.id}::uuid
      `;
    }
    // En la auditoría, cómo se lleva; el teléfono y la dirección, no (son de la persona).
    await apuntarEnLaMesa(contexto, 'cambiar_la_entrega', cuenta.id, localId, {
      entrega: entrada.entrega.como,
      ...(paraLas === undefined ? {} : { para_las: paraLas }),
    });
    await tocarElServicio(contexto, localId);
    return { cuentaId: cuenta.id };
  },
});

// ═══ La calle, sola (0257) ══════════════════════════════════════════════════════

/**
 * **Las calles que se parecen a lo escrito**, en el municipio del local. Una ayuda y nada más: vacía si no hay,
 * si el local no dice de dónde es o si el callejero no contesta, y entonces se escribe a mano como siempre.
 *
 * Es un comando para que la calle de un cliente vaya en el cuerpo y no en la dirección, que se queda en los
 * registros (la Auditoría 3, 6.3), y no se recuerda en ningún sitio.
 */
export const buscarLaCalle = comando<{ texto: string }, readonly CalleQueSePropone[]>({
  nombre: 'buscar_la_calle',
  entrada: z
    .object({ texto: z.string().trim().min(LETRAS_PARA_BUSCAR_LA_CALLE).max(120) })
    .strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const callejero = contexto.callejero ?? null;
    if (callejero === null) return [];
    const [local] = await contexto.sql<
      { poblacion: string | null; codigo_postal: string | null }[]
    >`
      select poblacion, codigo_postal from estook.local
       where id = ${elLocalDelServicio(contexto)}::uuid
    `;
    if (local === undefined) return [];
    return callejero.buscar(entrada.texto, {
      poblacion: local.poblacion,
      codigoPostal: local.codigo_postal,
    });
  },
});

const entradaDelReparto = z
  .object({
    minutos_de_reparto: z
      .number()
      .int()
      .min(TOPES_DE_LOS_MINUTOS_DE_REPARTO.minimo)
      .max(TOPES_DE_LOS_MINUTOS_DE_REPARTO.maximo),
    /** «Apuntar quién lleva cada pedido» (0255). Un TPV de antes no lo manda: se queda como esté. */
    apuntar_el_reparto: z.boolean().optional(),
    /** El envío y el pedido mínimo, los de la carta online (0257). Sin decirlos, como estén. */
    envio: z
      .object({ envio_centimos: centimosDeLlevar, pedido_minimo_centimos: centimosDeLlevar })
      .strict()
      .optional(),
    /** Hasta dónde se reparte lo que se pide online, y desde cuánto es gratis el envío (0265). */
    online: z
      .object({
        codigos_postales: entradaDeLosCodigosPostales,
        envio_gratis_desde: entradaDelEnvioGratis,
      })
      .strict()
      .optional(),
  })
  .strict();

/** **Ajustes › Reparto** (0253, 0255, 0257): lo que se tarda, quién lo lleva, el envío y el mínimo. */
export const guardarElReparto = comando<z.infer<typeof entradaDelReparto>, ElReparto>({
  nombre: 'guardar_el_reparto',
  entrada: entradaDelReparto,
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    if (!(await hayNumeroDeLlevar(contexto))) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Estook se está actualizando: prueba otra vez en un rato.',
      });
    }
    await contexto.sql`
      insert into estook.ajustes_del_tpv (local_id, minutos_de_reparto, cambiado_por, cambiado_en)
      values (${localId}::uuid, ${entrada.minutos_de_reparto}::smallint, ${contexto.personaId}::uuid,
              ${contexto.ahora.toISOString()}::timestamptz)
      on conflict (local_id) do update
        set minutos_de_reparto = excluded.minutos_de_reparto,
            cambiado_por = excluded.cambiado_por, cambiado_en = excluded.cambiado_en
    `;
    if (entrada.apuntar_el_reparto !== undefined && (await hayReparto(contexto))) {
      await contexto.sql`
        update estook.ajustes_del_tpv set apuntar_el_reparto = ${entrada.apuntar_el_reparto}::boolean
         where local_id = ${localId}::uuid
      `;
    }
    if (entrada.envio !== undefined) {
      await ponerElEnvioYElMinimo(contexto, localId, {
        envioCentimos: entrada.envio.envio_centimos,
        pedidoMinimoCentimos: entrada.envio.pedido_minimo_centimos,
      });
    }
    if (entrada.online !== undefined && (await hayPedidosOnlineEnLaBase(contexto))) {
      await guardarLaTienda(contexto, localId, {
        codigosPostales: [...new Set(entrada.online.codigos_postales)].sort(),
        envioGratisDesde: entrada.online.envio_gratis_desde,
      });
    }
    await tocarElServicio(contexto, localId);
    return elRepartoDelLocal(contexto, localId);
  },
});

// ═══ La venta rápida: entregarla y volver sin cobrar (0187) ═════════════════════════

/** Lo que la cocina no ha tachado de un pedido, en palabras: «2 × Hamburguesa». */
function enPalabras(lineas: readonly FilaDeLinea[]): string[] {
  return lineas.map((l) => (l.cantidad > 1 ? `${String(l.cantidad)} × ${l.nombre}` : l.nombre));
}

/** Si la cuenta tiene efectivo esperando en la caja (0145). */
async function tieneEfectivoEnLaCaja(contexto: Contexto, cuentaId: string): Promise<boolean> {
  // Quien entrega puede no llevar la caja: se mira como el sistema, solo esta cuenta.
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ si: boolean }[]>`
      select exists (select 1 from estook.cobro_pendiente
                      where cuenta_id = ${cuentaId}::uuid and cobro_id is null and quitado_en is null)
         as si
    `,
  );
  return filas[0]?.si === true;
}

const entradaEntregarElPedido = z
  .object({
    cuenta_id: id,
    /**
     * **«Entregar igualmente»**: la cocina no lo ha tachado todo y quien lo entrega lo ha
     * confirmado («La cocina no ha marcado como listo…»). Sin esto, no se entrega y se dice qué falta.
     */
    aunque_la_cocina_no_haya_acabado: z.boolean().optional(),
  })
  .strict();
export type EntradaEntregarElPedido = z.infer<typeof entradaEntregarElPedido>;

/**
 * **Entregar el pedido** (Richi, 14-dic, 0187): la venta rápida pagada sale por la puerta, la de
 * llevar y la del local. **No se marca nada**: lo de la barra y las bebidas se dan con el pedido, y
 * lo de la cocina, si no lo ha tachado, se quita de su pantalla con la confirmación de quien lo
 * entrega. Antes era `liberar_mesa`, que trataba la bolsa como una mesa y pedía servir las bebidas
 * una a una («2 bebidas sin servir. ¿Seguro que quieres liberarla?») sin dejar hacerlo.
 */
export const entregarElPedido = comando<EntradaEntregarElPedido, { cuentaId: string }>({
  nombre: 'entregar_el_pedido',
  entrada: entradaEntregarElPedido,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    // Bloqueada, como al cobrar: nadie la cobra a la vez que se entrega.
    await contexto.sql`
      select id from estook.cuenta
       where id = ${entrada.cuenta_id}::uuid and local_id = ${localId}::uuid
       for update
    `;
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo !== 'barra' && cuenta.tipo !== 'para_llevar') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          cuenta.tipo === 'mesa'
            ? 'Una mesa se libera con «Liberar».'
            : 'Un pedido de reparto sale cuando lo recogen.',
      });
    }
    const platos = await losPlatos(contexto, [cuenta.id]);
    const queda = loQueQuedaDe(cuenta.tipo, platos, await loCobradoDeUna(contexto, cuenta.id));
    if (queda > 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: `Quedan ${enEuros(queda as Centimos)} € por cobrar: cóbralo antes de entregarlo.`,
      });
    }
    if (await tieneEfectivoEnLaCaja(contexto, cuenta.id)) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Tiene efectivo pendiente en la caja: cóbralo allí antes de entregarlo.',
      });
    }
    const vivos = platos.filter((l) => l.quitada_en === null);
    if (vivos.some((l) => l.mandada_en === null && !esLaLineaDeUnSuplemento(l))) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Hay algo sin mandar a la cocina: mándalo antes de entregarlo.',
      });
    }
    const sinTachar = vivos.filter((l) => l.destino === 'cocina' && l.salio_en === null);
    if (sinTachar.length > 0 && entrada.aunque_la_cocina_no_haya_acabado !== true) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: `La cocina no ha marcado como listo: ${enPalabras(sinTachar).join(', ')}. ¿Seguro que lo entregas? Se quitará de la pantalla de cocina.`,
        pendiente: enPalabras(sinTachar),
      });
    }

    const ahora = contexto.ahora.toISOString();
    // Todo sale y queda servido: la cocina y la barra dejan de verlo, y nada queda «por servir». Como el
    // sistema, con su nombre: lo entrega un camarero, aunque la cocina no lo haya tachado (0255).
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.linea_de_cuenta
           set salio_en = coalesce(salio_en, ${ahora}::timestamptz),
               salio_por = coalesce(salio_por, ${contexto.personaId}::uuid),
               servida_en_sala = true
         where cuenta_id = ${cuenta.id}::uuid and destino in ('cocina', 'barra')
           and mandada_en is not null and quitada_en is null
           and (salio_en is null or not servida_en_sala)
      `,
    );
    await contexto.sql`
      update estook.pase
         set marchado_en = coalesce(marchado_en, ${ahora}::timestamptz),
             marchado_por = coalesce(marchado_por, ${contexto.personaId}::uuid),
             fuera_en = ${ahora}::timestamptz
       where cuenta_id = ${cuenta.id}::uuid and fuera_en is null
    `;
    if (cuenta.tipo === 'para_llevar') {
      // Un pedido que no pasó por «Pedido listo» también estuvo listo: cuando se entregó.
      await contexto.sql`
        insert into estook.entrega_de_la_cuenta (cuenta_id, local_id, como, lista_en, lista_por)
        values (${cuenta.id}::uuid, ${localId}::uuid, 'recoge', ${ahora}::timestamptz,
                ${contexto.personaId}::uuid)
        on conflict (cuenta_id) do update
           set lista_en = excluded.lista_en, lista_por = excluded.lista_por
         where estook.entrega_de_la_cuenta.lista_en is null
      `;
    }
    await contexto.sql`
      update estook.cuenta
         set liberada_en = ${ahora}::timestamptz, liberada_por = ${contexto.personaId}::uuid
       where id = ${cuenta.id}::uuid
    `;
    await apuntarEnLaMesa(
      contexto,
      'entregar_el_pedido',
      cuenta.id,
      localId,
      sinTachar.length > 0 ? { sin_tachar: enPalabras(sinTachar) } : {},
    );
    await tocarElServicio(contexto, localId);
    return { cuentaId: cuenta.id };
  },
});

/**
 * **Volver sin cobrar** (Richi, 14-dic, 0187): la venta rápida que se iba a cobrar y no se cobra (no
 * tiene dinero, se equivocó de plato). Como nada ha ido a la cocina, se deshace sin que nadie se
 * entere: sus platos se borran, como «Quitar» antes de mandar, y el TPV los devuelve al ticket. La
 * cuenta, vacía, queda anulada con su motivo, que Ventas no cuenta como una mesa anulada. Con algo
 * cobrado, mandado o dejado en la caja ya es una venta: no se deshace.
 */
export const volverSinCobrar = comando<
  { cuenta_id: string },
  { cuentaId: string; yaEstaba: boolean }
>({
  nombre: 'volver_sin_cobrar',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  // Sin internet también: la venta se abrió en la cola y se deshace en ella, en su orden.
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const [antes] = await contexto.sql<{ motivo: string | null }[]>`
      select motivo_de_anular as motivo from estook.cuenta
       where id = ${entrada.cuenta_id}::uuid and local_id = ${localId}::uuid
       for update
    `;
    // Otra vez lo mismo (la respuesta se perdió): ya está.
    if (antes?.motivo === MOTIVO_DE_VOLVER_SIN_COBRAR) {
      return { cuentaId: entrada.cuenta_id, yaEstaba: true };
    }
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo !== 'barra' && cuenta.tipo !== 'para_llevar') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Solo se deshace una venta rápida sin cobrar: una mesa la anula un jefe.',
      });
    }
    const platos = await losPlatos(contexto, [cuenta.id]);
    const lo = await loCobradoDeUna(contexto, cuenta.id);
    if (
      lo.cobrado > 0 ||
      platos.some((l) => l.mandada_en !== null) ||
      (await tieneEfectivoEnLaCaja(contexto, cuenta.id))
    ) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          'Esta venta ya tiene algo cobrado o en la cocina: ya no se deshace. Cóbrala, o la anula un jefe con su motivo.',
      });
    }
    await contexto.sql`
      delete from estook.linea_de_cuenta
       where cuenta_id = ${cuenta.id}::uuid and mandada_en is null
    `;
    await contexto.sql`
      update estook.cuenta
         set anulada_en = ${contexto.ahora.toISOString()}::timestamptz,
             anulada_por = ${contexto.personaId}::uuid,
             motivo_de_anular = ${MOTIVO_DE_VOLVER_SIN_COBRAR}
       where id = ${cuenta.id}::uuid
    `;
    await apuntarEnLaMesa(contexto, 'volver_sin_cobrar', cuenta.id, localId, {
      platos: platos.length,
    });
    await tocarElServicio(contexto, localId);
    return { cuentaId: cuenta.id, yaEstaba: false };
  },
});
