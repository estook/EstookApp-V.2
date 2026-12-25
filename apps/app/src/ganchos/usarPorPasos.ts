import { useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

/** Donde vive Compras · Pedidos, que es donde se registra. */
export const PEDIDOS = '/almacen/compras/pedidos';
/** Y donde se adjunta una factura, se revisa y se reclama (0199, 25). */
export const FACTURAS = '/almacen/compras/facturas';
/** Y donde se ve qué sube, qué baja y dónde ahorrar (0199, 26). */
export const PRECIOS = '/almacen/compras/precios';

/**
 * Se está registrando el albarán que le faltaba a una factura (0199, 25): va con cada paso, para
 * que al registrarlo se una solo a ella, se haga con una foto, a mano o desde su pedido.
 */
const DE_LA_FACTURA = ['para', 'num', 'prov'] as const;

/**
 * Los pasos de Compras van **en la dirección** (0199): el «atrás» del móvil vuelve un paso, y no
 * saca de la compra a medio apuntar.
 */
export function usarPorPasos(donde: string = PEDIDOS) {
  const navegar = useNavigate();
  const [parametros] = useSearchParams();

  /** Al paso que toca, con solo lo suyo en la dirección. */
  const ir = useCallback(
    (a: Readonly<Record<string, string>>, sustituye = false) => {
      const paso = new URLSearchParams(a);
      if (paso.has('registrar') || paso.has('recibir')) {
        for (const cual of DE_LA_FACTURA) {
          const valor = parametros.get(cual);
          if (valor !== null && !paso.has(cual)) paso.set(cual, valor);
        }
      }
      const cola = paso.toString();
      void navegar(cola === '' ? donde : `${donde}?${cola}`, { replace: sustituye });
    },
    [navegar, donde, parametros],
  );

  /** «Atrás»: al paso de antes. Si se ha entrado aquí directamente, al que se diga. */
  const volver = useCallback(
    (siNoHay: Readonly<Record<string, string>> = {}) => {
      const estado = window.history.state as { idx?: number } | null;
      if ((estado?.idx ?? 0) > 0) void navegar(-1);
      else ir(siNoHay, true);
    },
    [navegar, ir],
  );

  const para = parametros.get('para');
  const num = parametros.get('num');
  /** Lo que se manda al registrar el albarán que esperaba una factura. */
  const deLaFactura = para === null || num === null ? null : { factura_id: para, numero: num };

  return { parametros, ir, volver, deLaFactura };
}

/** Registrar el albarán que le falta a una factura: al acabar, se une solo a ella. */
export function rutaDeLaQueFalta(facturaId: string, numero: string, proveedorId: string): string {
  const cola = new URLSearchParams({
    registrar: 'que',
    para: facturaId,
    num: numero,
    prov: proveedorId,
  });
  return `${PEDIDOS}?${cola.toString()}`;
}
