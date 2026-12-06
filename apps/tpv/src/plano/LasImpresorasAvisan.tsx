import { useState } from 'react';
import { IconoImprimir } from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  DONDE_SE_DESCARGA,
  cerrarLaFranja,
  esUnPcConWindows,
  laCajaParaWindows,
  laFranjaSeCerro,
} from '../datos/laCajaParaWindows.ts';

/**
 * **En la caja web de un PC con Windows, descargar la caja para Windows** (0119, maquetas de T5,
 * 1). Fuera del programa no se imprime; «Ahora no» la quita una semana en este aparato.
 */
export function DescargaLaCajaParaWindows() {
  const { aparato } = usarSesion();
  const [cerrada, setCerrada] = useState(() => laFranjaSeCerro());
  if (
    aparato.funcion !== 'caja' ||
    laCajaParaWindows() !== null ||
    !esUnPcConWindows() ||
    cerrada
  ) {
    return null;
  }
  // De cristal y en una línea (el repaso del rediseño, 6-dic): el icono, lo que gana y sus dos
  // botones; en el móvil, el texto baja y los botones se quedan a la derecha.
  return (
    <div className="vidrio mx-e4 mt-e3 flex items-center gap-[12px] rounded-[18px] py-[8px] pl-[10px] pr-[8px] md:mx-e5">
      <span
        aria-hidden
        className="grid size-[38px] shrink-0 place-items-center rounded-[12px] bg-info/15 text-info"
      >
        <IconoImprimir size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="letra-[14px] font-bold leading-tight">Descarga la caja para Windows</span>
        <span className="letra-[12.5px] leading-snug text-texto-suave max-sm:line-clamp-2">
          Imprime, abre el cajón y sigue sin internet.
        </span>
      </span>
      <a
        href={DONDE_SE_DESCARGA}
        className="boton-naranja inline-flex h-10 shrink-0 items-center rounded-[12px] px-[14px] letra-[13.5px] font-bold"
      >
        Descargar
      </a>
      <button
        type="button"
        onClick={() => {
          cerrarLaFranja();
          setCerrada(true);
        }}
        className="h-10 shrink-0 rounded-[12px] px-[10px] letra-[13px] font-semibold text-texto-suave hover:text-texto"
      >
        Ahora no
      </button>
    </div>
  );
}
