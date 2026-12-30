import type { CalleQueSePropone } from '@estook/dominio';
import { IconoLocal } from '@estook/iconos';

/**
 * **Las calles que se proponen al escribir** (0253, maqueta aprobada; 0257), debajo de «Calle y número»: un
 * toque la pone. Son del callejero oficial, y **su licencia pide decir de quién es el dato junto a él**.
 */
export function LasCalles({
  calles,
  alElegir,
}: {
  readonly calles: readonly CalleQueSePropone[];
  readonly alElegir: (calle: CalleQueSePropone) => void;
}) {
  if (calles.length === 0) return null;
  return (
    <div>
      <ul
        aria-label="Calles que se parecen"
        className="overflow-hidden rounded-[16px] border-[1.5px] border-[var(--linea-vidrio-fuerte)] bg-[var(--vidrio-firme)]"
      >
        {calles.map((calle, i) => (
          <li
            key={`${calle.texto}-${calle.codigoPostal ?? ''}`}
            className={i > 0 ? 'border-t border-[var(--linea-vidrio)]' : undefined}
          >
            <button
              type="button"
              onClick={() => {
                alElegir(calle);
              }}
              className="flex min-h-[50px] w-full items-center gap-[10px] px-[13px] py-[6px] text-left letra-[15px] font-bold leading-[1.2]"
            >
              <IconoLocal size={20} aria-hidden className="shrink-0 text-info" />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {calle.texto}
                {calle.codigoPostal !== null && (
                  <small className="block letra-[13px] font-semibold text-texto-tenue">
                    {calle.codigoPostal}
                  </small>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-right letra-[11.5px] font-semibold text-texto-tenue">
        CartoCiudad · CC BY 4.0 scne.es
      </p>
    </div>
  );
}
