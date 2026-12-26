import type { ReactNode } from 'react';
import { usarHaBajado } from '../ganchos/usarHaBajado.ts';
import { IconoBuscar, IconoFlechaIzquierda } from '@estook/iconos';
import { etiquetaDeLaCampana, etiquetaDelChat } from '@estook/dominio';
import {
  avisosDeUnLocal,
  ElBocadillo,
  EnLosOtros,
  comoSeVuelve,
  LaCampana,
  losDeLosOtros,
} from './LaCampana.tsx';
import { clases } from '../clases.ts';
import { Avatar } from '../componentes/Tarjeta.tsx';
import { LogoDelLocal } from './LogoDelLocal.tsx';

/**
 * La barra de arriba, en movil.
 *
 * ── El agujero que esto tapo en M6 ───────────────────────────────────────────
 *
 * B5 describe con detalle la barra de escritorio —«a la derecha, notificaciones,
 * chat, Fogon y avatar»— y para el movil describe la barra de abajo. De ahi
 * salio, sin que nadie lo decidiera, que en un telefono **no hubiera ninguna de
 * esas cosas**: el buscador solo se abria con `Ctrl+K`, que en un movil no
 * existe; avisos, chat y Fogon no aparecian por ningun lado; y a Ajustes no se
 * llegaba desde dentro de una app, porque ahi la barra de abajo es la de la app.
 *
 * ── Y el que abrio al taparlo ────────────────────────────────────────────────
 *
 * La solucion fue traerse las cinco tal cual estaban en escritorio, y en un
 * telefono de 375 px eso son **seis botones y un selector de local en 375
 * pixeles**: buscar, avisos, chat, Fogon, un icono de ajustes, el avatar y el
 * nombre del local, que se quedaba sin sitio para leerse. Lo que en un ordenador
 * es una fila comoda, en un movil es una fila apretada donde se pulsa lo de al
 * lado.
 *
 * Ahora son **cinco botones y el avatar**, que es la misma fila de escritorio
 * **menos Ajustes**:
 *
 *   · **Donde estas**, con el logo del local. Es lo primero, porque «para que
 *     nadie apunte una merma en el local equivocado» (Manifiesto 28) empieza por
 *     saber donde estas, a la vista y sin pulsar nada.
 *   · **Buscar.** En un movil no hay `Ctrl+K`.
 *   · **Avisos** y **chat**, cada uno el suyo.
 *   · **El avatar**, que abre tu cuenta: ajustes, mi acceso, cambiar de local y
 *     salir.
 *
 * **Fogón ya no está aquí** (23-sep-2026). Tenía su icono arriba y su burbuja abajo,
 * y Richi lo vio repetido: «ya hay una burbuja abajo a la derecha, y si no se repite
 * mucho». Se queda la burbuja, que es la que se pulsa con el pulgar, y en escritorio
 * también `Ctrl+J`.
 *
 * ── Lo que se fue, y lo que se llevo por delante sin querer ──────────────────
 *
 * **El icono de Ajustes** estaba aqui arriba *y* abajo en la barra de movil, dos
 * puertas a la misma pantalla a diez centimetros una de otra. Esa se queda abajo,
 * que es donde B5 la pone, y aqui la sustituye el avatar: dentro de una app
 * —donde la barra de abajo es la de la app— sigue habiendo camino a Ajustes, que
 * era el agujero de M6 y no se vuelve a abrir.
 *
 * **Y al quitarla se quitaron tambien el chat y Fogon**, que no sobraban. Es la
 * leccion de siempre en su version pequena: se arregla lo que se ha visto, no lo
 * que uno deduce de lo que ha visto. Los dos han vuelto.
 *
 * ── Como caben seis cosas en 375 px ──────────────────────────────────────────
 *
 * Los botones se quedan en el toque minimo de 44 px que manda B4 —eso no se
 * negocia— y lo que cede es **el nombre del local**, que se recorta. Es lo
 * correcto: el logo ya identifica el local de un vistazo, y el nombre entero esta
 * a un toque, en tu cuenta.
 */
