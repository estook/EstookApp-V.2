/**
 * **Los billetes que cubren un importe** (Anexo 10.5): el justo y los siguientes redondos, para
 * cobrar en efectivo sin teclear. 48,50 € → 50, 60 y 100.
 */
export function losBilletesQueLoCubren(importe: number): number[] {
  const redondos = [500, 1000, 2000, 5000, 10000, 20000, 50000];
  const candidatos = new Set<number>();
  for (const paso of [500, 1000, 2000]) {
    const arriba = Math.ceil(importe / paso) * paso;
    if (arriba > importe) candidatos.add(arriba);
  }
  for (const r of redondos) if (r > importe) candidatos.add(r);
  return [...candidatos].sort((a, b) => a - b).slice(0, 3);
}
