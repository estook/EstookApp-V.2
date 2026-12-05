import { IconoCandado } from '@estook/iconos';
import type { LaMesa } from '../datos/tipos.ts';
import {
  comoVaElPase,
  elNombreDeLaPestana,
  elPaseQueSeAnade,
  estaCerrado,
  lasPestanasDeLosPases,
  type PestanaDelPase,
} from '../logica/losPases.ts';

/**
 * **Bebidas · P1 · P2 · Postre · P3**, encima de la comanda (T2; la maqueta de cristal, 0162; los
 * estados, 0163). Lo que se toca va al pase marcado, en naranja; cada pestaña dice cómo va el suyo.
 *
 * - **El pase marchado se cierra** con su candado, el borde de puntos, y no se elige.
 * - **La última es el pase que se añade**: P3, y en cuanto se marcha, P4. Siempre en el mismo sitio,
 *   para que la mano no la busque; con el borde naranja, como el «Extra» de la maqueta.
 * - **En el móvil** (`compacta`) son un punto más bajas, y la cerrada solo lleva el candado.
 */
export function LosPasesEnPestanas({
  mesa,
  marcada,
  alMarcar,
  compacta = false,
}: {
  readonly mesa: LaMesa;
  readonly marcada: PestanaDelPase;
  readonly alMarcar: (p: PestanaDelPase) => void;
  readonly compacta?: boolean;
}) {
  const laQueSeAnade = elPaseQueSeAnade(mesa);
  return (
    <div role="radiogroup" aria-label="Va en el pase" className="flex gap-1">
      {lasPestanasDeLosPases(mesa).map((p) => {
        const como = comoVaElPase(mesa, p);
        const cerrado = p !== 'bebidas' && estaCerrado(mesa, p);
        const dice = como === 'salio' ? 'salió' : 'en marcha';
        const puesta = marcada === p;
        return (
          <button
            key={String(p)}
            type="button"
            role="radio"
            aria-checked={puesta}
            aria-disabled={cerrado}
            disabled={cerrado}
            aria-label={`${elNombreDeLaPestana(p)}${cerrado ? `, cerrado: ${dice}` : como === 'en_espera' ? ', en espera' : ''}`}
            onClick={() => {
              alMarcar(p);
            }}
            className={[
              'flex flex-1 flex-col items-center justify-center gap-[2px] rounded-xl border px-[2px] py-1 font-bold leading-[1.1]',
              compacta ? 'min-h-11 letra-[13px]' : 'min-h-12 letra-[14px]',
              puesta
                ? 'boton-naranja border-transparent'
                : cerrado
                  ? 'border-dashed border-[var(--linea-vidrio)] bg-transparent text-texto-suave opacity-55'
                  : p === laQueSeAnade
                    ? 'border-[rgba(255,122,0,0.4)] bg-[var(--relieve)] text-[var(--naranja-letra)]'
                    : 'border-[var(--linea-vidrio)] bg-[var(--relieve)] text-texto-suave',
            ].join(' ')}
          >
            {elNombreDeLaPestana(p)}
            {cerrado ? (
              <small className="flex items-center gap-[3px] whitespace-nowrap letra-[10.5px] font-bold opacity-85">
                <IconoCandado size={11} strokeWidth={2.4} />
                {!compacta && <span>{dice}</span>}
              </small>
            ) : (
              como === 'en_espera' && (
                <small className="whitespace-nowrap letra-[10.5px] font-bold opacity-85">
                  en espera
                </small>
              )
            )}
          </button>
        );
      })}
    </div>
  );
}
