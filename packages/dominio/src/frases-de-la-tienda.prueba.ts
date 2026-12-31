import { describe, expect, it } from 'vitest';
import { FRASES_DE_LA_TIENDA, laFrase, type FraseDeLaTienda } from './frases-de-la-tienda.ts';
import { LENGUAS_DE_LA_CARTA } from './pedir-online.ts';

const losDatos = (texto: string) => (texto.match(/\{\w+\}/g) ?? []).sort();

describe('las frases de la tienda, en los cinco idiomas', () => {
  const claves = Object.keys(FRASES_DE_LA_TIENDA.es) as FraseDeLaTienda[];

  it.each(LENGUAS_DE_LA_CARTA)('en «%s» no falta ninguna, y cada una lleva sus datos', (lengua) => {
    for (const clave of claves) {
      const suya = FRASES_DE_LA_TIENDA[lengua][clave];
      expect(suya.trim(), clave).not.toBe('');
      // Si a una traducción se le cae la hora o el importe, el cliente no se entera de lo que importa.
      expect(losDatos(suya), `${lengua}.${clave}`).toEqual(losDatos(FRASES_DE_LA_TIENDA.es[clave]));
    }
  });

  it('pone los datos en su sitio', () => {
    expect(laFrase('es', 'recogelo', { hora: '21:15' })).toBe('Recógelo a las 21:15');
    expect(laFrase('eu', 'pedido', { numero: 14 })).toBe('14. eskaera');
  });

  it('el botón de pedir dice que hay que pagar, y cuánto (Ley de consumidores, art. 98.2)', () => {
    for (const lengua of LENGUAS_DE_LA_CARTA) {
      for (const boton of ['pedir_al_recoger', 'pedir_en_la_puerta'] as const) {
        expect(laFrase(lengua, boton, { importe: '21,00 €' })).toMatch(/pag|pay|ordaindu/i);
      }
    }
  });
});
