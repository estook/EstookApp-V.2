import { z } from 'zod';
import {
  TOPES_DE_LOS_MINUTOS_DEL_AMBAR,
  TOPES_DE_LOS_MINUTOS_DE_PREPARACION,
} from '@estook/dominio';
import { tocarElServicio } from '../al-segundo.ts';
import { comando, FalloDeAplicacion } from '../contrato.ts';
import { apuntarEnLaMesa, elLocalDelServicio, laCuentaAbierta } from '../sala.ts';
import { lasIntegracionesDelLocal, type LasIntegraciones } from '../consultas/para-llevar.ts';
import { apuntarElListoDeGlovo, decirloAGlovo } from '../glovo.ts';
import { apuntarElListo, decirLosListos, mandarElTiempoAUber } from '../uber-eats.ts';

/**
 * **Para llevar** (M29 · 1 · 1; decisiones 0180 y 0181): lo que se hace desde el tablero.
 *
 *   listo_para_llevar          «Listo»: sale de la cocina y de la barra, y pasa a Acabados
 *   guardar_las_integraciones  Ajustes › Integraciones: el tiempo de preparación y el ámbar
 *
 * Abrir un pedido para llevar con su cliente es `abrir_mesa` con su entrega; cobrarlo, el cobro de
 * siempre (0144), que lo cierra; y si ya estaba pagado, «Entregado» es `liberar_mesa`.
 */

const id = z.string().uuid();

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
    const ahora = contexto.ahora.toISOString();
    // Lo mandado y sin salir, de la cocina y de la barra, sale ahora: la cocina deja de verlo en
    // marcha. Lo que no se ha mandado no se toca.
    const salen = await contexto.sql<{ id: string }[]>`
      update estook.linea_de_cuenta
         set salio_en = ${ahora}::timestamptz, salio_por = ${contexto.personaId}::uuid
       where cuenta_id = ${cuenta.id}::uuid and destino in ('cocina', 'barra')
         and mandada_en is not null and salio_en is null and quitada_en is null
      returning id::text as id
    `;
    await contexto.sql`
      update estook.pase set fuera_en = ${ahora}::timestamptz
       where cuenta_id = ${cuenta.id}::uuid and marchado_en is not null and fuera_en is null
    `;
    if (cuenta.tipo === 'reparto') {
      // **Uber Eats** (0183): su «listo» se apunta y se le dice a Uber al momento; si Uber no
      // contesta, el reloj de cada minuto lo vuelve a intentar. El tablero no espera a Uber.
      await apuntarElListo(contexto, cuenta.id);
      // **Glovo** (0184): igual, con «listo para recoger» o, si reparte el local, «sale a repartir».
      await apuntarElListoDeGlovo(contexto, cuenta.id);
      await apuntarEnLaMesa(contexto, 'listo_para_llevar', cuenta.id, localId, {
        salen: salen.length,
      });
      await tocarElServicio(contexto, localId);
      await decirLosListos(contexto, cuenta.id);
      await decirloAGlovo(contexto, cuenta.id);
      return { cuentaId: cuenta.id };
    }
    // Un pedido de antes, sin entrega, es uno que se recoge.
    await contexto.sql`
      insert into estook.entrega_de_la_cuenta (cuenta_id, local_id, como, lista_en, lista_por)
      values (${cuenta.id}::uuid, ${localId}::uuid, 'recoge', ${ahora}::timestamptz,
              ${contexto.personaId}::uuid)
      on conflict (cuenta_id) do update
         set lista_en = excluded.lista_en, lista_por = excluded.lista_por
       where estook.entrega_de_la_cuenta.lista_en is null
    `;
    await apuntarEnLaMesa(contexto, 'listo_para_llevar', cuenta.id, localId, {
      salen: salen.length,
    });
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
