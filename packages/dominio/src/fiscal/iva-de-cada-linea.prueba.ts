import { describe, expect, it } from 'vitest';
import { elDesglose } from '../emitir.ts';
import {
  comoSeVende,
  conSusLetras,
  elTipoDeLaLinea,
  lasLetrasDelLocal,
  lasLineasConSuTipo,
  repartirEnProporcion,
  repartirPorTipo,
  type LosTiposDelLocal,
  type PlatoQueSeCobra,
} from './iva-de-cada-linea.ts';
import type { CategoriaFiscal } from './vocabulario.ts';

/** La península, como la pone el motor fiscal con las reglas de la 0014 y la 0164. */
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

/** Canarias: el IGIC del servicio, y las entregas sin regla (0014): no se inventa ninguna. */
const CANARIAS: LosTiposDelLocal = {
  regimen: 'igic',
  restauracion: 0.07,
  porCategoria: {
    alimento: { enElLocal: 0.07, paraLlevar: null },
    alimento_basico: { enElLocal: 0.07, paraLlevar: null },
    bebida_refrescante: { enElLocal: 0.07, paraLlevar: null },
    bebida_refrescante_azucarada: { enElLocal: 0.07, paraLlevar: null },
    bebida_alcoholica: { enElLocal: 0.07, paraLlevar: null },
    otros: { enElLocal: null, paraLlevar: null },
  },
};

let n = 0;
function plato(
  nombre: string,
  importe: number,
  categoria: CategoriaFiscal | null,
  extra: Partial<PlatoQueSeCobra> = {},
): PlatoQueSeCobra {
  n++;
  return {
    id: `l${String(n)}`,
    parteDe: null,
    nombre,
    cantidad: 1,
    importe,
    categoria,
    precioDeCarta: importe,
    ...extra,
  };
}

describe('el modo sale de la cuenta, no del camarero (0185, 1 · 2)', () => {
  it('la mesa y la barra, en el local; lo de llevar y el reparto, para llevar', () => {
    expect(comoSeVende('mesa')).toBe('en_el_local');
    expect(comoSeVende('barra')).toBe('en_el_local');
    expect(comoSeVende('para_llevar')).toBe('para_llevar');
    expect(comoSeVende('reparto')).toBe('para_llevar');
  });
});

describe('el tipo de cada línea', () => {
  it('en el local, todo al 10 %; «Otro artículo», al 21 %', () => {
    expect(elTipoDeLaLinea(PENINSULA, 'en_el_local', 'bebida_alcoholica')).toBe(0.1);
    expect(elTipoDeLaLinea(PENINSULA, 'en_el_local', 'alimento_basico')).toBe(0.1);
    expect(elTipoDeLaLinea(PENINSULA, 'en_el_local', 'bebida_refrescante_azucarada')).toBe(0.1);
    expect(elTipoDeLaLinea(PENINSULA, 'en_el_local', 'otros')).toBe(0.21);
  });

  it('para llevar, cada cosa al suyo: la caña y la Zero al 21 %, el pan al 4 %, el café al 10 %', () => {
    expect(elTipoDeLaLinea(PENINSULA, 'para_llevar', 'bebida_alcoholica')).toBe(0.21);
    expect(elTipoDeLaLinea(PENINSULA, 'para_llevar', 'bebida_refrescante_azucarada')).toBe(0.21);
    expect(elTipoDeLaLinea(PENINSULA, 'para_llevar', 'alimento_basico')).toBe(0.04);
    expect(elTipoDeLaLinea(PENINSULA, 'para_llevar', 'bebida_refrescante')).toBe(0.1);
    expect(elTipoDeLaLinea(PENINSULA, 'para_llevar', 'alimento')).toBe(0.1);
  });

  it('sin categoría (la línea de un menú), el del servicio de restauración', () => {
    expect(elTipoDeLaLinea(PENINSULA, 'para_llevar', null)).toBe(0.1);
  });

  it('en Canarias no hay regla de entrega: lo de llevar sigue con el IGIC del servicio, como hoy', () => {
    expect(elTipoDeLaLinea(CANARIAS, 'para_llevar', 'bebida_alcoholica')).toBe(0.07);
    expect(elTipoDeLaLinea(CANARIAS, 'para_llevar', 'alimento_basico')).toBe(0.07);
    expect(elTipoDeLaLinea(CANARIAS, 'en_el_local', 'otros')).toBe(0.07);
  });
});

describe('las letras del ticket', () => {
  it('la A, el del servicio; después los demás de mayor a menor (la maqueta: B 21 %, C 4 %)', () => {
    const letras = lasLetrasDelLocal(PENINSULA);
    expect(letras.get(0.1)).toBe('A');
    expect(letras.get(0.21)).toBe('B');
    expect(letras.get(0.04)).toBe('C');
  });

  it('un ticket con un solo tipo sale sin letras, como siempre', () => {
    const letras = lasLetrasDelLocal(PENINSULA);
    expect(conSusLetras([{ tipo: 0.1 }, { tipo: 0.1 }], letras)).toEqual([
      { tipo: 0.1 },
      { tipo: 0.1 },
    ]);
  });

  it('con varios, cada línea la de su tipo, siempre la misma aunque falte la A', () => {
    const letras = lasLetrasDelLocal(PENINSULA);
    expect(conSusLetras([{ tipo: 0.21 }, { tipo: 0.04 }], letras)).toEqual([
      { tipo: 0.21, letra: 'B' },
      { tipo: 0.04, letra: 'C' },
    ]);
  });
});

