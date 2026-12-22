import { useCallback, useRef } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarPorPasos } from './usarPorPasos.ts';
import { usarRefrescarCompras } from './usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * «Pedir» (0199, 24): abre el pedido de ese proveedor **ya relleno** con lo que falta. Si había uno
 * a medias, es ese el que se abre: lo decide el servidor, y dos toques seguidos no hacen dos.
 */
export function usarPedirA(): (
  proveedorId: string,
  como?: {
    /** Sin dejar rastro en el historial: se ha llegado por un enlace, no por un botón. */
    readonly sustituye?: boolean;
    /** Que lleve este producto, aunque no sea a quien se le suele comprar (Precios, 0199, 26). */
    readonly conEste?: { readonly productoId: string; readonly cantidad: number };
  },
) => Promise<ErrorDeLaApi | null> {
  const { cliente } = usarSesion();
  const { ir } = usarPorPasos();
  const refrescar = usarRefrescarCompras();
  const enMarcha = useRef(false);

  return useCallback(
    async (proveedorId, { sustituye = false, conEste } = {}) => {
      if (enMarcha.current) return null;
      enMarcha.current = true;
      const respuesta = await cliente.ejecutar<{ pedidoId: string }>('crear_pedido', {
        proveedor_id: proveedorId,
        con_la_sugerencia: true,
        ...(conEste === undefined
          ? {}
          : { lineas: [{ producto_id: conEste.productoId, cantidad: conEste.cantidad }] }),
      });
      enMarcha.current = false;
      if (!respuesta.ok) return respuesta.error;
      ir({ pedido: respuesta.datos.pedidoId }, sustituye);
      void refrescar();
      return null;
    },
    [cliente, ir, refrescar],
  );
}
