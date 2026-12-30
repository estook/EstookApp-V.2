import { useSyncExternalStore } from 'react';
import {
  IconoAjustes,
  IconoCandado,
  IconoFlechaDerecha,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import { Hoja } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { irA } from '../navegar.ts';
import { ElegirElTema } from '../ajustes/ElegirElTema.tsx';
import { ElegirLaLetra } from '../ajustes/ElegirLaLetra.tsx';
import { elAvisoDelNumero, usarLosSitios } from '../ganchos/usarLosSitios.ts';
import { Avatar } from './Avatar.tsx';

/**
 * **Abajo, en el móvil** (el rediseño del TPV de cristal, 0162; maqueta aprobada el 4-dic): **los
 * mismos cinco sitios** que arriba en la tablet, en cristal y donde llega el pulgar: Sala · Rápida
 * (con su rayo amarillo) · Llevar · Reservas, con su número. Los avisos, Tickets (Richi, 6-dic) y «Tú» van arriba;
 * «Mías», en la sala, junto a las zonas. En la tablet y el PC no sale.
 */
export function LaBarraDeAbajo() {
  // Tickets va arriba, entre la campana y quién está (Richi, 6-dic): abajo, lo del servicio.
  const sitios = usarLosSitios(undefined).filter((s) => s.id !== 'tickets');
  if (sitios.length === 0) return null;
  return (
    <>
      {/* Lo que ocupa, para que nada quede debajo. */}
      <div aria-hidden className="h-[calc(4.5rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label="Estook TPV"
        className="vidrio vidrio-flotante fixed inset-x-e2 bottom-[calc(env(safe-area-inset-bottom)+var(--spacing-e2))] z-30 flex gap-1 rounded-[22px] p-[6px] md:hidden"
      >
        {sitios.map((s) => {
          const Dibujo = s.icono;
          return (
            <button
              key={s.id}
              type="button"
              aria-current={s.puesto ? 'page' : undefined}
              aria-label={s.cuantos === null ? s.etiqueta : `${s.etiqueta}: ${String(s.cuantos)}`}
              onClick={s.ir}
              className={[
                'relative flex min-h-[3.25rem] flex-1 flex-col items-center justify-center gap-[3px] rounded-[16px] letra-[11.5px] font-bold',
                s.puesto ? 'elegido-naranja' : 'text-texto-suave',
              ].join(' ')}
            >
              <Dibujo
                size={21}
                aria-hidden
                className={s.amarillo ? 'text-[var(--rayo)]' : undefined}
              />
              {s.corto}
              {s.cuantos !== null && (
                <span
                  aria-hidden
                  className={`${elAvisoDelNumero(s)}absolute right-[calc(50%-1.5rem)] top-[3px] grid h-[18px] min-w-[18px] place-items-center rounded-[9px] bg-[var(--numero-de-abajo)] px-[5px] letra-[11px] font-extrabold text-texto`}
                >
                  {s.cuantos}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}

// ─── «Tú»: se abre desde quien está, arriba en el móvil ─────────────────────────

let tuAbierta = false;
const oyentes = new Set<() => void>();
function avisar() {
  for (const o of oyentes) o();
}

/** Abre «Tú» (el círculo de quien está, arriba en el móvil). */
export function abrirTu(): void {
  tuAbierta = true;
  avisar();
}

function cerrarTu(): void {
  tuAbierta = false;
  avisar();
}

function escucharTu(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/**
 * **«Tú»** (maqueta del 4-dic): quién está, el tema y bloquear; en la caja, también Fichar y los
 * Ajustes del TPV. En el comandero, Ajustes es solo tu sesión: lo del local se cambia en la caja
 * (0115), y se dice.
 */
export function LaHojaDeTu() {
  const abierta = useSyncExternalStore(escucharTu, () => tuAbierta);
  return (
    <Hoja abierta={abierta} ajustada titulo="Tú" alCerrar={cerrarTu}>
      <Tu alCerrar={cerrarTu} />
    </Hoja>
  );
}

function Tu({ alCerrar }: { readonly alCerrar: () => void }) {
  const { yo, aparato, bloquear } = usarSesion();
  const enLaCaja = aparato.funcion === 'caja';
  const ir = (donde: string) => {
    alCerrar();
    irA(donde);
  };
  return (
    <div className="flex flex-col gap-e3 pb-e2">
      <div className="flex items-center gap-e3">
        <Avatar nombre={yo.nombre} lado={44} />
        <span className="flex min-w-0 flex-col">
          <span className="[overflow-wrap:break-word] text-seccion font-bold">{yo.nombre}</span>
          <span className="[overflow-wrap:break-word] text-secundario text-texto-suave">
            {aparato.local.nombre} · {aparato.nombre}
          </span>
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-e3 rounded-grande bg-fondo p-e3">
        <span id="tema-de-tu" className="font-bold">
          Tema
        </span>
        <ElegirElTema etiquetadoPor="tema-de-tu" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-e3 rounded-grande bg-fondo p-e3">
        <span id="letra-de-tu" className="font-bold">
          Letra
        </span>
        <ElegirLaLetra etiquetadoPor="letra-de-tu" />
      </div>
      <div className="flex flex-col overflow-hidden rounded-grande bg-fondo">
        {enLaCaja && (
          <FilaDeTu
            icono={IconoReloj}
            texto="Fichar"
            etiqueta="Fichar"
            detalle="La entrada, la pausa o la salida"
            onClick={() => {
              ir('fichar');
            }}
          />
        )}
        <FilaDeTu
          icono={IconoAjustes}
          texto="Ajustes"
          etiqueta="Ajustes"
          detalle={enLaCaja ? 'Del TPV y de tu sesión' : 'Tu sesión'}
          onClick={() => {
            ir('ajustes');
          }}
        />
        <FilaDeTu
          icono={IconoCandado}
          texto="Bloquear"
          etiqueta={`${yo.nombre}: bloquear`}
          detalle="Vuelve al PIN para el siguiente"
          onClick={() => {
            alCerrar();
            bloquear();
          }}
        />
      </div>
      {!enLaCaja && (
        <p className="px-e2 text-secundario text-texto-tenue">
          Los ajustes del local se cambian en la caja.
        </p>
      )}
    </div>
  );
}

function FilaDeTu({
  icono: Dibujo,
  texto,
  etiqueta,
  detalle,
  onClick,
}: {
  readonly icono: Icono;
  readonly texto: string;
  /** El mismo nombre que arriba: «Ajustes», «Ana: bloquear». */
  readonly etiqueta: string;
  readonly detalle: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={onClick}
      className="flex min-h-[4rem] items-center gap-e3 border-b border-borde px-e3 text-left last:border-b-0 active:bg-charcoal"
    >
      <Dibujo size={22} aria-hidden className="shrink-0 text-texto-suave" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">{texto}</span>
        <span className="[overflow-wrap:break-word] text-secundario text-texto-suave">
          {detalle}
        </span>
      </span>
      <IconoFlechaDerecha size={20} aria-hidden className="shrink-0 text-texto-tenue" />
    </button>
  );
}
