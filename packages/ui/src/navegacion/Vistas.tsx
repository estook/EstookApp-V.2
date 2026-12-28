import { useEffect, useRef } from 'react';
import type { Vista } from '../apps.ts';
import { clases } from '../clases.ts';

/**
 * Las vistas de un destino · el control segmentado.
 *
 * ── Que problema resuelve ────────────────────────────────────────────────────
 *
 * Hasta M6, «Mes», «Semana» y «Dia» eran tres **destinos** de Calendario, y
 * gastaban tres de las cuatro posiciones de la barra de abajo. No son tres
 * sitios: son el mismo calendario con otro aumento. Lo mismo pasaba, al reves,
 * en Almacén: los filtros de la lista de productos —lo que esta bajo minimo,
 * lo que no tiene precio, lo desactivado— vivian en un interruptor suelto en
 * mitad de la pantalla y en dos casillas, cuando son la misma lista mirada de
 * otra forma.
 *
 * Un destino contesta **una pregunta** y va abajo. Una vista es **la misma
 * pantalla de otra manera** y va aqui arriba, dentro del destino.
 *
 * ── Por que esto no gasta un nivel de profundidad ────────────────────────────
 *
 * «Maximo tres niveles: app -> vista -> ficha» (B5). Cambiar de vista **no es
 * entrar en ningun sitio**: la pantalla es la misma, el titulo es el mismo y el
 * boton de volver sigue llevando al mismo sitio que antes de tocarla. Es un
 * filtro con forma de control, no un piso mas.
 *
 * ── Y lo que todavia no esta, se dice ────────────────────────────────────────
 *
 * Una vista con `modulo` sale **apagada y con su modulo al lado**, no escondida.
 * Esconderla haria que la lista de vistas cambiara de tamano segun el modulo en
 * el que estemos, y quien la usa no sabria que va a llegar. Y no se puede pulsar:
 * un control que promete algo y no lo hace es el fallo que este proyecto lleva
 * persiguiendo desde M4.
 */
export interface VistasProps {
  readonly vistas: readonly Vista[];
  readonly activa: string;
  /** El acento de su app. Desde 0083 la elegida va en el color del texto, en las ocho igual. */
  readonly acento?: string;
  readonly alElegir: (id: string) => void;
  /** Para el lector de pantalla: «Vistas de Productos». */
  readonly de: string;
}

export function Vistas({ vistas, activa, alElegir, de }: VistasProps) {
  const carril = useRef<HTMLDivElement>(null);
  // En el móvil no caben todas: la elegida se trae a la vista. Se mueve solo el carril, nunca la página.
  useEffect(() => {
    const suyo = carril.current;
    const elegida = suyo?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (suyo === null || elegida === null || elegida === undefined) return;
    suyo.scrollLeft = elegida.offsetLeft - (suyo.clientWidth - elegida.offsetWidth) / 2;
  }, [activa, vistas.length]);
  if (vistas.length === 0) return null;

  return (
    <div
      ref={carril}
      role="tablist"
      aria-label={`Vistas de ${de}`}
      className={clases(
        // Un carril redondo con la elegida como una pastilla que sobresale (0083), el
        // mismo control que el periodo de las cifras.
        'relative inline-flex max-w-full min-w-0 items-center gap-[2px] overflow-x-auto rounded-redondo bg-superficie p-[4px]',
        'shadow-[inset_0_0_0_1px_var(--color-borde)]',
        // La barra de desplazamiento dentro de un control de cuatro pastillas es
        // ruido; el gesto sigue funcionando con el dedo y con la rueda.
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
      )}
    >
      {vistas.map((vista) => {
        const esActiva = vista.id === activa;
        const falta = vista.modulo !== undefined;

        return (
          <button
            key={vista.id}
            type="button"
            role="tab"
            aria-selected={esActiva}
            disabled={falta}
            {...(falta ? { title: `Llega con ${vista.modulo}` } : {})}
            onClick={() => {
              alElegir(vista.id);
            }}
            className={clases(
              'inline-flex min-h-[38px] shrink-0 items-center gap-e1 whitespace-nowrap rounded-redondo px-e4 max-[359px]:px-[8px]',
              'text-secundario font-medium transition-colors duration-[--rapido]',
              esActiva
                ? vista.enRojo === true
                  ? 'bg-mal font-semibold text-superficie shadow-s2'
                  : 'bg-texto font-semibold text-superficie shadow-s2'
                : vista.enRojo === true
                  ? 'font-semibold text-mal'
                  : falta
                    ? 'cursor-not-allowed text-texto-tenue'
                    : 'text-texto-suave hover:text-texto',
            )}
            // El nombre de la elegida, en el acento **para texto**: el acento a secas no
            // llega a 4,5:1 en claro (entrega V, lo midió la prueba del contraste).
          >
            {vista.nombre}
            {falta && (
              <span className="text-etiqueta font-medium text-texto-tenue">{vista.modulo}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
