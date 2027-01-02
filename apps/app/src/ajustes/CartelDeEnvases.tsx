import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  ENLACE_DE_LA_LEY_DEL_CARTEL,
  lasFrasesDelCartel,
  LEY_DEL_CARTEL_DE_ENVASES,
  LIENZO_DEL_CARTEL,
  losColoresDelCartel,
  TRAZOS_DEL_CARTEL,
  type TamanoDelCartel,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoDescargar, IconoImprimir } from '@estook/iconos';
import { Aviso, Boton, ErrorEnCristiano } from '@estook/ui';
import { bajarElDocumento, type UnDocumento } from '../documentos/BotonDelDocumento.tsx';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { AlPie } from './piezas.tsx';

/** El cartel, tal como sale en el papel: se mide en anchos de sí mismo. */
function ElCartel({
  nombre,
  logo,
  color,
  cobraElEnvase,
}: {
  readonly nombre: string;
  readonly logo: string | null;
  readonly color: string | null;
  readonly cobraElEnvase: boolean;
}) {
  const frases = lasFrasesDelCartel(cobraElEnvase);
  const { claro, medio, oscuro } = losColoresDelCartel(color);
  return (
    <div
      className="aj-cartel"
      style={{ '--claro': claro, '--medio': medio, '--oscuro': oscuro } as CSSProperties}
    >
      <div className="dentro">
        <div className="local">
          {logo !== null && <img src={logo} alt="" />}
          <span>{nombre}</span>
        </div>
        <svg viewBox={LIENZO_DEL_CARTEL} aria-hidden>
          <g stroke="#fff" strokeWidth={7} strokeLinejoin="round" strokeLinecap="round">
            {TRAZOS_DEL_CARTEL.map((trazo) => (
              <path key={trazo.d} d={trazo.d} fill={trazo.relleno} />
            ))}
          </g>
        </svg>
        <p className="titulo">{frases.titulo}</p>
        <p className="frase">{frases.frase}</p>
        <div className="abajo">
          {frases.pie}
          <br />
          <small>{frases.ley}</small>
        </div>
      </div>
    </div>
  );
}

const TAMANOS: readonly { readonly valor: TamanoDelCartel; readonly nombre: string }[] = [
  { valor: 'A4', nombre: 'A4, para la pared' },
  { valor: 'A5', nombre: 'A5, para la barra' },
];

/**
 * El cartel de los envases (0278), con el logo y el color del local. Lo imprime el navegador; para llevarlo a otro
 * sitio, el PDF lo hace el servidor (regla 7).
 */
export function LaHojaDelCartelDeEnvases({
  ajuste,
  cobraElEnvase,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly cobraElEnvase: boolean;
  readonly alCerrar: () => void;
}) {
  const { cliente, yo } = usarSesion();
  const [tamano, setTamano] = useState<TamanoDelCartel>('A4');
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const local = yo?.local ?? null;
  if (local === null) return null;

  const cartel = (
    <ElCartel
      nombre={local.nombre}
      logo={local.logo}
      color={local.colorDeMarca}
      cobraElEnvase={cobraElEnvase}
    />
  );

  async function descargar() {
    setBajando(true);
    setError(null);
    const respuesta = await cliente.consultar<UnDocumento>('el_cartel_de_envases_en_pdf', {
      papel: tamano,
    });
    setBajando(false);
    if (respuesta.ok) bajarElDocumento(respuesta.datos);
    else setError(respuesta.error);
  }

  function imprimir() {
    document.body.classList.add('imprimiendo-el-cartel');
    window.addEventListener(
      'afterprint',
      () => {
        document.body.classList.remove('imprimiendo-el-cartel');
      },
      { once: true },
    );
    window.print();
  }

  return (
    <HojaDelAjuste ajuste={ajuste} pie="guardar" ancho={780} sinAhoraNo alCerrar={alCerrar}>
      <div className="aj-del-cartel">
        {cartel}
        <div className="grid gap-[18px]">
          <Aviso tono="info" titulo="Este cartel lo pide la ley">
            Desde el 12 de febrero de 2027, si vendes comida o bebida para llevar, tu cliente puede
            traer su táper o su vaso, y un cartel a la vista tiene que decirlo.
            <br />
            <a
              href={ENLACE_DE_LA_LEY_DEL_CARTEL}
              target="_blank"
              rel="noreferrer"
              className="inline-block pt-[6px] font-semibold text-info underline underline-offset-2"
            >
              {LEY_DEL_CARTEL_DE_ENVASES}
            </a>
          </Aviso>
          <div className="aj-tamano">
            <p>Tamaño</p>
            <div role="radiogroup" aria-label="Tamaño">
              {TAMANOS.map(({ valor, nombre }) => (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={valor === tamano}
                  onClick={() => {
                    setTamano(valor);
                  }}
                >
                  {nombre}
                </button>
              ))}
            </div>
          </div>
          {error !== null && <ErrorEnCristiano error={error} />}
        </div>
      </div>
      <AlPie>
        <Boton
          icono={<IconoDescargar size={18} />}
          cargando={bajando}
          textoCargando="Haciéndolo"
          onClick={() => {
            void descargar();
          }}
        >
          Descargar
        </Boton>
        <Boton tono="principal" icono={<IconoImprimir size={18} />} onClick={imprimir}>
          Imprimir
        </Boton>
      </AlPie>
      {createPortal(
        <div data-cartel className="aj-cartel-en-papel">
          <style>{`@page { size: ${tamano}; margin: 0; }`}</style>
          {cartel}
        </div>,
        document.body,
      )}
    </HojaDelAjuste>
  );
}
