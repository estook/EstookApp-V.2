import { describe, expect, it } from 'vitest';
import { laOfertaEnPalabras, loMismoEnTodos, porQueNoValeLaOferta } from '@estook/dominio';
import {
  EN_BLANCO,
  conOtroPorcentaje,
  distintoEnCadaPlan,
  laOfertaDelBorrador,
  sinEseEscalon,
  unEscalonMas,
} from './borrador.ts';

/** Lo que se escribe al hacer un código, y lo que se guarda (0247). */
describe('el código que se está escribiendo', () => {
  it('cada tipo guarda lo suyo y nada de los demás', () => {
    expect(laOfertaDelBorrador(EN_BLANCO)).toEqual({ tipo: 'sin', escalones: [], dias: null });
    const dias = laOfertaDelBorrador({ ...EN_BLANCO, tipo: 'dias', dias: 30 });
    expect(dias).toEqual({ tipo: 'dias', escalones: [], dias: 30 });
    const fijo = laOfertaDelBorrador({ ...EN_BLANCO, tipo: 'fijo', meses: 5 });
    expect(laOfertaEnPalabras(fijo)).toBe('20 % menos los 5 primeros meses');
    for (const o of [dias, fijo]) expect(porQueNoValeLaOferta(o)).toBeNull();
  });

  it('el escalonado se queda en lo último, y si es cero acaba en el precio normal', () => {
    const b = { ...EN_BLANCO, tipo: 'escalonado' as const };
    expect(laOfertaDelBorrador(b).escalones.at(-1)).toEqual({
      meses: null,
      menos: loMismoEnTodos(5),
    });
    const sinCola = laOfertaDelBorrador({ ...b, resto: loMismoEnTodos(0) });
    expect(sinCola.escalones.map((e) => e.meses)).toEqual([12, 12, 12]);
    expect(porQueNoValeLaOferta(sinCola)).toBeNull();
  });

  it('añadir un escalón sigue bajando, y quitarlo lo deja como estaba', () => {
    const b = unEscalonMas(EN_BLANCO);
    expect(b.escalones.map((e) => e.menos.pro)).toEqual([20, 15, 10, 5]);
    expect(b.resto.pro).toBe(0);
    expect(sinEseEscalon(b, 3).escalones).toEqual(EN_BLANCO.escalones);
  });

  it('al volver a lo mismo en todos los planes, manda lo de Pro', () => {
    const suelto = {
      ...distintoEnCadaPlan(EN_BLANCO, true),
      menos: conOtroPorcentaje(loMismoEnTodos(20), 'pro', 30),
    };
    expect(suelto.menos).toEqual({ gestion: 20, esencial: 20, pro: 30, pay: 20 });
    expect(distintoEnCadaPlan(suelto, false).menos).toEqual(loMismoEnTodos(30));
  });
});
