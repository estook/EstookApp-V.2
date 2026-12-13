import { describe, expect, it } from 'vitest';
import type { LosTiposDelLocal } from '@estook/dominio';
import {
  comoSeCobra,
  elColorDelTipo,
  elIvaDeUnPedidoDeFuera,
  elIvaDeUnPlatoDeFuera,
  elIvaPlegado,
  lasLineasConSuIva,
  type LineaQueSeCobra,
} from './elIva.ts';

/** El IVA de cada línea en el TPV (0185, 1 · 2): lo que se enseña antes de cobrar. */

const PENINSULA: LosTiposDelLocal = {
  regimen: 'iva',
  restauracion: 0.1,
  porCategoria: {
    alimento: { enElLocal: 0.1, paraLlevar: 0.1 },
    alimento_basico: { enElLocal: 0.1, paraLlevar: 0.04 },
    bebida_refrescante: { enElLocal: 0.1, paraLlevar: 0.1 },
    bebida_refrescante_azucarada: { enElLocal: 0.1, paraLlevar: 0.21 },
    bebida_alcoholica: { enElLocal: 0.1, paraLlevar: 0.21 },
    otros: { enElLocal: 0.21, paraLlevar: 0.21 },
  },
};

function linea(nombre: string, precio: number, extra: Partial<LineaQueSeCobra> = {}) {
  return {
    id: nombre,
    platoId: null,
    menuId: null,
    parteDe: null,
    nombre,
    cantidad: 1,
    precioCentimos: precio,
    ...extra,
  };
}

describe('lo que es cada línea', () => {
  it('manda lo que dice Estook; sin decirlo, la carta; y si no, lo que propone su nombre', () => {
    const deLaCarta = new Map([
      ['agua', { paraHacienda: 'bebida_refrescante' as const, precioDeCartaCentimos: 200 }],
    ]);
    expect(
      comoSeCobra(linea('Agua', 200, { platoId: 'agua', paraHacienda: 'otros' }), deLaCarta)
        .categoria,
    ).toBe('otros');
    expect(comoSeCobra(linea('Agua', 200, { platoId: 'agua' }), deLaCarta).categoria).toBe(
      'bebida_refrescante',
    );
    expect(comoSeCobra(linea('Caña', 250)).categoria).toBe('bebida_alcoholica');
  });

  it('la línea de un menú no es un plato: va al tipo de lo que lleva', () => {
    expect(comoSeCobra(linea('Menú del día', 1350, { menuId: 'm' })).categoria).toBeNull();
  });
});

describe('la venta rápida: «En el local | Para llevar»', () => {
  const pedido = [
    linea('Hamburguesa', 1250, { paraHacienda: 'alimento' }),
    linea('Caña', 250, { cantidad: 2, paraHacienda: 'bebida_alcoholica' }),
    linea('Barra de pan', 120, { paraHacienda: 'alimento_basico' }),
  ];

  it('en el local, todo al 10 % y sin letras', () => {
    const lineas = lasLineasConSuIva('barra', pedido, PENINSULA);
    expect(lineas.map((l) => [l.tipo, l.letra])).toEqual([
      [0.1, undefined],
      [0.1, undefined],
      [0.1, undefined],
    ]);
    expect(elIvaPlegado(lineas, PENINSULA)).toEqual({
      base: 1700,
      tipos: [{ letra: null, tipo: 0.1, base: 1700, cuota: 170 }],
    });
  });

  it('para llevar, cada uno al suyo; plegado, la base y cada IVA por su letra', () => {
    const iva = elIvaPlegado(lasLineasConSuIva('para_llevar', pedido, PENINSULA), PENINSULA);
    expect(iva).toEqual({
      base: 1136 + 413 + 115,
      tipos: [
        { letra: 'A', tipo: 0.1, base: 1136, cuota: 114 },
        { letra: 'B', tipo: 0.21, base: 413, cuota: 87 },
        { letra: 'C', tipo: 0.04, base: 115, cuota: 5 },
      ],
    });
    // La base y las cuotas suman el total del pedido.
    expect(iva.base + iva.tipos.reduce((s, t) => s + t.cuota, 0)).toBe(1870);
  });

  it('el color de cada tipo: el del servicio, el de la comida; más alto, el del alcohol; más bajo, el del pan', () => {
    expect(elColorDelTipo(0.1, PENINSULA)).toBe('var(--t-comida)');
    expect(elColorDelTipo(0.21, PENINSULA)).toBe('var(--t-alc)');
    expect(elColorDelTipo(0.04, PENINSULA)).toBe('var(--t-pan)');
  });
});

describe('la hoja del pedido de Glovo y de Uber', () => {
  /** El pedido de la maqueta: 22,20 € con el IVA, sin el envío. */
  const deGlovo = [
    linea('Hamburguesa IKATZ', 1250),
    linea('Patatas bravas', 400),
    linea('Coca-Cola', 280),
    linea('Tercio de Mahou', 290),
  ];

  it('cada plato con el suyo, por su nombre: la comida al 10 %, la Coca-Cola y el tercio al 21 %', () => {
    expect(deGlovo.map((l) => elIvaDeUnPlatoDeFuera(l.nombre, PENINSULA).tipo)).toEqual([
      0.1, 0.1, 0.21, 0.21,
    ]);
  });

  it('el IVA plegado, como la maqueta: base 19,71 €, A 10 % 1,50 € y B 21 % 0,99 €', () => {
    expect(elIvaDeUnPedidoDeFuera(2220, deGlovo, PENINSULA)).toEqual({
      base: 1971,
      tipos: [
        { letra: 'A', tipo: 0.1, base: 1500, cuota: 150 },
        { letra: 'B', tipo: 0.21, base: 471, cuota: 99 },
      ],
    });
  });

  it('con un descuento de Glovo, lo que da se reparte entre los tipos en proporción', () => {
    const iva = elIvaDeUnPedidoDeFuera(2000, deGlovo, PENINSULA);
    expect(iva?.base).toBeDefined();
    expect((iva?.base ?? 0) + (iva?.tipos ?? []).reduce((s, t) => s + t.cuota, 0)).toBe(2000);
    expect(iva?.tipos.map((t) => t.tipo)).toEqual([0.1, 0.21]);
  });

  it('sin precios de los platos no se sabe repartir: nada', () => {
    expect(elIvaDeUnPedidoDeFuera(2220, [linea('Hamburguesa IKATZ', 0)], PENINSULA)).toBeNull();
  });
});
