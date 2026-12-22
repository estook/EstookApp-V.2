import type { CSSProperties, ReactNode } from 'react';
import { fondoDegradado, type NombreDeDegradado } from '@estook/ui';
import { IconoFlechaDerecha } from '@estook/iconos';

/** Una opción entera de su color, para elegir sin leer: «Sí, registrar la compra» (0199, 27). */
export function OpcionDeColor({
  degradado,
  icono,
  titulo,
  debajo,
  alPulsar,
}: {
  readonly degradado: NombreDeDegradado;
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly debajo: string;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      className="flex w-full items-center gap-[13px] rounded-[18px] py-[13px] pl-e3 pr-e4 text-left text-white [box-shadow:var(--sombra-tarjeta)] hover:brightness-105 [[data-cocina=si]_&]:bg-[color-mix(in_srgb,var(--su-color)_62%,black)]! [[data-cocina=si]_&]:bg-none!"
      // En el modo cocina, liso y más oscuro: el blanco encima tiene que leerse con guantes y prisa.
      style={
        {
          ...fondoDegradado(degradado),
          '--su-color': fondoDegradado(degradado).backgroundColor,
        } as CSSProperties
      }
    >
      <span
        aria-hidden
        className="grid size-[42px] shrink-0 place-items-center rounded-[13px] bg-white/20"
      >
        {icono}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[0.96875rem] font-bold leading-snug">{titulo}</b>
        <small className="block text-secundario leading-snug">{debajo}</small>
      </span>
      <IconoFlechaDerecha size={20} aria-hidden className="shrink-0" />
    </button>
  );
}
