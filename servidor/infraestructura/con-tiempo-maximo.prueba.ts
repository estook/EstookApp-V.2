import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pedirConTiempo } from './con-tiempo-maximo.ts';
import { CorreoNoSale, correoDeResend } from './correo.ts';
import { GoogleNoContesta, lugaresDeGoogle } from './google.ts';
import { StripeNoContesta, pagosDeStripe } from './stripe.ts';

/**
 * Nadie se queda esperando a un servicio de fuera colgado (0219, lección 391). Al correo, a Google y a
 * Stripe se les esperaba sin límite.
 */
const SERVIDOR = fileURLToPath(new URL('../', import.meta.url));

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Un servicio colgado: no contesta nunca, y solo se suelta si quien pide se cansa. */
function colgado() {
  const pedidas: (AbortSignal | null | undefined)[] = [];
  vi.stubGlobal('fetch', (_: string, peticion: RequestInit) => {
    pedidas.push(peticion.signal);
    return new Promise((_si, no) => {
      if (peticion.signal?.aborted === true) no(new Error('cortado'));
      peticion.signal?.addEventListener('abort', () => {
        no(new Error('cortado'));
      });
    });
  });
  return pedidas;
}

describe('un servicio de fuera que no contesta', () => {
  it('se deja de esperar, con el fallo que toca', async () => {
    colgado();
    await expect(
      pedirConTiempo('https://ejemplo.test', {}, () => new GoogleNoContesta(504), 20),
    ).rejects.toBeInstanceOf(GoogleNoContesta);
  });

  it('sin poder llegar a él, lo mismo: el correo, Google y Stripe lo saben explicar', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));
    await expect(
      correoDeResend('clave')?.mandar({ para: 'a@b.test', asunto: 'a', texto: 'a', html: 'a' }),
    ).rejects.toBeInstanceOf(CorreoNoSale);
    await expect(lugaresDeGoogle('clave')?.ficha('id', null)).rejects.toBeInstanceOf(
      GoogleNoContesta,
    );
    await expect(pagosDeStripe('sk_test_x')?.leerSuscripcion('sub_1')).rejects.toBeInstanceOf(
      StripeNoContesta,
    );
  });

  it('toda petición a la calle lleva su tiempo máximo', async () => {
    const sinLimite: string[] = [];
    for (const nombre of await readdir(SERVIDOR, { recursive: true })) {
      if (!nombre.endsWith('.ts') || /prueba|node_modules/.test(nombre)) continue;
      const texto = await readFile(join(SERVIDOR, nombre), 'utf8');
      for (const trozo of texto.split(/\bfetch\(/).slice(1)) {
        if (!/signal/.test(trozo.slice(0, 1200))) sinLimite.push(nombre);
      }
    }
    expect(sinLimite).toEqual([]);
    // Lee cientos de ficheros: con toda la batería a la vez, pasa de los cinco segundos de siempre.
  }, 30_000);
});
