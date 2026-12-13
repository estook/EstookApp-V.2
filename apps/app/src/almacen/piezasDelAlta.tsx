import type { ComponentType, ReactNode } from 'react';
import { clases } from '@estook/ui';
import { IconoAnadir, IconoFlechaAbajo, IconoQuitar, type IconoProps } from '@estook/iconos';

/**
 * Las piezas del alta por pasos (0185, 1 · 3; maqueta `el-producto-nuevo-del-almacen.html`). Van
 * aparte para que `NuevoProducto` se lea como lo que es: tres pasos y lo que se guarda.
 */

export type PasoDelAlta = 1 | 2 | 3;

const LOS_PASOS: readonly { readonly paso: PasoDelAlta; readonly texto: string }[] = [
  { paso: 1, texto: 'Qué es' },
  { paso: 2, texto: 'Cómo lo compras' },
  { paso: 3, texto: 'Lo que tienes' },
];

/** La barra de arriba: en qué paso vas, lo hecho en naranja claro y el de ahora en naranja. */
export function LosPasos({ paso }: { readonly paso: PasoDelAlta }) {
  return (
    <ol
      aria-label="Pasos"
      className="sticky top-0 z-[1] -mx-e4 grid grid-cols-3 gap-e2 bg-superficie px-e4 pb-e4 pt-e1"
    >
      {LOS_PASOS.map((p) => {
        const ahora = p.paso === paso;
        const hecho = p.paso < paso;
        return (
          <li
            key={p.paso}
            {...(ahora ? { 'aria-current': 'step' as const } : {})}
            className={clases(
              'flex min-w-0 flex-col gap-[7px] text-etiqueta font-bold',
              ahora ? 'text-texto' : hecho ? 'text-texto-suave' : 'text-texto-tenue',
            )}
          >
            <span
              aria-hidden
              className={clases(
                'h-[5px] rounded-redondo',
                ahora
                  ? 'bg-naranja shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-naranja)_20%,transparent)]'
                  : hecho
                    ? 'bg-[color-mix(in_srgb,var(--color-naranja)_55%,var(--color-superficie))]'
                    : 'bg-borde-fuerte',
              )}
            />
            <span className="truncate">
              <i className="mr-[4px] not-italic text-naranja">{p.paso}</i>
              {p.texto}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** El título de cada bloque: «¿Qué es?», «Categoría», «Cómo viene». */
export function Rotulo({ children, id }: { readonly children: ReactNode; readonly id?: string }) {
  return (
    <p id={id} className="mb-e2 text-secundario font-bold text-texto-suave">
      {children}
    </p>
  );
}

/** Una fila con icono, su nombre y lo suyo a la derecha: el proveedor, la caducidad. */
export function FilaDato({
  Icono,
  color,
  titulo,
  sub,
  children,
}: {
  readonly Icono: ComponentType<IconoProps>;
  readonly color: string;
  readonly titulo: string;
  readonly sub: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-e3 rounded-grande border border-borde px-e3 py-e2">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-[11px]"
        style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
      >
        <Icono size={18} />
      </span>
      <span className="flex min-w-0 flex-col">
        <b className="text-secundario font-bold leading-tight">{titulo}</b>
        <span className="text-etiqueta leading-tight text-texto-tenue">{sub}</span>
      </span>
      <span className="ml-auto flex shrink-0 items-center">{children}</span>
    </div>
  );
}

export interface MedidaQueSeElige {
  readonly clave: string;
  /** Lo que se lee en el desplegable: «Litros», «Barriles de 30 l». */
  readonly texto: string;
  /** Lo que se lee en el campo: «litros», «barriles». */
  readonly corto: string;
}

/**
 * **Una cantidad, en la medida que se elija** (maqueta 4, paso 3): «− 45 litros ▾ +», y debajo la
 * otra cuenta, «Son 1,5 barriles de 30 l». El desplegable, encima de la medida y sin verse, como el
 * de `Campo`: se abre el del sistema, con su rueda en el móvil.
 */
export function CantidadConMedida({
  etiqueta,
  Icono,
  valor,
  alCambiar,
  medidas,
  medida,
  alElegirMedida,
  equivalencia,
  error,
}: {
  readonly etiqueta: string;
  readonly Icono: ComponentType<IconoProps>;
  readonly valor: string;
  readonly alCambiar: (escrito: string) => void;
  readonly medidas: readonly MedidaQueSeElige[];
  readonly medida: string;
  readonly alElegirMedida: (clave: string) => void;
  readonly equivalencia: ReactNode;
  readonly error?: string;
}) {
  const elegida = medidas.find((m) => m.clave === medida) ?? medidas[0];
  const numero = valor.trim() === '' ? 0 : Number(valor.replace(',', '.'));
  const paso = (cuanto: number) => {
    const base = Number.isFinite(numero) ? numero : 0;
    // Una cantidad, no dinero: tres decimales, sin bajar de cero.
    const nuevo = Math.max(0, Number((base + cuanto).toFixed(3)));
    alCambiar(String(nuevo).replace('.', ','));
  };
  const BOTON =
    'grid size-11 shrink-0 place-items-center rounded-[13px] border border-borde-fuerte bg-fondo';
  return (
    <div className="flex min-w-0 flex-col gap-e3 rounded-[18px] border border-borde px-e3 py-e3">
      <span className="flex items-center gap-e2 text-secundario font-bold text-texto-suave">
        <Icono size={17} aria-hidden />
        {etiqueta}
      </span>
      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-e2">
        <button
          type="button"
          aria-label={`Quitar uno de «${etiqueta}»`}
          className={BOTON}
          onClick={() => {
            paso(-1);
          }}
        >
          <IconoQuitar size={18} />
        </button>
        <div
          className={clases(
            'flex min-h-[52px] min-w-0 items-center gap-e1 rounded-[14px] border-[1.5px] bg-superficie pl-e3 pr-e1',
            // El anillo, en la caja entera: la cifra y su medida son un solo campo.
            'focus-within:border-naranja focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-naranja)_18%,transparent)]',
            error === undefined ? 'border-borde-fuerte' : 'border-mal',
          )}
        >
          <input
            aria-label={etiqueta}
            inputMode="decimal"
            placeholder="0"
            value={valor}
            {...(error === undefined ? {} : { 'aria-invalid': true })}
            onChange={(e) => {
              alCambiar(e.currentTarget.value);
            }}
            className="w-full min-w-0 bg-transparent text-[1.5rem] font-bold leading-none tabular-nums text-texto outline-none placeholder:text-texto-tenue focus-visible:outline-none"
          />
          {elegida !== undefined && (
            <span className="relative flex shrink-0 items-center">
              <span
                aria-hidden
                className={clases(
                  'flex min-h-[38px] items-center gap-[2px] rounded-medio px-e2 text-secundario font-semibold',
                  medidas.length > 1 ? 'bg-fondo text-texto' : 'text-texto-suave',
                )}
              >
                {elegida.corto}
                {medidas.length > 1 && <IconoFlechaAbajo size={14} />}
              </span>
              {medidas.length > 1 && (
                <select
                  aria-label={`Contar «${etiqueta}» en`}
                  value={elegida.clave}
                  onChange={(e) => {
                    alElegirMedida(e.currentTarget.value);
                  }}
                  className="absolute inset-0 cursor-pointer opacity-0"
                >
                  {medidas.map((m) => (
                    <option key={m.clave} value={m.clave}>
                      {m.texto}
                    </option>
                  ))}
                </select>
              )}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={`Añadir uno a «${etiqueta}»`}
          className={clases(BOTON, 'border-naranja bg-naranja text-sobre-naranja')}
          onClick={() => {
            paso(1);
          }}
        >
          <IconoAnadir size={18} />
        </button>
      </div>
      {error !== undefined ? (
        <p className="text-center text-etiqueta text-mal">{error}</p>
      ) : (
        <p aria-live="polite" className="min-h-[1.2em] text-center text-etiqueta text-texto-tenue">
          {equivalencia}
        </p>
      )}
    </div>
  );
}
