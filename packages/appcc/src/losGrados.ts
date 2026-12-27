/** Lo escrito, a número. Nulo si no hay nada que medir todavía. */
export function losGrados(escrito: string): number | null {
  if (!/\d/.test(escrito)) return null;
  const numero = Number(escrito.replace('–', '-').replace(',', '.'));
  return Number.isFinite(numero) ? numero : null;
}
