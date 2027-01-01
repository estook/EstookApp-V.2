import type { ReactNode } from 'react';
import { clases } from '@estook/ui';

/** Unas pocas opciones en pastillas, con su icono si lo llevan. Se guarda al tocar. */
export function Pastillas<T extends string | number>({
  etiqueta,
  opciones,
  valor,
  disabled = false,
  alElegir,
}: {
  readonly etiqueta: string;
  readonly opciones: readonly {
    readonly valor: T;
    readonly nombre: ReactNode;
    readonly icono?: ReactNode;
  }[];
  /** Nulo mientras no se sabe cuál está puesta. */
  readonly valor: T | null;
  readonly disabled?: boolean;
  readonly alElegir: (valor: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="aj-opciones">
      {opciones.map((opcion) => (
        <button
          key={opcion.valor}
          type="button"
          role="radio"
          aria-checked={opcion.valor === valor}
          disabled={disabled}
          onClick={() => {
            alElegir(opcion.valor);
          }}
        >
          {opcion.icono}
          {opcion.nombre}
        </button>
      ))}
    </div>
  );
}

/** Una de varias, con una línea que dice qué es cada una. */
export function Radios<T extends string>({
  etiqueta,
  opciones,
  valor,
  disabled = false,
  alElegir,
}: {
  readonly etiqueta: string;
  readonly opciones: readonly {
    readonly valor: T;
    readonly nombre: string;
    readonly explica?: string;
  }[];
  readonly valor: T;
  readonly disabled?: boolean;
  readonly alElegir: (valor: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="flex flex-col gap-e2">
      {opciones.map((opcion) => {
        const elegida = opcion.valor === valor;
        return (
          <button
            key={opcion.valor}
            type="button"
            role="radio"
            aria-checked={elegida}
            disabled={disabled}
            onClick={() => {
              alElegir(opcion.valor);
            }}
            className={clases('aj-radio', elegida && 'elegida')}
          >
            <i aria-hidden />
            <span className="aj-que">
              <b>{opcion.nombre}</b>
              {opcion.explica !== undefined && <span>{opcion.explica}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
