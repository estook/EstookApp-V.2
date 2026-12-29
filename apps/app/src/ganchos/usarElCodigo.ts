import { useEffect, useState } from 'react';
import { comoCodigoDeVendedor, loMismoEnTodos, type Oferta } from '@estook/dominio';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * El código de su vendedor (A3 · 0076; con sus ofertas, 0247): se comprueba al dejar de escribir y se dice
 * lo que da. Lo usan el alta y «Elige tu plan». **Uno que no vale no frena nada**: se sigue sin él.
 */

export const ESE_CODIGO_NO_VALE = 'Ese código no existe o ya no vale. Puedes seguir sin él.';

export type ComoEsElCodigo =
  | { readonly vale: true; readonly codigo: string; readonly oferta: Oferta }
  | { readonly vale: false }
  /** No se ha podido preguntar: se sigue con él, y lo comprueba el servidor al crear la cuenta. */
  | { readonly vale: null };

/** El descuento de un mes, que es lo único que decía la API de antes. */
export function laOfertaDeAntes(descuento: number): Oferta {
  return descuento <= 0
    ? { tipo: 'sin', escalones: [], dias: null }
    : { tipo: 'fijo', escalones: [{ meses: 1, menos: loMismoEnTodos(descuento) }], dias: null };
}

/** Nulo: vacío, o todavía preguntando. */
export function usarElCodigo(escrito: string): ComoEsElCodigo | null {
  const { cliente } = usarSesion();
  const [como, setComo] = useState<ComoEsElCodigo | null>(null);
  const limpio = escrito.trim();

  useEffect(() => {
    setComo(null);
    if (limpio.length < 3) return;
    const codigo = comoCodigoDeVendedor(limpio);
    let vivo = true;
    // Al dejar de escribir, no en cada letra: cada comprobación va al servidor.
    const espera = window.setTimeout(() => {
      if (codigo === null) {
        setComo({ vale: false });
        return;
      }
      void cliente
        .consultar<{ codigo: string; oferta?: Oferta; descuento?: number }>(
          'el_codigo_de_vendedor',
          { codigo },
        )
        .then((respuesta) => {
          if (!vivo) return;
          if (respuesta.ok) {
            const { oferta, descuento = 0 } = respuesta.datos;
            setComo({
              vale: true,
              codigo: respuesta.datos.codigo,
              oferta: oferta ?? laOfertaDeAntes(descuento),
            });
          } else setComo({ vale: respuesta.error.codigo === 'no_existe' ? false : null });
        });
    }, 400);
    return () => {
      vivo = false;
      window.clearTimeout(espera);
    };
  }, [limpio, cliente]);

  return como;
}
