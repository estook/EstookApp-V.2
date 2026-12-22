import { useRef, type ReactNode } from 'react';
import { clases } from '@estook/ui';
import { IconoCalendario } from '@estook/iconos';
import type { ProximoRepartoDicho } from './contrato.ts';
import { diaEnCorto } from './cuandoFue.ts';

/**
 * «Llega»: su próximo reparto, el de después u otro día (0199, 24). Un toque, y sin abrir un
 * calendario casi nunca.
 */
export function CuandoLlega({
  dia,
  hoy,
  reparto,
  alCambiar,
}: {
  readonly dia: string | null;
  readonly hoy: string;
  /** Nulo si en su ficha no están los días que reparte: entonces se elige siempre. */
  readonly reparto: ProximoRepartoDicho | null;
  readonly alCambiar: (dia: string) => void;
}) {
  const losSuyos = reparto === null ? [] : [reparto.llega, reparto.siguiente];
  const otro = dia !== null && !losSuyos.includes(dia) ? diaEnCorto(dia, hoy) : null;
  const caja = useRef<HTMLInputElement>(null);

  return (
    <div
      role="group"
      aria-label="Cuándo llega"
      className="flex items-stretch gap-[8px] [&>button]:ms-0! [[data-cocina=si]_&]:gap-e3 text-[0.8125rem] max-lg:text-[0.78125rem]"
    >
      <span className="mr-e1 self-center text-[0.9375rem] font-semibold max-lg:hidden">Llega</span>
      {losSuyos.map((suyo) => {
        const { dia: nombre, resto, restoCorto } = diaEnCorto(suyo, hoy);
        return (
          <button
            key={suyo}
            type="button"
            aria-pressed={dia === suyo}
            onClick={() => {
              alCambiar(suyo);
            }}
            className={clases(BOTON, dia === suyo ? PUESTO : SIN_PONER)}
          >
            <ElDia nombre={nombre} resto={resto} restoCorto={restoCorto} />
          </button>
        );
      })}
      <label
        className={clases(
          BOTON,
          'relative cursor-pointer focus-within:border-naranja',
          otro === null ? SIN_PONER : PUESTO,
        )}
      >
        {otro === null ? (
          <span className="flex items-center gap-[7px]">
            <IconoCalendario size={18} aria-hidden />
            <b className="text-[0.90625rem] font-semibold text-texto">
              {reparto === null ? 'Elegir el día' : 'Otro día'}
            </b>
          </span>
        ) : (
          <ElDia nombre={otro.dia} resto={otro.resto} restoCorto={otro.restoCorto} />
        )}
        {/* El calendario del propio aparato: la caja está encima, entera y sin verse. */}
        <input
          ref={caja}
          type="date"
          aria-label="Otro día de entrega"
          min={hoy}
          value={otro === null ? '' : (dia ?? '')}
          onClick={() => {
            try {
              caja.current?.showPicker();
            } catch {
              // Donde no se puede abrir a mano, se abre solo al tocarla.
            }
          }}
          onChange={(e) => {
            // A medio teclear el año, «0002-01-05» no es un día.
            if (e.currentTarget.value >= hoy) alCambiar(e.currentTarget.value);
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

const BOTON =
  'flex min-h-[50px] flex-col items-center justify-center rounded-[16px] border px-[15px] py-[5px] leading-[1.25] text-texto-suave max-lg:min-w-0 max-lg:flex-1 max-lg:px-[4px] [[data-cocina=si]_&]:min-h-toque';
const PUESTO = 'border-naranja bg-naranja-suave shadow-[inset_0_0_0_1px_var(--color-naranja)]';
const SIN_PONER = 'border-borde-fuerte/60 bg-superficie hover:bg-fondo';

function ElDia({
  nombre,
  resto,
  restoCorto,
}: {
  readonly nombre: ReactNode;
  readonly resto: string;
  readonly restoCorto: string;
}) {
  return (
    <>
      <b className="text-[0.90625rem] font-semibold text-texto">{nombre}</b>
      {/* En un móvil estrecho, «24 dic»: el mes entero no cabe en un tercio. */}
      <span className="whitespace-nowrap max-[379px]:hidden">{resto}</span>
      <span className="whitespace-nowrap min-[380px]:hidden">{restoCorto}</span>
    </>
  );
}
