import { describe, expect, it } from 'vitest';
import { elTicketDeLaCaja, type FechaOperativa } from '@estook/dominio';
import { guardarLoFirmadoSinInternet } from './comandos/sin-envio.ts';

/**
 * **Lo que firma la caja sin internet, Estook lo acepta al subirlo** (0185, 1 · 2).
 *
 * La caja firma el ticket con lo que le da el dominio (`elTicketDeLaCaja`), y Estook lo guarda tal
 * cual: lo firmado no se toca. Con el IVA de cada línea, las líneas de lo de llevar llevan además su
 * **letra** y, si son de un menú repartido, **de qué menú**. La entrada de Estook es estricta: sin
 * saberlo, habría rechazado el ticket ya firmado, que no se puede volver a hacer. Esta prueba lo vigila:
 * lo que la caja da por bueno, Estook también.
 */

function laEntrada(lineas: readonly unknown[]) {
  return guardarLoFirmadoSinInternet.entrada.safeParse({
    llave: 'x'.repeat(40),
    justificante: 'J-4F7A2C91B0',
    serie: 'T-IKA-C-2026-',
    numero: 1,
    fecha: '2026-12-14',
    lineas,
    donde: 'Para llevar',
    orden: 1,
    xml: '<x/>'.repeat(40),
    huella: 'A'.repeat(64),
    huellaAnterior: null,
    generadoEn: '2026-12-14T13:42:00+01:00',
  });
}

describe('lo que firma la caja, Estook lo acepta', () => {
  it('lo de llevar, con letras y el menú repartido en lo más grande que acepta la caja', () => {
    const menu = { nombre: 'Menú burger', cantidad: 999, grupo: 999 };
    const ticket = elTicketDeLaCaja({
      lineas: [
        {
          cantidad: 999,
          nombre: 'Hamburguesa',
          importeCentimos: 150_000,
          tipo: 0.1,
          letra: 'A',
          menu,
        },
        { cantidad: 999, nombre: 'Tercio', importeCentimos: 49_950, tipo: 0.21, letra: 'B', menu },
        { cantidad: 1, nombre: 'Barra de pan', importeCentimos: 120, tipo: 0.04, letra: 'C' },
      ],
      totalCentimos: 200_070,
      impuesto: { regimen: 'iva', tipo: 0.1 },
      serie: 'T-IKA-C-2026-',
      numero: 1,
      fecha: '2026-12-14' as FechaOperativa,
    });
    expect(ticket).not.toBeNull();
    const leida = laEntrada(ticket?.lineas ?? []);
    expect(leida.success).toBe(true);
    // Y se guarda tal cual, con su letra y su menú.
    expect(leida.data?.lineas[0]).toMatchObject({ letra: 'A', menu });
  });

  it('lo de la mesa, como siempre, sin letras', () => {
    const ticket = elTicketDeLaCaja({
      lineas: [{ cantidad: 2, nombre: 'Croquetas', importeCentimos: 1800 }],
      totalCentimos: 1800,
      impuesto: { regimen: 'iva', tipo: 0.1 },
      serie: 'T-IKA-C-2026-',
      numero: 1,
      fecha: '2026-12-14' as FechaOperativa,
    });
    expect(laEntrada(ticket?.lineas ?? []).success).toBe(true);
  });

  it('una letra que no es de un tipo, no', () => {
    expect(
      laEntrada([
        { nombre: 'Caña', cantidad: 1, importe: 250, regimen: 'iva', tipo: 0.21, letra: 'Z' },
      ]).success,
    ).toBe(false);
  });
});
