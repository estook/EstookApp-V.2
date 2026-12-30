import { describe, expect, it } from 'vitest';
import {
  BLOQUEO_DE_FABRICA,
  dondeCae,
  elCodigoDeLaDireccion,
  esPinFacil,
  hablaConLaCaja,
  inicialesDe,
  leerElTokenDelAparato,
  minutosDelBloqueo,
  nombrePropuesto,
  puedeSerDeAlguien,
  tokenDelAparato,
} from './aparatos.ts';

/** T1 · La puerta de Estook TPV (0107; Anexo 11.3 y 11.4). */
describe('los aparatos de Estook TPV', () => {
  it('el PIN que se adivina: todas iguales o una escalera, hacia arriba o hacia abajo', () => {
    for (const facil of [
      '111111',
      '000000',
      '123456',
      '654321',
      '890123',
      '210987',
      '1234',
      '4321',
    ]) {
      expect(esPinFacil(facil), facil).toBe(true);
    }
    for (const bueno of ['482913', '112233', '135791', '121212', '000001', '987650']) {
      expect(esPinFacil(bueno), bueno).toBe(false);
    }
  });

  it('el token de Estook TPV lleva el turno y la llave, y se lee igual', () => {
    const turno = 'a'.repeat(43);
    const llave = 'B_-'.repeat(15);
    expect(leerElTokenDelAparato(tokenDelAparato(turno, llave))).toEqual({ turno, llave });
    // Un token de sesión de Estook no es de un aparato.
    expect(leerElTokenDelAparato('x'.repeat(43))).toBeNull();
    expect(leerElTokenDelAparato(`tpv.${turno}`)).toBeNull();
  });

  it('el nombre se propone solo, y no repite', () => {
    expect(nombrePropuesto('caja', [])).toBe('Caja 1');
    expect(nombrePropuesto('caja', ['Caja 1'])).toBe('Caja 2');
    expect(nombrePropuesto('comandero', ['Caja 1'])).toBe('Comandero 1');
    expect(nombrePropuesto('comandero', [], 'Sara')).toBe('Móvil de Sara');
    expect(nombrePropuesto('comandero', ['móvil de sara'], 'Sara')).toBe('Móvil de Sara 2');
    expect(nombrePropuesto('fichar', [])).toBe('Fichar');
    expect(nombrePropuesto('reparto', [])).toBe('Reparto');
    expect(nombrePropuesto('reparto', ['Móvil de Leire'], 'Leire')).toBe('Móvil de Leire 2');
    expect(nombrePropuesto('cocina', ['Pantalla de cocina'])).toBe('Pantalla de cocina 2');
  });

  it('el bloqueo: 2 minutos la caja y la tablet, 10 el móvil, nunca la cocina', () => {
    expect(minutosDelBloqueo('caja', false, BLOQUEO_DE_FABRICA)).toBe(2);
    expect(minutosDelBloqueo('comandero', false, BLOQUEO_DE_FABRICA)).toBe(2);
    expect(minutosDelBloqueo('comandero', true, BLOQUEO_DE_FABRICA)).toBe(10);
    expect(minutosDelBloqueo('cocina', false, BLOQUEO_DE_FABRICA)).toBeNull();
    expect(minutosDelBloqueo('barra', false, BLOQUEO_DE_FABRICA)).toBeNull();
    // En la calle no se pide el PIN (0255).
    expect(minutosDelBloqueo('reparto', true, BLOQUEO_DE_FABRICA)).toBeNull();
  });

  it('el de reparto es de alguien, y no habla con la caja (0256)', () => {
    expect(
      ['caja', 'comandero', 'cocina', 'reparto'].map((f) => puedeSerDeAlguien(f as never)),
    ).toEqual([false, true, false, true]);
    expect(
      ['caja', 'comandero', 'barra', 'reparto', 'fichar', 'appcc'].map((f) =>
        hablaConLaCaja(f as never),
      ),
    ).toEqual([true, true, true, false, false, false]);
  });

  it('todos caen en la sala, también el primero del día y sin mesas (la entrada nueva)', () => {
    expect(dondeCae('caja', true, true)).toBe('mesas');
    expect(dondeCae('caja', false, true)).toBe('mesas');
    expect(dondeCae('caja', true, false)).toBe('mesas');
    expect(dondeCae('comandero', true, true)).toBe('mesas');
    expect(dondeCae('comandero', true, false)).toBe('mesas');
  });

  it('el código del QR va detrás del #, y solo en la dirección de vincular', () => {
    expect(elCodigoDeLaDireccion({ pathname: '/tpv/vincular/', hash: '#482913' })).toBe('482913');
    expect(elCodigoDeLaDireccion({ pathname: '/tpv/vincular', hash: '#482913' })).toBe('482913');
    expect(elCodigoDeLaDireccion({ pathname: '/tpv/', hash: '#482913' })).toBeNull();
    expect(elCodigoDeLaDireccion({ pathname: '/tpv/vincular/', hash: '#4829' })).toBeNull();
  });

  it('las iniciales de cada uno', () => {
    expect(inicialesDe('Sara')).toBe('SA');
    expect(inicialesDe('Jon Mikel')).toBe('JM');
    expect(inicialesDe('  ')).toBe('?');
  });
});
