import { useEffect, useRef } from 'react';
import { IconoPersona } from '@estook/iconos';
import { Boton, Hoja } from '@estook/ui';
import { Ficha } from '../ajustes/piezas.tsx';
import { usarLoQueSeInforma } from '../ganchos/usarLoQueSeInforma.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

const noSeCierra = () => undefined;

/**
 * La primera vez que alguien del equipo entra (0278): una frase y un botón, una sola vez. No tiene «X», que entrar
 * es aceptar; y al tocar se entra al momento, sin esperar a que se guarde.
 */
export function AlUnirse() {
  const { yo } = usarSesion();
  const { alUnirse, aceptar } = usarLoQueSeInforma();
  const pie = useRef<HTMLDivElement>(null);
  // El foco, en el botón: si no, se lo lleva el primer enlace, y parece que es lo que hay que tocar.
  useEffect(() => {
    if (alUnirse) pie.current?.querySelector('button')?.focus();
  }, [alUnirse]);
  if (yo === null || !alUnirse) return null;
  const hola = `Hola, ${yo.nombre.split(' ')[0] ?? yo.nombre}`;
  const donde = yo.local?.nombre ?? yo.organizacion?.nombre ?? 'Estook';

  return (
    <Hoja
      abierta
      sinCerrar
      ajustada
      ancho={440}
      titulo={hola}
      alCerrar={noSeCierra}
      cabecera={
        <header className="aj-hoja">
          <Ficha icono={IconoPersona} color="#0f8b8d" suave />
          <h2>{hola}</h2>
        </header>
      }
      pie={
        <div ref={pie} className="aj-pie aj-pie-entero">
          <Boton
            tono="principal"
            ancho
            onClick={() => {
              aceptar('mi');
            }}
          >
            Aceptar y entrar
          </Boton>
        </div>
      }
    >
      <div className="aj-hoja aj-al-unirse">
        <p>Ya estás en el equipo de {donde}</p>
        <p>
          Al entrar aceptas las{' '}
          <a href="https://estook.com/condiciones/" target="_blank" rel="noreferrer">
            condiciones de uso
          </a>{' '}
          y la{' '}
          <a href="https://estook.com/privacidad/" target="_blank" rel="noreferrer">
            política de privacidad
          </a>
          . Si fichas con el móvil, se usa tu ubicación en ese momento, para saber que estás en el
          local.
        </p>
      </div>
    </Hoja>
  );
}
