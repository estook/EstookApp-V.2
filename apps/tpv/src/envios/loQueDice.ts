import { elPase } from '../logica/laCuenta.ts';
import { segunLoQueFalla } from '../sinInternet/laConexion.ts';
import type { ComoAcabo } from './elMensajero.ts';
import type { Envio } from './losEnvios.ts';

/** Lo que contesta Estook al mandar. */
export interface LoMandado {
  readonly aCocina: number;
  readonly aLaBarra: number;
  /** Lo de «Nadie»; una API de antes de T3 no lo dice. */
  readonly talCual?: number;
  readonly salen: readonly number[];
  readonly esperan: readonly number[];
}

/** «A cocina 4, a la barra 2 y 1 tal cual · sale P1 · P2 espera». */
function loQueSeMando(m: LoMandado): string {
  const adonde = [
    m.aCocina > 0 ? `a cocina ${m.aCocina}` : null,
    m.aLaBarra > 0 ? `a la barra ${m.aLaBarra}` : null,
    (m.talCual ?? 0) > 0 ? `${String(m.talCual)} tal cual` : null,
  ]
    .filter((x) => x !== null)
    .join(', ')
    .replace(/, ([^,]*)$/, ' y $1');
  const pases = [
    m.salen.length > 0 ? `sale ${m.salen.map(elPase).join(' y ')}` : null,
    m.esperan.length > 0
      ? `${m.esperan.map(elPase).join(' y ')} espera${m.esperan.length > 1 ? 'n' : ''}`
      : null,
  ]
    .filter((x) => x !== null)
    .join(', ');
  return `Mandado: ${adonde || 'nada nuevo'}${pases === '' ? '' : ` · ${pases}`}`;
}

/** Mientras va de camino (0215): nunca que la cocina lo tiene. */
export function loQueDiceAlEnviar(envios: readonly Pick<Envio, 'que' | 'pase'>[]): string {
  const pases = envios.flatMap((e) => (e.que === 'marchar' ? [elPase(e.pase ?? 1)] : []));
  return envios.some((e) => e.que === 'mandar')
    ? 'Enviando a la cocina…'
    : `Enviando: marchar ${pases.join(' y ')}…`;
}

export function loQueDiceAlMandar(como: ComoAcabo): string | null {
  switch (como.como) {
    case 'llego':
      return loQueSeMando(como.datos as LoMandado);
    case 'guardado':
      return como.porLaCaja
        ? segunLoQueFalla('Sin internet: la cocina ya lo tiene, por la caja')
        : segunLoQueFalla('Guardado en este aparato: la cocina lo recibe al volver internet');
    case 'no_llego':
      return null;
  }
}

export function loQueDiceAlMarchar(pase: number, como: ComoAcabo): string | null {
  switch (como.como) {
    case 'llego':
      return `Marchado ${elPase(pase)}: la cocina ya lo tiene`;
    case 'guardado':
      return como.porLaCaja
        ? segunLoQueFalla(
            `Sin internet: marchado ${elPase(pase)}, la cocina ya lo tiene por la caja`,
          )
        : segunLoQueFalla(`Guardado: ${elPase(pase)} se marcha al volver internet`);
    case 'no_llego':
      return null;
  }
}
