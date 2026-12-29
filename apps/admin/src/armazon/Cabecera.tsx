import type { ReactNode } from 'react';

/** Lo de arriba de cada pantalla del admin: el título, su frase y, a la derecha, su botón (0245). */
export function Cabecera({
  titulo,
  frase,
  children,
}: {
  readonly titulo: string;
  readonly frase?: ReactNode | undefined;
  /** A la derecha: el botón principal de la pantalla, o el periodo. */
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-e4 gap-y-e3">
      {/* Cede hasta los 200 px antes de mandar el botón a la línea de abajo. */}
      <div className="min-w-0 flex-1 basis-[200px]">
        <h1 className="text-cifra tracking-[-0.02em]">{titulo}</h1>
        {frase !== undefined && <div className="mt-e1 text-texto-suave">{frase}</div>}
      </div>
      {children}
    </div>
  );
}
