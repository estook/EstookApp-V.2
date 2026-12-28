import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **La respuesta que ya venía de camino no dice que haya vuelto la señal** (lección 421).
 *
 * El navegador avisa del corte y, un instante después, entra lo que se había pedido antes. La app lo tomaba
 * por «ya hay conexión» y se quedaba enseñando lo de antes sin decirlo.
 */
const SALUD = 'https://la-api.test/salud';

describe('si hay señal', () => {
  let ventana: EventTarget;
  let navegador: { onLine: boolean };
  let contestar: Map<string, (respuesta: Response) => void>;
  let saludContesta: boolean;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    ventana = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
    navegador = { onLine: true };
    contestar = new Map();
    saludContesta = false;
    vi.stubGlobal('window', ventana);
    vi.stubGlobal('navigator', navegador);
    vi.stubGlobal('fetch', (que: string) => {
      if (que.startsWith(SALUD)) {
        return saludContesta
          ? Promise.resolve(new Response('ok'))
          : Promise.reject(new TypeError('Failed to fetch'));
      }
      return new Promise<Response>((bien) => contestar.set(que, bien));
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const seCorta = () => {
    navegador.onLine = false;
    ventana.dispatchEvent(new Event('offline'));
  };
  const abrir = async () => {
    const red = await import('./red.ts');
    red.vigilarLaVuelta('https://la-api.test');
    return red;
  };

  it('lo que se pidió antes del corte y llega después no la da por vuelta', async () => {
    const red = await abrir();
    const pedida = red.pedirMirandoLaRed('lo-de-antes');
    seCorta();
    expect(red.hayRed()).toBe(false);

    contestar.get('lo-de-antes')?.(new Response('{}'));
    await pedida;
    expect(red.hayRed()).toBe(false);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(red.hayRed()).toBe(false);
  });

  it('pero pregunta, y si Estook contesta, hay señal', async () => {
    const red = await abrir();
    const pedida = red.pedirMirandoLaRed('lo-de-antes');
    seCorta();
    saludContesta = true;
    contestar.get('lo-de-antes')?.(new Response('{}'));
    await pedida;
    await vi.advanceTimersByTimeAsync(1_000);
    expect(red.hayRed()).toBe(true);
  });

  it('con cobertura lenta, sin corte, lo que llega tarde sí dice que hay señal', async () => {
    const red = await abrir();
    const pedida = red.pedirMirandoLaRed('lo-de-antes');
    red.marcarSinRed();
    contestar.get('lo-de-antes')?.(new Response('{}'));
    await pedida;
    expect(red.hayRed()).toBe(true);
  });

  it('lo que se pide ya sin señal y contesta, sí la da por vuelta', async () => {
    const red = await abrir();
    seCorta();
    const pedida = red.pedirMirandoLaRed('lo-de-ahora');
    contestar.get('lo-de-ahora')?.(new Response('{}'));
    await pedida;
    expect(red.hayRed()).toBe(true);
  });
});
