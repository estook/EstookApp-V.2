import { useEffect, useRef, useState } from 'react';
import { elDiaDeLaCaja } from '@estook/dominio';
import { irA } from '../navegar.ts';
import { LaCajaDeOtroDia } from './LaCajaDeOtroDia.tsx';
import { laHora } from '../logica/texto.ts';
import { usarLaCaja } from '../ganchos/usarLaCaja.ts';

/**
 * **La caja, arriba en la sala** (Anexo 11.5; maqueta del 9-nov, tramo 3): un solo botón, verde con
 * la caja abierta; dentro, abrir el cajón, «Cómo va», entregar la caja (0152) y cerrar caja. Con la caja sin abrir, «Abrir
 * caja»; con la de otro día abierta, en ámbar, «Cerrar la del sábado», y al entrar, el aviso «La caja
 * del sábado 5 sigue abierta desde las 18:02» (0170). Solo en la caja: un comandero no tiene
 * cajón.
 */
export function BotonDeLaCaja() {
  const caja = usarLaCaja();
  const [abierto, setAbierto] = useState(false);
  const fuera = useRef<HTMLDivElement>(null);

  // Tocar fuera cierra el menú.
  useEffect(() => {
    if (!abierto) return undefined;
    const alTocar = (e: PointerEvent) => {
      if (fuera.current !== null && !fuera.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', alTocar);
    return () => {
      document.removeEventListener('pointerdown', alTocar);
    };
  }, [abierto]);

  const c = caja.data;
  if (c === undefined || c.cajon === null) return null;

  if (c.abierta === null) {
    return (
      <button
        type="button"
        onClick={() => {
          irA('caja/abrir');
        }}
        className="flex h-10 items-center gap-e2 whitespace-nowrap rounded-[12px] border-2 border-bien px-e3 text-secundario font-bold text-bien"
      >
        Abrir caja
      </button>
    );
  }
  if (c.abierta.deOtroDia) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            irA('caja/cerrar');
          }}
          className="flex h-10 items-center gap-e2 whitespace-nowrap rounded-[12px] bg-atencion px-e3 text-secundario font-bold text-fondo"
        >
          Cerrar la del {elDiaDeLaCaja(c.abierta.fecha).split(' ')[0] ?? ''}
        </button>
        <LaCajaDeOtroDia
          turnoId={c.abierta.turnoId}
          fecha={c.abierta.fecha}
          desde={c.abierta.desde}
          dias={c.abierta.dias}
        />
      </>
    );
  }

  const ir = (a: string) => () => {
    setAbierto(false);
    irA(a);
  };
  return (
    <div ref={fuera} className="relative">
      <button
        type="button"
        aria-expanded={abierto}
        aria-haspopup="menu"
        onClick={() => {
          setAbierto((a) => !a);
        }}
        className="flex h-10 items-center gap-e2 whitespace-nowrap rounded-[12px] border border-bien/35 bg-bien-suave px-e3 text-secundario font-bold text-bien"
      >
        {/* El punto verde con su halo (maqueta del 4-dic): la caja está abierta. */}
        <span
          aria-hidden
          className="size-2 rounded-redondo bg-bien shadow-[0_0_0_3px_var(--color-bien-suave)]"
        />
        <span className="max-lg:hidden">Caja abierta</span>
        <span className="lg:hidden">Caja</span>
      </button>
      {abierto && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-e2 flex w-[18rem] flex-col gap-e2 rounded-grande border border-borde bg-superficie p-e3 shadow-lg"
        >
          <div className="flex items-baseline justify-between gap-e2 px-e1">
            <b>{c.cajon.nombre}</b>
            <span className="text-secundario text-texto-tenue">
              abierta por {c.abierta.abiertaPor} · {laHora(c.abierta.desde)}
            </span>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={ir('caja/cajon')}
            className="min-h-toque-cocina rounded-grande bg-charcoal font-bold"
          >
            Abrir el cajón
          </button>
          {c.puedoLlevarla && (
            <button
              type="button"
              role="menuitem"
              onClick={ir('caja/como-va')}
              className="min-h-toque-cocina rounded-grande bg-charcoal font-bold"
            >
              Cómo va
            </button>
          )}
          {/* El cambio de turno sin cerrar (E7, 0152): quien la recibe teclea su PIN. */}
          <button
            type="button"
            role="menuitem"
            onClick={ir('caja/entregar')}
            className="min-h-toque-cocina rounded-grande bg-charcoal font-bold"
          >
            Entregar la caja
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={ir('caja/cerrar')}
            className="min-h-toque-cocina rounded-grande bg-atencion font-bold text-fondo"
          >
            Cerrar caja
          </button>
        </div>
      )}
    </div>
  );
}
