import { describe, expect, it } from 'vitest';
import {
  TITULO_DE_LA_DECLARACION,
  elAnexoDeLaDeclaracion,
  lasFilasDeLaDeclaracion,
  type DatosDeLaDeclaracion,
} from './declaracion-responsable.ts';

/**
 * La declaración responsable, como la pide el artículo 15 de la Orden HAC/1177/2024 (0173): el
 * título de la ley, las doce letras en su orden y lo recomendado aparte.
 */

const firmada: DatosDeLaDeclaracion = {
  borrador: false,
  sistema: { nombre: 'Estook', id: 'ES', version: '1.2' },
  descripcion: 'Lo que hace.',
  componentes: [{ nombre: 'Hardware', queHace: 'Ninguno propio.' }],
  verifacti: null,
  soloVerifactu: false,
  firma: 'XAdES',
  productor: { nombre: 'Productor', nif: 'B84935048', direccion: 'Calle 1, 28001 Madrid' },
  cumplimiento: 'Cumple.',
  firmadaEl: '09/12/2026',
  lugar: 'Madrid, España',
  comoCumple: ['Integridad.'],
};

describe('la declaración responsable', () => {
  it('lleva el título de la ley', () => {
    expect(TITULO_DE_LA_DECLARACION).toBe(
      'DECLARACIÓN RESPONSABLE DEL SISTEMA INFORMÁTICO DE FACTURACIÓN',
    );
  });

  it('las doce letras, de la a) a la l), en su orden y cada una con su texto', () => {
    const filas = lasFilasDeLaDeclaracion(firmada);
    expect(filas.map((f) => f.letra).join('')).toBe('abcdefghijkl');
    expect(filas.every((f) => f.que.length > 10)).toBe(true);
    // Los componentes van en la d), antes de decir si es solo VERI*FACTU (la e).
    expect(filas[3]?.valor.tipo).toBe('componentes');
    expect(filas[4]?.valor).toEqual({
      tipo: 'texto',
      texto: 'No. Funciona como «VERI*FACTU» y también sin remisión (NO VERI*FACTU).',
    });
    expect(filas[11]?.valor).toEqual({ tipo: 'texto', texto: '09/12/2026 · Madrid, España' });
  });

  it('sin firmar, lo que falta lo dice, sin inventar fecha ni lugar', () => {
    const filas = lasFilasDeLaDeclaracion({
      ...firmada,
      borrador: true,
      productor: { nombre: null, nif: null, direccion: null },
      firmadaEl: null,
      lugar: null,
    });
    expect(filas[8]?.valor).toEqual({ tipo: 'texto', texto: 'Sin rellenar' });
    expect(filas[11]?.valor).toEqual({ tipo: 'texto', texto: 'Sin rellenar' });
  });

  it('el anexo: contacto, la web, cómo cumple y Verifacti, que tiene la suya', () => {
    const anexo = elAnexoDeLaDeclaracion(firmada);
    expect(anexo.map((a) => a.que)).toEqual([
      'Otras formas de contacto con la persona productora',
      'Dirección de Internet con información sobre el sistema',
      'Cómo cumple el sistema las especificaciones de la orden',
      'Componente de otro productor (art. 15.4 de la orden)',
    ]);
    // Una API de antes no manda cómo cumple: el anexo sale igual, sin esa fila.
    const deAntes = Object.fromEntries(
      Object.entries(firmada).filter(([clave]) => clave !== 'comoCumple'),
    ) as unknown as typeof firmada;
    expect(elAnexoDeLaDeclaracion(deAntes)).toHaveLength(3);
  });
});
