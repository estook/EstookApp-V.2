import type { LosDescuentosDeLaCaja } from '@estook/dominio';
import { IconoEtiqueta } from '@estook/iconos';
import { eurosConSimbolo } from '../logica/texto.ts';

/**
 * **Los descuentos de una caja** (0173; el Anexo: «el Z enseña lo que el dueño quiere vigilar»), en
 * «Cómo va» y al cerrarla: cuántos, cuánto y de quién. Lo cobrado ya va sin ellos: solo se enseñan.
 * Sin ninguno, no sale nada.
 */
export function LosDescuentos({ descuentos }: { readonly descuentos?: LosDescuentosDeLaCaja }) {
  if (descuentos === undefined || descuentos.cuantos === 0) return null;
  return (
    <section
      aria-label="Los descuentos"
      className="flex flex-col gap-e1 rounded-grande border border-borde bg-superficie p-e4"
    >
      <span className="flex items-baseline justify-between gap-e3">
        <span className="inline-flex items-center gap-2 font-bold">
          <IconoEtiqueta size={16} aria-hidden className="text-bien" />
          {descuentos.cuantos === 1 ? '1 descuento' : `${String(descuentos.cuantos)} descuentos`}
        </span>
        <span className="font-bold tabular-nums">−{eurosConSimbolo(descuentos.centimos)}</span>
      </span>
      {descuentos.quien.map((q) => (
        <span
          key={q.nombre}
          className="flex items-baseline justify-between gap-e3 text-secundario text-texto-suave"
        >
          <span>
            {q.nombre} · {q.cuantos}
          </span>
          <span className="tabular-nums">−{eurosConSimbolo(q.centimos)}</span>
        </span>
      ))}
    </section>
  );
}
