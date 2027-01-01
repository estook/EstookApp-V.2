/**
 * **«Ahora no»** (0272): lo de la Puesta en marcha que se puede dejar para otro día, y deja de contar en el
 * número de Ajustes. Solo lo que no hace falta para trabajar: un bar sin logo no ve un aviso para siempre, pero
 * sin la empresa puesta la caja no puede hacer un ticket, y eso no se aparta.
 *
 * Son los identificadores de esos ajustes, los mismos de la dirección (`/ajustes/local#google`) y los de la
 * restricción de `estook.local.ajustes_para_otro_dia` (0217).
 */
export const AJUSTES_PARA_OTRO_DIA = ['google', 'tu-marca', 'carta-online'] as const;

export type AjusteParaOtroDia = (typeof AJUSTES_PARA_OTRO_DIA)[number];

export function sePuedeDejar(ajuste: string): ajuste is AjusteParaOtroDia {
  return (AJUSTES_PARA_OTRO_DIA as readonly string[]).includes(ajuste);
}
