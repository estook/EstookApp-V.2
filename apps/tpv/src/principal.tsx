import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { crearRegistro, resolverEntorno } from '@estook/utiles';
import { arrancarObservabilidad, avisarDelFallo } from '@estook/utiles/observabilidad';
import { SiAlgoFalla, escucharSiSePuedeInstalar } from '@estook/ui';
import { elEnlaceParaLaCaja } from '@estook/cliente-api/con-google';
import { Aplicacion } from './Aplicacion.tsx';
import { VolverALaCaja } from './puerta/VolverALaCaja.tsx';
import { ponerElTrabajador } from './datos/trabajador.ts';
import './estilos.css';

const entorno = resolverEntorno(import.meta.env);

const sesion_id = arrancarObservabilidad({
  dsn: import.meta.env['VITE_SENTRY_DSN'] as string | undefined,
  entorno,
  aplicacion: 'tpv',
  version: (import.meta.env['VITE_VERSION'] as string | undefined) ?? 'desarrollo',
});

const registro = crearRegistro({ base: { aplicacion: 'tpv', entorno, sesion_id } });
registro.informacion('aplicación arrancada');

// Instalable (0115): el aviso del navegador llega una vez, al cargar, y se guarda.
escucharSiSePuedeInstalar();
ponerElTrabajador();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz en index.html');

// **De vuelta de Google para la caja para Windows** (0171): en el navegador, esta página solo se la
// devuelve a la caja; no arranca el TPV.
const paraLaCaja = elEnlaceParaLaCaja();

createRoot(raiz).render(
  <StrictMode>
    {/* La misma red que la app: en pleno servicio, nunca una pantalla en blanco. */}
    <SiAlgoFalla
      aPantallaCompleta
      alFallar={(fallo) => {
        avisarDelFallo(fallo, 'tpv');
      }}
    >
      {paraLaCaja === null ? <Aplicacion /> : <VolverALaCaja enlace={paraLaCaja} />}
    </SiAlgoFalla>
  </StrictMode>,
);
