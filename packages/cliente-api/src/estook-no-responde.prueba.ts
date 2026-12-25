import { describe, expect, it } from 'vitest';
import { crearCliente } from './index.ts';

/** Lo que contesta quien va delante de Estook cuando Estook está caído (0219). */
function contesta(estado: number, cuerpo: string) {
  return crearCliente({
    base: 'https://api',
    pedir: () => Promise.resolve(new Response(cuerpo, { status: estado })),
  });
}

describe('Estook caído, con internet en el local', () => {
  it.each([
    [502, '<html>Bad gateway</html>'],
    [503, '{"code":"BOOT_ERROR","message":"Function failed to start"}'],
    [504, ''],
  ])('%i de quien va delante: es como no tener conexión, y se sigue sin Estook', async (n, c) => {
    expect(await contesta(n, c).ejecutar('cobrar', {})).toMatchObject({
      ok: false,
      error: { codigo: 'sin_conexion', quePasa: 'Estook no responde.' },
    });
  });

  it('si contesta Estook, manda lo que dice Estook', async () => {
    const error = { codigo: 'fallo_nuestro', quePasa: 'x', queSePuedeHacer: 'y', boton: null };
    expect(await contesta(503, JSON.stringify({ error })).ejecutar('cobrar', {})).toMatchObject({
      error: { codigo: 'fallo_nuestro' },
    });
  });

  it('lo que se rompe por dentro no se repite sin fin: sigue siendo un fallo', async () => {
    expect(await contesta(546, '{"code":"WORKER_LIMIT"}').ejecutar('cobrar', {})).toMatchObject({
      error: { codigo: 'fallo_nuestro' },
    });
  });
});
