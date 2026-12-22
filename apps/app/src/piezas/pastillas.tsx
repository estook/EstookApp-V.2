import type { ReactNode } from 'react';
import { clases } from '@estook/ui';
import { IconoFlechaAbajo } from '@estook/iconos';

/** Las pastillas con las que se filtra una lista: las mismas en Almacén, en Equipo y en el Calendario. */

/** Una pastilla que se toca: la elegida, en oscuro. */
export function PastillaQueSeToca({
  puesta,
  icono,
  alPulsar,
  children,
}: {
  readonly puesta: boolean;
  readonly icono?: ReactNode;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesta}
      onClick={alPulsar}
      className={clases(
        'inline-flex min-h-toque shrink-0 items-center gap-[7px] whitespace-nowrap rounded-redondo border px-[14px] text-secundario font-semibold transition-colors duration-[--rapido] max-lg:px-e3',
        puesta
          ? 'border-transparent bg-texto text-superficie'
          : 'border-borde-fuerte/60 bg-superficie text-texto hover:border-borde-fuerte',
      )}
    >
      {icono}
      {children}
    </button>
  );
}

/** Las pastillas en su fila: en el móvil se deslizan con el dedo si no caben. */
export function FilaDePastillas({
  etiqueta,
  children,
}: {
  readonly etiqueta: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className="flex max-w-full gap-[7px] overflow-x-auto [scrollbar-width:none] max-lg:-mx-e1 max-lg:w-full max-lg:px-e1"
    >
      {children}
    </div>
  );
}

/** «30 días», «Todo el equipo»: un desplegable del aparato con la forma de una pastilla. */
export function PastillaQueSeDespliega<V extends string>({
  etiqueta,
  icono,
  valor,
  opciones,
  ancha = false,
  alElegir,
}: {
  readonly etiqueta: string;
  readonly icono: ReactNode;
  readonly valor: V;
  readonly opciones: readonly { readonly valor: V; readonly texto: string }[];
  readonly ancha?: boolean;
  readonly alElegir: (valor: V) => void;
}) {
  return (
    <label
      className={clases(
        'relative inline-flex min-h-toque min-w-0 items-center rounded-redondo border border-borde-fuerte/60 bg-superficie text-secundario font-semibold text-texto hover:border-borde-fuerte',
        ancha ? 'w-full lg:w-auto' : 'shrink-0',
      )}
    >
      <span className="sr-only">{etiqueta}</span>
      <span aria-hidden className="pointer-events-none absolute left-[13px] max-[359px]:hidden">
        {icono}
      </span>
      <select
        value={valor}
        onChange={(e) => {
          alElegir(e.currentTarget.value as V);
        }}
        className="min-h-toque w-full min-w-0 cursor-pointer appearance-none truncate [field-sizing:content] rounded-redondo bg-transparent pl-[36px] pr-[30px] max-[359px]:pl-[13px]"
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor} className="bg-superficie text-texto">
            {o.texto}
          </option>
        ))}
      </select>
      <IconoFlechaAbajo
        size={15}
        aria-hidden
        className="pointer-events-none absolute right-[12px] text-texto-suave"
      />
    </label>
  );
}
