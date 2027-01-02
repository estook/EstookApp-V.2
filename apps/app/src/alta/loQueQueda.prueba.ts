import { describe, expect, it } from 'vitest';
import type { CasillasDeGoogle } from './BuscarTuLocal.tsx';
import { loQueQueda, type LoQueRellena } from './loQueQueda.ts';

/** Elegir en Google, y equivocarse (0283). Los datos, de mentira. */
const ESCRITO: LoQueRellena = {
  nombre: 'El Quiosco',
  direccion: '',
  codigoPostal: '',
  poblacion: '',
  provincia: '',
  telefono: '',
};
const EL_EQUIVOCADO: CasillasDeGoogle = {
  nombre: 'El Quiosco del Parque',
  direccion: 'Plaza de ejemplo, 1',
  codigoPostal: '28001',
  poblacion: 'Madrid',
  provincia: 'Madrid',
  telefono: '910 00 00 01',
  horario: null,
  horaDeCorte: '05:00',
};
const EL_SUYO: CasillasDeGoogle = {
  ...EL_EQUIVOCADO,
  nombre: 'El Quiosco',
  direccion: 'Paseo de ejemplo, 8',
  codigoPostal: null,
  telefono: null,
};

describe('elegir el local en Google', () => {
  it('quien se equivoca y luego elige el suyo no se queda con nada del otro', () => {
    expect(loQueQueda(ESCRITO, EL_SUYO)).toEqual({
      nombre: 'El Quiosco',
      direccion: 'Paseo de ejemplo, 8',
      codigoPostal: '',
      poblacion: 'Madrid',
      provincia: 'Madrid',
      telefono: '',
    });
  });

  it('una calle nueva no se queda con el código postal de antes', () => {
    const conLoSuyo = { ...ESCRITO, direccion: 'Calle vieja, 3', codigoPostal: '26001' };
    expect(loQueQueda(conLoSuyo, EL_SUYO).codigoPostal).toBe('');
  });

  it('lo que Google no sabe se queda como lo escribió', () => {
    const conLoSuyo = { ...ESCRITO, direccion: 'Calle mía, 3', telefono: '941 00 00 00' };
    const sinNada = { ...EL_SUYO, direccion: null, poblacion: null, provincia: null };
    expect(loQueQueda(conLoSuyo, sinNada)).toMatchObject({
      direccion: 'Calle mía, 3',
      telefono: '941 00 00 00',
    });
  });

  it('el teléfono entra sin lo que no cabe en un teléfono', () => {
    expect(loQueQueda(ESCRITO, { ...EL_SUYO, telefono: 'Tel. 910 00 00 01' }).telefono).toBe(
      '910 00 00 01',
    );
  });
});
