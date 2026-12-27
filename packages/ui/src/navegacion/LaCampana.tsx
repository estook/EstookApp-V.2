import { IconoAvisos, IconoChat } from '@estook/iconos';
import { numeroDeLaCampana } from '@estook/dominio';

/**
 * La campana de las dos barras de arriba (entrega R · decisión 0052): el icono y,
 * encima, **cuántos avisos hay sin leer**, hasta «9+», como en cualquier app de
 * ahora. Antes era un punto, que decía «algo hay» pero no cuánto.
 *
 * El número va en el rojo de lo que pide atención, con el color de la superficie
 * encima: en claro, blanco sobre rojo oscuro; en oscuro, oscuro sobre rojo claro.
 */
export function LaCampana({ sinLeer }: { readonly sinLeer: number }) {
  const numero = numeroDeLaCampana(sinLeer);
  return (
    <span className="relative">
      <IconoAvisos size={20} />
      {numero !== null && (
        <span
          aria-hidden
          className="absolute -right-[9px] -top-[7px] h-[18px] min-w-[18px] rounded-redondo bg-mal px-[4px] text-center text-[11px] font-bold leading-[18px] text-superficie"
        >
          {numero}
        </span>
      )}
    </span>
  );
}

/**
 * **Los avisos que esperan en los otros locales** (0199): un punto pequeño junto al nombre del local, y
 * cuántos, en cada nombre al abrir la lista. La campana ya solo cuenta los de este.
 */
export function EnLosOtros({ cuantos }: { readonly cuantos: number }) {
  if (cuantos <= 0) return null;
  return (
    <span
      role="img"
      aria-label={`${avisosDeUnLocal(cuantos)} en tus otros locales`}
      className="size-[9px] shrink-0 rounded-redondo bg-mal"
    />
  );
}

export function avisosDeUnLocal(cuantos: number): string {
  return cuantos === 1 ? '1 aviso' : `${String(cuantos)} avisos`;
}

/** Lo que se lee en el botón de volver al Centro de control (0230), igual en el menú y en la barra. */
export function comoSeVuelve(nombre: string, enLosOtros: number): string {
  return enLosOtros === 0
    ? `Volver a ${nombre}`
    : `Volver a ${nombre}. ${avisosDeUnLocal(enLosOtros)} en tus otros restaurantes`;
}

export function losDeLosOtros(
  locales: readonly { readonly id: string; readonly sinLeer?: number }[],
  este: string,
): number {
  return locales.reduce((n, l) => (l.id === este ? n : n + (l.sinLeer ?? 0)), 0);
}

/**
 * El botón del chat de las dos barras de arriba (C1 · 0073): el bocadillo y, encima,
 * **cuántos mensajes hay sin leer**, como la campana y con el mismo dibujo.
 */
export function ElBocadillo({ sinLeer }: { readonly sinLeer: number }) {
  const numero = numeroDeLaCampana(sinLeer);
  return (
    <span className="relative">
      <IconoChat size={20} />
      {numero !== null && (
        <span
          aria-hidden
          className="absolute -right-[9px] -top-[7px] h-[18px] min-w-[18px] rounded-redondo bg-mal px-[4px] text-center text-[11px] font-bold leading-[18px] text-superficie"
        >
          {numero}
        </span>
      )}
    </span>
  );
}
