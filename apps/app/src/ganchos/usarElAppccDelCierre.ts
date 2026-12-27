import { useState } from 'react';
import { conSusMotivos, loQueSeManda, type Motivos } from '../appcc/comoSeDice.ts';
import { usarApuntarEnElAppcc, usarElAppccDeHoy } from './usarElAppcc.ts';

/** El APPCC de hoy para el paso del cierre de caja: si toca, los motivos y cerrarlo (0236). */
export function usarElAppccDelCierre(esHoy: boolean) {
  const { datos } = usarElAppccDeHoy(esHoy);
  const apuntar = usarApuntarEnElAppcc();
  const [motivos, setMotivos] = useState<Motivos>({});
  const toca =
    esHoy &&
    datos !== undefined &&
    datos.plan !== null &&
    datos.puede.lleva &&
    !datos.noSeAbre &&
    datos.cierre === null;
  return {
    toca,
    datos,
    motivos,
    setMotivos,
    async cerrar() {
      if (!toca || !conSusMotivos(datos, motivos)) return;
      await apuntar('cerrar_el_appcc', loQueSeManda(datos, motivos), 'APPCC · Cerrar el día');
    },
  };
}
