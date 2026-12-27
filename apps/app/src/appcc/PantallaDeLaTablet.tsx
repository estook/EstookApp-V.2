import { useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { crearCliente } from '@estook/cliente-api';
import { LaTabletDelAppcc, olvidarLasCopias } from '@estook/appcc';
import { EstadoVacio, usarPantallaEncendida } from '@estook/ui';
import { DIRECCION_DE_LA_API } from '../datos/cliente.ts';
import { pedirMirandoLaRed } from '../sinConexion/red.ts';
import { guardarLaLlaveDeLaTablet, leerLaLlaveDeLaTablet } from './laTabletDeCocina.ts';

/** La tablet de la pared de la cocina (0238): sin sesión de nadie, solo el APPCC, siempre encendida. */
export function PantallaDeLaTablet() {
  const cliente = useMemo(
    () => crearCliente({ base: DIRECCION_DE_LA_API, token: null, pedir: pedirMirandoLaRed }),
    [],
  );
  const [cache] = useState(() => new QueryClient());
  const [llave, setLlave] = useState(leerLaLlaveDeLaTablet);
  usarPantallaEncendida();

  if (llave === null) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-fondo p-e5 text-texto">
        <EstadoVacio
          esLaPagina
          titulo="Esta tablet no está puesta"
          frase="Entra en Estook en esta tablet y ponla en APPCC › Apuntar › Tablet de cocina."
          dibujo="local"
          accion={
            <a
              href="#/"
              onClick={() => {
                // La dirección cambia sin recargar, y esta pantalla se decide al arrancar.
                setTimeout(() => {
                  window.location.reload();
                }, 0);
              }}
              className="inline-flex min-h-toque items-center rounded-redondo bg-naranja px-e5 font-bold text-[#111c1f]"
            >
              Entrar en Estook
            </a>
          }
        />
      </main>
    );
  }
  return (
    <QueryClientProvider client={cache}>
      <LaTabletDelAppcc
        cliente={cliente}
        llave={llave}
        tema="oscuro"
        alQuitarla={() => {
          guardarLaLlaveDeLaTablet(null);
          olvidarLasCopias();
          setLlave(null);
        }}
      />
    </QueryClientProvider>
  );
}
