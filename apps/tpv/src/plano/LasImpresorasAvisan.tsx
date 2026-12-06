import { useState } from 'react';
import { IconoImprimir } from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { BotonDeLaFranja, LaFranja } from '../inicio/LaFranja.tsx';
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
  // Como todas las franjas del aparato (`LaFranja`), debajo de la barra de arriba.
  return (
    <LaFranja
      tono="info"
      icono={IconoImprimir}
      titulo="Descarga la caja para Windows"
      detalle="Imprime, abre el cajón y sigue sin internet."
      vivo={false}
    >
      <BotonDeLaFranja principal href={DONDE_SE_DESCARGA}>
        Descargar
      </BotonDeLaFranja>
      <BotonDeLaFranja
        onClick={() => {
          cerrarLaFranja();
          setCerrada(true);
        }}
      >
        Ahora no
      </BotonDeLaFranja>
    </LaFranja>
  );
}
