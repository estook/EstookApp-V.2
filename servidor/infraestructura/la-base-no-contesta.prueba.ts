import { describe, expect, it } from 'vitest';
import { laBaseNoContesta } from './la-base-no-contesta.ts';

const con = (code: string) => Object.assign(new Error('x'), { code });

describe('cuándo la base no contesta (0219)', () => {
  it.each([
    'CONNECT_TIMEOUT',
    'CONNECTION_CLOSED',
    'ECONNREFUSED',
    '08006',
    '53300',
    '53100',
    '57P01',
    '57P03',
    '25006',
  ])('%s: está caída, y se pasa sola', (codigo) => {
    expect(laBaseNoContesta(con(codigo))).toBe(true);
  });

  it.each(['23505', '42703', '42P01', '40001', '57014', 'P0001'])(
    '%s: ha contestado, y es un fallo nuestro',
    (codigo) => {
      expect(laBaseNoContesta(con(codigo))).toBe(false);
    },
  );

  it('lo que no trae código, tampoco', () => {
    expect(laBaseNoContesta(new Error('algo'))).toBe(false);
    expect(laBaseNoContesta(null)).toBe(false);
    expect(laBaseNoContesta('CONNECT_TIMEOUT')).toBe(false);
  });
});
