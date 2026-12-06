import { useEffect } from 'react';
import { IconoMovil, IconoTableta } from '@estook/iconos';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';

/**
 * **El móvil en vertical y la tablet en horizontal** (Richi, 6-dic: «bloquear vista vertical en
 * móvil y horizontal en tablets»). Un TPV se usa siempre igual: el comandero en la mano, de pie, y
 * la tablet tumbada, como una caja. Si se gira al revés, la pantalla lo dice encima de todo, sin
 * perder nada de lo que había debajo; al girarlo bien, desaparece.
 *
 * Lo deciden las reglas `.gira-el-aparato` de `estilos.css`, solo en aparatos táctiles: **el móvil**
 * (de lado y con menos de 500 px de alto) y **la tablet** (de pie y con 600 px o más de ancho). El
 * PC, la caja para Windows y las pantallas de cocina y de barra no lo llevan (esas no pasan por
 * aquí). Instalada (sin barra del navegador), además se le pide al aparato que no gire.
 */
export function GiraElAparato() {
  const enLaCajaParaWindows = laCajaParaWindows() !== null;

  useEffect(() => {
    if (enLaCajaParaWindows) return;
    const instalada =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches;
    const tactil = window.matchMedia('(pointer: coarse)').matches;
    if (!instalada || !tactil) return;
    const ladoCorto = Math.min(window.screen.width, window.screen.height);
    // `lock` solo existe en algunos navegadores (Android); donde no, el aviso basta.
    const orientacion = window.screen.orientation as ScreenOrientation & {
      lock?: (o: 'portrait' | 'landscape') => Promise<void>;
    };
    orientacion.lock?.(ladoCorto < 600 ? 'portrait' : 'landscape').catch(() => undefined);
  }, [enLaCajaParaWindows]);

  if (enLaCajaParaWindows) return null;
  return (
    <div
      role="alert"
      className="gira-el-aparato fondo-con-luz fixed inset-0 z-[200] hidden flex-col items-center justify-center gap-[14px] p-6 text-center text-texto"
    >
      <span
        aria-hidden
        className="gira-el-movil vidrio grid size-[84px] place-items-center rounded-[26px]"
      >
        <IconoMovil size={40} className="animate-[girar_2.4s_ease-in-out_infinite]" />
      </span>
      <span
        aria-hidden
        className="gira-la-tablet vidrio grid size-[84px] place-items-center rounded-[26px]"
      >
        <IconoTableta size={40} className="animate-[girar_2.4s_ease-in-out_infinite]" />
      </span>
      <b className="gira-el-movil letra-[22px] font-extrabold">Gira el móvil</b>
      <b className="gira-la-tablet letra-[22px] font-extrabold">Gira la tablet</b>
      <span className="gira-el-movil max-w-[22rem] letra-[14.5px] font-semibold text-texto-suave">
        En el móvil, Estook TPV va en vertical: en la mano y con el pulgar.
      </span>
      <span className="gira-la-tablet max-w-[26rem] letra-[14.5px] font-semibold text-texto-suave">
        En la tablet, Estook TPV va en horizontal, como una caja. No se pierde nada de lo que había.
      </span>
    </div>
  );
}