export interface BarraArribaMovilProps {
  readonly local: {
    readonly id: string;
    readonly nombre: string;
    readonly logo: string | null;
    readonly colorDeMarca: string | null;
  } | null;
  /** Sus locales; `sinLeer`, los avisos que esperan en cada uno de los otros (0199). */
  readonly locales: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly sinLeer?: number;
  }[];
  readonly alCambiarDeLocal: (id: string) => void;
  /**
   * El logo y el nombre del local llevan al Panel (Richi, 3-oct): «es más rápido para
   * el móvil». Es lo que hace el logo de Estook en la barra del ordenador.
   */
  readonly alIrAlPanel: () => void;
  readonly persona: string;
  /** Su foto, firmada, si tiene (0083). */
  readonly fotoDeLaPersona?: string | null;
  readonly avisos?: number;
  readonly alBuscar: () => void;
  readonly alAbrirAvisos: () => void;
  readonly alAbrirChat: () => void;
  /** Los mensajes del chat sin leer (C1 · 0073), para el número de su botón. */
  readonly chatSinLeer?: number;
  /** Tu cuenta: ajustes, mi acceso, cambiar de local y salir. */
  readonly alAbrirMiCuenta: () => void;
  /**
   * En el Panel, el logo ya está grande en el saludo (0084). Arriba no se repite:
   * aparece al bajar, cuando el saludo ya no se ve.
   */
  readonly enPanel?: boolean;
  /**
   * Volver al Centro de control (0230), arriba a la izquierda en todas las pantallas. Nulo para quien lleva
   * un solo restaurante. En el móvil ocupa el sitio de tu cara: tu cuenta está en Ajustes y en el Centro.
   */
  readonly volver?: {
    readonly alPulsar: () => void;
    readonly nombre: string;
    readonly corto: string;
  } | null;
}

export function BarraArribaMovil({
  local,
  locales,
  alCambiarDeLocal,
  alIrAlPanel,
  persona,
  fotoDeLaPersona = null,
  avisos = 0,
  alBuscar,
  alAbrirAvisos,
  alAbrirChat,
  chatSinLeer = 0,
  alAbrirMiCuenta,
  enPanel = false,
  volver = null,
}: BarraArribaMovilProps) {
  // «En el dashboard salen dos logos en el móvil y queda raro» (Richi, 14-oct). En el
  // Panel el local se dice en el saludo, con su logo grande; aquí arriba entra al
  // bajar, como el título de las apps del teléfono.
  const conElLocal = usarHaBajado(enPanel);
  return (
    <header
      className={clases(
        // La zona segura del teléfono (23-sep): con la app instalada, la página se pinta
        // debajo del reloj y de la muesca del iPhone, así que la barra deja ese
        // hueco arriba y a los lados, con su fondo detrás.
        //
        // **Opaca, sin cristal** (Richi, 28-oct): era translúcida y emborronaba lo de debajo
        // (`backdrop-blur`), y desde iOS 26 el iPhone, con la app instalada, pone además su
        // propio difuminado bajo el reloj: juntos, un velo blanco sobre la barra. Con fondo
        // macizo no hay nada que emborronar.
        'sticky top-0 z-30 flex items-center gap-e1 border-b border-borde/70 bg-fondo',
        'pl-[max(var(--spacing-e2),env(safe-area-inset-left))] pr-[max(var(--spacing-e2),env(safe-area-inset-right))]',
        'h-[calc(var(--alto-barra-movil)+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] lg:hidden no-imprimir',
      )}
    >
      {volver !== null && (
        <button
          type="button"
          onClick={volver.alPulsar}
          aria-label={comoSeVuelve(
            volver.nombre,
            local === null ? 0 : losDeLosOtros(locales, local.id),
          )}
          className="mr-e1 flex min-h-toque shrink-0 items-center"
        >
          <span className="flex min-h-[38px] items-center gap-e1 rounded-medio border border-[#ffc48f] bg-naranja-suave px-e2 text-secundario font-semibold text-texto md:px-e3">
            <IconoFlechaIzquierda size={16} />
            <span className="md:hidden">{volver.corto}</span>
            <span className="hidden md:inline">{volver.nombre}</span>
          </span>
        </button>
      )}
      <DondeEstas
        local={local}
        locales={locales}
        alCambiar={alCambiarDeLocal}
        alIrAlPanel={alIrAlPanel}
        aLaVista={conElLocal}
      />

      {/*
        En modo cocina cada botón mide 64 px, y cinco más su separación son 368: en
        un móvil de 320 no caben, y el último —tu cuenta— quedaba cortado (lo cazó la
        prueba del modo cocina en el iPhone SE). Así que, **solo con el modo puesto
        y por debajo de 440 px**, se recoge el Buscar —antes era el Chat, que solo decía lo
        que sería; desde C1 (0073) es de verdad y una cocina lo usa con las manos ocupadas—, y
        los que quedan van juntos: cada uno ya es un blanco de 64 px y no necesita
        los 12 de separación. **La campana no se recoge nunca** (entrega R, 0052):
        desde que avisa de verdad, un aviso no se puede esconder.
      */}
      <div className="flex shrink-0 items-center gap-0 in-[[data-cocina=si]]:max-[440px]:[&>button]:ms-0">
        <Redondo etiqueta="Buscar en todo" alPulsar={alBuscar} recogibleEnCocina recorrido="buscar">
          <IconoBuscar size={20} />
        </Redondo>

        <Redondo etiqueta={etiquetaDeLaCampana(avisos)} alPulsar={alAbrirAvisos}>
          <LaCampana sinLeer={avisos} />
        </Redondo>

        <Redondo etiqueta={etiquetaDelChat(chatSinLeer)} alPulsar={alAbrirChat}>
          <ElBocadillo sinLeer={chatSinLeer} />
        </Redondo>

        {/* Fogón ya no va aquí (23-sep): está en su burbuja, a un dedo. */}

        <button
          type="button"
          onClick={alAbrirMiCuenta}
          aria-label={`Tu cuenta · ${persona}`}
          className={clases(
            'size-toque place-items-center rounded-medio',
            volver === null ? 'grid' : 'hidden md:grid',
          )}
        >
          <Avatar nombre={persona} tamano={30} foto={fotoDeLaPersona} />
        </button>
      </div>
    </header>
  );
}

