import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconoDocumento, IconoParaLlevar, type Icono } from '@estook/iconos';
import { Boton } from '@estook/ui';
import { Ficha } from '../ajustes/piezas.tsx';
import { usarElRecorrido } from '../ganchos/usarElRecorrido.ts';
import { usarLoQueSeInforma } from '../ganchos/usarLoQueSeInforma.ts';
import { InvitacionAlRecorrido } from '../recorrido/ElRecorrido.tsx';

/** Una línea del Panel con sus dos botones, como la del recorrido. */
function Linea({
  de,
  icono,
  color,
  titulo,
  texto,
  children,
}: {
  readonly de: string;
  readonly icono: Icono;
  readonly color: string;
  readonly titulo: string;
  readonly texto: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={de}
      className="aj-linea flex flex-wrap items-center gap-x-e4 gap-y-e3 rounded-mayor border border-borde bg-superficie p-e4 [background-image:var(--relleno-tarjeta)] [box-shadow:var(--sombra-tarjeta)]"
    >
      <Ficha icono={icono} color={color} lado={38} suave />
      <div className="min-w-[12rem] flex-1">
        <p className="text-cuerpo font-semibold">{titulo}</p>
        <p className="text-secundario text-texto-suave">{texto}</p>
      </div>
      <div className="flex flex-wrap gap-e2">{children}</div>
    </section>
  );
}

/**
 * Lo que se dice arriba del Panel, **de uno en uno** (0278): que las condiciones han cambiado, el recorrido de la
 * primera vez (0084) y el cartel de los envases. Lo siguiente espera a que se conteste lo de antes.
 */
export function LineaDelPanel() {
  const navegar = useNavigate();
  const { toca: tocaElRecorrido } = usarElRecorrido();
  const { porLaCuenta, cartel, aceptar, yaHeVistoElCartel } = usarLoQueSeInforma();

  if (porLaCuenta) {
    return (
      <Linea
        de="Las condiciones"
        icono={IconoDocumento}
        color="#2c6e9b"
        titulo="Hemos actualizado las condiciones"
        texto="Con «Vale» las aceptas."
      >
        <Boton
          tono="texto"
          onClick={() => {
            window.open('https://estook.com/condiciones/', '_blank', 'noopener');
          }}
        >
          Ver
        </Boton>
        <Boton
          onClick={() => {
            aceptar('la_empresa');
          }}
        >
          Vale
        </Boton>
      </Linea>
    );
  }
  return (
    <>
      <InvitacionAlRecorrido />
      {cartel && !tocaElRecorrido && (
        <Linea
          de="El cartel de los envases"
          icono={IconoParaLlevar}
          color="#ff7a00"
          titulo="Si vendes para llevar, la ley pide un cartel"
          texto="Desde el 12 de febrero. Lo tienes hecho: solo hay que imprimirlo."
        >
          <Boton tono="texto" onClick={yaHeVistoElCartel}>
            No me hace falta
          </Boton>
          <Boton
            onClick={() => {
              yaHeVistoElCartel();
              void navegar('/ajustes/canales#cartel-de-envases');
            }}
          >
            Ver el cartel
          </Boton>
        </Linea>
      )}
    </>
  );
}
