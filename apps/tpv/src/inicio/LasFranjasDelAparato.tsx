import { useSyncExternalStore } from 'react';
import { escucharLaDireccion, laDireccion } from '../navegar.ts';
import { LaFranjaDeLosEnvios } from '../envios/LaFranjaDeLosEnvios.tsx';
import { LaFranjaSinInternet } from '../sinInternet/LaFranjaSinInternet.tsx';
import { LaFranjaDeLaCaja } from '../sinInternet/LaFranjaDeLaCaja.tsx';
import { ElAvisoDeWindows } from '../sinInternet/ElAvisoDeWindows.tsx';
import { DescargaLaCajaParaWindows } from '../plano/LasImpresorasAvisan.tsx';

/**
 * **Los avisos del aparato, siempre en el mismo sitio** (la auditoría del TPV, 6-dic; Richi: «no
 * aparecer en sitios random, o si no aparecen ahora que aparezcan»). Debajo de la barra de arriba,
 * en todas las pantallas que la llevan (la sala, la venta rápida, Para llevar, Tickets, la caja,
 * Reservas, Fichar, Agotados y Ajustes), y no solo en la sala como antes:
 *
 *   · **lo que no ha llegado a la cocina**, con su mesa (0215);
 *   · **sin internet** y lo que queda por subir;
 *   · **la caja de centro**: el permiso de Chrome o que va con datos;
 *   · **el permiso de Windows**, la primera vez que la caja hace de centro;
 *   · **descargar la caja para Windows**, en la caja web de un PC con Windows. En Ajustes no:
 *     allí está su apartado, con su propio «Descargar».
 *
 * Cada una decide si sale; si no sale ninguna, no ocupa nada (`empty:hidden`).
 */
export function LasFranjasDelAparato() {
  const direccion = useSyncExternalStore(escucharLaDireccion, laDireccion);
  const enAjustes = direccion === 'ajustes' || direccion.startsWith('ajustes/');
  return (
    <div className="mx-e2 mt-e2 flex flex-col gap-[8px] empty:hidden md:mx-e3 md:mt-e3">
      <LaFranjaDeLosEnvios />
      <LaFranjaSinInternet />
      <LaFranjaDeLaCaja />
      <ElAvisoDeWindows />
      {!enAjustes && <DescargaLaCajaParaWindows />}
    </div>
  );
}
