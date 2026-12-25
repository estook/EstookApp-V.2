import type { Contexto } from './contrato.ts';

/**
 * **La bebida sale con el pedido** (0217): al llevárselo el repartidor, lo de la barra queda dado, lo haya
 * tachado alguien o no. Si no, se quedaría en la pantalla de la barra hasta el día siguiente.
 */
export async function laBebidaSaleConElPedido(contexto: Contexto, cuentaId: string): Promise<void> {
  const ahora = contexto.ahora.toISOString();
  await contexto.sql`
    update estook.linea_de_cuenta
       set salio_en = ${ahora}::timestamptz, salio_por = ${contexto.personaId}::uuid,
           servida_en_sala = true
     where cuenta_id = ${cuentaId}::uuid and destino = 'barra'
       and mandada_en is not null and quitada_en is null and salio_en is null
  `;
}
