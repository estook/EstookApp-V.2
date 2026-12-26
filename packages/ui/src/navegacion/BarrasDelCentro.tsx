import type { ReactNode } from 'react';
import { IconoAvisos, IconoBuscar, IconoCambiar, IconoChat } from '@estook/iconos';
import { etiquetaDeLaCampana, etiquetaDelChat } from '@estook/dominio';
import { Avatar } from '../componentes/Tarjeta.tsx';
import { CAJA_DE_ABAJO, Posicion } from './BarraMovil.tsx';
import { IconoDelCentro, type SitioDelCentro } from './MenuDelCentro.tsx';

/** La barra de arriba del Centro en el ordenador (0230): dónde estás, buscar un restaurante y lo tuyo. */
export function BarraDeArribaDelCentro({
  izquierda,
  buscador,
  avisos,
  chat,
  alAbrirAvisos,
  alAbrirChat,
  persona,
  fotoDeLaPersona,
  alAbrirMiCuenta,
}: {
  readonly izquierda: ReactNode;
  readonly buscador: ReactNode;
  readonly avisos: number;
  readonly chat: number;
  readonly alAbrirAvisos: () => void;
  readonly alAbrirChat: () => void;
  readonly persona: string;
  readonly fotoDeLaPersona: string | null;
  readonly alAbrirMiCuenta: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 hidden h-[var(--alto-barra-escritorio)] items-center gap-e4 border-b border-borde bg-fondo px-e6 lg:flex no-imprimir">
      <div className="min-w-0 flex-1 truncate text-secundario text-texto-suave">{izquierda}</div>
      {buscador}
      {/* El número ya está en el menú, a la izquierda: aquí, solo el camino. */}
      <button
        type="button"
        onClick={alAbrirAvisos}
        aria-label={etiquetaDeLaCampana(avisos)}
        className="grid size-toque place-items-center rounded-redondo text-texto-suave hover:bg-superficie hover:text-texto"
      >
        <IconoAvisos size={20} />
      </button>
      <button
        type="button"
        onClick={alAbrirChat}
        aria-label={etiquetaDelChat(chat)}
        className="-ml-e3 grid size-toque place-items-center rounded-redondo text-texto-suave hover:bg-superficie hover:text-texto"
      >
        <IconoChat size={20} />
      </button>
      <button
        type="button"
        onClick={alAbrirMiCuenta}
        aria-label={`Tu cuenta · ${persona}`}
        className="-ml-e2 grid size-toque place-items-center rounded-grande"
      >
        <Avatar nombre={persona} tamano={36} foto={fotoDeLaPersona} />
      </button>
    </header>
  );
}

/** La de arriba en tablet y en móvil: el selector a la izquierda, la lupa y tu cuenta. */
export function BarraArribaDelCentroMovil({
  nombre,
  alAbrirElSelector,
  alBuscar,
  persona,
  fotoDeLaPersona,
  alAbrirMiCuenta,
}: {
  readonly nombre: string;
  readonly alAbrirElSelector: () => void;
  /** Sin nada que buscar (ningún restaurante), no sale la lupa. */
  readonly alBuscar: (() => void) | null;
  readonly persona: string;
  readonly fotoDeLaPersona: string | null;
  readonly alAbrirMiCuenta: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-[calc(var(--alto-barra-movil)+env(safe-area-inset-top))] items-center gap-e1 border-b border-borde bg-fondo pl-[max(14px,env(safe-area-inset-left))] pr-[max(9px,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] lg:hidden no-imprimir">
      <button
        type="button"
        onClick={alAbrirElSelector}
        aria-haspopup="dialog"
        aria-label={`${nombre}. Ir a un restaurante`}
        className="flex min-h-toque min-w-0 items-center gap-e3 rounded-medio text-left"
      >
        <IconoDelCentro />
        <span className="min-w-0 truncate text-[calc(16px*min(calc(var(--escala)/0.82),1.15))] font-bold sm:text-[calc(16px*var(--escala))]">
          {nombre}
        </span>
        <IconoCambiar size={16} className="shrink-0 text-texto-suave" />
      </button>
      <span className="flex-1" />
      {alBuscar !== null && (
        <button
          type="button"
          onClick={alBuscar}
          aria-label="Buscar un restaurante"
          className="grid size-toque shrink-0 place-items-center rounded-medio text-texto-suave"
        >
          <IconoBuscar size={21} />
        </button>
      )}
      <button
        type="button"
        onClick={alAbrirMiCuenta}
        aria-label={`Tu cuenta · ${persona}`}
        className="grid size-toque shrink-0 place-items-center rounded-medio"
      >
        <Avatar nombre={persona} tamano={34} foto={fotoDeLaPersona} />
      </button>
    </header>
  );
}

export function BarraDeAbajoDelCentro({
  nombre,
  sitios,
  donde,
  alIr,
}: {
  readonly nombre: string;
  readonly sitios: readonly SitioDelCentro[];
  readonly donde: string | null;
  readonly alIr: (id: string) => void;
}) {
  return (
    <nav aria-label={nombre} className={CAJA_DE_ABAJO}>
      {sitios.map((sitio) => (
        <Posicion
          key={sitio.id}
          nombre={sitio.nombre}
          activa={sitio.id === donde}
          cuantos={sitio.cuantos}
          icono={<sitio.icono size={22} />}
          alPulsar={() => {
            alIr(sitio.id);
          }}
        />
      ))}
    </nav>
  );
}
