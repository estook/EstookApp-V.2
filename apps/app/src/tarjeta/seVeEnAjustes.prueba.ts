import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MiCobroConTarjeta } from './contrato.ts';
import { recordarSiSeVe, seVeEnAjustes } from './seVeEnAjustes.ts';

/** «Cobro con tarjeta» sale en Ajustes desde el primer momento (0199, parte 2, punto 7). */
const SI = { abierto: true, sePuedeEmpezar: true, estado: 'sin_empezar' } as MiCobroConTarjeta;
const NO = { abierto: false, sePuedeEmpezar: false, estado: 'sin_empezar' } as MiCobroConTarjeta;

const guardado = new Map<string, string>();

beforeEach(() => {
  guardado.clear();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (clave: string) => guardado.get(clave) ?? null,
      setItem: (clave: string, valor: string) => guardado.set(clave, valor),
      removeItem: (clave: string) => guardado.delete(clave),
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('si «Cobro con tarjeta» sale en Ajustes', () => {
  it('la primera vez espera a la API; después sale ya, con lo último que contestó', () => {
    expect(seVeEnAjustes('bar', undefined)).toBe(false);
    recordarSiSeVe('bar', true);
    expect(seVeEnAjustes('bar', undefined)).toBe(true);
  });

  it('manda lo que conteste ahora, y deja de salir si ya no se le ofrece', () => {
    recordarSiSeVe('bar', true);
    expect(seVeEnAjustes('bar', NO)).toBe(false);
    recordarSiSeVe('bar', false);
    expect(seVeEnAjustes('bar', undefined)).toBe(false);
    expect(seVeEnAjustes('bar', SI)).toBe(true);
  });

  it('cada local, lo suyo; y sin local, nada', () => {
    recordarSiSeVe('bar', true);
    expect(seVeEnAjustes('otro', undefined)).toBe(false);
    expect(seVeEnAjustes(null, undefined)).toBe(false);
  });

  it('si el navegador no deja guardar, espera a la API y no se rompe', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('bloqueado');
      },
    });
    expect(() => {
      recordarSiSeVe('bar', true);
    }).not.toThrow();
    expect(seVeEnAjustes('bar', undefined)).toBe(false);
  });
});
