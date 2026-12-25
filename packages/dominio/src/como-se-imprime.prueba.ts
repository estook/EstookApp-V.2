import { describe, expect, it } from 'vitest';
import {
  COMO_DE_SIEMPRE,
  elAncho,
  elIdiomaPorElNombre,
  elIdiomaSiguiente,
  laMacLimpia,
  lasColumnas,
  leerElComo,
  porDondeVa,
} from './como-se-imprime.ts';

describe('cómo se le habla a cada impresora (0179)', () => {
  it('lo de antes, o lo que no se entiende, es lo de siempre: ESC/POS, en letra, la 858', () => {
    expect(leerElComo({})).toEqual(COMO_DE_SIEMPRE);
    expect(leerElComo(null)).toEqual(COMO_DE_SIEMPRE);
    expect(leerElComo({ idioma: 'klingon', tabla: 437, cajon: 'sí' })).toEqual(COMO_DE_SIEMPRE);
  });

  it('se lee lo que vale, y la huella limpia', () => {
    expect(
      leerElComo({
        idioma: 'star_grafico',
        letras: 'imagen',
        tabla: '1252',
        cajon: { patilla: '5', sensor: 'abierto_bajo' },
        huella: {
          mac: '00-11-62-AB-CD-EF',
          usb: { vid: '0519', pid: '0003', serie: '' },
          bluetooth: 'nada',
        },
      }),
    ).toEqual({
      idioma: 'star_grafico',
      letras: 'imagen',
      // Lo que sacó bien la línea dibujada de su prueba sabe imágenes: puede tachar (0218).
      imagenes: true,
      tabla: '1252',
      cajon: { patilla: '5', sensor: 'abierto_bajo' },
      huella: { mac: '00:11:62:ab:cd:ef', usb: { vid: '0519', pid: '0003', serie: null } },
    });
  });

  it('una MAC vacía o de todos no es una huella', () => {
    expect(laMacLimpia('00:00:00:00:00:00')).toBeNull();
    expect(laMacLimpia('ff-ff-ff-ff-ff-ff')).toBeNull();
    expect(laMacLimpia('64:eb:8c:01:02:03')).toBe('64:eb:8c:01:02:03');
  });

  it('el idioma por su nombre: las Star de siempre, las TSP100, las de impacto y las chinas', () => {
    expect(elIdiomaPorElNombre('EPSON TM-T20III Receipt')).toEqual({
      idioma: 'escpos',
      conocida: true,
      impacto: false,
    });
    expect(elIdiomaPorElNombre('Star TSP143IIIW')).toMatchObject({ idioma: 'star_grafico' });
    expect(elIdiomaPorElNombre('Star TSP654II')).toMatchObject({ idioma: 'star_linea' });
    expect(elIdiomaPorElNombre('Star SP742')).toMatchObject({
      idioma: 'star_linea',
      impacto: true,
    });
    expect(elIdiomaPorElNombre('EPSON TM-U220B')).toMatchObject({
      idioma: 'escpos',
      impacto: true,
    });
    expect(elIdiomaPorElNombre('XP-Q200')).toEqual({
      idioma: 'escpos',
      conocida: false,
      impacto: false,
    });
    expect(elIdiomaPorElNombre(null).conocida).toBe(false);
  });

  it('si no sale nada, el idioma siguiente; probados todos, ninguno', () => {
    expect(elIdiomaSiguiente(['escpos'])).toBe('star_linea');
    expect(elIdiomaSiguiente(['escpos', 'star_linea'])).toBe('star_grafico');
    expect(elIdiomaSiguiente(['escpos', 'star_linea', 'star_grafico'])).toBeNull();
  });

  it('el papel: 58, 76 y 80 mm, con sus columnas; por dónde va, en palabras', () => {
    expect([58, 76, 80, 112].map((mm) => lasColumnas(elAncho(mm)))).toEqual([32, 40, 48, 48]);
    expect(porDondeVa('red', true)).toBe('por wifi');
    expect(porDondeVa('usb')).toBe('por USB');
    expect(porDondeVa('opos')).toBe('en el TPV');
  });
});
