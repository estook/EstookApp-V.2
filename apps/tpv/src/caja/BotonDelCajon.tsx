import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconoCajon } from '@estook/iconos';
import { usarLaCaja } from '../ganchos/usarLaCaja.ts';
import { usarElCajon } from '../ganchos/usarElCajon.ts';
import { LaVentanaDeCobrar } from './LaVentanaDeCobrar.tsx';
import { AbrirElCajon } from './AbrirElCajon.tsx';

/** Al minuto abierto, el aviso (maqueta aprobada de la caja 1.10.0). */
const AVISA_A_LOS_MS = 60_000;

/**
 * **El botón del cajón** (la caja 1.10.0, decisión 0179; Richi, 10-dic: «no hay botón, desapareció el
 * de abrir el cajón, con el símbolo de la caja»). Junto a «Caja abierta», con su dibujo: un toque abre
 * «Abrir el cajón» encima de lo que se esté viendo (para qué, cuánto y el PIN).
 *
 * **Si el cajón dice si está abierto** (su sensor, por la caja para Windows), el botón se pone ámbar
 * con el tiempo que lleva, y al minuto sale el aviso «El cajón lleva 1 min abierto · lo abrió Lucía».
 * Al cerrarlo, todo vuelve a su sitio. El cajón solo se abre al cobrar en efectivo o por aquí.
 */
export function BotonDelCajon() {
  const caja = usarLaCaja();
  const cajon = usarElCajon();
  const [abriendo, setAbriendo] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const abierto = cajon.estado === 'abierto' && cajon.desde !== null;

  // Con el cajón abierto, el reloj del botón va al segundo.
  useEffect(() => {
    if (!abierto) return undefined;
    setAhora(Date.now());
    const reloj = window.setInterval(() => {
      setAhora(Date.now());
    }, 1_000);
    return () => {
      window.clearInterval(reloj);
    };
  }, [abierto]);

  const c = caja.data;
  if (c === undefined || c.cajon === null || c.abierta === null || c.abierta.deOtroDia) return null;

  const lleva = cajon.desde === null ? 0 : Math.max(0, ahora - cajon.desde);
  const segundos = Math.floor(lleva / 1000);
  const elTiempo = `${String(Math.floor(segundos / 60))}:${String(segundos % 60).padStart(2, '0')}`;
  const minutos = Math.max(1, Math.floor(segundos / 60));

  return (
    <>
      <button
        type="button"
        aria-label={abierto ? `El cajón: abierto desde hace ${elTiempo}` : 'Abrir el cajón'}
        title="El cajón"
        onClick={() => {
          setAbriendo(true);
        }}
        className={[
          'flex h-10 shrink-0 items-center justify-center gap-e2 rounded-[12px] font-bold',
          abierto
            ? 'border border-atencion/40 bg-atencion-suave px-e3 text-secundario text-atencion'
            : 'relieve w-10',
        ].join(' ')}
      >
        <IconoCajon size={20} aria-hidden className={abierto ? 'cajon-abierto' : undefined} />
        {abierto && <span className="tabular-nums max-md:hidden">Abierto · {elTiempo}</span>}
      </button>

      {abierto &&
        lleva >= AVISA_A_LOS_MS &&
        !abriendo &&
        createPortal(
          <div
            role="status"
            className="vidrio fixed left-1/2 top-[5.5rem] z-20 flex -translate-x-1/2 items-center gap-e3 rounded-[14px] border border-atencion/35 bg-atencion-suave px-e4 py-e2 text-secundario font-bold text-atencion"
          >
            <IconoCajon size={18} aria-hidden />
            <span>
              El cajón lleva {minutos} min abierto
              {cajon.loAbrio === null ? '' : ` · lo abrió ${cajon.loAbrio}`}
            </span>
          </div>,
          document.body,
        )}

      {abriendo && (
        <LaVentanaDeCobrar
          que="Abrir el cajón"
          titulo=""
          alVolver={() => {
            setAbriendo(false);
          }}
        >
          <AbrirElCajon
            alAcabar={() => {
              setAbriendo(false);
            }}
          />
        </LaVentanaDeCobrar>
      )}
    </>
  );
}
