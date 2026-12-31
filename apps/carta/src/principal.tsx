import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { crearRegistro, resolverEntorno } from '@estook/utiles';
import { arrancarObservabilidad } from '@estook/utiles/observabilidad';
import {
  laFacturaDeLaDireccion,
  laReservaDeLaDireccion,
  laTiendaDeLaDireccion,
} from '@estook/dominio';
import { LaCarta } from './LaCarta.tsx';
import { PideTuFactura } from './PideTuFactura.tsx';
import { Reservar } from './Reservar.tsx';
import './estilos.css';

// La tienda va aparte: quien solo lee la carta de su mesa no se la descarga.
const Pedir = lazy(async () => ({ default: (await import('./pedir/Pedir.tsx')).Pedir }));

const entorno = resolverEntorno(import.meta.env);

const sesion_id = arrancarObservabilidad({
  dsn: import.meta.env['VITE_SENTRY_DSN'] as string | undefined,
  entorno,
  aplicacion: 'carta',
  version: (import.meta.env['VITE_VERSION'] as string | undefined) ?? 'desarrollo',
});

const registro = crearRegistro({ base: { aplicacion: 'carta', entorno, sesion_id } });
registro.informacion('aplicación arrancada');

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz en index.html');

// **Esta aplicación es la que sirve lo que no es un fichero** (`publicar.yml`): la carta de un local
// la página con la que el cliente pide su factura (T6 · 2 · 3, 0141) y la web de reservas del local (la
// Ampliación 5 · 2, 0153) y su tienda online (0265). Estas dos sí las pueden guardar los buscadores: son
// del local; el enlace de un pedido va tras la almohadilla, que no llega a ningún buscador.
const laFactura = laFacturaDeLaDireccion(window.location.pathname);
const laReserva = laReservaDeLaDireccion(window.location.pathname);
const laTienda = laTiendaDeLaDireccion(window.location.pathname);
if (laFactura !== null) {
  // El código abre una puerta: la dirección no la tiene que guardar ningún buscador.
  const noLaGuardes = document.createElement('meta');
  noLaGuardes.name = 'robots';
  noLaGuardes.content = 'noindex';
  document.head.append(noLaGuardes);
}

createRoot(raiz).render(
  <StrictMode>
    {laFactura !== null ? (
      <PideTuFactura codigoInicial={laFactura.codigo} />
    ) : laReserva !== null ? (
      <Reservar direccion={laReserva.direccion} />
    ) : laTienda !== null ? (
      <Suspense fallback={null}>
        <Pedir direccion={laTienda.direccion} />
      </Suspense>
    ) : (
      <LaCarta />
    )}
  </StrictMode>,
);
