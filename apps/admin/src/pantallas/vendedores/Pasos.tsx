import { clases } from '@estook/ui';
import { IconoHecho } from '@estook/iconos';

/** En qué paso va: a los hechos se vuelve tocándolos. */
export function Pasos({
  pasos,
  aqui,
  alIr,
}: {
  readonly pasos: readonly string[];
  readonly aqui: number;
  readonly alIr: (paso: number) => void;
}) {
  return (
    <ol className="my-e5 flex gap-e2">
      {pasos.map((nombre, i) => {
        const hecho = i < aqui;
        const suyo = i === aqui;
        return (
          <li key={nombre} className="flex-1 basis-0" aria-current={suyo ? 'step' : undefined}>
            <button
              type="button"
              disabled={!hecho}
              onClick={() => {
                alIr(i);
              }}
              className={clases(
                'flex h-full w-full flex-col items-start gap-[6px] border-b-4 pt-[10px] pb-e3 text-left text-secundario font-semibold min-[861px]:flex-row min-[861px]:items-center min-[861px]:gap-[10px] min-[861px]:text-cuerpo',
                suyo
                  ? 'border-naranja'
                  : hecho
                    ? 'border-[var(--relleno-bien)]'
                    : 'border-borde text-texto-suave',
              )}
            >
              <b
                aria-hidden
                className={clases(
                  'grid size-[28px] shrink-0 place-items-center rounded-redondo border text-secundario',
                  suyo
                    ? 'border-naranja bg-naranja text-sobre-naranja'
                    : hecho
                      ? 'border-transparent bg-bien-suave text-bien'
                      : 'border-borde-fuerte bg-superficie',
                )}
              >
                {hecho ? <IconoHecho size={15} /> : i + 1}
              </b>
              {nombre}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
