import { describe, expect, it } from 'vitest';
import {
  aBase64,
  COMO_DE_SIEMPRE,
  elJustificanteEnPapel,
  elTicketEnPapel,
  laCuentaEnPapel,
  type ComoSeLeHabla,
  type ElLogoDelTicket,
  type PapelCompuesto,
  type PuntosDelLogo,
} from '@estook/dominio';
import { comoSeManda } from './idiomas.ts';
import { AIRE_DEL_LOGO } from './logo.ts';

/** **El logo en el ticket** (0280): dónde sale, en qué idiomas y cuándo no. */

const puntos = (anchoEnBytes: number, alto: number, byte: number): PuntosDelLogo => ({
  anchoEnBytes,
  alto,
  filas: aBase64(new Uint8Array(anchoEnBytes * alto).fill(byte)),
});
const EL_LOGO: ElLogoDelTicket = {
  sitio: 'arriba',
  para80: puntos(4, 130, 0xaa),
  para58: puntos(2, 10, 0xbb),
};
const AL_FINAL: ElLogoDelTicket = { ...EL_LOGO, sitio: 'al_final' };
const QUE_SACA_IMAGENES: ComoSeLeHabla = { ...COMO_DE_SIEMPRE, imagenes: true };

const empresa = {
  local: 'La Marina',
  nombre: 'La Marina, S.L.',
  nif: 'B00000000',
  domicilio: 'Calle',
};
const EL_TICKET = {
  empresa,
  numero: 'T-1',
  cuando: '02/01/2027 14:31',
  donde: 'Mesa 4',
  lineas: [{ cantidad: 1, nombre: 'Caña', importeCentimos: 250 }],
  impuestos: [],
  totalCentimos: 250,
  qr: 'https://estook.com/qr',
  pruebas: false,
  copia: false,
};
const TICKET = elTicketEnPapel(EL_TICKET);

/** `GS v 0`: una tanda de imagen en ESC/POS. */
const TANDA = [0x1d, 0x76, 0x30, 0];
const dondeVa = (bytes: Uint8Array, que: readonly number[], desde = 0): number => {
  for (let i = desde; i <= bytes.length - que.length; i++) {
    if (que.every((b, k) => bytes[i + k] === b)) return i;
  }
  return -1;
};
const enLetras = (texto: string) => Array.from(texto, (l) => l.charCodeAt(0));

function bytesDe(
  papel: PapelCompuesto,
  logo: ElLogoDelTicket | null,
  como = QUE_SACA_IMAGENES,
  ancho: 58 | 76 | 80 = 80,
  camino: 'red' | 'serie' | 'usb' = 'red',
): Uint8Array {
  const manda = comoSeManda(papel, como, ancho, camino, logo);
  if (manda.como !== 'bytes') throw new Error(`Va como ${manda.como}`);
  return manda.bytes;
}

describe('en letra', () => {
  it('arriba: detrás del QR de Hacienda y encima del nombre del local', () => {
    const bytes = bytesDe(TICKET, EL_LOGO);
    const logo = dondeVa(bytes, TANDA);
    expect(logo).toBeGreaterThan(dondeVa(bytes, enLetras('QR tributario')));
    expect(logo).toBeGreaterThan(dondeVa(bytes, enLetras('VERI*FACTU')));
    expect(logo).toBeLessThan(dondeVa(bytes, enLetras('La Marina')));
  });

  it('al final: detrás de todo y antes de cortar', () => {
    const bytes = bytesDe(TICKET, AL_FINAL);
    const logo = dondeVa(bytes, TANDA);
    expect(logo).toBeGreaterThan(dondeVa(bytes, enLetras('TOTAL')));
    expect(logo).toBeLessThan(dondeVa(bytes, [0x1b, 0x64, 4, 0x1d, 0x56]));
  });

  it('centrado, con su aire, y en tandas de 128 filas que cuadran con lo que dicen', () => {
    const bytes = bytesDe(TICKET, EL_LOGO);
    const alto = 130 + 2 * AIRE_DEL_LOGO;
    // 72 bytes de papel y 4 de logo: 34 de margen.
    const primera = dondeVa(bytes, TANDA);
    expect([...bytes.slice(primera + 4, primera + 8)]).toEqual([38, 0, 128, 0]);
    const segunda = primera + 8 + 38 * 128;
    expect([...bytes.slice(segunda, segunda + 8)]).toEqual([...TANDA, 38, 0, alto - 128, 0]);
    const fila = primera + 8 + 38 * AIRE_DEL_LOGO;
    expect([...bytes.slice(fila, fila + 38)]).toEqual([
      ...Array.from({ length: 34 }, () => 0),
      0xaa,
      0xaa,
      0xaa,
      0xaa,
    ]);
  });

  it('quitando el logo, es byte a byte el ticket de siempre', () => {
    const con = bytesDe(TICKET, EL_LOGO);
    const sin = bytesDe(TICKET, null);
    const desde = dondeVa(con, TANDA);
    const ocupa = con.length - sin.length;
    expect([...con.slice(0, desde), ...con.slice(desde + ocupa)]).toEqual([...sin]);
  });

  it('en el papel de 58 va el suyo', () => {
    const bytes = bytesDe(TICKET, EL_LOGO, QUE_SACA_IMAGENES, 58);
    const primera = dondeVa(bytes, TANDA);
    expect([...bytes.slice(primera + 4, primera + 8)]).toEqual([25, 0, 10 + 2 * AIRE_DEL_LOGO, 0]);
  });

  it('en una Star, entra en el modo de imagen, sale, y vuelve a poner su tabla', () => {
    const bytes = bytesDe(TICKET, EL_LOGO, { ...QUE_SACA_IMAGENES, idioma: 'star_linea' });
    const entra = dondeVa(bytes, [0x1b, 0x2a, 0x72, 0x41]);
    const sale = dondeVa(bytes, [0x1b, 0x2a, 0x72, 0x42, 0x1b, 0x1d, 0x74, 4]);
    expect(entra).toBeGreaterThan(0);
    expect(sale).toBeGreaterThan(entra);
    expect(sale).toBeLessThan(dondeVa(bytes, enLetras('La Marina')));
  });
});

