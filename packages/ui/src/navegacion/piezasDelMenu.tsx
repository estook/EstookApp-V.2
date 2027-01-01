import type { ReactNode } from 'react';
import { clases } from '../clases.ts';
import { loQueQuedaPorHacer } from './loQueQuedaPorHacer.ts';

/**
 * Las piezas del menú de la izquierda: las comparten el de un local (`MenuDelOrdenador`) y el del Centro de
 * control (`MenuDelCentro`), para que al pasar de uno a otro nada cambie de sitio (0230).
 */

/** El ancho de cada estado, en una sola parte: el contenido se aparta lo mismo. */
export const ANCHO_DEL_MENU = { abierto: '16.5rem', plegado: '4.75rem' } as const;

/** La caja del menú: oscura en los dos temas, a la izquierda y con su ancho animado. */
export function CajaDelMenu({
  abierto,
  children,
}: {
  readonly abierto: boolean;
  readonly children: ReactNode;
}) {
  return (
    <aside
      aria-label="Menú"
      data-menu={abierto ? 'abierto' : 'plegado'}
      data-recorrido="menu"
      style={{ width: abierto ? ANCHO_DEL_MENU.abierto : ANCHO_DEL_MENU.plegado }}
      className={clases(
        'zona-oscura fixed inset-y-0 left-0 z-40 hidden flex-col lg:flex no-imprimir',
        'border-r border-white/[0.06] bg-[#0f1215]',
        '[background-image:radial-gradient(120%_40%_at_0%_0%,rgba(255,122,0,0.10),transparent_60%)]',
        'transition-[width] duration-[--normal] ease-curva',
      )}
    >
      {children}
    </aside>
  );
}

/** El número de lo que espera, en rojo y con su cifra: en el menú y en la barra de abajo. */
export function NumeroRojo({ cuantos }: { readonly cuantos: number }) {
  return (
    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-redondo bg-[#c4372b] px-[6px] text-etiqueta font-bold text-white">
      {cuantos > 99 ? '99+' : cuantos}
    </span>
  );
}

/**
 * **Lo que queda por configurar**, en «Ajustes» (0272): con el color de la app, o el del local si la app va con
 * él, y no en rojo, que es de lo que espera una respuesta. No entra en el nombre del botón, que sigue siendo
 * «Ajustes»: quien no ve lo oye aparte (`loQueQuedaPorHacer`).
 */
export function NumeroDelAcento({
  cuantos,
  enOscuro = false,
}: {
  readonly cuantos: number;
  /** Encima del menú, que es oscuro en los dos temas: el acento que se ve ahí. */
  readonly enOscuro?: boolean;
}) {
  return (
    <span
      aria-hidden
      data-pendientes={cuantos}
      className={clases(
        'grid h-[22px] min-w-[22px] shrink-0 place-items-center rounded-redondo px-[6px] text-etiqueta font-bold leading-none',
        enOscuro ? 'bg-naranja-en-oscuro text-[#0f1215]' : 'bg-naranja text-sobre-naranja',
      )}
    >
      {cuantos > 99 ? '99+' : cuantos}
    </span>
  );
}

export function Fila({
  abierto,
  etiqueta,
  activa,
  icono,
  acento,
  alPulsar,
  cuantos = 0,
  quedan = 0,
}: {
  readonly abierto: boolean;
  /** Lo que espera ahí: el número rojo de la derecha. Cero no se pinta. */
  readonly cuantos?: number;
  /** Lo que queda por configurar: el número con el color de la app. Cero no se pinta. */
  readonly quedan?: number;
  readonly etiqueta: string;
  readonly activa: boolean;
  readonly icono: ReactNode;
  readonly acento: string;
  readonly alPulsar: () => void;
}) {
  if (!abierto) {
    return (
      <div className="group relative">
        <button
          type="button"
          onClick={alPulsar}
          aria-label={etiqueta}
          aria-current={activa ? 'page' : undefined}
          {...loQueQuedaPorHacer(quedan)}
          className={clases(
            'relative grid size-12 place-items-center rounded-grande transition-colors duration-[--rapido]',
            activa ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]',
          )}
        >
          <PastillaDeIcono acento={acento} viva={activa}>
            {icono}
          </PastillaDeIcono>
          {cuantos > 0 && (
            <span className="absolute -right-[2px] -top-[2px]">
              <NumeroRojo cuantos={cuantos} />
            </span>
          )}
          {quedan > 0 && (
            <span className="absolute -right-[3px] -top-[3px]">
              <NumeroDelAcento cuantos={quedan} enOscuro />
            </span>
          )}
        </button>
        <Bocadillo>{etiqueta}</Bocadillo>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-current={activa ? 'page' : undefined}
      {...loQueQuedaPorHacer(quedan)}
      className={clases(
        'flex min-h-[42px] w-full items-center gap-e3 rounded-grande px-e2 text-left',
        'transition-colors duration-[--rapido]',
        activa
          ? 'bg-white/[0.07] text-texto'
          : 'text-texto-suave hover:bg-white/[0.04] hover:text-texto',
      )}
    >
      <PastillaDeIcono acento={acento} viva={activa}>
        {icono}
      </PastillaDeIcono>
      <span className="min-w-0 flex-1 truncate text-secundario font-medium">{etiqueta}</span>
      {cuantos > 0 && <NumeroRojo cuantos={cuantos} />}
      {quedan > 0 && <NumeroDelAcento cuantos={quedan} enOscuro />}
    </button>
  );
}

/** El icono de una app en su cuadrado: tenue en reposo, encendido si es donde estás. */
export function PastillaDeIcono({
  acento,
  viva,
  children,
}: {
  readonly acento: string;
  readonly viva: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-medio transition-[background,color] duration-[--rapido]"
      style={{
        color: viva ? '#ffffff' : acento,
        background: viva
          ? `linear-gradient(140deg, color-mix(in srgb, ${acento} 95%, white), color-mix(in srgb, ${acento} 75%, black))`
          : `color-mix(in srgb, ${acento} 14%, transparent)`,
        boxShadow: viva ? `0 6px 16px -6px ${acento}` : undefined,
      }}
    >
      {children}
    </span>
  );
}

export function Bocadillo({ children }: { readonly children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={clases(
        'pointer-events-none absolute left-full top-1/2 z-50 ml-e3 -translate-y-1/2 whitespace-nowrap',
        'rounded-medio bg-[#1a1e22] px-e3 py-e1 text-secundario font-medium text-texto shadow-s3',
        'opacity-0 transition-opacity duration-[--rapido] group-hover:opacity-100',
      )}
    >
      {children}
    </span>
  );
}

export function BotonDelMenu({
  etiqueta,
  alPulsar,
  children,
}: {
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-label={etiqueta}
      title={etiqueta}
      className="grid size-10 place-items-center rounded-medio text-texto-tenue hover:bg-white/[0.06] hover:text-texto"
    >
      {children}
    </button>
  );
}

export function Apartado({ children }: { readonly children: ReactNode }) {
  return (
    <p className="mt-e3 mb-e1 px-e2 text-etiqueta font-semibold text-texto-tenue">{children}</p>
  );
}
