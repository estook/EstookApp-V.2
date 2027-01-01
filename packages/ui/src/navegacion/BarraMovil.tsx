import { IconoAjustes, IconoInicio } from '@estook/iconos';
import type { App } from '../apps.ts';
import { destinosConstruidos } from '../apps.ts';
import { clases } from '../clases.ts';
import { acentoParaTexto } from '../color.ts';
import { loQueQuedaPorHacer } from './loQueQuedaPorHacer.ts';
import { NumeroDelAcento, NumeroRojo } from './piezasDelMenu.tsx';
import { EstrellaDeLasApps } from './EstrellaDeLasApps.tsx';

/**
 * La barra de movil · Parte B5 del Plan.
 *
 * «Movil · tres posiciones y la rueda.
 *
 *   ┌──────────────┬───────────────────┬──────────────┐
 *   │ PANEL        │        ✦          │   AJUSTES    │
 *   └──────────────┴───────────────────┴──────────────┘
 *
 * Dentro de una app, la barra de abajo pasa a ser la de esa app, con un maximo
 * de cuatro posiciones y un "Mas" si hacen falta cinco.»
 *
 * Dos barras, no una con condiciones: `BarraMovil` fuera de una app y
 * `BarraDeApp` dentro. Lo dice el Manifiesto y es lo que hace que cada app se
 * sienta una app aparte: «Eso es lo que hace que se sienta una aplicacion
 * aparte».
 *
 * «Apple recomienda pocas secciones de primer nivel, y que la barra de pestanas
 * sea para **navegar**, no para actuar.» Por eso el boton del centro abre la
 * rueda, que es navegar, y no crea nada.
 */
export interface BarraMovilProps {
  readonly enPanel: boolean;
  readonly enAjustes: boolean;
  /** Lo que queda por configurar: el número de «Ajustes» (0272). */
  readonly quedanAjustes?: number;
  readonly alIrAlPanel: () => void;
  readonly alIrAAjustes: () => void;
  readonly alAbrirLaRueda: () => void;
  /** Los pendientes de todas las apps juntos, para el punto del centro. */
  readonly pendientes?: number;
}

export function BarraMovil({
  enPanel,
  enAjustes,
  quedanAjustes = 0,
  alIrAlPanel,
  alIrAAjustes,
  alAbrirLaRueda,
  pendientes = 0,
}: BarraMovilProps) {
  return (
    <nav aria-label="Principal" className={CAJA_DE_ABAJO}>
      <Posicion
        nombre="Panel"
        activa={enPanel}
        alPulsar={alIrAlPanel}
        icono={<IconoInicio size={24} />}
      />

      <BotonDeLaRueda alPulsar={alAbrirLaRueda} pendientes={pendientes} />

      <Posicion
        nombre="Ajustes"
        activa={enAjustes}
        quedan={quedanAjustes}
        alPulsar={alIrAAjustes}
        icono={<IconoAjustes size={24} />}
      />
    </nav>
  );
}

/**
 * La barra de dentro de una app · Parte B5.
 *
 * ── Lo que cambia, y el fallo que arregla ────────────────────────────────────
 *
 * Antes esta barra pintaba **todas** las pestanas del catalogo, existieran o no.
 * En Almacén eso significaba cuatro posiciones de las cuales **dos no
 * llevaban a ningun sitio**: «Pedidos», que es M7 y ensenaba un cartel, y «Mas»,
 * que era el cajon donde vivia Proveedores. La barra de navegacion principal de
 * la app, en el aparato donde de verdad se usa Estook, con la mitad de los
 * botones vacios.
 *
 * Ahora pinta **solo los destinos construidos** (`destinosConstruidos`). Lo que
 * llega despues se cuenta en el menu lateral de escritorio y en la pantalla del
 * destino, con su modulo, donde se lee en vez de ocupar un hueco.
 *
 * A la izquierda del todo, la marca de la app con su acento: es lo que recuerda
 * en que app se esta sin tener que leer, y es el camino de vuelta a la rueda.
 */
