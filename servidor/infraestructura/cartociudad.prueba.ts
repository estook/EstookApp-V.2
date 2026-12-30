import { afterEach, describe, expect, it, vi } from 'vitest';
import { callejeroDeCartoCiudad } from './cartociudad.ts';

/**
 * El callejero oficial (0257), sin salir a la red: con lo que contesta de verdad, leído de él el 30-dic-2026.
 */
const LOGRONO = { poblacion: 'Logroño', codigoPostal: '26001' };

const elMunicipio = {
  type: 'Municipio',
  address: 'Logroño',
  muni: 'Logroño',
  provinceCode: '26',
};
const portal = (via: string, numero: number, codigo: string, extra: object = {}) => ({
  type: 'portal',
  tip_via: 'CALLE',
  address: `CALLE ${via} ${String(numero)}, Logroño`,
  portalNumber: numero,
  noNumber: false,
  muni: 'Logroño',
  provinceCode: '26',
  postalCode: codigo,
  ...extra,
});

/** Contesta por orden, y apunta lo que se le ha preguntado. */
function contesta(...respuestas: readonly unknown[]) {
  const pedidas: URL[] = [];
  let n = 0;
  vi.stubGlobal('fetch', (direccion: string) => {
    pedidas.push(new URL(direccion));
    const toca = respuestas[Math.min(n, respuestas.length - 1)];
    n += 1;
    return toca instanceof Error
      ? Promise.reject(toca)
      : Promise.resolve(new Response(JSON.stringify(toca), { status: 200 }));
  });
  return pedidas;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buscar la calle en el callejero (0257)', () => {
  it('propone hasta tres, primero la del número escrito, y solo del municipio del local', async () => {
    const pedidas = contesta(
      [elMunicipio],
      [
        portal('MAYOR', 21, '26001'),
        portal('MAYOR', 12, '26001'),
        portal('MAYOR', 12, '26001'),
        portal('MAYOR', 9, '01001', { muni: 'Vitoria-Gasteiz' }),
        portal('MAYOR ALTA', 4, '26006'),
        portal('MAYOR BAJA', 5, '26006'),
      ],
    );
    expect(await callejeroDeCartoCiudad().buscar('mayor 12', LOGRONO)).toEqual([
      { texto: 'Calle Mayor, 12', codigoPostal: '26001' },
      { texto: 'Calle Mayor, 21', codigoPostal: '26001' },
      { texto: 'Calle Mayor Alta, 4', codigoPostal: '26006' },
    ]);
    expect(pedidas[1]?.searchParams.get('municipio_filter')).toBe('Logroño');
    // Solo viaja lo escrito.
    expect(pedidas[1]?.searchParams.get('q')).toBe('mayor 12');
  });

  it('el municipio se pregunta una vez', async () => {
    const pedidas = contesta([elMunicipio], [portal('MAYOR', 12, '26001')]);
    const callejero = callejeroDeCartoCiudad();
    await callejero.buscar('mayor 12', LOGRONO);
    await callejero.buscar('mayor 13', LOGRONO);
    expect(pedidas).toHaveLength(3);
  });

  it('las que se parecen a lo escrito, y no la del mismo número en otra calle', async () => {
    contesta(
      [elMunicipio],
      [
        portal('PRIMERO DE MAYO', 12, '26002'),
        portal('MAYOR', 120, '26001'),
        portal('MAYOR', 12, '26001'),
      ],
    );
    expect(
      (await callejeroDeCartoCiudad().buscar('mayor 12', LOGRONO)).map((c) => c.texto),
    ).toEqual(['Calle Mayor, 12', 'Calle Mayor, 120']);
  });

  it('«Palma de Mallorca» es Palma, la de su provincia', async () => {
    const pedidas = contesta(
      [],
      [
        { type: 'Municipio', muni: 'La Palma', provinceCode: '38' },
        { type: 'Municipio', muni: 'Palma', provinceCode: '07' },
      ],
      [portal('BLANQUERNA', 5, '07003', { address: 'CALLE BLANQUERNA 5, Palma', muni: 'Palma' })],
    );
    expect(
      await callejeroDeCartoCiudad().buscar('blanquerna 5', {
        poblacion: 'Palma de Mallorca',
        codigoPostal: '07003',
      }),
    ).toEqual([{ texto: 'Calle Blanquerna, 5', codigoPostal: '07003' }]);
    expect(pedidas[1]?.searchParams.get('q')).toBe('Palma');
  });

  it('si el pueblo no sale, se busca en su código postal, y de ahí se aprende cuál es', async () => {
    const pedidas = contesta(
      // El mismo nombre, en otra provincia: no vale.
      [{ ...elMunicipio, provinceCode: '45' }],
      [portal('MAYOR', 1, '26001')],
      [portal('MAYOR', 12, '26001')],
    );
    const callejero = callejeroDeCartoCiudad();
    expect(await callejero.buscar('mayor 1', LOGRONO)).toHaveLength(1);
    expect(pedidas[1]?.searchParams.get('cod_postal_filter')).toBe('26001');
    expect(await callejero.buscar('mayor 12', LOGRONO)).toHaveLength(1);
    expect(pedidas[2]?.searchParams.get('municipio_filter')).toBe('Logroño');
  });

  it('si no contesta, contesta mal o el local no dice de dónde es, no hay calles y no falla', async () => {
    contesta(new Error('sin red'));
    expect(await callejeroDeCartoCiudad().buscar('mayor 12', LOGRONO)).toEqual([]);
    contesta({ mensaje: 'otra cosa' });
    expect(await callejeroDeCartoCiudad().buscar('mayor 12', LOGRONO)).toEqual([]);
    const pedidas = contesta([]);
    expect(
      await callejeroDeCartoCiudad().buscar('mayor 12', { poblacion: null, codigoPostal: null }),
    ).toEqual([]);
    expect(pedidas).toHaveLength(0);
  });
});
