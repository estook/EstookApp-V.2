import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { IconoBuscar, IconoCerrar, IconoFlechaIzquierda } from '@estook/iconos';
import { clases } from '@estook/ui';
import { LaLista } from '../ajustes/LaLista.tsx';
import { LaSeccion } from '../ajustes/LaSeccion.tsx';
import { LoBuscado } from '../ajustes/LoBuscado.tsx';
import {
  PUESTA_EN_MARCHA,
  RUTA_DE_LA_PUESTA,
  apuntarQueSeHaVisto,
  yaSeHaVisto,
} from '../ajustes/laPuesta.ts';
import { PuestaEnMarcha } from '../ajustes/PuestaEnMarcha.tsx';
import { FilasEnHueso } from '../ajustes/piezas.tsx';
import { usarIrAUnAjuste } from '../ganchos/usarIrAUnAjuste.ts';
import { usarLosAjustes } from '../ganchos/usarLosAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  SECCIONES,
  laDireccionDeAhora,
  seccionesQueVe,
  type IdDeSeccion,
} from './lasSeccionesDeAjustes.ts';

/** Por debajo de esto la lista y la sección no caben juntas: el mismo corte que `ajustes.css`. */
const CABEN_LAS_DOS = 680;

/**
 * **Ajustes** (0272; maqueta `docs/maquetas/los-ajustes-nuevos.html`, aprobada el 1-ene).
 *
 *   · **Tres grupos**: tú, tu local y tu empresa. Cada ajuste es una fila que dice qué hay puesto y si falta;
 *     al tocarla se abre su hoja. Qué ajustes hay y quién ve cada uno, en `lasSeccionesDeAjustes.ts`.
 *   · **La Puesta en marcha**, arriba: lo que falta, por orden. En el ordenador y la tablet es lo que se abre
 *     al entrar; en el móvil, la primera vez.
 *   · **Cada ajuste tiene su dirección** (`/ajustes/local#tu-marca`): ahí llevan los avisos, los correos y el
 *     buscador, y el botón de atrás cierra la hoja. Las de antes siguen valiendo.
 *   · **Se busca** por lo que la gente escribe, también lo que se ajusta en la caja o en otra pantalla.
 */
export function Ajustes() {
  const { seccion: pedida } = useParams();
  const { hash, search } = useLocation();
  const navegar = useNavigate();
  const ir = usarIrAUnAjuste();
  const { yo } = usarSesion();
  const los = usarLosAjustes({ alAbrir: true });
  const [buscado, setBuscado] = useState('');
  const todo = useRef<HTMLDivElement>(null);
  const localId = yo?.local?.id ?? null;

  const secciones = seccionesQueVe(los.quien);
  const laPedida = secciones.find((s) => s.id === pedida)?.id;
  const enLaPuesta = pedida === PUESTA_EN_MARCHA && los.conPuesta;
  const porDefecto: IdDeSeccion | typeof PUESTA_EN_MARCHA = los.conPuesta
    ? PUESTA_EN_MARCHA
    : 'cuenta';
  const abierta = enLaPuesta ? PUESTA_EN_MARCHA : (laPedida ?? porDefecto);

  // **La primera vez se entra en la Puesta en marcha** (Richi, 1-ene). En el ordenador ya está al lado; en el
  // móvil se entra, una vez por aparato y por local. Antes de pintar: la lista no llega a verse.
  useLayoutEffect(() => {
    if (localId === null || !los.conPuesta) return;
    if (enLaPuesta) {
      apuntarQueSeHaVisto(localId);
      return;
    }
    if (pedida !== undefined || yaSeHaVisto(localId)) return;
    if ((todo.current?.clientWidth ?? CABEN_LAS_DOS) < CABEN_LAS_DOS) {
      void navegar(RUTA_DE_LA_PUESTA, { replace: true });
    }
  }, [localId, los.conPuesta, enLaPuesta, pedida, navegar]);

  // A una fila que se toca ahí mismo, sin hoja, se llega bajando hasta ella.
  useEffect(() => {
    if (hash !== '') document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' });
  }, [hash, abierta, los.llegando]);

  const deAhora = laDireccionDeAhora(pedida ?? '', hash.slice(1));
  if (deAhora !== null) {
    // Lo que traiga detrás se conserva: Uber vuelve con `?uber=…` a la dirección que se le dio.
    const [ruta, ancla] = deAhora.split('#');
    return (
      <Navigate
        to={{ pathname: ruta ?? '/ajustes', search, hash: ancla === undefined ? '' : `#${ancla}` }}
        replace
      />
    );
  }
  // Una sección que no existe, o que esta persona no ve: a la lista. Mientras no se sabe si la ve, se
  // espera, para que el aviso del cobro con tarjeta no acabe en la lista.
  const esUnaSeccion = SECCIONES.some((s) => s.id === pedida);
  const noEsta = pedida !== undefined && !enLaPuesta && laPedida === undefined;
  const sinSaberlo = esUnaSeccion && (los.llegando || los.preguntandoElCobro);
  if (noEsta && !sinSaberlo) return <Navigate to="/ajustes" replace />;

  const buscando = buscado.trim() !== '';
  return (
    <div className="aj" ref={todo}>
      <div className={pedida !== undefined && !buscando ? 'con-seccion' : 'sin-seccion'}>
        <div className="aj-arriba">
          <h1>Ajustes</h1>
          <label className="aj-busca">
            <span className="aj-sr">Buscar en Ajustes</span>
            <IconoBuscar size={18} aria-hidden />
            <input
              type="search"
              value={buscado}
              onChange={(evento) => {
                setBuscado(evento.currentTarget.value);
              }}
              placeholder="Busca: IVA, impresora, logo…"
            />
            {buscando && (
              <button
                type="button"
                aria-label="Borrar lo escrito"
                onClick={() => {
                  setBuscado('');
                }}
              >
                <IconoCerrar size={18} />
              </button>
            )}
          </label>
        </div>

        {buscando ? (
          <section aria-label="Lo que has buscado">
            <LoBuscado
              buscado={buscado}
              los={los}
              alIr={(ruta) => {
                setBuscado('');
                ir(ruta);
              }}
            />
          </section>
        ) : (
          <div className="aj-lados">
            <LaLista los={los} secciones={secciones} abierta={noEsta ? null : abierta} />
            <div className={clases('aj-derecha')}>
              <button
                type="button"
                className="aj-atras"
                onClick={() => {
                  void navegar('/ajustes');
                }}
              >
                <IconoFlechaIzquierda size={18} aria-hidden />
                Ajustes
              </button>
              {noEsta ? (
                <FilasEnHueso que="los ajustes" />
              ) : abierta === PUESTA_EN_MARCHA ? (
                <PuestaEnMarcha cuenta={los.cuenta} deEjemplo={los.sabe.van?.ejemplo === true} />
              ) : (
                <LaSeccion
                  // Al cambiar de sección se empieza de cero: ni un error ni algo a medias de la otra.
                  key={abierta}
                  id={abierta}
                  ajustes={los.ajustes}
                  sabe={los.sabe}
                  soloMirar={los.quien.enPausa === true || yo?.cuenta?.como === 'solo_lectura'}
                  llegando={los.llegando}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
