import { describe, expect, it } from 'vitest';
import { esPequenaParaUber, loQueDiceElPlato, type PlatoEnUber } from './laCartaEnUber.ts';

const CROQUETAS: PlatoEnUber = {
  id: 'croquetas',
  nombre: 'Croquetas de jamón ibérico',
  version: 1,
  seccionId: null,
  precioSala: 999,
  precioAMano: null,
  precio: 999,
  aMano: false,
  teQueda: 689,
  iva: 10,
  categoria: 'comida',
  va: true,
  como: 'subido',
  miniatura: null,
  conFoto: true,
  foto: 'https://ejemplo.test/croquetas.webp',
  alergenos: [],
  opciones: 0,
  alcohol: false,
  agotado: null,
};

/** Las croquetas de IKATZ (17-dic): con foto en Estook y sin foto en Uber, porque medía 480 × 269. */
describe('la foto que Uber no enseña', () => {
  it('pequeña si un lado no llega a 320 px', () => {
    expect(esPequenaParaUber(480, 269)).toBe(true);
    expect(esPequenaParaUber(480, 640)).toBe(false);
    expect(esPequenaParaUber(320, 320)).toBe(false);
    expect(esPequenaParaUber(0, 0)).toBe(false);
  });

  it('la lista lo dice en el plato, en vez de «Con foto»', () => {
    expect(loQueDiceElPlato(CROQUETAS).texto).toBe('Con foto');
    expect(loQueDiceElPlato(CROQUETAS, true)).toEqual({
      texto: 'Foto pequeña: Uber la pide de 320 px y no la enseña',
      tono: 'atencion',
    });
  });
});
