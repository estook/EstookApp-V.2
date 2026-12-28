import type { EtiquetaEscrita } from '@estook/dominio';
import { clases } from '@estook/ui';

/**
 * La etiqueta en la pantalla (0236, lámina 5), **con lo mismo que sale en la pegatina**: siempre blanca y
 * negra, también con la pantalla oscura, porque es un papel.
 */
export function LaEtiqueta({
  escrita: e,
  grande = false,
}: {
  readonly escrita: EtiquetaEscrita;
  /** Para copiarla a mano: se lee desde la mesa. */
  readonly grande?: boolean;
}) {
  return (
    <article
      aria-label={`Etiqueta de ${e.nombre}`}
      className="overflow-hidden rounded-[8px] bg-white text-black shadow-[0_8px_22px_rgb(0_0_0/0.18)]"
    >
      <header
        className={clases(
          'flex items-center justify-between gap-[12px] bg-black font-extrabold text-white',
          grande ? 'px-[20px] py-[12px] text-[1.125rem]' : 'px-[14px] py-[8px] text-[0.875rem]',
        )}
      >
        <span className="uppercase tracking-[0.04em]">{e.tipo}</span>
        <span className="min-w-0 truncate">{e.local}</span>
      </header>
      <div className={grande ? 'px-[20px] pb-[18px] pt-[14px]' : 'px-[14px] pb-[12px] pt-[10px]'}>
        <h3
          className={clases(
            'font-bold leading-tight',
            grande ? 'text-[1.875rem]' : 'text-[1.3125rem]',
          )}
        >
          {e.nombre}
        </h3>
        <dl className="mt-[6px] flex flex-col gap-[3px]">
          {e.filas.map((f) => (
            <div key={f.que} className="flex flex-wrap items-baseline justify-between gap-x-[12px]">
              <dt className={grande ? 'text-[1.0625rem]' : 'text-[0.8125rem]'}>{f.que}</dt>
              <dd
                className={clases(
                  'ml-auto text-right font-bold',
                  f.grande
                    ? grande
                      ? 'text-[2rem] font-extrabold leading-tight'
                      : 'text-[1.25rem] leading-tight'
                    : grande
                      ? 'text-[1.125rem]'
                      : 'text-[0.8125rem]',
                )}
              >
                {f.valor}
              </dd>
            </div>
          ))}
        </dl>
        <div
          className={clases(
            'mt-[10px] flex flex-col gap-[2px] border-t-2 border-black pt-[8px] font-semibold',
            grande ? 'text-[1.0625rem]' : 'text-[0.75rem]',
          )}
        >
          {e.pie.map((linea) => (
            <span key={linea}>{linea}</span>
          ))}
        </div>
      </div>
    </article>
  );
}
