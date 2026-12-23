import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarAcciones } from './usarLaSala.ts';
import { irALaMesa } from '../navegar.ts';
import type { ElPlano } from '../datos/tipos.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { laMesaRecienAbierta } from '../sinInternet/loGuardado.ts';

/** Lo que dice el servidor al abrir: entra en la cuenta, o en la de quien la abrió antes. */
export function usarAbrirLaMesa(cuentaId: string, que: string) {
  const ejecutar = usarAcciones();
  const cache = useQueryClient();
  const { yo } = usarSesion();
  const [abriendo, setAbriendo] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  async function abrir(entrada: Record<string, unknown>) {
    setAbriendo(true);
    setFallo(null);
    const hecho = await ejecutar<{ cuentaId: string }>(
      'abrir_mesa',
      entrada,
      cuentaId,
      {
        que,
        cuentaId,
        respuesta: { cuentaId },
        // Abierta, se entra (0205): el plano se relee por detrás.
      },
      [],
    );
    setAbriendo(false);
    if (hecho.ok) {
      // **Y se entra sin esperar a leerla**: recién abierta está vacía, y eso ya se sabe. Lo que diga
      // Estook la pone al día en cuanto llega.
      const suClave = ['sala', 'la_mesa', hecho.datos.cuentaId];
      if (hecho.datos.cuentaId === cuentaId && cache.getQueryData(suClave) === undefined) {
        const nueva = laMesaRecienAbierta(
          entrada,
          yo,
          cache.getQueryData<ElPlano>(['sala', 'el_plano']),
          Date.now(),
        );
        // Con fecha de hace mucho: está para verla ya, y al entrar se pregunta igual.
        if (nueva !== undefined) cache.setQueryData(suClave, nueva, { updatedAt: 1 });
      }
      irALaMesa(hecho.datos.cuentaId);
      return;
    }
    // Otro la abrió antes: se entra en la suya, que es la misma mesa.
    const suya = hecho.error.detalle?.['cuentaId'];
    if (hecho.error.codigo === 'ya_hecho' && typeof suya === 'string') {
      irALaMesa(suya);
      return;
    }
    setFallo(hecho.error);
  }
  return { abrir, abriendo, fallo };
}
