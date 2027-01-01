/** Cómo lo oye quien no ve el número. */
export function loQueQuedaPorHacer(cuantos: number): { 'aria-description'?: string } {
  if (cuantos === 0) return {};
  return {
    'aria-description': cuantos === 1 ? 'Queda un paso' : `Quedan ${String(cuantos)} pasos`,
  };
}
