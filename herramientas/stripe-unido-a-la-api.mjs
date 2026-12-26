/**
 * Si un Stripe está unido a la API de Estook: tiene puesto su aviso (`…/stripe/aviso`). La comprobación
 * pone los suyos en `estook.com/comprobacion-…`, que no es ninguna API, y esos no cuentan.
 */
export function estaUnidoALaApi(avisos) {
  return avisos.some(({ url }) => {
    const { pathname } = new URL(url);
    return pathname.endsWith('/stripe/aviso') && !pathname.startsWith('/comprobacion-');
  });
}
