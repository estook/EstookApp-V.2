import { describe, expect, it } from 'vitest';
import type { LineaCobrada } from '@estook/dominio';
import type { LineaVendida } from './lo-que-se-vende.ts';
import {
  loCobradoConSuPlato,
  ponerSuPlato,
  type LoQueBajo,
  type PlatoDeLaCarta,
} from './que-plato-es.ts';

/**
 * **Un plato, una fila** (0198; lección 343): cada venta, con su plato, venga de la mesa, de una
 * plataforma o solo con su nombre. Lo que suma todo no cambia.
 */
const CARTA: PlatoDeLaCarta[] = [
  { id: 'chuleton', nombre: 'Chuletón a la brasa', seccion: 'Carnes', precioCentimos: 3000 },
  { id: 'patatas', nombre: 'Patatas bravas', seccion: 'Entrantes', precioCentimos: 600 },
  { id: 'vino', nombre: 'Rioja', seccion: 'Vinos', precioCentimos: 1400 },
];

let n = 0;
function linea(cambios: Partial<LineaVendida>): LineaVendida {
  n += 1;
  return {
    lineaId: `linea-${String(n)}`,
    cuentaId: 'cuenta',
    platoId: null,
    menuId: null,
    parteDe: null,
    nombre: 'Algo',
    seccion: null,
    destino: 'cocina',
    cantidad: 1,
    precioCentimos: 0,
    pedidaEn: '2026-12-19T13:00:00Z',
    mandadaEn: null,
    marchadoEn: null,
    salioEn: null,
    quitadaEn: null,
    motivoDeQuitar: null,
    cambiada: false,
    estabaHecho: null,
    vuelveEn: null,
    motivoDeVuelve: null,
    camareroId: null,
    jornada: '2026-12-19',
    hora: 14,
    diaDeSemana: 6,
    cobrada: true,
    devueltas: 0,
    cobradas: 1,
    descuento: 0,
    ...cambios,
  };
}
const elTotal = (nombre: string, precioCentimos: number, cuentaId: string) =>
  linea({ cuentaId, nombre, precioCentimos, destino: 'ninguno' });
const suma = (ventas: ReturnType<typeof ponerSuPlato>) =>
  ventas.reduce((s, v) => s + (v.importeDelPedido ?? v.precioCentimos * v.cantidad), 0);
const NADA = new Map<string, LoQueBajo>();

describe('qué plato es cada venta', () => {
  it('el de Uber es el que bajó del almacén, con su parte del pedido, y el total no sale aparte', () => {
    const uno = linea({ cuentaId: 'uber', nombre: 'Chuletón (Uber)', cantidad: 2 });
    const otro = linea({ cuentaId: 'uber', nombre: 'Refresco de Uber' });
    const ventas = ponerSuPlato(
      [uno, otro, elTotal('Pedido de Uber Eats · #A1', 7001, 'uber')],
      CARTA,
      new Map([
        [uno.lineaId, { platoId: 'chuleton', importeCentimos: 7001 }],
        [otro.lineaId, { platoId: null, importeCentimos: 0 }],
      ]),
    );
    expect(ventas.map((v) => [v.platoId, v.nombre, v.seccion, v.importeDelPedido])).toEqual([
      ['chuleton', 'Chuletón a la brasa', 'Carnes', 7001],
      [null, 'Refresco de Uber', null, 0],
    ]);
  });

  it('el de Glovo, o el de un pedido antiguo, por su nombre; y el total se reparte por su precio', () => {
    const ventas = ponerSuPlato(
      [
        linea({ cuentaId: 'glovo', nombre: 'CHULETON A LA BRASA' }),
        linea({ cuentaId: 'glovo', nombre: 'Patatas bravas', cantidad: 2 }),
        elTotal('Pedido de Glovo · #7', 4201, 'glovo'),
      ],
      CARTA,
      NADA,
    );
    // 30 € y 2 × 6 € de los 42,01 €: el céntimo, al mayor resto.
    expect(ventas.map((v) => [v.platoId, v.importeDelPedido])).toEqual([
      ['chuleton', 3001],
      ['patatas', 1200],
    ]);
    expect(suma(ventas)).toBe(4201);
  });

  it('una bebida de una plataforma es una bebida, aunque el pedido vaya entero a la cocina', () => {
    const [vino] = ponerSuPlato(
      [
        linea({ cuentaId: 'glovo', nombre: 'Rioja' }),
        elTotal('Pedido de Glovo · #8', 1400, 'glovo'),
      ],
      CARTA,
      NADA,
    );
    expect(vino?.destino).toBe('barra');
  });

  it('la venta que solo tiene el nombre, con su plato; lo demás se queda como estaba', () => {
    const conPlato = linea({ platoId: 'patatas', nombre: 'Patatas bravas', precioCentimos: 600 });
    const soloElNombre = linea({ nombre: 'Chuletón a la brasa', precioCentimos: 3000 });
    const libre = linea({ nombre: 'Tarta de cumpleaños', precioCentimos: 2500 });
    const menu = linea({ nombre: 'Rioja', menuId: 'menu', precioCentimos: 1500 });
    const sinPlatos = elTotal('Pedido de Uber Eats · #B2', 900, 'vacio');
    const ventas = ponerSuPlato([conPlato, soloElNombre, libre, menu, sinPlatos], CARTA, NADA);
    expect(ventas.map((v) => v.platoId)).toEqual(['patatas', 'chuleton', null, null, null]);
    expect(suma(ventas)).toBe(600 + 3000 + 2500 + 1500 + 900);
  });
});

describe('lo mismo en «Por producto»', () => {
  const cobrada = (cambios: Partial<LineaCobrada>): LineaCobrada => ({
    lineaId: 'x',
    platoId: null,
    menuId: null,
    menuDe: null,
    nombre: 'Chuletón a la brasa',
    seccion: null,
    cantidad: 1,
    importeCentimos: 3000,
    estado: 'sin_plato',
    costeMilesimas: null,
    ...cambios,
  });

  it('la que no bajó nada cuesta lo que las demás de su plato; sin ninguna, no se inventa', () => {
    const [deLaMesa, deUber] = loCobradoConSuPlato(
      [
        cobrada({ platoId: 'chuleton', estado: 'bajada', cantidad: 3, costeMilesimas: 3_000_000 }),
        cobrada({ cantidad: 2 }),
      ],
      CARTA,
    );
    expect(deLaMesa?.costeMilesimas).toBe(3_000_000);
    expect(deUber).toMatchObject({
      platoId: 'chuleton',
      seccion: 'Carnes',
      estado: 'bajada',
      costeMilesimas: 2_000_000,
    });
    expect(loCobradoConSuPlato([cobrada({})], CARTA)[0]).toMatchObject({
      platoId: 'chuleton',
      estado: 'sin_plato',
      costeMilesimas: null,
    });
  });
});
