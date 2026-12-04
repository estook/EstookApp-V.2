import { IconoCandado } from '@estook/iconos';
import type { LaMesa } from '../datos/tipos.ts';
import {
  comoVaElPase,
  elNombreDeLaPestana,
  estaCerrado,
  lasPestanasDeLosPases,
  type PestanaDelPase,
} from '../logica/losPases.ts';

/**
 * **Bebidas · P1 · P2 · Postre · P3**, encima de la cuenta (T2; la maqueta de cristal, 0162; los
 * estados, 0163). Lo que se toca va al pase marcado; cada pestaña dice cómo va el suyo.
 *
 * - **El pase marchado se cierra** con su candado y no se elige: «en marcha» o «salió».
 * - **La última es el pase que se añade**: P3, y en cuanto se marcha, P4. Siempre en el mismo sitio,
 *   para que la mano no la busque.
 */
export function LosPasesEnPestanas({
  mesa,
  marcada,
  alMarcar,
}: {
  readonly mesa: LaMesa;
  readonly marcada: PestanaDelPase;
  readonly alMarcar: (p: PestanaDelPase) => void;
}) {
  return (
    <div className="flex flex-col gap-e1 border-b border-borde bg-superficie px-e3 py-e2">
      <div role="radiogroup" aria-label="Va en el pase" className="flex gap-e1">
        {lasPestanasDeLosPases(mesa).map((p) => {
          const como = comoVaElPase(mesa, p);
          const cerrado = p !== 'bebidas' && estaCerrado(mesa, p);
          const dice = como === 'salio' ? 'salió' : como === 'en_marcha' ? 'en marcha' : null;
          return (
            <button
              key={String(p)}
              type="button"
              role="radio"
              aria-checked={marcada === p}
              aria-disabled={cerrado}
              disabled={cerrado}
              aria-label={`${elNombreDeLaPestana(p)}${cerrado ? `, cerrado: ${dice ?? 'en marcha'}` : como === 'en_espera' ? ', en espera' : ''}`}
              onClick={() => {
                alMarcar(p);
              }}
              className={[
                'flex min-h-toque flex-1 flex-col items-center justify-center rounded-grande px-e1 leading-tight',
                cerrado
                  ? 'bg-fondo font-semibold text-texto-tenue'
                  : marcada === p
                    ? 'bg-texto font-bold text-fondo'
                    : 'bg-fondo font-semibold',
              ].join(' ')}
            >
              <span>{elNombreDeLaPestana(p)}</span>
              {cerrado ? (
                <span className="flex items-center gap-[0.2em] text-etiqueta font-normal whitespace-nowrap">
                  <IconoCandado size={11} strokeWidth={2.4} />
                  {dice ?? 'en marcha'}
                </span>
              ) : (
                como === 'en_espera' && <span className="text-etiqueta font-normal">en espera</span>
              )}
            </button>
          );
        })}
      </div>
      {/* En el móvil no cabe (0131): la pestaña marcada ya dice a dónde va lo que se toca. */}
      <span className="text-etiqueta text-texto-tenue max-md:hidden">
        {marcada === 'bebidas'
          ? 'Lo de beber va a la barra al momento; la comida, al pase que toque.'
          : `Lo que toques va a ${elNombreDeLaPestana(marcada)}. Lo marchado se cierra: lo de después, al último.`}
      </span>
    </div>
  );
}
