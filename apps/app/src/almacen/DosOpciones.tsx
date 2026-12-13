import { clases } from '@estook/ui';
/** Dos opciones pegadas, la elegida en naranja: «Suelto | En envase». */
export function DosOpciones<T extends string | boolean>({
  etiqueta,
  opciones,
  valor,
  alElegir,
  suave = false,
  alto = false,
}: {
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: T; readonly texto: string }[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
  /** La elegida, en blanco con borde y no en naranja: «Sin IVA | Con IVA», que no es una decisión. */
  readonly suave?: boolean;
  /** Del alto del precio, a su lado. */
  readonly alto?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      className="flex shrink-0 gap-[3px] rounded-medio border border-borde p-[3px]"
    >
      {opciones.map((o) => {
        const puesta = o.valor === valor;
        return (
          <button
            key={String(o.valor)}
            type="button"
            role="radio"
            aria-checked={puesta}
            onClick={() => {
              alElegir(o.valor);
            }}
            className={clases(
              'whitespace-nowrap rounded-[9px] px-e3 text-secundario font-bold',
              alto ? 'min-h-[44px]' : 'min-h-[38px]',
              puesta
                ? suave
                  ? 'bg-fondo text-texto shadow-[inset_0_0_0_1px_var(--color-borde-fuerte)]'
                  : 'bg-naranja text-sobre-naranja'
                : 'text-texto-suave hover:bg-fondo',
            )}
          >
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}
