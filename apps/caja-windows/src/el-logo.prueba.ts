import { describe, expect, it } from 'vitest';
import { COMO_DE_SIEMPRE, type ElLogoDelTicket, type PapelCompuesto } from '@estook/dominio';
import { LosCaminos, type LosCaminosDeFuera } from './los-caminos.ts';
import { ElLogoDeLaCaja, pedirConLaVersionDelLogo } from './el-logo.ts';

/** **El logo del ticket, en el disco de la caja** (0280). */
const LOGO: ElLogoDelTicket = {
  sitio: 'arriba',
  para80: { anchoEnBytes: 1, alto: 3, filas: 'AAAA' },
  para58: { anchoEnBytes: 1, alto: 3, filas: 'AAAA' },
};

function unDisco(dentro: string | null = null) {
  const disco = { dentro };
  return {
    disco,
    manos: {
      leer: () => disco.dentro,
      guardar: (texto: string) => {
        disco.dentro = texto;
      },
    },
  };
}

describe('el logo de la caja', () => {
  it('lo que baja queda en el disco, y al abrirla sin internet sigue ahí', () => {
    const { manos } = unDisco();
    const antes = new ElLogoDeLaCaja(manos);
    expect(antes.laVersion('h1')).toBeNull();
    antes.saber('h1', { version: 'v1', logo: LOGO });
    const despues = new ElLogoDeLaCaja(manos);
    expect(despues.elDeAhora('h1')).toEqual(LOGO);
    expect(despues.laVersion('h1')).toBe('v1');
  });

  it('el que tiene vale si la API no dice nada, y se quita si dice que ya no hay', () => {
    const { manos } = unDisco();
    const caja = new ElLogoDeLaCaja(manos);
    caja.saber('h1', { version: 'v1', logo: LOGO });
    caja.saber('h1', undefined);
    expect(caja.elDeAhora('h1')).toEqual(LOGO);
    caja.saber('h1', { version: null, logo: null });
    expect(caja.elDeAhora('h1')).toBeNull();
    expect(new ElLogoDeLaCaja(manos).elDeAhora('h1')).toBeNull();
  });

  it('vinculada a otro local, el de antes no sale en sus tickets', () => {
    const { manos } = unDisco();
    const caja = new ElLogoDeLaCaja(manos);
    caja.saber('h1', { version: 'v1', logo: LOGO });
    expect(caja.elDeAhora('h2')).toBeNull();
    expect(caja.laVersion('h2')).toBeNull();
    expect(caja.elDeAhora(null)).toBeNull();
  });

  it('un disco roto, lleno o con otra cosa no para nada', () => {
    for (const dentro of ['{', 'null', '[]', '{"de":"h1","version":"v1","logo":{"sitio":"x"}}']) {
      expect(new ElLogoDeLaCaja(unDisco(dentro).manos).elDeAhora('h1')).toBeNull();
    }
    const caja = new ElLogoDeLaCaja({
      leer: () => {
        throw new Error('roto');
      },
      guardar: () => {
        throw new Error('lleno');
      },
    });
    caja.saber('h1', { version: 'v1', logo: LOGO });
    expect(caja.elDeAhora('h1')).toEqual(LOGO);
  });
});

describe('pedir la cola diciendo qué logo tiene', () => {
  const falla = (codigo: string) => ({ ok: false, error: { codigo } }) as const;

  it('con una API de antes, que no lo conoce, la pide como siempre: se sigue imprimiendo', async () => {
    const pedidas: unknown[] = [];
    const respuesta = await pedirConLaVersionDelLogo((logo) => {
      pedidas.push(logo);
      return Promise.resolve('logo' in logo ? falla('faltan_datos') : ({ ok: true } as const));
    }, 'v1');
    expect(respuesta.ok).toBe(true);
    expect(pedidas).toEqual([{ logo: 'v1' }, {}]);
  });

  it('otro fallo no se repite: lo decide la cola', async () => {
    let veces = 0;
    await pedirConLaVersionDelLogo(() => {
      veces += 1;
      return Promise.resolve(falla('aparato_retirado'));
    }, null);
    expect(veces).toBe(1);
  });
});

describe('al imprimir', () => {
  const TICKET: PapelCompuesto = {
    version: 1,
    piezas: [
      { tipo: 'texto', texto: 'La Marina', logoEncima: 'arriba' },
      { tipo: 'cortar', logoEncima: 'al_final' },
    ],
  };

  async function loQueSale(logo: () => ElLogoDelTicket | null): Promise<Uint8Array> {
    let salio = new Uint8Array();
    const fuera: LosCaminosDeFuera = {
      ayudante: null,
      mandarPorLaRed: (_, bytes) => {
        salio = Uint8Array.from(bytes);
        return Promise.resolve({ salio: true, porque: null });
      },
      papelPorLaRed: () => Promise.resolve('bien'),
      contestaEnLaRed: () => Promise.resolve(true),
      unBytePorLaRed: () => Promise.resolve(null),
      get logo() {
        return logo();
      },
    };
    const como = await new LosCaminos(fuera).mandar(
      {
        direccion: '192.168.1.50:9100',
        anchoMm: 80,
        como: { ...COMO_DE_SIEMPRE, imagenes: true },
      },
      TICKET,
    );
    expect(como.salio).toBe(true);
    return salio;
  }

  it('sale con el que tiene guardado', async () => {
    const con = await loQueSale(() => LOGO);
    const sin = await loQueSale(() => null);
    expect(con.length).toBeGreaterThan(sin.length);
  });

  it('**si el logo da guerra, el ticket sale igual, sin él**', async () => {
    const sin = await loQueSale(() => null);
    const roto = await loQueSale(() => {
      throw new Error('roto');
    });
    expect([...roto]).toEqual([...sin]);
  });
});
