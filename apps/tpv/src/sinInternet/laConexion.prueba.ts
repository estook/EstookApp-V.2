import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as LaConexion from './laConexion.ts';

/**
 * **Qué es lo que falla** (0220): el internet del local, o Estook. Cada prueba, con el módulo recién cargado
 * y una ventana de mentira.
 */
let conexion: typeof LaConexion;
let laWeb: ReturnType<typeof vi.fn>;
let hayRed: boolean;
const alIrse: (() => void)[] = [];

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  hayRed = true;
  alIrse.length = 0;
  laWeb = vi.fn(() => Promise.resolve({ ok: true }));
  vi.stubGlobal('fetch', laWeb);
  vi.stubGlobal('window', {
    addEventListener: (cual: string, f: () => void) => {
      if (cual === 'offline') alIrse.push(f);
    },
  });
  vi.stubGlobal('document', { baseURI: 'https://estook.com/tpv/' });
  vi.stubGlobal('navigator', {
    get onLine() {
      return hayRed;
    },
  });
  conexion = await import('./laConexion.ts');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pasa = () => vi.advanceTimersByTimeAsync(0);

describe('qué es lo que falla', () => {
  it('contesta otro en lugar de Estook: es Estook, sin preguntar a nadie', async () => {
    conexion.marcarLaConexion(false, true);
    await pasa();
    expect(conexion.estamosSinInternet()).toBe(true);
    expect(conexion.loQueFalla()).toBe('estook');
    expect(laWeb).not.toHaveBeenCalled();
  });

  it('no contesta nadie, y la web sí: es Estook', async () => {
    conexion.marcarLaConexion(false);
    expect(conexion.loQueFalla()).toBe('internet');
    await pasa();
    expect(conexion.loQueFalla()).toBe('estook');
    // Con HEAD y sin guardar: el trabajador de servicio contestaría desde lo guardado.
    expect(String(laWeb.mock.calls[0]?.[0])).toBe('https://estook.com/tpv/manifest.webmanifest');
    expect(laWeb.mock.calls[0]?.[1]).toMatchObject({ method: 'HEAD', cache: 'no-store' });
  });

  it('no contesta nadie, ni la web: es el internet del local, como siempre', async () => {
    laWeb.mockRejectedValue(new TypeError('Failed to fetch'));
    conexion.marcarLaConexion(false);
    await pasa();
    expect(conexion.loQueFalla()).toBe('internet');
  });

  it('sin red en el aparato ni se pregunta; y si la red se va después, deja de ser Estook', async () => {
    hayRed = false;
    conexion.marcarLaConexion(false);
    await pasa();
    expect(laWeb).not.toHaveBeenCalled();
    expect(conexion.loQueFalla()).toBe('internet');

    hayRed = true;
    conexion.marcarLaConexion(false, true);
    expect(conexion.loQueFalla()).toBe('estook');
    for (const f of alIrse) f();
    expect(conexion.loQueFalla()).toBe('internet');
  });

  it('se pregunta como mucho cada diez segundos, y al volver Estook se olvida', async () => {
    for (let i = 0; i < 5; i += 1) conexion.marcarLaConexion(false);
    await pasa();
    expect(laWeb).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    laWeb.mockRejectedValue(new TypeError('Failed to fetch'));
    conexion.marcarLaConexion(false);
    await pasa();
    expect(laWeb).toHaveBeenCalledTimes(2);
    expect(conexion.loQueFalla()).toBe('internet');
    conexion.marcarLaConexion(true);
    expect(conexion.estamosSinInternet()).toBe(false);
  });
});

describe('los textos no culpan a internet si lo caído es Estook', () => {
  it.each([
    [
      'Sin internet, la caja la abre quien la lleva.',
      'Estook no responde: la caja la abre quien la lleva.',
    ],
    ['Sin internet: el PIN lo mira la caja', 'Estook no responde: el PIN lo mira la caja'],
    [
      'Sin conexión: entra quien ya entró hoy en este aparato.',
      'Estook no responde: entra quien ya entró hoy en este aparato.',
    ],
    [
      'Sin internet. Todo sigue funcionando en el local',
      'Estook no responde. Todo sigue funcionando en el local',
    ],
    ['Sin internet', 'Estook no responde'],
    ['Sin internet no se puede cobrar aquí', 'Estook no responde y no se puede cobrar aquí'],
    ['Sin internet y sin llegar a la caja.', 'Estook no responde, y sin llegar a la caja.'],
    ['Cóbralo cuando vuelva internet.', 'Cóbralo cuando vuelva Estook.'],
    ['Guardado: P2 se marcha al volver internet', 'Guardado: P2 se marcha al volver Estook'],
  ])('«%s»', (deSiempre, conEstookCaido) => {
    expect(conexion.segunLoQueFalla(deSiempre, 'internet')).toBe(deSiempre);
    expect(conexion.segunLoQueFalla(deSiempre, 'estook')).toBe(conEstookCaido);
  });
});
