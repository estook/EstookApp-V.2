import { useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

/** Donde vive Compras · Pedidos, que es donde se registra. */
export const PEDIDOS = '/almacen/compras/pedidos';

/**
 * Los pasos de Compras van **en la dirección** (0199): el «atrás» del móvil vuelve un paso, y no
 * saca de la compra a medio apuntar.
 */
export function usarPorPasos() {
  const navegar = useNavigate();
  const [parametros] = useSearchParams();

  /** Al paso que toca, con solo lo suyo en la dirección. */
  const ir = useCallback(
    (a: Readonly<Record<string, string>>, sustituye = false) => {
      const cola = new URLSearchParams(a).toString();
      navegar(cola === '' ? PEDIDOS : `${PEDIDOS}?${cola}`, { replace: sustituye });
    },
    [navegar],
  );

  /** «Atrás»: al paso de antes. Si se ha entrado aquí directamente, al que se diga. */
  const volver = useCallback(
    (siNoHay: Readonly<Record<string, string>> = {}) => {
      const estado = window.history.state as { idx?: number } | null;
      if ((estado?.idx ?? 0) > 0) navegar(-1);
      else ir(siNoHay, true);
    },
    [navegar, ir],
  );

  return { parametros, ir, volver };
}
