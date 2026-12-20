import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  claveDeAMedias,
  dejarAMedias,
  leerAMedias,
  olvidarLasComprasAMedias,
  quitarLaDeAMedias,
  type CompraAMedias,
} from './aMedias.ts';
import type { LineaAMano } from './lineaAMano.ts';

const AHORA = Date.parse('2026-12-20T10:00:00Z');
const linea = { productoId: 'leche', nombre: 'Leche', cantidad: 2 } as LineaAMano;
const compra = (proveedorId: string, en = '2026-12-20T09:00:00Z'): CompraAMedias => ({
  proveedorId,
  proveedor: proveedorId,
  papel: 'tique',
  numero: '',
  fecha: null,
  conIva: true,
  lineas: [linea],
  en,
});
const mia = claveDeAMedias('local-1', 'rosa');

beforeEach(() => {
  const guardado = new Map<string, string>();
  vi.useFakeTimers();
  vi.setSystemTime(AHORA);
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (c: string) => guardado.get(c) ?? null,
      setItem: (c: string, v: string) => guardado.set(c, v),
      removeItem: (c: string) => guardado.delete(c),
      key: (i: number) => [...guardado.keys()][i] ?? null,
      get length() {
        return guardado.size;
      },
    },
  });
});

describe('las compras a medias', () => {
  it('una por proveedor, la última primero, y sin líneas se va', () => {
    dejarAMedias(mia, compra('makro', '2026-12-20T08:00:00Z'));
    dejarAMedias(mia, compra('frutas'));
    dejarAMedias(mia, { ...compra('makro', '2026-12-20T09:30:00Z'), numero: '7' });
    expect(leerAMedias(mia).map((c) => `${c.proveedorId}${c.numero}`)).toEqual([
      'makro7',
      'frutas',
    ]);
    dejarAMedias(mia, { ...compra('makro'), lineas: [] });
    quitarLaDeAMedias(mia, 'frutas');
    expect(leerAMedias(mia)).toEqual([]);
  });

  it('ni las de otra persona ni las de otro local', () => {
    dejarAMedias(mia, compra('makro'));
    expect(leerAMedias(claveDeAMedias('local-1', 'marcos'))).toEqual([]);
    expect(leerAMedias(claveDeAMedias('local-2', 'rosa'))).toEqual([]);
  });

  it('a la semana se tira, y lo que no tiene forma de compra no rompe', () => {
    window.localStorage.setItem(
      mia,
      JSON.stringify([
        compra('vieja', '2026-12-10T09:00:00Z'),
        { proveedorId: 3 },
        null,
        compra('buena'),
      ]),
    );
    expect(leerAMedias(mia).map((c) => c.proveedorId)).toEqual(['buena']);
    window.localStorage.setItem(mia, 'esto no es nada');
    expect(leerAMedias(mia)).toEqual([]);
  });

  it('al salir de la app se van todas, y solo ellas', () => {
    dejarAMedias(mia, compra('makro'));
    window.localStorage.setItem('estook.otra', 'sigue');
    olvidarLasComprasAMedias();
    expect(leerAMedias(mia)).toEqual([]);
    expect(window.localStorage.getItem('estook.otra')).toBe('sigue');
  });
});
