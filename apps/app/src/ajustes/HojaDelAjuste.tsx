import { useState, type ReactNode } from 'react';
import { IconoCerrar } from '@estook/iconos';
import { Boton, DentroDeUnaHoja, Hoja } from '@estook/ui';
import { laSeccion, type Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { Ficha, FichaDelAjuste } from './piezas.tsx';
import { SitioDelPie } from './sitioDelPie.ts';

/**
 * Qué lleva el pie de la hoja:
 *
 *   · **guardar**: «Ahora no» y el botón del formulario, que lo pone él mismo con `AlPie`.
 *   · **listo**: lo que se guarda al tocarlo no lleva «Guardar»; se cierra con «Listo».
 *   · **nada**: se mira, o cada cosa lleva su botón.
 */
export type PieDeLaHoja = 'guardar' | 'listo' | 'nada';

/** La hoja de un ajuste (0272): su ficha de color y su nombre arriba, y lo que se hace con él, al pie. */
export function HojaDelAjuste({
  ajuste,
  pie,
  amplia = false,
  ancho,
  sinAhoraNo = false,
  soloMirar = false,
  alCerrar,
  children,
}: {
  readonly ajuste: Ajuste;
  readonly pie: PieDeLaHoja;
  readonly amplia?: boolean;
  /** El de su maqueta, en píxeles, si no es el de las demás. */
  readonly ancho?: number;
  /** Ya está hecho y solo queda cerrarla: sobra «Ahora no». */
  readonly sinAhoraNo?: boolean;
  /** En Pausa o en solo lectura: se ve todo y no se cambia nada. */
  readonly soloMirar?: boolean;
  readonly alCerrar: () => void;
  readonly children: ReactNode;
}) {
  const [sitio, setSitio] = useState<HTMLElement | null>(null);
  const conPie = pie !== 'nada' && !soloMirar;

  return (
    <Hoja
      abierta
      titulo={ajuste.nombre}
      estrecha={!amplia}
      ajustada
      {...(ancho === undefined ? {} : { ancho })}
      alCerrar={alCerrar}
      cabecera={
        <header className="aj-hoja">
          {ajuste.paso === undefined ? (
            <FichaDelAjuste ajuste={ajuste} />
          ) : (
            <Ficha
              icono={laSeccion(ajuste.seccion).icono}
              color={laSeccion(ajuste.seccion).color}
              suave
            />
          )}
          <h2>{ajuste.nombre}</h2>
          <button type="button" aria-label="Cerrar" onClick={alCerrar}>
            <IconoCerrar size={20} />
          </button>
        </header>
      }
      {...(conPie
        ? {
            pie: (
              <div className="aj-pie">
                {pie === 'listo' ? (
                  <Boton tono="principal" onClick={alCerrar}>
                    Listo
                  </Boton>
                ) : (
                  <>
                    {!sinAhoraNo && (
                      <Boton tono="secundario" onClick={alCerrar}>
                        Ahora no
                      </Boton>
                    )}
                    <span ref={setSitio} className="aj-sitio" />
                  </>
                )}
              </div>
            ),
          }
        : {})}
    >
      <DentroDeUnaHoja.Provider value={ajuste.nombre}>
        <SitioDelPie.Provider value={conPie && pie === 'guardar' ? sitio : null}>
          <fieldset disabled={soloMirar} className="aj-hoja m-0 min-w-0 border-0 p-0 pt-e4">
            {children}
          </fieldset>
        </SitioDelPie.Provider>
      </DentroDeUnaHoja.Provider>
    </Hoja>
  );
}