export interface BarraDeAppProps {
  readonly app: App;
  readonly destinoActivo: string;
  readonly alIrADestino: (id: string) => void;
  readonly alAbrirLaRueda: () => void;
}

export function BarraDeApp({ app, destinoActivo, alIrADestino, alAbrirLaRueda }: BarraDeAppProps) {
  const destinos = destinosConstruidos(app);
  // Con cinco destinos o más (Almacén, con sus Mermas desde el 26-sep), **sin
  // «Apps»**: con él, sus cinco palabras se cortaban en los móviles que pintan la
  // letra un poco más ancha («Resum…», «Merm…», lo cazó GitHub en Linux). «Apps» se
  // muda a la cabecera de la pantalla (`PantallaDeApp`), junto a la flecha de volver,
  // y sigue abriendo la rueda con esta app resaltada.
  const apretada = destinos.length >= 5;

  return (
    <nav aria-label={app.nombre} className={clases(CAJA_DE_ABAJO, apretada && 'gap-0 px-e1')}>
      {/* Volver al conjunto: «la flecha de atras, o el boton de la rueda». */}
      {!apretada && (
        <button
          type="button"
          onClick={alAbrirLaRueda}
          aria-label="Ver todas las apps"
          className="flex min-h-toque min-w-toque flex-col items-center justify-center gap-[2px] rounded-medio px-e1"
          style={{ color: app.acento }}
        >
          {/* El ✦ de la rueda, el mismo del centro de la barra del Panel (0084): «Apps»
              con el icono de la propia app parecía un destino más, y «Resumen», con
              el del Panel, parecía el botón de las apps. */}
          <EstrellaDeLasApps size={22} />
          {/* El icono, en el acento; la palabra, en el acento para texto, que en
              claro es el que llega a 4,5:1 (entrega V). */}
          <span
            className="text-[11px] font-semibold"
            style={{ color: acentoParaTexto(app.acento) }}
          >
            Apps
          </span>
        </button>
      )}

      {/* «Apps» aparte, con una raya fina (repaso del 16-oct, 5a): es salir de la app,
          no un destino más. Y los destinos, repartidos a partes iguales en lo que queda
          y centrados (5b): antes cada uno medía lo de su palabra y la barra quedaba
          descompensada («Elaboraciones» se comía el sitio de los demás). */}
      {!apretada && <span aria-hidden className="my-e3 w-px shrink-0 bg-borde" />}

      <div className="flex min-w-0 flex-1 items-stretch justify-around">
        {destinos.map((destino) => (
          <Posicion
            key={destino.id}
            nombre={destino.nombreCorto ?? destino.nombre}
            activa={destino.id === destinoActivo}
            acento={app.acento}
            segunSuPalabra
            apretada={apretada}
            icono={<destino.icono size={22} />}
            alPulsar={() => {
              alIrADestino(destino.id);
            }}
          />
        ))}
      </div>
    </nav>
  );
}

/** La caja de la barra de abajo. La usa también la del Centro de control (0230). */
export const CAJA_DE_ABAJO = [
  // `bottom` con el desfase del visor y fuera con el teclado: en el iPhone lo pegado
  // abajo se quedaba a media pantalla (repaso del 25-sep, `anclaAbajo.ts`).
  'fixed inset-x-0 bottom-[calc(0px-var(--desfase-abajo,0px))] z-40 flex items-stretch justify-around gap-e1 max-[359px]:gap-0',
  '[[data-teclado]_&]:hidden',
  'border-t border-borde bg-superficie px-e2',
  'h-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom))]',
  'pb-[env(safe-area-inset-bottom)]',
  'lg:hidden no-imprimir',
].join(' ');

