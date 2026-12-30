import type { Respuesta } from '@estook/cliente-api';
import type { PorMandar } from './loMio.ts';

/**
 * **Lo que ha marcado sale solo, en su orden** (0255). Espera los segundos de «Deshacer»; sin cobertura, o
 * con la caja cerrada, espera y lo vuelve a intentar. **Nunca se pierde sin decirlo**: lo que Estook no
 * puede apuntar porque el pedido ya no es suyo se quita y se dice.
 */

export type ComoFue =
  /** Llegó: se quita de la cola. */
  | { readonly es: 'llego' }
  /** Ahora no: se intenta otra vez. Con `porque`, se enseña. */
  | { readonly es: 'espera'; readonly porque: string | null }
  /** Ya no es suyo (se lo ha llevado otro, o ya no existe): se quita y se dice. */
  | { readonly es: 'no_es_suyo'; readonly porque: string };

const YA_NO_ES_SUYO: ReadonlySet<string> = new Set(['sin_permiso', 'no_existe', 'ya_hecho']);
/** Pasa solo en un rato: no hay nada que decirle a quien va conduciendo. */
const SE_PASA_SOLO: ReadonlySet<string> = new Set([
  'sin_conexion',
  'sin_sesion',
  'fallo_nuestro',
  'todavia_no',
]);

export function comoFue(respuesta: Respuesta<unknown>): ComoFue {
  if (respuesta.ok) return { es: 'llego' };
  const { codigo, quePasa } = respuesta.error;
  if (YA_NO_ES_SUYO.has(codigo)) return { es: 'no_es_suyo', porque: quePasa };
  return { es: 'espera', porque: SE_PASA_SOLO.has(codigo) ? null : quePasa };
}

/** El siguiente que toca, si ya se le ha pasado el rato de «Deshacer». */
export function elSiguiente(cola: readonly PorMandar[], ahora: number): PorMandar | null {
  const primero = cola[0];
  return primero === undefined || primero.saleEn > ahora ? null : primero;
}

/** Cómo se manda cada cosa. */
export function elEnvio(c: PorMandar): { readonly nombre: string; readonly entrada: unknown } {
  return c.que.tipo === 'entregado'
    ? {
        nombre: 'entregar_en_la_puerta',
        entrada: { cuenta_id: c.cuentaId, cobro_id: c.que.cobroId, forma: c.que.forma },
      }
    : { nombre: 'no_se_entrego', entrada: { cuenta_id: c.cuentaId, motivo: c.que.motivo } };
}
