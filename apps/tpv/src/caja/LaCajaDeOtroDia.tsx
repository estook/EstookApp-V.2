import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { laCajaDeOtroDia } from '@estook/dominio';
import { IconoAtencion } from '@estook/iconos';
import { escucharLaDireccion, irA, laDireccion } from '../navegar.ts';
import { laHora } from '../logica/texto.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Dónde se guarda «Ahora no»: por caja y por persona, mientras dure la pestaña. */
const laClave = (turnoId: string, personaId: string) =>
  `estook.tpv.caja-de-otro-dia.${turnoId}.${personaId}`;

/**
 * **La caja de otro día, al entrar** (Richi, 7-dic, aprobado tal cual): «La caja del sábado 5 sigue
 * abierta desde las 18:02», con **Cerrarla ahora** y **Ahora no**. **Nunca se cierra sola**: el cajón
 * hay que contarlo. Mientras, se sigue cobrando con ella, y al cerrarla cada día va por separado.
 *
 * Sale a cada persona que entra en la caja, una vez por caja: con «Ahora no» no vuelve a salirle
 * hasta que entre otra vez el TPV (el botón de arriba sigue en ámbar, «Cerrar la del sábado»). No sale
 * mientras se está en la caja (abriéndola, contando o cerrándola).
 */
export function LaCajaDeOtroDia({
  turnoId,
  fecha,
  desde,
  dias,
}: {
  readonly turnoId: string;
  readonly fecha: string;
  readonly desde: string;
  /** Los días que lleva; una API de antes no lo dice. */
  readonly dias: number | undefined;
}) {
  const { yo } = usarSesion();
  const direccion = useSyncExternalStore(escucharLaDireccion, laDireccion);
  const clave = laClave(turnoId, yo.personaId);
  const [ahoraNo, setAhoraNo] = useState(() => leer(clave));

  if (ahoraNo || direccion.startsWith('caja/')) return null;
  const quitar = () => {
    guardar(clave);
    setAhoraNo(true);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-fondo/80 p-e4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="caja-de-otro-dia"
        className="flex w-full max-w-[34rem] flex-col gap-e4 rounded-mayor border border-borde bg-superficie p-e5"
      >
        <span className="flex size-12 items-center justify-center rounded-redondo bg-atencion-suave text-atencion">
          <IconoAtencion size={26} aria-hidden />
        </span>
        <h2 id="caja-de-otro-dia" className="text-pantalla font-bold leading-tight">
          {laCajaDeOtroDia(fecha, laHora(desde))}
        </h2>
        <p className="text-cuerpo text-texto-suave">
          Se sigue cobrando con ella
          {dias !== undefined && dias > 1 ? `, y lleva ${String(dias)} días` : ''}. Ciérrala
          contando el cajón: cada día va por separado a su cierre. Nunca se cierra sola.
        </p>
        <div className="flex flex-wrap justify-end gap-e2">
          <button
            type="button"
            onClick={quitar}
            className="min-h-toque rounded-grande border-2 border-borde px-e5 font-bold"
          >
            Ahora no
          </button>
          <button
            type="button"
            onClick={() => {
              quitar();
              irA('caja/cerrar');
            }}
            className="min-h-toque rounded-grande bg-atencion px-e5 font-bold text-fondo"
          >
            Cerrarla ahora
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function leer(clave: string): boolean {
  try {
    return window.sessionStorage.getItem(clave) === 'ahora-no';
  } catch {
    return false;
  }
}

function guardar(clave: string): void {
  try {
    window.sessionStorage.setItem(clave, 'ahora-no');
  } catch {
    // Sin almacenamiento (modo privado lleno): sale otra vez al volver, que no rompe nada.
  }
}
