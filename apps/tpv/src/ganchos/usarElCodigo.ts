import { useEffect, useState } from 'react';
import type { CodigoParaVincular } from '../datos/tipos.ts';

/** El QR del código y lo que le queda de vida: al añadir uno y al volver a vincularlo. */
export function usarElCodigo(codigo: CodigoParaVincular) {
  const direccion = `${window.location.origin}${import.meta.env.BASE_URL}vincular/#${codigo.codigo}`;
  const [camino, setCamino] = useState<{ d: string; lado: number } | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const estado = { vivo: true };
    void (async () => {
      const { laMatriz, elCaminoDelQr, MARGEN } = await import('@estook/ui/qr');
      const matriz = await laMatriz(direccion);
      if (estado.vivo)
        setCamino({ d: elCaminoDelQr(matriz, MARGEN), lado: matriz.length + MARGEN * 2 });
    })().catch(() => {
      // Sin el QR, el código de seis cifras sigue valiendo.
    });
    const cada = window.setInterval(() => {
      setAhora(Date.now());
    }, 1_000);
    return () => {
      estado.vivo = false;
      window.clearInterval(cada);
    };
  }, [direccion]);

  const quedan = Math.max(0, Math.ceil((new Date(codigo.caducaEn).getTime() - ahora) / 1_000));
  return { camino, quedan };
}
