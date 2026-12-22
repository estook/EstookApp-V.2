import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { clases, fondoDegradado, type NombreDeDegradado } from '@estook/ui';
import { IconoAdelante, IconoAtras, IconoFlechaDerecha } from '@estook/iconos';
import { LISO_EN_COCINA, deSuColor } from './suColor.ts';
import { usarElHuecoDeLosBotones, usarSinCabecera } from '../ganchos/laCabecera.ts';

/**
 * Las piezas de color que comparten Equipo y Calendario desde la 0204, como en su maqueta
 * (`docs/maquetas/los-pasos-1-2-y-3.html`): la franja de color, el dibujo en el suyo, la fila de
 * una opción y el antes y después de unas fechas.
 */

/** La luz de la esquina de una franja de color. */
export function Brillo() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute -right-10 -top-[70px] size-[190px] rounded-redondo [background:radial-gradient(rgb(255_255_255/0.24),transparent_68%)]"
    />
  );
}

/** Un dibujo en su cuadrito de color. */
export function Dibujito({
  de,
  chico = false,
  children,
}: {
  readonly de: NombreDeDegradado;
  readonly chico?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={clases(
        'grid shrink-0 place-items-center text-white',
        chico ? 'size-9 rounded-[12px]' : 'size-11 rounded-[14px]',
      )}
      style={fondoDegradado(de)}
    >
      {children}
    </span>
  );
}

/** Lo que se elige en una hoja: su dibujo, qué es y qué hace. Se pulsa entera. */
export function OpcionDeHoja({
  de,
  icono,
  titulo,
  debajo,
  alPulsar,
}: {
  readonly de: NombreDeDegradado;
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly debajo?: string;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      className="flex w-full items-center gap-e3 rounded-[18px] border border-borde bg-superficie p-e3 text-left [box-shadow:var(--sombra-tarjeta)] hover:border-borde-fuerte"
    >
      <Dibujito de={de}>{icono}</Dibujito>
      <span className="min-w-0 flex-1">
        <b className="block text-cuerpo font-semibold leading-snug">{titulo}</b>
        {debajo !== undefined && (
          <small className="block text-secundario leading-snug text-texto-suave">{debajo}</small>
        )}
      </span>
      <IconoFlechaDerecha size={20} aria-hidden className="shrink-0 text-texto-suave" />
    </button>
  );
}

interface UnLado {
  readonly que: string;
  readonly valor: string;
  readonly debajo: string;
}

/** «Ahora → Pasan a»: lo de antes en gris y lo nuevo en su color. */
export function AntesYDespues({
  antes,
  despues,
  de = 'vacaciones',
}: {
  readonly antes: UnLado;
  readonly despues: UnLado;
  readonly de?: NombreDeDegradado;
}) {
  const lado = 'flex min-w-0 flex-col justify-center rounded-[16px] px-e3 py-[11px]';
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-e2">
      <div className={clases(lado, 'border border-borde bg-fondo')}>
        <span className="text-secundario text-texto-suave">{antes.que}</span>
        <b className="text-cuerpo font-bold leading-snug">{antes.valor}</b>
        <span className="text-secundario text-texto-suave">{antes.debajo}</span>
      </div>
      <IconoAdelante size={18} aria-hidden className="self-center text-texto-suave" />
      <div className={clases(lado, 'text-white', LISO_EN_COCINA)} style={deSuColor(de)}>
        <span className="text-secundario">{despues.que}</span>
        <b className="text-cuerpo font-bold leading-snug">{despues.valor}</b>
        <span className="text-secundario">{despues.debajo}</span>
      </div>
    </div>
  );
}

/** Los botones de la pantalla, a la derecha de su título. En el móvil, también, o debajo a lo ancho. */
export function JuntoAlTitulo({
  debajoEnElMovil = false,
  children,
}: {
  readonly debajoEnElMovil?: boolean;
  readonly children: ReactNode;
}) {
  const hueco = usarElHuecoDeLosBotones(debajoEnElMovil ? true : 'en-linea');
  return hueco === null ? null : createPortal(children, hueco);
}

/** La cabecera de una pantalla que se abre dentro de otra: «Atrás», su título y lo suyo. */
export function CabeceraDeDentro({
  alVolver,
  aDonde,
  titulo,
  debajo,
  children,
}: {
  readonly alVolver: () => void;
  /** «Fichajes»: a dónde lleva la flecha, para quien no la ve. */
  readonly aDonde: string;
  readonly titulo: string;
  readonly debajo?: string;
  readonly children?: ReactNode;
}) {
  usarSinCabecera();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <header className="flex flex-wrap items-center gap-e3">
      <button
        type="button"
        onClick={alVolver}
        aria-label={`Volver a ${aDonde}`}
        className="grid size-11 shrink-0 place-items-center rounded-redondo border border-borde bg-superficie text-texto-suave hover:text-texto"
      >
        <IconoAtras size={20} />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="text-pantalla font-bold leading-tight tracking-[-0.02em]">{titulo}</h1>
        {debajo !== undefined && <p className="text-secundario text-texto-suave">{debajo}</p>}
      </div>
      {children}
    </header>
  );
}