export function Posicion({
  nombre,
  activa,
  alPulsar,
  icono,
  acento,
  segunSuPalabra = false,
  apretada = false,
  cuantos = 0,
  quedan = 0,
}: {
  /** Lo que espera ahí, en rojo encima del icono. */
  readonly cuantos?: number;
  /** Lo que queda por configurar, con el color de la app (0272). */
  readonly quedan?: number;
  readonly segunSuPalabra?: boolean;
  /** Muchas en la barra: letra un punto más pequeña y más juntas. */
  readonly apretada?: boolean;
  readonly nombre: string;
  readonly activa: boolean;
  readonly alPulsar: () => void;
  readonly icono?: React.ReactNode;
  readonly acento?: string;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      // Lo que hace que un lector de pantalla diga «pagina actual» sin que haya
      // que escribirlo en el texto.
      aria-current={activa ? 'page' : undefined}
      {...loQueQuedaPorHacer(quedan)}
      className={clases(
        // `min-w-0`: sin él, un botón flexible no baja del ancho de su palabra, el
        // recorte de abajo no llegaba a actuar y a 320 px la barra se salía por los
        // dos lados («pps» y «Compr», 24-sep).
        //
        // En la barra de una app, **a partes iguales y sin cortar ninguna palabra**
        // (16-oct): `basis-0` reparte igual, y desde 360 px nadie baja de su palabra
        // (`min-w-fit`): «Movimientos» se cortaba a 375 px con cuatro iguales. Por
        // debajo de 360, se recorta. En la del Panel van iguales, con la rueda en medio.
        'flex min-h-toque min-w-0 flex-col items-center justify-center gap-[2px] rounded-medio',
        apretada || segunSuPalabra ? 'px-[2px]' : 'px-e1',
        segunSuPalabra ? 'grow basis-0 min-[360px]:min-w-fit' : 'flex-1',
        apretada ? 'text-[10px] font-semibold tracking-[-0.01em]' : 'text-[11px] font-semibold',
        activa ? 'text-texto' : 'text-texto-suave',
      )}
      // En el acento **para texto**: lleva el nombre, y el acento a secas no llega a
      // 4,5:1 en claro (entrega V).
      {...(activa && acento !== undefined ? { style: { color: acentoParaTexto(acento) } } : {})}
    >
      {cuantos > 0 || quedan > 0 ? (
        <span className="relative">
          {icono}
          <span className="absolute -right-[14px] -top-[8px]">
            {cuantos > 0 ? <NumeroRojo cuantos={cuantos} /> : <NumeroDelAcento cuantos={quedan} />}
          </span>
        </span>
      ) : (
        icono
      )}
      {/* Apretada y por debajo de 360 px, solo la activa lleva su palabra: las demás
          se quedaban en «Resum…» y «Merm…». El nombre sigue ahí para el lector. */}
      <span className={clases('max-w-full truncate', apretada && !activa && 'max-[359px]:sr-only')}>
        {nombre}
      </span>
      {/* El subrayado del activo. Va debajo del texto para que se vea igual con
          icono y sin el. */}
      <span
        aria-hidden
        className={clases(
          'h-[2px] w-[18px] rounded-redondo',
          activa ? 'bg-current' : 'bg-transparent',
        )}
      />
    </button>
  );
}

function BotonDeLaRueda({
  alPulsar,
  pendientes,
}: {
  readonly alPulsar: () => void;
  readonly pendientes: number;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-label={
        pendientes > 0 ? `Abrir las apps. ${pendientes} pendientes en total` : 'Abrir las apps'
      }
      className="relative grid min-h-toque min-w-toque flex-1 place-items-center"
      data-recorrido="menu"
    >
      <span
        aria-hidden
        // Charcoal y no blanco: el blanco sobre el naranja da 2,6:1, y este icono
        // significa algo, asi que B8 le pide 3:1. El charcoal da 6,6:1.
        className="grid size-[46px] -translate-y-e2 place-items-center rounded-redondo bg-naranja text-sobre-naranja shadow-s2"
      >
        {/* La estrella de cuatro puntas del Plan: la marca de «todas las apps». */}
        <EstrellaDeLasApps size={22} />
      </span>

      {pendientes > 0 && (
        <span
          aria-hidden
          className="absolute right-[calc(50%-30px)] top-[2px] grid size-[18px] place-items-center rounded-redondo border-2 border-superficie bg-charcoal text-[9px] font-bold text-white"
        >
          {pendientes > 9 ? '9+' : pendientes}
        </span>
      )}
    </button>
  );
}
