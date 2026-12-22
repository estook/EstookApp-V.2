import { describe, expect, it } from 'vitest';
import {
  SIN_CAMBIOS,
  comoSeManda,
  componer,
  conLaLinea,
  hayCambios,
  loQueQueda,
  sinCantidad,
  yaGuardado,
  type LineaEnPantalla,
} from './cambiosDelPedido.ts';
import type { LineaDelPedido, UnPedido } from './contrato.ts';

const linea = (productoId: string, cantidad: number, precioCentimos = 980): LineaDelPedido => ({
  id: `l-${productoId}`,
  productoId,
  producto: productoId,
  formato: 'Caja 5 kg',
  factor: 5,
  unidadDeUso: 'kg',
  pesoVariable: false,
  cantidad,
  comoSePide: '',
  nota: null,
  hayAhora: 4,
  precioCentimos,
});
const nuevo = (productoId: string): LineaEnPantalla =>
  sinCantidad({
    productoId,
    producto: productoId,
    formato: null,
    factor: 1,
    unidadDeUso: 'kg',
    hayAhora: 0,
  });
const pedido = (lineas: LineaDelPedido[]) =>
  ({
    pedido: { id: 'p', version: 'v1', llegaEl: '2026-12-22', notas: null },
    lineas,
  }) as unknown as UnPedido;
const cuantos = (ls: readonly { productoId: string; cantidad: number }[]) =>
  Object.fromEntries(ls.map((l) => [l.productoId, l.cantidad]));

describe('el pedido que se guarda solo', () => {
  it('lo tuyo va encima de lo leído: lo que puso otra persona mientras, se queda', () => {
    const mio = conLaLinea(SIN_CAMBIOS, nuevo('tomate'), { cantidad: 5 });
    // Se leyó con dos tomates; mientras, el cocinero ha añadido limones.
    expect(cuantos(componer([linea('tomate', 2), linea('limon', 1)], mio))).toEqual({
      tomate: 5,
      limon: 1,
    });
  });

  it('lo nuevo va al final y lo que se queda a cero sale', () => {
    let c = conLaLinea(SIN_CAMBIOS, nuevo('cebolla'), { cantidad: 1 });
    c = conLaLinea(c, nuevo('tomate'), { cantidad: 0 });
    expect(componer([linea('tomate', 2), linea('limon', 1)], c).map((l) => l.productoId)).toEqual([
      'limon',
      'cebolla',
    ]);
  });

  it('lo que se toca mientras se guarda no se pierde', () => {
    const salio = conLaLinea(SIN_CAMBIOS, nuevo('tomate'), { cantidad: 3 });
    const ahora = conLaLinea({ ...salio, notas: 'Por la mañana' }, nuevo('limon'), { cantidad: 1 });
    const queda = loQueQueda(ahora, salio);
    expect(Object.keys(queda.lineas)).toEqual(['limon']);
    expect(queda.notas).toBe('Por la mañana');
    // El mismo producto, tocado otra vez: tampoco.
    const otraVez = conLaLinea(salio, nuevo('tomate'), { cantidad: 4 });
    expect(loQueQueda(otraVez, salio).lineas['tomate']?.cantidad).toBe(4);
    expect(hayCambios(loQueQueda(salio, salio))).toBe(false);
  });

  it('manda el pedido entero, con su versión, y el precio solo si se ha escrito aquí', () => {
    const datos = pedido([linea('tomate', 2), linea('limon', 1)]);
    const c = conLaLinea(SIN_CAMBIOS, nuevo('limon'), { precioCentimos: 500 });
    expect(comoSeManda(datos, c)).toEqual({
      pedido_id: 'p',
      version: 'v1',
      lineas: [
        { producto_id: 'tomate', cantidad: 2, nota: null },
        { producto_id: 'limon', cantidad: 1, nota: null, precio_centimos: 500 },
      ],
    });
  });

  it('después de guardar, lo leído ya lo lleva', () => {
    const c = {
      ...conLaLinea(SIN_CAMBIOS, nuevo('cebolla'), { cantidad: 2 }),
      llegaEl: '2026-12-24',
    };
    const datos = yaGuardado(pedido([linea('tomate', 2)]), c, 'v2');
    expect(cuantos(datos.lineas)).toEqual({ tomate: 2, cebolla: 2 });
    expect(datos.pedido).toMatchObject({ version: 'v2', llegaEl: '2026-12-24' });
  });
});
