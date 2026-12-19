import { describe, expect, it } from 'vitest';
import type { Respuesta } from '@estook/cliente-api';
import { lasFotosQuePonemos, ponerEnFila, type BebidaQueSeMira } from './todasDeUnaVez.ts';

const bebida = (nombre: string, cambios: Partial<BebidaQueSeMira> = {}): BebidaQueSeMira => ({
  id: nombre,
  nombre,
  activo: true,
  tieneFoto: false,
  esBebida: true,
  delAlmacen: null,
  ...cambios,
});

describe('las que se ponen de una vez', () => {
  it('las que se saben del todo, con su porqué', () => {
    const salen = lasFotosQuePonemos([
      bebida('Coca-Cola Zero'),
      bebida('Caña', { delAlmacen: 'Mahou barril 50 l' }),
    ]);
    expect(salen.map((s) => [s.nombre, s.marca.id, s.porque])).toEqual([
      ['Coca-Cola Zero', 'coca-cola-zero', 'nombre'],
      ['Caña', 'mahou', 'almacen'],
    ]);
  });

  it('nunca pisa una foto, ni toca lo archivado, lo de comer o lo que duda', () => {
    expect(
      lasFotosQuePonemos([
        bebida('Coca-Cola', { tieneFoto: true }),
        bebida('Pepsi', { activo: false }),
        bebida('Pollo a la Coca-Cola', { esBebida: false }),
        bebida('Fanta'),
        bebida('Brugal con Coca-Cola'),
        bebida('Agua'),
      ]),
    ).toEqual([]);
  });
});

describe('de una en una', () => {
  const bien: Respuesta<unknown> = { ok: true, datos: null } as Respuesta<unknown>;
  const mal = {
    ok: false,
    error: { codigo: 'sin_permiso', quePasa: 'No puedes.', queSePuedeHacer: '', boton: null },
  } as Respuesta<unknown>;

  it('la que falla no arrastra a las demás, y se cuenta cuáles han ido', async () => {
    const pasos: number[] = [];
    const salida = await ponerEnFila(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      (uno) => {
        if (uno.id === 'b') return Promise.resolve(mal);
        if (uno.id === 'c') return Promise.reject(new Error('sin red'));
        return Promise.resolve(bien);
      },
      (n) => pasos.push(n),
    );
    expect(salida.hechas).toEqual(['a', 'd']);
    expect(salida.fallo?.codigo).toBe('sin_permiso');
    expect(pasos).toEqual([1, 2, 3, 4]);
  });
});