describe('dibujado', () => {
  it('va como un renglón más, en su sitio', () => {
    for (const como of [
      { ...QUE_SACA_IMAGENES, letras: 'imagen' as const },
      { ...COMO_DE_SIEMPRE, idioma: 'star_grafico' as const },
      { ...COMO_DE_SIEMPRE, idioma: 'controlador' as const },
    ]) {
      const manda = comoSeManda(TICKET, como, 80, 'usb', EL_LOGO);
      if (manda.como !== 'imagen' && manda.como !== 'pagina') throw new Error(manda.como);
      const renglones = manda.papel.trozos[0]?.renglones ?? [];
      const logo = renglones.findIndex((r) => r.tipo === 'logo');
      expect(renglones[logo]).toMatchObject({ anchoEnBytes: 4, alto: 130 });
      expect(renglones[logo + 1]).toMatchObject({ tipo: 'texto', texto: 'La Marina' });
    }
  });
});

describe('sale sin él', () => {
  const SIN = bytesDe(TICKET, null);
  it('por una de impacto, por el puerto serie y por una que no se sabe si saca imágenes', () => {
    expect(dondeVa(bytesDe(TICKET, EL_LOGO, QUE_SACA_IMAGENES, 76), TANDA)).toBe(-1);
    expect(bytesDe(TICKET, EL_LOGO, QUE_SACA_IMAGENES, 80, 'serie')).toEqual(SIN);
    expect(bytesDe(TICKET, EL_LOGO, COMO_DE_SIEMPRE)).toEqual(SIN);
  });

  it('si los puntos no cuadran con lo que dicen medir: lo que sobra serían órdenes', () => {
    const roto = { ...EL_LOGO, para80: { ...EL_LOGO.para80, alto: 129 } };
    expect(bytesDe(TICKET, roto)).toEqual(SIN);
    expect(bytesDe(TICKET, { sitio: 'arriba' } as unknown as ElLogoDelTicket)).toEqual(SIN);
  });

  it('en una devolución, en la cuenta y en la cocina', () => {
    const devolucion = elTicketEnPapel({
      ...EL_TICKET,
      rectifica: { numero: 'T-1', motivo: 'Devolución' },
    });
    const cuenta = laCuentaEnPapel({
      local: 'La Marina',
      mesa: 'Mesa 4',
      personas: 2,
      camarero: 'Sara',
      cuando: '02/01/2027 14:31',
      lineas: EL_TICKET.lineas,
      totalCentimos: 250,
      copia: false,
      yaPagadoCentimos: 0,
    });
    for (const logo of [EL_LOGO, AL_FINAL]) {
      for (const papel of [devolucion, cuenta]) {
        expect(dondeVa(bytesDe(papel, logo), TANDA)).toBe(-1);
      }
    }
  });
});

it('también sale en el justificante que se da sin internet', () => {
  const papel = elJustificanteEnPapel({
    empresa,
    cuando: '02/01/2027 14:31',
    donde: 'Mesa 4',
    lineas: EL_TICKET.lineas,
    totalCentimos: 250,
    codigo: 'J-0123456789',
    pruebas: false,
    sinInternet: true,
  });
  expect(dondeVa(bytesDe(papel, EL_LOGO), TANDA)).toBeGreaterThan(0);
  expect(dondeVa(bytesDe(papel, AL_FINAL), TANDA)).toBeGreaterThan(0);
});

it('el de «Probarlo» viaja en el papel y manda sobre el guardado', () => {
  const papel = { ...TICKET, logo: { ...AL_FINAL, para80: puntos(6, 8, 0xcc) } };
  const bytes = bytesDe(papel, EL_LOGO);
  const logo = dondeVa(bytes, TANDA);
  expect(logo).toBeGreaterThan(dondeVa(bytes, enLetras('TOTAL')));
  expect(bytes[logo + 4]).toBe(33 + 6);
});
