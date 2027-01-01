import { useEffect, useState } from 'react';
import type { crearCliente } from '@estook/cliente-api';
import type { FraseDeLaTienda } from '@estook/dominio';
import { leerElEnMarcha, olvidarElEnMarcha } from './elCarrito.ts';
import { usarElHabla } from './ganchos/usarElHabla.ts';
import { SE_ACABO, elEnlaceDeMiPedido, type MiPedido, type PasoDelPedido } from './laTienda.ts';

/** Cada cuánto se mira, con la página a la vista. */
const SEGUNDOS = 10;

const EN_CORTO: Readonly<Partial<Record<PasoDelPedido, FraseDeLaTienda>>> = {
  sin_pagar: 'falta_pagar',
  recibido: 'esperando',
  en_la_cocina: 'en_la_cocina',
  en_camino: 'en_camino',
};

/**
 * **Tiene un pedido en marcha** (0268): cerró la página, se quedó sin internet o pagó y no volvió. Arriba de la
 * carta, en qué va y el botón para verlo: así no lo pide ni lo paga dos veces. Al acabar, desaparece.
 */
export function ElPedidoEnMarcha({
  cliente,
  direccion,
}: {
  readonly cliente: ReturnType<typeof crearCliente>;
  readonly direccion: string;
}) {
  const { di } = usarElHabla();
  const [suyo] = useState(() => leerElEnMarcha(direccion));
  const [pedido, setPedido] = useState<MiPedido | null>(null);
  const [seVe, setSeVe] = useState(false);

  useEffect(() => {
    if (suyo === null) return undefined;
    let vivo = true;
    let reloj = 0;
    const mirar = async () => {
      if (document.visibilityState !== 'visible') return;
      const r = await cliente.ejecutar<MiPedido>('mi_pedido_online', suyo.llave);
      if (!vivo) return;
      const yaNo = r.ok ? SE_ACABO.includes(r.datos.paso) : r.error.codigo === 'no_existe';
      if (r.ok) setPedido(r.datos);
      if (yaNo) {
        olvidarElEnMarcha(direccion, suyo.llave.id);
        window.clearInterval(reloj);
      }
      // Sin red no se sabe en qué va, pero se puede ir a verlo.
      setSeVe(!yaNo);
    };
    const ya = () => void mirar();
    ya();
    reloj = window.setInterval(ya, SEGUNDOS * 1000);
    document.addEventListener('visibilitychange', ya);
    window.addEventListener('online', ya);
    return () => {
      vivo = false;
      window.clearInterval(reloj);
      document.removeEventListener('visibilitychange', ya);
      window.removeEventListener('online', ya);
    };
  }, [cliente, direccion, suyo]);

  if (suyo === null || !seVe) return null;
  const enCorto =
    pedido === null
      ? undefined
      : pedido.paso === 'listo'
        ? pedido.como === 'recoge'
          ? 'listo_recoger'
          : 'en_la_cocina'
        : EN_CORTO[pedido.paso];
  return (
    <section className="to-en-marcha" role="status">
      <div>
        <b>{pedido?.numero == null ? di('pedido_de') : di('pedido', { numero: pedido.numero })}</b>
        {enCorto !== undefined && <small>{di(enCorto)}</small>}
      </div>
      <a href={elEnlaceDeMiPedido(suyo.llave)}>{di('ver_como_va')}</a>
    </section>
  );
}
