import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TapayaNoContesta,
  TapayaSinPreparar,
  cuerpoDelAlta,
  enQueVaInternet,
  porInternet,
  type DatosDelAlta,
  type LoQueSePaga,
} from './tapaya.ts';

/** Lo que se le manda a Tapaya para cobrar por internet (0267), campo a campo, como dice su documentación. */
const LOCAL = 'local-1';
const PEDIDO = 'pedido-1';
const tapaya = porInternet('https://api.sandbox.tapaya.com', 'clave-de-mentira');

function contesta(estado: number, cuerpo: unknown) {
  const pedido = vi.fn((_a: string, _b: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(cuerpo), { status: estado })),
  );
  vi.stubGlobal('fetch', pedido);
  return () => {
    const [url, opciones] = pedido.mock.calls[0] ?? ['', {}];
    return {
      url,
      metodo: opciones.method,
      cabeceras: opciones.headers as Record<string, string>,
      cuerpo: typeof opciones.body === 'string' ? (JSON.parse(opciones.body) as unknown) : null,
    };
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
});

const QUE: LoQueSePaga = {
  localId: LOCAL,
  pedidoId: PEDIDO,
  importeCentimos: 2550,
  lengua: 'ca',
  nombre: 'Marta',
  telefono: '600100200',
  correo: null,
  lineas: [
    { referencia: PEDIDO, nombre: 'Bar', detalle: '1 × Caña', cantidad: 1, precioCentimos: 2550 },
  ],
  vuelve: 'https://estook.com/pedir/bar?pago=hecho&p=pedido-1',
  noPaga: 'https://estook.com/pedir/bar?pago=no&p=pedido-1',
};

describe('abrir su página de pago', () => {
  it('retiene en vez de cobrar, a nombre del local, y con un número que no se repite', async () => {
    const lo = contesta(201, { id: 'cs_1', url: 'https://checkout.tapaya.com/cs_1' });
    expect(await tapaya.abrir(QUE)).toEqual({
      sesion: 'cs_1',
      enlace: 'https://checkout.tapaya.com/cs_1',
    });
    const { url, metodo, cabeceras, cuerpo } = lo();
    expect([metodo, url]).toEqual([
      'POST',
      'https://api.sandbox.tapaya.com/merchant/checkout-sessions',
    ]);
    expect(cabeceras).toMatchObject({
      'X-Tapaya-Merchant-Token': LOCAL,
      'Idempotency-Key': `pedido-${PEDIDO}`,
    });
    expect(cuerpo).toMatchObject({
      merchantOrderId: PEDIDO,
      amount: 2550,
      currency: 'EUR',
      captureMethod: 'manual',
      successUrl: QUE.vuelve,
      cancelUrl: QUE.noPaga,
      items: [{ quantity: 1, unitAmount: 2550 }],
    });
    expect(cuerpo).not.toHaveProperty('customer.email');
  });

  it('al cliente solo se le manda a una página de Tapaya', async () => {
    contesta(201, { id: 'cs_1', url: 'https://otra-cosa.example/cs_1' });
    await expect(tapaya.abrir(QUE)).rejects.toBeInstanceOf(TapayaSinPreparar);
  });

  it('un 4xx es algo que hay que arreglar; un 5xx o un corte, que no contesta', async () => {
    contesta(400, { errorCode: 'API-0001' });
    await expect(tapaya.abrir(QUE)).rejects.toBeInstanceOf(TapayaSinPreparar);
    contesta(503, {});
    await expect(tapaya.abrir(QUE)).rejects.toBeInstanceOf(TapayaNoContesta);
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('sin red')));
    await expect(tapaya.abrir(QUE)).rejects.toBeInstanceOf(TapayaNoContesta);
  });

  it('con demasiadas peticiones a la vez se vuelve a pedir, con el mismo número (0282)', async () => {
    const claves: unknown[] = [];
    const responde = (...estados: number[]) => {
      claves.length = 0;
      vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
        claves.push((init.headers as Record<string, string>)['Idempotency-Key']);
        const estado = estados[Math.min(claves.length, estados.length) - 1] ?? 500;
        return Promise.resolve(
          new Response(
            JSON.stringify(
              estado === 200 ? { id: 'cs_1', url: 'https://checkout.tapaya.com/cs_1' } : {},
            ),
            { status: estado },
          ),
        );
      });
    };
    responde(429, 200);
    expect((await tapaya.abrir(QUE)).sesion).toBe('cs_1');
    expect(claves).toEqual([`pedido-${PEDIDO}`, `pedido-${PEDIDO}`]);

    // Dos veces y no más, y no es algo nuestro que arreglar: vale al volver a darle.
    responde(429);
    await expect(tapaya.abrir(QUE)).rejects.toBeInstanceOf(TapayaNoContesta);
    expect(claves).toHaveLength(2);

    // Lo que no acepta no se repite.
    responde(400);
    await expect(tapaya.abrir(QUE)).rejects.toBeInstanceOf(TapayaSinPreparar);
    expect(claves).toHaveLength(1);
  });
});

