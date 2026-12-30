import { describe, expect, it } from 'vitest';
import type { PedidoParaLlevar } from '../datos/tipos.ts';
import {
  comoPaga,
  elMapa,
  enPalabras,
  enSuOrden,
  loDeLaNevera,
  loMio,
  type PorMandar,
} from './loMio.ts';

const pedido = (cuentaId: string, mas: Partial<PedidoParaLlevar> = {}): PedidoParaLlevar => ({
  cuentaId,
  nombre: `Cliente ${cuentaId}`,
  como: 'domicilio',
  telefono: null,
  direccion: 'Calle Mayor, 10',
  piso: null,
  nota: null,
  formaPrevista: 'efectivo',
  pagaCon: null,
  abiertoEn: '2026-12-30T20:00:00Z',
  mandadoEn: '2026-12-30T20:00:00Z',
  paraLas: null,
  saleALas: '2026-12-30T20:15:00Z',
  numero: 14,
  listo: true,
  listoEn: null,
  platos: [],
  unidades: 1,
  totalCentimos: 2100,
  pendienteCentimos: 2100,
  pagada: false,
  ...mas,
});
const porMandar = (cuentaId: string, que: PorMandar['que'], importe = 2100): PorMandar => ({
  id: `clave-${cuentaId}`,
  cuentaId,
  que,
  importe,
  numero: 14,
  nombre: 'Ane',
  hechoEn: 0,
  saleEn: 0,
});
const LLEVA = {
  salidaId: 's',
  personaId: 'p',
  nombre: 'Iker',
  enLaCalle: 2,
  cambio: 2000,
  porDar: 0,
  cobrado: [],
  tieneQueEntregar: 2000,
};

describe('lo que lleva quien reparte (0255)', () => {
  it('lo que acaba de marcar cuenta aunque no haya llegado a Estook', () => {
    const [a, b, c] = [pedido('a'), pedido('b'), pedido('c')];
    const lo = loMio(
      { enLaCalle: [a, b, c], devuelve: [], lleva: LLEVA },
      [
        porMandar('a', { tipo: 'entregado', forma: 'efectivo', cobroId: 'x' }),
        porMandar('b', { tipo: 'de_vuelta', motivo: 'no_contesta' }),
      ],
      [],
    );
    expect(lo.enLaCalle.map((p) => p.cuentaId)).toEqual(['c']);
    expect(lo.devuelve).toEqual([{ p: b, motivo: 'no_contesta' }]);
    expect(lo.tieneQueEntregar).toBe(4100);
  });

  it('si ya llegó y se vuelve a leer antes de quitarlo de la cola, no se suma dos veces', () => {
    const lo = loMio(
      {
        enLaCalle: [],
        devuelve: [],
        lleva: {
          ...LLEVA,
          cobrado: [{ cuentaId: 'a', numero: 14, nombre: 'Ane', importeCentimos: 2100 }],
          tieneQueEntregar: 4100,
        },
      },
      [porMandar('a', { tipo: 'entregado', forma: 'efectivo', cobroId: 'x' })],
      [],
    );
    expect(lo.tieneQueEntregar).toBe(4100);
  });

  it('con tarjeta o Bizum no lleva dinero encima', () => {
    const lo = loMio(
      { enLaCalle: [pedido('a')], devuelve: [], lleva: null },
      [porMandar('a', { tipo: 'entregado', forma: 'tarjeta', cobroId: 'x' })],
      [],
    );
    expect(lo).toMatchObject({ enLaCalle: [], cobrado: [], tieneQueEntregar: 0 });
  });

  it('va en el orden que ponga él, y lo que no ha tocado, por su hora', () => {
    const lista = [pedido('a'), pedido('b'), pedido('c')];
    const ids = (orden: string[]) => enSuOrden(lista, orden).map((p) => p.cuentaId);
    expect(ids([])).toEqual(['a', 'b', 'c']);
    expect(ids(['c'])).toEqual(['c', 'a', 'b']);
    expect(ids(['b', 'c', 'a'])).toEqual(['b', 'c', 'a']);
  });
});

describe('lo que dice en cada puerta', () => {
  it('cómo paga: lo que dijo el cliente, o lo que diga él allí; sin saberlo, efectivo', () => {
    expect(comoPaga(pedido('a', { pagaCon: 5000 }))).toEqual({ forma: 'efectivo', con: 5000 });
    expect(comoPaga(pedido('a', { formaPrevista: null }))).toEqual({
      forma: 'efectivo',
      con: null,
    });
    expect(comoPaga(pedido('a', { pagaCon: 5000 }), { a: { forma: 'bizum', con: null } })).toEqual({
      forma: 'bizum',
      con: null,
    });
  });

  it('las bebidas, con el número del pedido, para no dejárselas', () => {
    const conBebida = pedido('a', {
      platos: [
        { nombre: 'Pizza', cantidad: 1, opciones: [], nota: null, deLaBarra: false },
        { nombre: 'Coca-Cola', cantidad: 2, opciones: [], nota: null, deLaBarra: true },
      ],
    });
    expect(loDeLaNevera([conBebida])).toEqual(['2 Coca-Cola (14)']);
  });

  it('el mapa lleva la población del local, y no la repite', () => {
    const donde = (direccion: string, poblacion: string | null) =>
      decodeURIComponent(
        elMapa(pedido('a', { direccion }), poblacion).split('destination=')[1] ?? '',
      );
    expect(donde('Calle Mayor, 10', 'Logroño')).toBe('Calle Mayor, 10, Logroño');
    expect(donde('Calle Mayor, 10, LOGROÑO', 'Logroño')).toBe('Calle Mayor, 10, LOGROÑO');
    expect(donde('Calle Mayor, 10', null)).toBe('Calle Mayor, 10');
  });

  it('las listas, como se dicen', () => {
    expect(enPalabras([])).toBe('');
    expect(enPalabras(['el 14'])).toBe('el 14');
    expect(enPalabras(['el 14', 'el 15', 'el 16'])).toBe('el 14, el 15 y el 16');
  });
});
