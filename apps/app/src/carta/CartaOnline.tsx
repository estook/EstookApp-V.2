import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { puedeEditar, puedeVer } from '@estook/permisos';
import { Cargando } from '@estook/ui';
import { IconoMovil } from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { TuCartaSubida } from '../pantallas/TuCartaSubida.tsx';
import { TuCartaYSuQr } from '../pantallas/TuCartaYSuQr.tsx';
import { TuCartaOnline } from './TuCartaOnline.tsx';
import { UberEatsEnLaCarta } from './UberEatsEnLaCarta.tsx';
import { usarLaCartaEnUber } from './laCartaEnUber.ts';

/**
 * **Carta › Carta online** (0185, maqueta 3; 0190, la parte 2): entra en la barra en el sitio que deja
 * Canales. Lo que ven tus clientes fuera del local, en un solo sitio: **el QR de siempre** y **la carta
 * que subiste** (antes, en Ajustes › Tu local › Tu carta; la maqueta 3 la trae aquí, como «La que
 * subiste»).
 *
 * **Uber Eats, en su pestaña** (M29 · 2, la 0192): sale solo si la tienda está conectada en Estook TPV
 * › Integraciones. Glovo tendrá la suya con Glovo · 2. La pestaña va en la dirección (`?en=uber`), para
 * volver a ella al recargar.
 *
 * Subir la carta es de quien lleva el local, como en Ajustes: los demás ven el QR.
 */
export function CartaOnline() {
  const { permisos } = usarSesion();
  const [buscar, setBuscar] = useSearchParams();
  const uber = usarLaCartaEnUber(true);
  const conUber = uber.data?.conectada === true;
  const enUber = conUber && buscar.get('en') === 'uber';
  const conLaCarta = puedeVer(permisos, 'app.carta');

  return (
    <div className="flex flex-col gap-e4">
      {conUber && (
        <div
          role="tablist"
          aria-label="Dónde está tu carta"
          className="inline-flex max-w-full self-start overflow-x-auto rounded-redondo bg-fondo p-[3px] shadow-[inset_0_0_0_1px_var(--color-borde)] sm:self-end"
        >
          <Pestana
            elegida={!enUber}
            alElegir={() => {
              setBuscar({}, { replace: true });
            }}
          >
            <IconoMovil size={16} aria-hidden />
            Tu QR y tu web
          </Pestana>
          <Pestana
            elegida={enUber}
            alElegir={() => {
              setBuscar({ en: 'uber' }, { replace: true });
            }}
          >
            <span
              aria-hidden
              className="grid size-[18px] place-items-center rounded-[5px] bg-black text-[11px] font-extrabold text-[#06c167]"
            >
              U
            </span>
            Uber Eats
            {(uber.data?.cambios.length ?? 0) > 0 && (
              <i aria-hidden className="size-[7px] rounded-full bg-naranja" />
            )}
          </Pestana>
        </div>
      )}
      {enUber && uber.data !== undefined ? (
        <UberEatsEnLaCarta carta={uber.data} />
      ) : buscar.get('en') === 'uber' && uber.isPending ? (
        <Cargando que="tu carta en Uber Eats" lineas={4} />
      ) : // La carta online (M12, la 0194): el QR, qué enseña, sus botones y su diseño. Quien no
      // lleva la carta ve lo de antes: el QR y, si lleva el local, la carta subida.
      conLaCarta ? (
        <TuCartaOnline />
      ) : (
        <>
          <TuCartaYSuQr />
          {puedeEditar(permisos, 'app.ajustes') && <TuCartaSubida titulo="Tu carta subida" />}
        </>
      )}
    </div>
  );
}

function Pestana({
  elegida,
  alElegir,
  children,
}: {
  readonly elegida: boolean;
  readonly alElegir: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={elegida}
      onClick={alElegir}
      className={`inline-flex min-h-[38px] shrink-0 items-center gap-[7px] whitespace-nowrap rounded-redondo px-e3 text-secundario font-semibold transition-[background,color,box-shadow] ${
        elegida
          ? 'bg-superficie text-texto [box-shadow:var(--sombra-tarjeta)]'
          : 'text-texto-suave hover:text-texto'
      }`}
    >
      {children}
    </button>
  );
}
