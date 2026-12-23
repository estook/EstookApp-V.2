import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CABECERA_REGION_DE_LA_BASE, crearCliente } from './index.ts';

/**
 * La región de la base (repaso del 16-oct, 0090): la API corría en París y la base
 * está en Irlanda. La app pide `x-region` **solo cuando la API dice** dónde está su
 * base: con una API de antes no se pide nada, y si algún día la petición no pasa por
 * esa cabecera, se olvida y se repite sin ella.
 */

function respuesta(region: string | null): Response {
  return new Response(JSON.stringify({ datos: { ok: true } }), {
    status: 200,
    headers: {
      'content-type': 'application/json',
      ...(region === null ? {} : { [CABECERA_REGION_DE_LA_BASE]: region }),
    },
  });
}

function cabecerasDe(llamada: unknown[]): Record<string, string> {
  return ((llamada[1] as RequestInit | undefined)?.headers ?? {}) as Record<string, string>;
}

describe('la región de la base', () => {
  it('con una API que no la dice, no se pide nunca', async () => {
    const pedir = vi.fn((_url: unknown, _init?: RequestInit) => Promise.resolve(respuesta(null)));
    const cliente = crearCliente({ base: 'https://api', pedir });
    await cliente.consultar('quien_soy');
    await cliente.consultar('lo_de_hoy');
    expect(pedir.mock.calls.map((l) => cabecerasDe(l)['x-region'])).toEqual([undefined, undefined]);
  });

  it('en cuanto la API la dice, se pide en las siguientes', async () => {
    const pedir = vi.fn((_url: unknown, _init?: RequestInit) =>
      Promise.resolve(respuesta('eu-west-1')),
    );
    const cliente = crearCliente({ base: 'https://api', pedir });
    await cliente.consultar('quien_soy');
    await cliente.consultar('lo_de_hoy');
    expect(pedir.mock.calls.map((l) => cabecerasDe(l)['x-region'])).toEqual([
      undefined,
      'eu-west-1',
    ]);
  });

  it('lo que no parece una región no se pide', async () => {
    const pedir = vi.fn((_url: unknown, _init?: RequestInit) =>
      Promise.resolve(respuesta('<script>')),
    );
    const cliente = crearCliente({ base: 'https://api', pedir });
    await cliente.consultar('quien_soy');
    await cliente.consultar('lo_de_hoy');
    expect(cabecerasDe(pedir.mock.calls[1] ?? [])['x-region']).toBeUndefined();
  });

  it('si con ella la petición no sale, se olvida y se repite sin ella', async () => {
    let veces = 0;
    const pedir = vi.fn((_url: unknown, init?: RequestInit) => {
      veces += 1;
      const conRegion = (init?.headers as Record<string, string>)['x-region'] !== undefined;
      if (conRegion) return Promise.reject(new TypeError('Failed to fetch'));
      return Promise.resolve(respuesta(veces === 1 ? 'eu-west-1' : null));
    });
    const cliente = crearCliente({ base: 'https://api', pedir });
    await cliente.consultar('quien_soy');
    const segunda = await cliente.consultar('lo_de_hoy');
    expect(segunda.ok).toBe(true);
    expect(pedir.mock.calls.map((l) => cabecerasDe(l)['x-region'])).toEqual([
      undefined,
      'eu-west-1',
      undefined,
    ]);
  });
});

/**
 * **Y se recuerda en el aparato, y va en la dirección** (0205). La primera petición de cada vez que se
 * abría la app iba a París, y la pregunta del navegador antes de cada dirección nueva (`OPTIONS`), siempre.
 */
