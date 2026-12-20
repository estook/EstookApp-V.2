import { describe, expect, it } from 'vitest';
import { conLaLeida, lasQueNoSalen, tocada, type LineaAlRecibir } from './albaranDeFogon.ts';
import {
  comoPorRevisar,
  esEse,
  esOtro,
  laPregunta,
  llegan,
  mirada,
  traeCada,
  yaClara,
} from './porRevisar.ts';
import type { LineaLeidaDelAlbaran, ProductoLeido } from '../fogon/contrato.ts';

/**
 * Lo que lee Fogón en la foto del albarán, puesto en las líneas de la puerta (0098). Lo
 * que importa: no apuntar de menos sin decirlo, y no enseñar precios a quien no los edita.
 */

function linea(
  clave: string,
  productoId: string,
  que: Partial<LineaAlRecibir> = {},
): LineaAlRecibir {
  return {
    clave,
    lineaDePedidoId: clave,
    productoId,
    producto: productoId,
    formato: 'Caja',
    factor: 6,
    unidadDeUso: 'ud',
    pesoVariable: false,
    pedida: 2,
    formatos: 2,
    kilos: '',
    precio: 1000,
    importe: null,
    rechazada: false,
    lote: '',
    caducaEl: '',
    nota: '',
    conDetalle: false,
    ...que,
  };
}

function producto(id: string, que: Partial<ProductoLeido> = {}): ProductoLeido {
  return {
    id,
    nombre: id,
    formato: 'Caja',
    factor: 6,
    unidadDeUso: 'ud',
    pesoVariable: false,
    ...que,
  };
}

function leida(que: Partial<LineaLeidaDelAlbaran>): LineaLeidaDelAlbaran {
  return {
    texto: 'algo',
    producto: null,
    formatos: null,
    cantidad: null,
    lote: null,
    caducaEl: null,
    ...que,
  };
}

const NADIE: ReadonlySet<string> = new Set();
const poner = (
  antes: readonly LineaAlRecibir[],
  l: LineaLeidaDelAlbaran,
  editaPrecios = true,
  puestas = NADIE,
) => {
  const sale = conLaLeida(antes, puestas, l, 'fogon-0', editaPrecios);
  if (sale === null) throw new Error('No ha entrado');
  return sale;
};

describe('lo leído del albarán, en las líneas de la puerta', () => {
  const pedido = [linea('a', 'Leche'), linea('b', 'Huevos')];

  it('rellena lo del pedido con lo que dice el papel, y lo marca', () => {
    const { lineas, puesta } = poner(
      pedido,
      leida({
        producto: producto('Leche'),
        formatos: 3,
        importeCentimos: 3750,
        lote: 'L-1',
        caducaEl: '2026-11-02',
      }),
    );
    expect(lineas[0]).toMatchObject({
      formatos: 3,
      precio: 1250,
      importe: 3750,
      lote: 'L-1',
      caducaEl: '2026-11-02',
      conDetalle: true,
    });
    expect(puesta).toBe('a');
  });

  it('lo del pedido que no sale se marca, menos lo que aún se está preguntando', () => {
    expect([...lasQueNoSalen(pedido, new Set(['a']), [])]).toEqual(['b']);
    const duda = comoPorRevisar(
      leida({ quiza: producto('Huevos'), dudas: ['unidad'] }),
      'fogon-1',
      true,
    );
    expect([...lasQueNoSalen(pedido, new Set(['a']), [duda])]).toEqual([]);
    // Sin nada casado, no se marca nada como «no sale»: la foto no era de esto.
    expect([...lasQueNoSalen(pedido, NADIE, [])]).toEqual([]);
  });

  it('lo que no estaba en el pedido, y lo que sale dos veces, como línea nueva', () => {
    const harina = leida({ producto: producto('Harina'), formatos: 1 });
    expect(poner(pedido, harina).lineas[2]).toMatchObject({ productoId: 'Harina', pedida: null });
    const otraLeche = leida({ producto: producto('Leche'), formatos: 1 });
    expect(poner(pedido, otraLeche, true, new Set(['a'])).lineas).toHaveLength(3);
  });

  it('sin saber cuántos, no entra: nunca se pone un 1', () => {
    expect(
      conLaLeida(pedido, NADIE, leida({ producto: producto('Harina') }), 'x', true),
    ).toBeNull();
    const duda = comoPorRevisar(leida({ producto: producto('Harina') }), 'x', true);
    expect(laPregunta(duda)).toBe('cuanto_llega');
  });

  it('lo que viene sin cargo no se queda con el precio del pedido', () => {
    const p = comoPorRevisar(
      leida({ quiza: producto('Leche'), formatos: 1, cantidad: 1, dudas: ['sin_cargo'] }),
      'x',
      true,
    );
    expect(laPregunta(p)).toBe('mira');
    const { lineas } = poner([linea('a', 'Leche', { precio: 1000 })], yaClara(mirada(p)));
    expect(lineas[0]).toMatchObject({ precio: null, importe: null, sinCargo: true });
  });

  it('a quien no edita precios, no se le pone ningún precio', () => {
    const { lineas } = poner(
      [linea('a', 'Leche', { precio: null })],
      leida({ producto: producto('Leche'), formatos: 3, importeCentimos: 999 }),
      false,
    );
    expect(lineas[0]).toMatchObject({ precio: null, importe: null });
  });

  it('lo que va a peso, y lo que no sale en cajas enteras, medido y con coma', () => {
    const lubina = producto('Lubina', { pesoVariable: true, unidadDeUso: 'kg', factor: 1 });
    expect(
      poner([], leida({ producto: lubina, formatos: 2.35, cantidad: 2.35, importeCentimos: 4230 }))
        .lineas[0],
    ).toMatchObject({ kilos: '2,35', importe: 4230 });
    const tomate = producto('Tomate', { unidadDeUso: 'kg' });
    expect(
      poner([], leida({ producto: tomate, formatos: 12.5 / 6, cantidad: 12.5 })).lineas[0],
    ).toMatchObject({ medida: true, kilos: '12,5' });
  });

  it('si se cambia a mano, ya no vale el importe del papel ni se aprende cuánto trae', () => {
    const leche = linea('a', 'Leche', {
      importe: 3750,
      leido: { texto: 'LECHE', unidad: 'cj', delPapel: 3, porUnidad: 6 },
    });
    expect(tocada(leche, { formatos: 2 })).toMatchObject({
      importe: null,
      leido: { porUnidad: null },
    });
    expect(tocada(leche, { lote: 'L-2' })).toMatchObject({
      importe: 3750,
      leido: { porUnidad: 6 },
    });
  });
});