describe('cobrar, soltar y devolver', () => {
  it('un 409 no es un fallo: lo que ha pasado lo dice el pago', async () => {
    const lo = contesta(409, {});
    await tapaya.cobrar(LOCAL, 'pago-1', 2550, 'cobrar-1');
    expect(lo()).toMatchObject({
      url: 'https://api.sandbox.tapaya.com/merchant/payments/pago-1/capture',
      cuerpo: { amount: 2550 },
      cabeceras: { 'Idempotency-Key': 'cobrar-1' },
    });
    const otra = contesta(200, {});
    await tapaya.soltar(LOCAL, 'pago-1', 'soltar-1');
    expect(otra()).toMatchObject({
      url: 'https://api.sandbox.tapaya.com/merchant/payments/pago-1/cancel',
      cuerpo: null,
    });
  });

  it('una devolución se queda pendiente, hecha o fallida', async () => {
    const lo = contesta(201, { id: 'dev-1', status: 'pending' });
    expect(await tapaya.devolver(LOCAL, 'pago-1', 500, 'devolver-1')).toEqual({
      id: 'dev-1',
      como: 'pendiente',
    });
    expect(lo().cuerpo).toEqual({ amount: 500, reason: 'requested_by_customer' });
    contesta(200, { id: 'dev-1', status: 'succeeded' });
    expect(await tapaya.laDevolucion(LOCAL, 'pago-1', 'dev-1')).toBe('hecha');
  });

  it('sin ningún intento de pago, no hay pago', async () => {
    contesta(404, {});
    expect(await tapaya.elPago(LOCAL, PEDIDO)).toBeNull();
  });
});

describe('el alta', () => {
  const DATOS: DatosDelAlta = {
    localId: LOCAL,
    nombreDelLocal: 'Casa Lola',
    tipoDeLocal: 'bar',
    forma: 'autonomo',
    nombreFiscal: 'Lola de Prueba',
    nif: '00000000T',
    correo: 'lola@ejemplo.estook.com',
    telefono: '+34600100200',
    direccion: { calle: 'Calle Mayor', numero: '1', codigoPostal: '48001', ciudad: 'Bilbao' },
    personas: [],
    cuenta: { iban: 'ES0000000000000000000000', titular: 'Lola', bic: 'XXXXESMM', banco: 'Banco' },
    cifras: { empleados: 3, facturacion: 1, constituida: '2020-01-01', balance: 1 },
    ticketMedio: 2_000,
    alMes: 1_500_000,
    aparatos: 1,
    suCarta: 'casa-lola',
  } as unknown as DatosDelAlta;

  it('pide el local e internet a la vez: después no se puede añadir', () => {
    expect(cuerpoDelAlta(DATOS, ['tienda', 'internet'])).toMatchObject({
      capability: 1,
      commissionProfileIds: ['tienda', 'internet'],
      online: {
        url: 'https://www.estook.com/carta/casa-lola',
        averageItemValue: 2_000,
        expectedMonthlyTurnover: 300_000,
        averageDeliveryDays: 0,
      },
    });
  });

  it('sin su carta en estook.com, solo el local', () => {
    const cuerpo = cuerpoDelAlta({ ...DATOS, suCarta: null });
    expect(cuerpo.capability).toBe(2);
    expect(cuerpo).not.toHaveProperty('online');
  });

  it('su canal de internet: solo «processing» lo enciende', () => {
    const con = (online: string | null) => enQueVaInternet({ channels: { online } });
    expect(con('processing')).toBe('activado');
    expect(con('rejected')).toBe('rechazado');
    expect(con('notRequested')).toBe('no_pedido');
    expect(con('settingUp')).toBe('revisando');
    expect(con('algo_nuevo')).toBe('revisando');
    expect(enQueVaInternet(null)).toBe('no_pedido');
  });
});
