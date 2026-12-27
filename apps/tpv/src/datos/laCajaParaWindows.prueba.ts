import { expect, it } from 'vitest';
import { esDeLaVersion } from './laCajaParaWindows.ts';

/** Una caja de antes no sabe hablar con las impresoras de pegatinas (0238). */
it('las versiones se comparan por números, no por letras', () => {
  expect(['1.18.0', '1.18.3', '1.20.0', '2.0.0'].every((v) => esDeLaVersion(v, '1.18.0'))).toBe(
    true,
  );
  expect(['1.17.9', '1.9.0', '1.0.0', ''].some((v) => esDeLaVersion(v, '1.18.0'))).toBe(false);
});
