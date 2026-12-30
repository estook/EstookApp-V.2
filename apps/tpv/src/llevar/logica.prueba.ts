import { describe, expect, it } from 'vitest';
import type { LoDeLlevar, PedidoParaLlevar } from '../datos/tipos.ts';
import {
  cuandoPasaACocina,
  cuandoYComoPaga,
  elEnvioDeLaCuenta,
  elTiempoDelPedido,
  laEntrega,
  lasColumnasDeLlevar,
  elEstadoDeGlovo,
  loDeDebajo,
  loQueFalta,
  loQueSeHaReimpreso,
  UN_CLIENTE_NUEVO,
} from './logica.ts';

const AHORA = Date.parse('2026-12-11T20:30:00Z');
const MIN = 60_000;

function pedido(cambios: Partial<PedidoParaLlevar>): PedidoParaLlevar {
  return {
    cuentaId: crypto.randomUUID(),
    nombre: 'Maite',
    como: 'recoge',
    telefono: null,
    direccion: null,
    piso: null,
    nota: null,
    formaPrevista: null,
    pagaCon: null,
    abiertoEn: new Date(AHORA - 5 * MIN).toISOString(),
    mandadoEn: new Date(AHORA - 5 * MIN).toISOString(),
    paraLas: null,
    saleALas: new Date(AHORA + 10 * MIN).toISOString(),
    listo: false,
    listoEn: null,
    platos: [],
    unidades: 2,
    totalCentimos: 1700,
    pendienteCentimos: 1700,
    pagada: false,
    ...cambios,
  };
}

function tablero(enMarcha: PedidoParaLlevar[], listos: PedidoParaLlevar[] = []): LoDeLlevar {
  return {
    minutosDePreparacion: 15,
    minutosDelAmbar: 5,
    enMarcha,
    listos,
    salieron: [],
    salieronHoy: 0,
    leidoEn: new Date(AHORA).toISOString(),
  };
}

describe('el tablero de Para llevar', () => {
  it('lo programado espera en Nuevos hasta que le toca a la cocina, y pasa solo', () => {
    const paraLas = new Date(AHORA + 60 * MIN).toISOString();
    const nerea = pedido({ nombre: 'Nerea', paraLas, saleALas: paraLas, mandadoEn: null });
    const maite = pedido({});
    const lo = tablero([maite, nerea]);
    expect(lasColumnasDeLlevar(lo, AHORA).programados).toEqual([nerea]);
    expect(lasColumnasDeLlevar(lo, AHORA).enCurso).toEqual([maite]);
    // A los 15 minutos de su hora, a cocina.
    const luego = AHORA + 46 * MIN;
    expect(lasColumnasDeLlevar(lo, luego).programados).toEqual([]);
    expect(lasColumnasDeLlevar(lo, luego).enCurso).toEqual([maite, nerea]);
    expect(cuandoPasaACocina(nerea, 15)).toMatch(/^\d{2}:\d{2}$/);
  });

  it('verde, ámbar a los cinco minutos, y rojo con lo que se ha pasado', () => {
    const p = pedido({});
    expect(elTiempoDelPedido(p, AHORA, 5)).toMatchObject({
      color: 'a_tiempo',
      quedan: '10 min',
      sale: 'Sale a las',
    });
    expect(elTiempoDelPedido(p, AHORA + 6 * MIN, 5)).toMatchObject({
      color: 'ambar',
      quedan: '4 min',
    });
    expect(elTiempoDelPedido(p, AHORA + 13 * MIN, 5)).toMatchObject({
      color: 'rojo',
      quedan: '+3 min',
      sale: 'Salía a las',
    });
  });

  it('debajo del nombre, a dónde va o cuántos platos', () => {
    expect(loDeDebajo(pedido({ como: 'domicilio', direccion: 'Calle Nueva 3' }), false)).toBe(
      'A domicilio · Calle Nueva 3',
    );
    expect(loDeDebajo(pedido({ unidades: 3, totalCentimos: 4120 }), true)).toBe(
      'Lo recoge · 3 platos · 41,20 €',
    );
    // De una plataforma, el código del pedido y lo que vale (0183, 0184).
    expect(
      loDeDebajo(pedido({ plataforma: 'glovo', codigo: 'BA7DWBUL', totalCentimos: 3080 }), false),
    ).toBe('#BA7DWBUL · 30,80 €');
  });

  it('Glovo, en Integraciones: «Esperando a Glovo» hasta el primer pedido, y luego «Conectado»', () => {
    const tienda = {
      codigo: 'EST-7K2QX9',
      aceptarSolos: false,
      conectadaEn: '2026-12-12T20:00:00Z',
      activaEn: null,
      cerradaHasta: null,
    };
    expect(elEstadoDeGlovo({ abierto: true, tienda: null })).toBeNull();
    expect(elEstadoDeGlovo({ abierto: true, tienda })?.texto).toBe('Esperando a Glovo');
    expect(
      elEstadoDeGlovo({ abierto: true, tienda: { ...tienda, activaEn: '2026-12-12T21:00:00Z' } })
        ?.texto,
    ).toBe('Conectado');
  });
});