describe('repartir al céntimo', () => {
  it('en proporción, y lo que sobra al que más resto tiene', () => {
    expect(repartirEnProporcion(1000, [1250, 290])).toEqual([812, 188]);
    expect(repartirEnProporcion(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(repartirEnProporcion(0, [5, 5])).toEqual([0, 0]);
  });

  it('la suma siempre es el total', () => {
    for (const total of [1, 7, 999, 12345]) {
      const partes = repartirEnProporcion(total, [3, 7, 11, 13]);
      expect(partes.reduce((s, p) => s + p, 0)).toBe(total);
    }
  });
});

describe('las líneas del cobro, cada una con su tipo', () => {
  it('la venta rápida para llevar de la maqueta: base 8,10 € y cada IVA como en «Ver el IVA»', () => {
    const lineas = lasLineasConSuTipo(
      [
        plato('Café con leche', 320, 'bebida_refrescante', { cantidad: 2 }),
        plato('Coca-Cola Zero', 280, 'bebida_refrescante_azucarada'),
        plato('Barra de pan', 120, 'alimento_basico'),
        plato('Croissant', 190, 'alimento'),
      ],
      'para_llevar',
      PENINSULA,
    );
    expect(lineas.map((l) => l.tipo)).toEqual([0.1, 0.21, 0.04, 0.1]);
    const d = elDesglose(lineas.map((l) => ({ ...l, regimen: 'iva' as const })));
    expect(d.total).toBe(910);
    expect(d.base).toBe(810);
    expect(d.lineas.map((l) => [l.tipo, l.base, l.cuota])).toEqual([
      [0.04, 115, 5],
      [0.1, 464, 46],
      [0.21, 231, 49],
    ]);
  });

  it('lo mismo en la mesa: todo al 10 %, como hoy', () => {
    const lineas = lasLineasConSuTipo(
      [plato('Caña', 220, 'bebida_alcoholica'), plato('Barra de pan', 120, 'alimento_basico')],
      'en_el_local',
      PENINSULA,
    );
    expect(lineas.map((l) => l.tipo)).toEqual([0.1, 0.1]);
  });

  it('lo de dentro de un menú sin suplemento no sale: va con su menú', () => {
    const menu = plato('Menú del día', 1200, null);
    const lineas = lasLineasConSuTipo(
      [
        menu,
        plato('Lentejas', 0, 'alimento', { parteDe: menu.id, precioDeCarta: null }),
        plato('Agua', 0, 'bebida_refrescante', { parteDe: menu.id, precioDeCarta: null }),
      ],
      'en_el_local',
      PENINSULA,
    );
    expect(lineas).toEqual([
      { nombre: 'Menú del día', cantidad: 1, importe: 1200, tipo: 0.1, lineaId: menu.id },
    ]);
  });

  it('el menú para llevar con todo al mismo tipo sigue siendo una línea', () => {
    const menu = plato('Menú del día', 1200, null);
    const lineas = lasLineasConSuTipo(
      [
        menu,
        plato('Lentejas', 0, 'alimento', { parteDe: menu.id, precioDeCarta: null }),
        plato('Agua', 0, 'bebida_refrescante', { parteDe: menu.id, precioDeCarta: null }),
      ],
      'para_llevar',
      PENINSULA,
    );
    expect(lineas.map((l) => [l.nombre, l.importe, l.tipo])).toEqual([['Menú del día', 1200, 0.1]]);
  });

  it('el menú burger para llevar se reparte por el precio de carta (art. 79.Dos), al céntimo', () => {
    const menu = plato('Menú burger', 1000, null);
    const burger = plato('Hamburguesa IKATZ', 0, 'alimento', {
      parteDe: menu.id,
      precioDeCarta: 1250,
    });
    const tercio = plato('Tercio de Mahou', 0, 'bebida_alcoholica', {
      parteDe: menu.id,
      precioDeCarta: 290,
    });
    const lineas = lasLineasConSuTipo([menu, burger, tercio], 'para_llevar', PENINSULA);
    expect(lineas.map((l) => [l.nombre, l.importe, l.tipo, l.lineaId])).toEqual([
      ['Hamburguesa IKATZ', 812, 0.1, burger.id],
      ['Tercio de Mahou', 188, 0.21, tercio.id],
    ]);
    expect(lineas.every((l) => l.menu?.nombre === 'Menú burger' && l.menu.grupo === 1)).toBe(true);
    expect(lineas.reduce((s, l) => s + l.importe, 0)).toBe(1000);
  });

  it('el suplemento va con su plato, al tipo de su plato', () => {
    const menu = plato('Menú burger', 1000, null);
    const lineas = lasLineasConSuTipo(
      [
        menu,
        plato('Hamburguesa doble', 200, 'alimento', { parteDe: menu.id, precioDeCarta: 1000 }),
        plato('Tercio de Mahou', 0, 'bebida_alcoholica', { parteDe: menu.id, precioDeCarta: 250 }),
      ],
      'para_llevar',
      PENINSULA,
    );
    expect(lineas.map((l) => [l.nombre, l.importe, l.tipo])).toEqual([
      ['Hamburguesa doble', 1000, 0.1],
      ['Tercio de Mahou', 200, 0.21],
    ]);
  });

  it('sin precio de carta no se puede repartir: el menú entero, al más alto (a favor de Hacienda)', () => {
    const menu = plato('Menú del día', 1200, null);
    const lineas = lasLineasConSuTipo(
      [
        menu,
        plato('Lentejas', 0, 'alimento', { parteDe: menu.id, precioDeCarta: null }),
        plato('Coca-Cola', 0, 'bebida_refrescante_azucarada', {
          parteDe: menu.id,
          precioDeCarta: 280,
        }),
      ],
      'para_llevar',
      PENINSULA,
    );
    expect(lineas.map((l) => [l.nombre, l.importe, l.tipo])).toEqual([
      ['Menú del día', 1200, 0.21],
    ]);
  });

  it('dos menús iguales seguidos, cada uno su grupo', () => {
    const uno = plato('Menú burger', 1000, null);
    const otro = plato('Menú burger', 1000, null);
    const lineas = lasLineasConSuTipo(
      [
        uno,
        plato('Hamburguesa', 0, 'alimento', { parteDe: uno.id, precioDeCarta: 800 }),
        plato('Caña', 0, 'bebida_alcoholica', { parteDe: uno.id, precioDeCarta: 200 }),
        otro,
        plato('Hamburguesa', 0, 'alimento', { parteDe: otro.id, precioDeCarta: 800 }),
        plato('Caña', 0, 'bebida_alcoholica', { parteDe: otro.id, precioDeCarta: 200 }),
      ],
      'para_llevar',
      PENINSULA,
    );
    expect(lineas.map((l) => l.menu?.grupo)).toEqual([1, 1, 2, 2]);
  });
});

describe('lo que no son platos, por tipos', () => {
  it('en la mesa, una sola línea al tipo de siempre', () => {
    expect(repartirPorTipo(2000, [{ importe: 5000, tipo: 0.1 }], 0.1)).toEqual([
      { tipo: 0.1, importe: 2000 },
    ]);
  });

  it('para llevar, la parte se reparte entre los tipos de la cuenta y cuadra al céntimo', () => {
    const partes = repartirPorTipo(
      1001,
      [
        { importe: 1500, tipo: 0.1 },
        { importe: 500, tipo: 0.21 },
        { importe: 1000, tipo: 0.1 },
      ],
      0.1,
    );
    expect(partes).toEqual([
      { tipo: 0.1, importe: 834 },
      { tipo: 0.21, importe: 167 },
    ]);
  });

  it('sin nada en la cuenta, al del servicio de restauración', () => {
    expect(repartirPorTipo(500, [], 0.1)).toEqual([{ tipo: 0.1, importe: 500 }]);
  });
});

describe('el envío a domicilio (0257): va con lo que se envía', () => {
  const envio = (importe = 200) =>
    plato('Envío a domicilio', importe, null, { esElEnvio: true, precioDeCarta: null });

  it('con todo al mismo tipo, a ese tipo y en una línea', () => {
    const lineas = lasLineasConSuTipo(
      [plato('Margarita', 1050, 'alimento'), envio()],
      'para_llevar',
      PENINSULA,
    );
    expect(lineas.filter((l) => l.nombre === 'Envío a domicilio')).toMatchObject([
      { importe: 200, tipo: 0.1 },
    ]);
  });

  it('con comida y refrescos, repartido en proporción y sin perder un céntimo', () => {
    const lineas = lasLineasConSuTipo(
      [
        plato('Margarita', 1050, 'alimento'),
        plato('Refresco', 350, 'bebida_refrescante_azucarada'),
        envio(),
      ],
      'para_llevar',
      PENINSULA,
    ).filter((l) => l.nombre === 'Envío a domicilio');
    expect(new Map(lineas.map((l) => [l.tipo, l.importe]))).toEqual(
      new Map([
        [0.1, 150],
        [0.21, 50],
      ]),
    );
  });

  it('cobrado aparte, sigue siendo el de todo el pedido', () => {
    const solo = envio();
    const lineas = lasLineasConSuTipo([solo], 'para_llevar', PENINSULA, [
      plato('Botella', 1000, 'bebida_alcoholica'),
      solo,
    ]);
    expect(lineas).toMatchObject([{ importe: 200, tipo: 0.21 }]);
  });

  it('en Canarias, el del servicio, como todo lo de llevar', () => {
    expect(
      lasLineasConSuTipo(
        [plato('Margarita', 1050, 'alimento'), envio()],
        'para_llevar',
        CANARIAS,
      ).map((l) => l.tipo),
    ).toEqual([0.07, 0.07]);
  });
});
