import {
  laCocinaLoTieneAun,
  loQueQuedaEnPalabras,
  loQueQuedaPorServir,
  quedaAlgoPorServir,
  type LoQueQuedaPorServir,
} from '@estook/dominio';
import type { LaMesa } from '../datos/tipos.ts';

/**
 * **Lo que queda por servir en una mesa** (Richi, 7-dic: «hay platos pendientes, ¿seguro que desea
 * liberar la mesa?», 0170), con la regla del dominio, la misma que usa la API para no liberarla sin
 * preguntar. Lo que este aparato tiene apuntado y aún no ha mandado (`sinMandarAqui`) también cuenta:
 * la API no lo ve.
 *
 * Lo de la barra está servido cuando la sala lo marcó; con una API de antes, que no dice qué marcó la
 * sala, lo tachado en la barra cuenta como servido.
 */
export function loQueQuedaPorServirEnLaMesa(mesa: LaMesa, sinMandarAqui = 0): LoQueQuedaPorServir {
  const lo = loQueQuedaPorServir(
    mesa.platos.map((p) => ({
      destino: p.destino,
      pase: p.pase,
      mandado: p.estado !== 'sin_mandar',
      salio: p.estado === 'salio',
      quitado: p.estado === 'quitado',
      cantidad: p.cantidad,
      servidoEnSala: p.servidoEnSala ?? true,
    })),
    mesa.pases.map((p) => ({
      numero: p.numero,
      marchado: p.marchadoEn !== null,
      fuera: p.haSalido,
    })),
  );
  return { ...lo, sinMandar: lo.sinMandar + sinMandarAqui };
}

export { laCocinaLoTieneAun, loQueQuedaEnPalabras, quedaAlgoPorServir };