describe('la hoja del cliente', () => {
  const laura = {
    ...UN_CLIENTE_NUEVO,
    nombre: 'Laura García',
    telefono: '600 111 222',
  };

  it('sin nombre no se sigue; a domicilio, con teléfono y calle', () => {
    expect(loQueFalta(UN_CLIENTE_NUEVO)).toBe('Falta el nombre.');
    expect(loQueFalta(laura)).toBeNull();
    expect(loQueFalta({ ...laura, como: 'domicilio' })).toBe('Falta la calle y el número.');
    expect(loQueFalta({ ...laura, como: 'domicilio', telefono: '', direccion: 'Mayor 12' })).toBe(
      'A domicilio, con su teléfono.',
    );
  });

  it('la entrega lleva solo lo escrito, y la dirección solo a domicilio', () => {
    expect(laEntrega({ ...laura, direccion: 'Mayor 12', forma: 'tarjeta', pagaCon: 2000 })).toEqual(
      { como: 'recoge', telefono: '600 111 222', forma_prevista: 'tarjeta' },
    );
    expect(
      laEntrega({
        ...laura,
        como: 'domicilio',
        direccion: ' Calle Mayor 12 ',
        piso: '2.º B',
        pagaCon: 5000,
      }),
    ).toEqual({
      como: 'domicilio',
      telefono: '600 111 222',
      direccion: 'Calle Mayor 12',
      piso: '2.º B',
      forma_prevista: 'efectivo',
      paga_con: 5000,
    });
  });

  it('cuándo y cómo paga, en una línea', () => {
    expect(
      cuandoYComoPaga({ ...laura, pagaCon: 5000 }, AHORA, { preparacion: 15, reparto: null }),
    ).toMatch(/^Sobre las \d{2}:\d{2} · Efectivo, con 50 €$/);
    expect(
      cuandoYComoPaga({ ...laura, forma: 'tarjeta', paraLas: new Date(AHORA) }, AHORA, {
        preparacion: 15,
        reparto: null,
      }),
    ).toMatch(/^Para las \d{2}:\d{2} · Tarjeta$/);
  });
});

describe('lo que dice al reimprimir (0185, 7)', () => {
  it('solo lo que de verdad ha salido por la impresora', () => {
    const marta = { nombre: 'Marta R. · #F2K9', codigo: 'F2K9' };
    expect(loQueSeHaReimpreso(marta, { comanda: true, ticket: true })).toBe(
      'Marta R.: la comanda y el ticket, impresos otra vez.',
    );
    expect(loQueSeHaReimpreso(marta, { comanda: true, ticket: false })).toBe(
      'Marta R.: la comanda, impresa otra vez.',
    );
    expect(loQueSeHaReimpreso({ nombre: null }, { comanda: false, ticket: true })).toBe(
      'El pedido: el ticket, impreso otra vez.',
    );
  });
});

describe('el envío (0257)', () => {
  const nuria = { ...UN_CLIENTE_NUEVO, nombre: 'Nuria', direccion: 'Calle Mayor, 12' };
  const minutos = { preparacion: 15, reparto: 10 };

  it('a domicilio va lo que se le ha dicho al cliente; si lo recoge o no se cobra, nada', () => {
    const aCasa = { ...nuria, como: 'domicilio' as const };
    expect(laEntrega(aCasa, minutos, 200)).toMatchObject({ envio_centimos: 200 });
    expect(laEntrega(nuria, minutos, 200)).not.toHaveProperty('envio_centimos');
    // Una API de antes no lo dice, y no se le manda un campo que no conoce.
    expect(laEntrega(aCasa, minutos, null)).not.toHaveProperty('envio_centimos');
  });

  it('en la cuenta es la misma línea que pone Estook, con el número de la cuenta', () => {
    expect(elEnvioDeLaCuenta('c1', 200)).toMatchObject({
      id: 'c1',
      nombre: 'Envío a domicilio',
      cantidad: 1,
      precioCentimos: 200,
    });
    expect(elEnvioDeLaCuenta('c1', 0)).toBeNull();
    expect(elEnvioDeLaCuenta('c1', null)).toBeNull();
  });
});
