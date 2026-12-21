import { describe, expect, it } from 'vitest';
import {
  nifDelPapel,
  nombreComparable,
  nombreParaLaFicha,
  proveedorDelPapel,
  queProveedorEs,
  type ProveedorConocido,
} from './proveedor-del-papel.ts';

const MIOS: readonly ProveedorConocido[] = [
  { id: 'pn', nombre: 'Pescados Norte', nif: 'B00000018' },
  { id: 'fv', nombre: 'Frutas Vega', nif: null },
  { id: 'mc', nombre: 'Mercacentro', nif: null },
  { id: 'ca', nombre: 'Carnes Aranda', nif: 'B00000026' },
];

const papel = (nombre: string, nif = '') =>
  proveedorDelPapel({ nombre, nif, telefono: '', correo: '' });

describe('De quién es el papel (0199, apartado 21)', () => {
  it('el mismo NIF es seguro, aunque el nombre del papel sea otro', () => {
    expect(queProveedorEs(papel('PESCADERIAS DEL NORTE SL', 'B-00.000.018'), MIOS)).toEqual({
      como: 'seguro',
      id: 'pn',
    });
  });

  it('el mismo nombre, sin la forma de sociedad ni tildes, es seguro', () => {
    expect(queProveedorEs(papel('FRUTAS VEGA, S.L.'), MIOS)).toEqual({ como: 'seguro', id: 'fv' });
  });

  it('el mismo nombre con otro NIF se pregunta: pueden ser dos empresas', () => {
    expect(queProveedorEs(papel('Carnes Aranda S.A.', 'B00000034'), MIOS)).toEqual({
      como: 'quiza',
      id: 'ca',
      porque: 'nif_distinto',
    });
  });

  it('uno dentro del otro se pregunta, no se da por hecho', () => {
    expect(queProveedorEs(papel('MERCACENTRO DISTRIBUCION ALIMENTARIA'), MIOS)).toEqual({
      como: 'quiza',
      id: 'mc',
      porque: 'parecido',
    });
  });

  it('uno que no se parece a ninguno es nuevo', () => {
    expect(queProveedorEs(papel('Mariscos Ría, S.L.'), MIOS)).toEqual({ como: 'nuevo' });
  });

  it('sin nombre ni NIF no se adivina: se elige de la lista', () => {
    expect(queProveedorEs(papel('  '), MIOS)).toEqual({ como: 'no_se_lee' });
  });

  it('dos fichas con el mismo NIF no se eligen solas', () => {
    const dos = [...MIOS, { id: 'pn2', nombre: 'Pescados Norte Bilbao', nif: 'B00000018' }];
    expect(queProveedorEs(papel('Pescados Norte', 'B00000018'), dos).como).toBe('quiza');
  });
});

describe('Lo que se copia del proveedor, limpio', () => {
  it('el NIF, sin puntos, guiones ni el ES delante; lo que no tiene forma, fuera', () => {
    expect(nifDelPapel('es b-00.000.018')).toBe('B00000018');
    expect(nifDelPapel('NIF: B00000018')).toBe('B00000018');
    expect(nifDelPapel('Tel 600')).toBeNull();
    // Una cifra mal leída rompe el control: ese NIF ni se rellena ni reconoce a nadie.
    expect(nifDelPapel('B00000016')).toBeNull();
    expect(nifDelPapel('B0000018')).toBeNull();
  });

  it('el teléfono y el correo, solo si lo parecen', () => {
    const p = proveedorDelPapel({
      nombre: 'X',
      nif: '',
      telefono: '555 01 23 45',
      correo: 'Pedidos@Proveedor.example',
    });
    expect(p.telefono).toBe('555012345');
    expect(p.correo).toBe('pedidos@proveedor.example');
    expect(proveedorDelPapel({ nombre: 'X', nif: '', telefono: '12', correo: 'no' })).toMatchObject(
      { telefono: null, correo: null },
    );
  });

  it('la forma de sociedad no cuenta al comparar', () => {
    expect(nombreComparable('Pescados Norte, S. L.')).toBe('pescados norte');
    expect(nombreComparable('PESCADOS NORTE SLU')).toBe('pescados norte');
  });

  it('el nombre para la ficha, sin gritar', () => {
    expect(nombreParaLaFicha('PESCADOS DEL NORTE, S.L.')).toBe('Pescados del Norte, S.L.');
    expect(nombreParaLaFicha('Mariscos Ría')).toBe('Mariscos Ría');
  });
});
