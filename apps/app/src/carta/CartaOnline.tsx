import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { TuCartaSubida } from '../pantallas/TuCartaSubida.tsx';
import { TuCartaYSuQr } from '../pantallas/TuCartaYSuQr.tsx';

/**
 * **Carta › Carta online** (0185, maqueta 3; 0190, la parte 2): entra en la barra en el sitio que deja
 * Canales. Lo que ven tus clientes fuera del local, en un solo sitio: **el QR de siempre** y **la carta
 * que subiste** (antes, en Ajustes › Tu local › Tu carta; la maqueta 3 la trae aquí, como «La que
 * subiste»). Lo que la maqueta 3 añade —qué se enseña, los botones y los cuatro diseños— llega con
 * la entrega 3; Uber Eats y Glovo, en sus pestañas, con M29 · 2.
 *
 * Subir la carta es de quien lleva el local, como en Ajustes: los demás ven el QR.
 */
export function CartaOnline() {
  const { permisos } = usarSesion();
  return (
    <div className="flex flex-col gap-e4">
      <TuCartaYSuQr />
      {puedeEditar(permisos, 'app.ajustes') && <TuCartaSubida titulo="La que subiste" />}
    </div>
  );
}
