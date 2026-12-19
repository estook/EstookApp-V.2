import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearCliente } from './index.ts';

/**
 * El tope de espera (0199): la venta rápida se quedó «cargando» porque una petición sin
 * respuesta no acababa nunca. Al pasarse, es como no tener conexión.
 */
afterEach(() => {
  vi.useRealTimers();
});

/** Una API que no contesta: solo acaba si la cortan. */
function quePasaDeLargo() {
  const pedir = vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_, rechazar) => {
        init?.signal?.addEventListener('abort', () => {
          rechazar(new DOMException('cortada', 'AbortError'));
        });
      }),
  );
  return pedir as unknown as typeof fetch & typeof pedir;
}

describe('el tope de espera', () => {
  it('lo que no contesta se corta y se dice sin conexión, una sola vez', async () => {
    vi.useFakeTimers();
    const pedir = quePasaDeLargo();
    const cliente = crearCliente({ base: 'https://api', pedir, topeMs: () => 20_000 });
    const pendiente = cliente.ejecutar('cobrar', {});
    await vi.advanceTimersByTimeAsync(19_000);
    expect(await Promise.race([pendiente, Promise.resolve('esperando')])).toBe('esperando');
    await vi.advanceTimersByTimeAsync(1_001);
    expect(await pendiente).toMatchObject({ ok: false, error: { codigo: 'sin_conexion' } });
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('con la región puesta, no se espera dos veces lo mismo', async () => {
    vi.useFakeTimers();
    let primera = true;
    const colgada = quePasaDeLargo();
    const pedir = vi.fn((url: string, init?: RequestInit) => {
      if (!primera) return colgada(url, init);
      primera = false;
      return Promise.resolve(
        new Response(JSON.stringify({ datos: 1 }), {
          status: 200,
          headers: { 'x-estook-region': 'eu-west-1' },
        }),
      );
    });
    const cliente = crearCliente({
      base: 'https://api',
      pedir: pedir as unknown as typeof fetch,
      topeMs: () => 20_000,
    });
    await cliente.consultar('la_caja');
    const pendiente = cliente.ejecutar('cobrar', {});
    await vi.advanceTimersByTimeAsync(20_001);
    expect(await pendiente).toMatchObject({ ok: false, error: { codigo: 'sin_conexion' } });
    expect(pedir).toHaveBeenCalledTimes(2);
  });

  it('si se corta a media respuesta, no se da por buena', async () => {
    vi.useFakeTimers();
    const pedir = vi.fn((_url: string, init?: RequestInit) => {
      const respuesta = new Response('{}', { status: 200 });
      Object.defineProperty(respuesta, 'json', {
        value: () =>
          new Promise((_, rechazar) => {
            init?.signal?.addEventListener('abort', () => {
              rechazar(new DOMException('cortada', 'AbortError'));
            });
          }),
      });
      return Promise.resolve(respuesta);
    });
    const cliente = crearCliente({
      base: 'https://api',
      pedir: pedir as unknown as typeof fetch,
      topeMs: () => 20_000,
    });
    const pendiente = cliente.ejecutar('cobrar', {});
    await vi.advanceTimersByTimeAsync(20_001);
    expect(await pendiente).toMatchObject({ ok: false, error: { codigo: 'sin_conexion' } });
  });

  it('cada camino, su tope: recibe el nombre sin los parámetros', async () => {
    const caminos: string[] = [];
    const cliente = crearCliente({
      base: 'https://api',
      pedir: () => Promise.resolve(new Response('{"datos":1}', { status: 200 })),
      topeMs: (camino) => {
        caminos.push(camino);
        return null;
      },
    });
    await cliente.consultar('la_mesa', { cuenta_id: 'x' });
    expect(caminos).toEqual(['/consultas/la_mesa']);
  });
});
