import { describe, expect, it } from 'vitest';
import type { Respuesta } from '@estook/cliente-api';
import { comoFue, elEnvio, elSiguiente } from './elMensajero.ts';
import type { PorMandar } from './loMio.ts';

const fallo = (codigo: string, quePasa = 'Algo pasa.'): Respuesta<unknown> => ({
  ok: false,
  error: { codigo, quePasa, queSePuedeHacer: '', boton: null },
  correlacionId: '',
});
const uno: PorMandar = {
  id: 'clave',
  cuentaId: 'cuenta',
  que: { tipo: 'entregado', forma: 'tarjeta', cobroId: 'cobro' },
  importe: 2100,
  numero: 14,
  nombre: 'Ane',
  hechoEn: 1000,
  saleEn: 7000,
};

describe('lo que marca quien reparte sale solo (0255)', () => {
  it('espera a que se pase «Deshacer», y va de uno en uno', () => {
    expect(elSiguiente([uno], 6999)).toBeNull();
    expect(elSiguiente([uno, { ...uno, id: 'otra' }], 7000)?.id).toBe('clave');
    expect(elSiguiente([], 7000)).toBeNull();
  });

  it('sin cobertura se espera sin decir nada; con la caja cerrada, se dice y se espera', () => {
    expect(comoFue(fallo('sin_conexion'))).toEqual({ es: 'espera', porque: null });
    expect(comoFue(fallo('faltan_datos', 'La caja está cerrada.'))).toEqual({
      es: 'espera',
      porque: 'La caja está cerrada.',
    });
  });

  it('lo que ya lleva otro se quita, y se dice', () => {
    expect(comoFue(fallo('sin_permiso', 'Este pedido no lo llevas tú.'))).toEqual({
      es: 'no_es_suyo',
      porque: 'Este pedido no lo llevas tú.',
    });
  });

  it('manda el cobro con su propio identificador: dos veces no cobra dos veces', () => {
    expect(elEnvio(uno)).toEqual({
      nombre: 'entregar_en_la_puerta',
      entrada: { cuenta_id: 'cuenta', cobro_id: 'cobro', forma: 'tarjeta' },
    });
    expect(elEnvio({ ...uno, que: { tipo: 'de_vuelta', motivo: 'no_contesta' } })).toEqual({
      nombre: 'no_se_entrego',
      entrada: { cuenta_id: 'cuenta', motivo: 'no_contesta' },
    });
  });
});
