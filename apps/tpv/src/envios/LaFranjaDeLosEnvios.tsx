import { useSyncExternalStore } from 'react';
import { IconoAtencion, IconoEnviar } from '@estook/iconos';
import { BotonDeLaFranja, LaFranja } from '../inicio/LaFranja.tsx';
import { elPase } from '../logica/laCuenta.ts';
import { escucharLaDireccion, irALaMesa, laDireccion } from '../navegar.ts';
import { olvidarElFallo, type EnvioFallido } from './losEnvios.ts';
import { usarLosEnvios } from '../ganchos/usarLosEnvios.ts';

/**
 * **Lo que no ha llegado a la cocina, con su mesa** (0215), en todas las pantallas: quien lo mandó ya puede
 * estar en otra. Se queda hasta «Entendido» o hasta volver a mandar en esa mesa. Mientras tarda, también
 * se dice, y se sigue intentando solo.
 */
export function LaFranjaDeLosEnvios({ enLaPuerta = false }: { readonly enLaPuerta?: boolean }) {
  const { pendientes, fallidos } = usarLosEnvios();
  const direccion = useSyncExternalStore(escucharLaDireccion, laDireccion);
  return (
    <>
      {fallidos.map((f) => (
        <LaFranja
          key={f.id}
          tono="atencion"
          icono={IconoAtencion}
          titulo={
            f.que === 'marchar'
              ? `${f.titulo}: ${elPase(f.pase ?? 1)} no se ha marchado`
              : `${f.titulo}: no ha llegado a la cocina`
          }
          detalle={loQueDice(f)}
        >
          {!enLaPuerta && (
            <>
              {direccion !== `mesa/${f.cuentaId}` && (
                <BotonDeLaFranja
                  principal
                  onClick={() => {
                    irALaMesa(f.cuentaId);
                  }}
                >
                  Ver
                </BotonDeLaFranja>
              )}
              <BotonDeLaFranja
                onClick={() => {
                  olvidarElFallo(f.id);
                }}
              >
                Entendido
              </BotonDeLaFranja>
            </>
          )}
        </LaFranja>
      ))}
      {pendientes
        .filter((e) => e.tarda === true)
        .map((e) => (
          <LaFranja
            key={e.id}
            tono="atencion"
            icono={IconoEnviar}
            titulo={`${e.titulo}: aún no ha llegado a la cocina`}
            detalle="La conexión va lenta. Se sigue intentando solo."
          />
        ))}
    </>
  );
}

function loQueDice(f: EnvioFallido): string {
  return [f.porque, f.platos === '' ? null : `Sin mandar: ${f.platos}.`]
    .filter((x) => x !== null)
    .join(' ');
}
