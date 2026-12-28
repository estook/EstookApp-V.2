import { describe, expect, it } from 'vitest';
import type { ElDinero, ElResumen } from './contratoDelDinero.ts';
import { queCuenta } from './delDinero.ts';

/** Lo que dice «Te queda» debajo de su cifra (0242): qué cuenta y qué le falta, y nada que no sea verdad. */
const DE_HOY = { vendido: 0, genero: 0, merma: 0, personal: 0, plataformas: 0, fijos: null };
const unResumen = (ahora: Partial<ElDinero>, puestos = false) =>
  ({
    ahora: { ...DE_HOY, ...ahora },
    sinEscandallo: 0,
    fijos: { puestos, puedePonerlos: true },
  }) as unknown as ElResumen;

describe('lo que cuenta y lo que le falta', () => {
  it('a primera hora, sin ventas, no dice que los platos no tienen escandallo', () => {
    const { cuenta, falta } = queCuenta(unResumen({}));
    expect(cuenta).toContain('el género');
    expect(falta).toBe('No cuenta los gastos fijos: no los has puesto.');
  });

  it('con ventas y sin género ni sueldos, dice qué falta y por qué', () => {
    const { cuenta, falta } = queCuenta(unResumen({ vendido: 100_000 }, true));
    expect(cuenta).not.toContain('el género');
    expect(falta).toContain('tus platos no tienen escandallo');
    expect(falta).toContain('no hay horas fichadas con su sueldo');
  });
});
