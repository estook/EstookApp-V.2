import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconoCerrar } from '@estook/iconos';

/**
 * **La ventana de cobrar** (el rediseño del TPV, 0162, entrega 3 · Vender; la maqueta del 4-dic).
 *
 * En la caja y la tablet, una **ventana de cristal en el centro**, encima de lo que se estaba viendo
 * (la mesa, el plano o la venta rápida), con un velo oscuro detrás; en el móvil, **una hoja que sube
 * desde abajo**. Dentro va lo de siempre: los pasos de cobrar no cambian (Richi, 4-dic: «solo
 * cambiamos el diseño, no la funcionalidad»).
 *
 * Se pinta en el cuerpo de la página (lección 290): abierta desde la columna de cristal del plano,
 * nada de alrededor la encierra. Tocar el velo o la ✕ es lo mismo que «Volver» de antes: no cobra nada.
 */
export function LaVentanaDeCobrar({
  que = 'Cobrar',
  titulo,
  alVolver,
  ancha = false,
  children,
}: {
  /** Lo que se hace: «Cobrar» o «Cobrar efectivo» (lo que dejó el comandero). */
  readonly que?: string;
  /** Lo que va detrás de «Cobrar · »: la mesa, o la venta. */
  readonly titulo: string;
  readonly alVolver: () => void;
  /** Para lo que necesita sitio (abrir la caja, con billetes y monedas). */
  readonly ancha?: boolean;
  readonly children: ReactNode;
}) {
  const elTitulo = useId();
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      // Con una hoja abierta encima (un diálogo), su Escape es suyo.
      if (e.key === 'Escape' && document.querySelector('dialog[open]') === null) alVolver();
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [alVolver]);

  return createPortal(
    <div className="fixed inset-0 z-30 flex items-end justify-center leading-[1.35] text-texto md:items-center md:p-6">
      <div aria-hidden onClick={alVolver} className="anima-aparece absolute inset-0 bg-black/45" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={elTitulo}
        className={[
          'ventana-de-cobrar relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[28px] md:max-h-[calc(100dvh-3rem)] md:rounded-[28px]',
          ancha ? 'md:max-w-[58rem]' : 'md:max-w-[34rem]',
        ].join(' ')}
      >
        <span
          aria-hidden
          className="mx-auto mt-[10px] h-[5px] w-10 shrink-0 rounded-full bg-[var(--linea-vidrio-fuerte)] md:hidden"
        />
        <header className="flex shrink-0 items-start gap-3 px-[18px] pt-3 md:px-6 md:pt-6">
          <h2
            id={elTitulo}
            className="min-w-0 flex-1 letra-[22px] font-extrabold leading-[1.15] tracking-[-0.01em] md:letra-[24px]"
          >
            {titulo === '' ? que : `${que} · ${titulo}`}
          </h2>
          <button
            type="button"
            aria-label="Volver"
            title="Volver"
            onClick={alVolver}
            className="relieve grid size-[42px] shrink-0 place-items-center rounded-[13px] text-texto-suave"
          >
            <IconoCerrar size={20} />
          </button>
        </header>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-[18px] pb-[calc(22px+env(safe-area-inset-bottom))] pt-3 [scrollbar-width:thin] md:px-6 md:pb-6">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