describe('la región, recordada y en la dirección', () => {
  let guardado = new Map<string, string>();
  beforeEach(() => {
    guardado = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => guardado.set(k, v),
      removeItem: (k: string) => guardado.delete(k),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const API = 'https://api';
  const direcciones = (pedir: { mock: { calls: unknown[][] } }) =>
    pedir.mock.calls.map((l) => String(l[0]).replace(`${API}/v1`, ''));
  const contestando = (region: string | null) =>
    vi.fn((_url: unknown, _init?: RequestInit) => Promise.resolve(respuesta(region)));

  it('al volver a abrir, ya la primera la lleva', async () => {
    await crearCliente({ base: API, pedir: contestando('eu-west-1') }).consultar('quien_soy');
    const pedir = contestando('eu-west-1');
    const otraVez = crearCliente({ base: API, pedir });
    await otraVez.consultar('quien_soy');
    await otraVez.ejecutar('cobrar', {});
    expect(cabecerasDe(pedir.mock.calls[0] ?? [])['x-region']).toBe('eu-west-1');
    // En un `GET` lo de detrás de la «?» es de la consulta: ahí solo va en la cabecera.
    expect(direcciones(pedir)).toEqual([
      '/consultas/quien_soy',
      '/comandos/cobrar?forceFunctionRegion=eu-west-1',
    ]);
  });

  it('la de una API no vale para otra, ni vale cualquier cosa guardada', async () => {
    for (const loGuardado of ['https://otra eu-west-1', `${API} cualquier-cosa`, 'eu-west-1', '']) {
      guardado.set('estook.region', loGuardado);
      const pedir = contestando(null);
      await crearCliente({ base: API, pedir }).ejecutar('cobrar', {});
      expect(direcciones(pedir)).toEqual(['/comandos/cobrar']);
      expect(cabecerasDe(pedir.mock.calls[0] ?? [])['x-region']).toBeUndefined();
    }
  });

  it('sabida la región, una consulta sola va siempre a la misma dirección', async () => {
    guardado.set('estook.region', `${API} eu-west-1`);
    const pedir = vi.fn((_url: unknown, _init?: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ datos: [{ datos: { va: 'bien' } }] }))),
    );
    const cliente = crearCliente({ base: API, pedir, juntar: true });
    const una = await cliente.consultar('la_mesa', { cuenta_id: 'una' });
    const otra = await cliente.consultar('la_mesa', { cuenta_id: 'otra' });
    expect([una, otra].map((r) => r.ok && r.datos)).toEqual([{ va: 'bien' }, { va: 'bien' }]);
    expect(new Set(direcciones(pedir))).toEqual(
      new Set(['/consultas/varias?forceFunctionRegion=eu-west-1']),
    );
  });

  it('si no se puede llegar a ella, se olvida, y el comando se repite con la misma clave', async () => {
    guardado.set('estook.region', `${API} eu-west-1`);
    const pedir = vi.fn((url: unknown, _init?: RequestInit) =>
      String(url).includes('forceFunctionRegion')
        ? Promise.reject(new TypeError('Failed to fetch'))
        : Promise.resolve(respuesta(null)),
    );
    const cobrado = await crearCliente({ base: API, pedir }).ejecutar('cobrar', {});
    expect(cobrado.ok).toBe(true);
    const claves = pedir.mock.calls.map((l) => cabecerasDe(l)['x-idempotencia']);
    expect(claves).toHaveLength(2);
    expect(new Set(claves).size).toBe(1);
    expect(guardado.has('estook.region')).toBe(false);
  });

  it('si contesta lo de delante y no Estook, la siguiente no insiste en ella', async () => {
    guardado.set('estook.region', `${API} eu-west-1`);
    const pedir = vi.fn((_url: unknown, _init?: RequestInit) =>
      Promise.resolve(new Response('<html>503</html>', { status: 503 })),
    );
    const cliente = crearCliente({ base: API, pedir });
    await cliente.ejecutar('cobrar', {});
    await cliente.ejecutar('cobrar', {});
    expect(direcciones(pedir)).toEqual([
      '/comandos/cobrar?forceFunctionRegion=eu-west-1',
      '/comandos/cobrar',
    ]);
  });
});