describe('lo que no está claro, una pregunta detrás de otra', () => {
  const gambon = producto('Gambón', { unidadDeUso: 'kg', factor: 2, formato: 'Estuche' });
  const duda = comoPorRevisar(
    leida({
      texto: 'GAMBON 20/30',
      quiza: gambon,
      unidad: 'cj',
      cantidadDelPapel: 3,
      puedeTraer: [2],
      importeCentimos: 9540,
      dudas: ['producto', 'unidad'],
    }),
    'fogon-0',
    true,
  );

  it('¿es ese?, ¿cuánto trae?, y entra', () => {
    expect(laPregunta(duda)).toBe('es_este');
    const siEs = esEse(duda);
    expect(laPregunta(siEs)).toBe('cuanto_trae');
    const clara = traeCada(siEs, 2);
    expect(laPregunta(clara)).toBeNull();
    expect(yaClara(clara)).toMatchObject({
      producto: { id: 'Gambón' },
      formatos: 3,
      cantidad: 6,
      importeCentimos: 9540,
      porUnidad: 2,
    });
  });

  it('si es otro, se vuelve a mirar cuánto trae el otro', () => {
    const langostino = producto('Langostino', { formato: 'Caja', factor: 4, unidadDeUso: 'kg' });
    expect(esOtro(duda, langostino)).toMatchObject({ cantidad: 12, dudas: [] });
    const aKilos = producto('Gamba', { formato: null, factor: 1, unidadDeUso: 'kg' });
    expect(laPregunta(esOtro(duda, aKilos))).toBe('cuanto_trae');
  });

  it('lo que no es de nadie se pregunta, y una devolución no entra', () => {
    expect(laPregunta(comoPorRevisar(leida({ texto: 'PILAS' }), 'x', true))).toBe('que_es');
    const vuelve = comoPorRevisar(leida({ dudas: ['devolucion', 'producto'] }), 'x', true);
    expect(laPregunta(vuelve)).toBe('devolucion');
  });

  it('una cantidad dicha a mano manda, y no se aprende de ella', () => {
    const rara = comoPorRevisar(
      leida({ quiza: gambon, cantidad: 6, porUnidad: 2, dudas: ['cuenta'] }),
      'x',
      true,
    );
    expect(laPregunta(rara)).toBe('mira');
    expect(laPregunta(mirada(rara))).toBeNull();
    expect(yaClara(llegan(rara, 4))).toMatchObject({ cantidad: 4, porUnidad: null });
  });

  it('si ni la línea ni el papel cuadran, el importe se queda en blanco', () => {
    const l = leida({ quiza: gambon, cantidad: 6, importeCentimos: 100, dudas: ['cuenta'] });
    expect(comoPorRevisar(l, 'x', false).importe).toBeNull();
    expect(comoPorRevisar(l, 'x', true).importe).toBe(100);
  });
});
