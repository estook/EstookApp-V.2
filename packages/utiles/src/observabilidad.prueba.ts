import { describe, expect, it } from 'vitest';
import { sinLoDeNadie } from './observabilidad.ts';

describe('lo que va a Sentry desde las apps, sin nada de nadie (0219)', () => {
  it('la dirección IP no se apunta, y de quién era solo queda su identificador', () => {
    expect(
      sinLoDeNadie({ user: { id: 'p-1', email: 'ana@bar.es', ip_address: '{{auto}}' } } as never),
    ).toMatchObject({ user: { id: 'p-1', ip_address: null } });
    expect(sinLoDeNadie({ user: { email: 'ana@bar.es' } } as never)).toEqual({
      user: { ip_address: null },
    });
    // Sin decirlo, Sentry la deduce de la conexión: hay que mandarla vacía también sin nadie dentro.
    expect(sinLoDeNadie({})).toEqual({ user: { ip_address: null } });
  });

  it('ni correos, ni teléfonos, ni lo que se buscaba', () => {
    const limpio = sinLoDeNadie({
      message: 'no va para ana@bar.es',
      request: { url: 'https://estook.com/app/?busca=Ana' },
      exception: { values: [{ type: 'Error', value: 'el 600 123 456 no vale' }] },
      breadcrumbs: [
        { message: 'ana@bar.es', data: { url: '/api/v1/consultas/buscar?texto=Ana', estado: 200 } },
      ],
    });
    const texto = JSON.stringify(limpio);
    expect(texto).not.toMatch(/ana@|busca=|texto=|600/i);
    expect(limpio.breadcrumbs[0]?.data).toEqual({ url: '/api/v1/consultas/buscar', estado: 200 });
    expect(limpio.exception.values[0]?.type).toBe('Error');
  });
});
