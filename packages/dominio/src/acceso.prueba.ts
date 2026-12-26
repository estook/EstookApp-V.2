import { describe, expect, it } from 'vitest';
import {
  REQUISITOS_DE_LA_CLAVE,
  claveDeUnSoloUso,
  porQueNoValeLaClave,
  porQueNoValeLaTemporal,
} from './acceso.ts';

const falta = (clave: string) =>
  REQUISITOS_DE_LA_CLAVE.filter((r) => !r.cumple(clave)).map((r) => r.codigo);

describe('lo que se le pide a una contraseña nueva (0227)', () => {
  it('más de diez caracteres, una mayúscula, un número y un símbolo', () => {
    expect(porQueNoValeLaClave('Tortilla-26')).toBeNull(); // once
    expect(falta('Tortilla-2')).toEqual(['largo']); // diez
    expect(falta('tortilla-26')).toEqual(['mayuscula']);
    expect(falta('Tortilla-de')).toEqual(['numero']);
    expect(falta('Tortilla026')).toEqual(['simbolo']);
    expect(falta('')).toEqual(['largo', 'mayuscula', 'numero', 'simbolo']);
  });

  it('dice todo lo que le falta, de una vez', () => {
    expect(porQueNoValeLaClave('la cocina cierra')).toBe(
      'A tu contraseña le falta una mayúscula, un número y un símbolo.',
    );
  });

  it('las tildes y la Ñ son letras, también si el teclado las manda partidas', () => {
    expect(falta('ñandú con patatas 26')).toEqual(['mayuscula', 'simbolo']);
    expect(falta('Ñandú con patatas 26')).toEqual(['simbolo']);
    expect(falta('Ñandú con patatas 26'.normalize('NFD'))).toEqual(['simbolo']);
    // Partida ocupa más, pero cuenta lo mismo: diez letras no son once.
    expect(falta('Ñáéíóú-26a'.normalize('NFD'))).toEqual(['largo']);
  });

  it('el espacio vale, pero no es un símbolo', () => {
    expect(falta('Tortilla de 26')).toEqual(['simbolo']);
    expect(porQueNoValeLaClave('Tortilla de 26!')).toBeNull();
  });

  it('las de siempre siguen sin valer, aunque se les añada lo que falta', () => {
    for (const clave of ['Contraseña1!', 'Contrasena2026!', 'Password123!', 'Restaurante-1']) {
      expect(porQueNoValeLaClave(clave), clave).toMatch(/primeras que se prueban/);
    }
    expect(porQueNoValeLaClave('A1234567890!')).toMatch(/primeras que se prueban/);
  });

  it('ni el mismo carácter repetido', () => {
    expect(porQueNoValeLaClave('Aaaaaaaaaa1!')).toMatch(/mismo carácter/);
  });
});

describe('la temporal que da un encargado', () => {
  it('son cinco palabras, y no se le pide nada más', () => {
    for (let i = 0; i < 30; i++) expect(porQueNoValeLaTemporal(claveDeUnSoloUso())).toBeNull();
    expect(porQueNoValeLaTemporal('corta')).not.toBeNull();
    expect(porQueNoValeLaTemporal('aaaaaaaaaaaa')).not.toBeNull();
    expect(porQueNoValeLaTemporal('1234567890')).not.toBeNull();
  });
});
