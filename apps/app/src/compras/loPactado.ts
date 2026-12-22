import type { UnoPactado } from './contrato.ts';

/** Cómo va lo pactado, dicho en su pastilla: en la lista de Precios y en la página del producto. */
export function comoVaLoPactadoDicho(p: UnoPactado): {
  readonly texto: string;
  readonly tono: 'bien' | 'mal' | 'neutro';
} {
  if (p.comoVa === 'por_encima') {
    return { texto: `Te cobra ${p.cobradoPorUnidad ?? 'más'}`, tono: 'mal' };
  }
  if (p.comoVa === 'lo_respeta') return { texto: 'Lo respeta', tono: 'bien' };
  return { texto: p.comoVa === 'acabado' ? 'Ya se acabó' : 'Sin compras', tono: 'neutro' };
}
