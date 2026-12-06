import { describe, expect, it, vi } from 'vitest';
import { crearCliente, laReferencia } from './index.ts';

/**
 * **El código de lo que se nos rompe** (0166; Richi, 6-dic: «error y un número de identificación
 * del error para que lo sepas»). Un fallo nuestro lleva en su detalle los ocho primeros caracteres
 * del hilo de la petición, el mismo que Sentry guarda como `correlacion_id`. Lo demás no lo lleva:
 * «La caja ya está abierta» no es un fallo que buscar.
 */

function conError(codigo: string): Response {
  return new Response(
    JSON.stringify({
      error: { codigo, quePasa: 'Algo', queSePuedeHacer: 'Otra cosa', boton: null },
    }),
    {
      status: codigo === 'fallo_nuestro' ? 500 : 422,
      headers: { 'content-type': 'application/json' },
    },
  );
}

describe('la referencia de un fallo', () => {
  it('son los ocho primeros caracteres del hilo, sin guiones', () => {
    expect(laReferencia('3f9a1c2e-7b4d-4c1a-9e2f-0a1b2c3d4e5f')).toBe('3f9a1c2e');
    expect(laReferencia('3f9a-1c2e-7b4d')).toBe('3f9a1c2e');
  });

  it('un fallo nuestro la lleva, y es la de su hilo', async () => {
    const cliente = crearCliente({
      base: 'https://api',
      pedir: vi.fn(() => Promise.resolve(conError('fallo_nuestro'))),
    });
    const respuesta = await cliente.ejecutar('abrir_caja', {});
    expect(respuesta.ok).toBe(false);
    if (respuesta.ok) return;
    expect(respuesta.error.detalle?.['referencia']).toBe(laReferencia(respuesta.correlacionId));
  });

  it('un error de los de siempre no la lleva', async () => {
    const cliente = crearCliente({
      base: 'https://api',
      pedir: vi.fn(() => Promise.resolve(conError('faltan_datos'))),
    });
    const respuesta = await cliente.ejecutar('abrir_caja', {});
    if (respuesta.ok) throw new Error('tenía que fallar');
    expect(respuesta.error.detalle?.['referencia']).toBeUndefined();
  });
});
