import { LAS_LETRAS, ponerLaLetra, usarLaLetraElegida } from '../ganchos/usarLaLetra.ts';

/**
 * Pequeña, normal o grande, de este aparato (0162, entrega 4): en «Tú» y en Ajustes, junto al
 * tema y con su mismo aspecto.
 */
export function ElegirLaLetra({ etiquetadoPor }: { readonly etiquetadoPor: string }) {
  const letra = usarLaLetraElegida();
  return (
    <div
      role="radiogroup"
      aria-labelledby={etiquetadoPor}
      className="flex rounded-grande bg-charcoal p-[3px]"
    >
      {LAS_LETRAS.map((l) => (
        <button
          key={l.valor}
          type="button"
          role="radio"
          aria-checked={letra === l.valor}
          onClick={() => {
            ponerLaLetra(l.valor);
          }}
          className={[
            'min-h-toque rounded-medio px-e4 font-bold',
            letra === l.valor ? 'bg-superficie text-texto shadow' : 'text-texto-suave',
          ].join(' ')}
        >
          {l.texto}
        </button>
      ))}
    </div>
  );
}