/**
 * El local en el que estas, y como cambiarlo.
 *
 * Con un solo local se ensena y ya: un desplegable de un elemento es una promesa
 * vacia, y es la misma regla que sigue la barra de escritorio.
 *
 * **Y lleva al Panel** (3-oct): con un local, el logo y el nombre juntos; con varios,
 * el logo, porque el nombre es el selector para cambiar de local.
 */
function DondeEstas({
  local,
  locales,
  alCambiar,
  alIrAlPanel,
  aLaVista,
}: {
  readonly local: BarraArribaMovilProps['local'];
  readonly locales: BarraArribaMovilProps['locales'];
  readonly alCambiar: (id: string) => void;
  readonly alIrAlPanel: () => void;
  /**
   * Si se ve el logo. Con un local, todo (logo y nombre) entra y sale a la vez; con
   * varios, el selector se queda siempre, que cambiar de local no se esconde.
   */
  readonly aLaVista: boolean;
}) {
  const entraYSale = clases(
    'transition-[opacity,transform] duration-[--normal] ease-curva',
    !aLaVista && 'pointer-events-none -translate-y-1 opacity-0',
  );

  if (local === null) {
    return <span className="min-w-0 flex-1 text-secundario text-texto-suave">Sin local</span>;
  }

  // El logo **tal cual lo subieron**, más grande y sin el círculo de su color (la
  // experiencia, 0083): un logo apaisado ya no se queda en un sello de 24 px.
  const marca = (
    <LogoDelLocal
      nombre={local.nombre}
      logo={local.logo}
      colorDeMarca={local.colorDeMarca}
      alto={32}
    />
  );

  if (locales.length <= 1) {
    return (
      <button
        type="button"
        onClick={alIrAlPanel}
        aria-label={`Volver al Panel · ${local.nombre}`}
        aria-hidden={aLaVista ? undefined : true}
        tabIndex={aLaVista ? undefined : -1}
        className={clases(
          'flex min-h-toque min-w-0 flex-1 items-center gap-e2 rounded-medio text-left',
          entraYSale,
        )}
      >
        {marca}
        <span className="min-w-0 truncate text-cuerpo font-semibold text-texto">
          {local.nombre}
        </span>
      </button>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-e1">
      <button
        type="button"
        onClick={alIrAlPanel}
        aria-label="Volver al Panel"
        aria-hidden={aLaVista ? undefined : true}
        tabIndex={aLaVista ? undefined : -1}
        className={clases(
          'grid min-h-toque shrink-0 place-items-center rounded-medio',
          entraYSale,
          !aLaVista && 'w-0 overflow-hidden',
        )}
      >
        {marca}
      </button>
      <select
        aria-label="Dónde estás"
        value={local.id}
        onChange={(evento) => {
          alCambiar(evento.target.value);
        }}
        className="min-h-toque min-w-0 flex-1 cursor-pointer truncate bg-transparent text-secundario font-medium text-texto"
      >
        {locales.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nombre}
            {(l.sinLeer ?? 0) > 0 && ` · ${avisosDeUnLocal(l.sinLeer ?? 0)}`}
          </option>
        ))}
      </select>
      <EnLosOtros cuantos={losDeLosOtros(locales, local.id)} />
    </div>
  );
}

function Redondo({
  etiqueta,
  alPulsar,
  children,
  recogibleEnCocina = false,
  recorrido,
}: {
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
  /** Si se recoge en modo cocina cuando la pantalla no da para cinco botones de 64. */
  readonly recogibleEnCocina?: boolean;
  /** Lo que enseña el recorrido de la primera vez aquí (0084). */
  readonly recorrido?: string;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-label={etiqueta}
      data-recorrido={recorrido}
      className={clases(
        'grid size-toque place-items-center rounded-medio text-texto-suave',
        recogibleEnCocina && 'in-[[data-cocina=si]]:max-[440px]:hidden',
      )}
    >
      {children}
    </button>
  );
}
