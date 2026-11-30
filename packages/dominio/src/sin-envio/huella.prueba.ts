import { describe, expect, it } from 'vitest';
import {
  calcularHuella,
  esUnaHuella,
  laCadenaDeUnAlta,
  laCadenaDeUnaAnulacion,
  laCadenaDeUnEvento,
  laHuellaDeUnAlta,
  laHuellaDeUnaAnulacion,
} from './huella.ts';

/**
 * Los tres ejemplos del documento de la AEAT «Detalle de las especificaciones técnicas para
 * generación de la huella o hash de los registros de facturación» (v0.1.2, apartado 6), copiados
 * tal cual. Si Estook no da la misma huella que Hacienda, el registro no vale.
 */
describe('la huella de sin envío, con los ejemplos oficiales de la AEAT', () => {
  const caso1 = {
    idEmisorFactura: '89890001K',
    numSerieFactura: '12345678/G33',
    fechaExpedicionFactura: '01-01-2024',
    tipoFactura: 'F1',
    cuotaTotal: '12.35',
    importeTotal: '123.45',
    huellaAnterior: '',
    fechaHoraHusoGenRegistro: '2024-01-01T19:20:30+01:00',
  };
  const HUELLA_1 = '3C464DAF61ACB827C65FDA19F352A4E3BDC2C640E9E9FC4CC058073F38F12F60';
  const HUELLA_2 = 'F7B94CFD8924EDFF273501B01EE5153E4CE8F259766F88CF6ACB8935802A2B97';
  const HUELLA_3 = '177547C0D57AC74748561D054A9CEC14B4C4EA23D1BEFD6F2E69E3A388F90C68';

  it('caso 1: el primer alta, sin huella anterior, da la cadena y la huella de la AEAT', async () => {
    expect(laCadenaDeUnAlta(caso1)).toBe(
      'IDEmisorFactura=89890001K&NumSerieFactura=12345678/G33&FechaExpedicionFactura=01-01-2024&TipoFactura=F1&CuotaTotal=12.35&ImporteTotal=123.45&Huella=&FechaHoraHusoGenRegistro=2024-01-01T19:20:30+01:00',
    );
    expect(await laHuellaDeUnAlta(caso1)).toBe(HUELLA_1);
  });

  it('caso 2: el segundo alta, encadenado al primero', async () => {
    const caso2 = {
      ...caso1,
      numSerieFactura: '12345679/G34',
      huellaAnterior: HUELLA_1,
      fechaHoraHusoGenRegistro: '2024-01-01T19:20:35+01:00',
    };
    expect(await laHuellaDeUnAlta(caso2)).toBe(HUELLA_2);
  });

  it('caso 3: una anulación, encadenada al segundo', async () => {
    const caso3 = {
      idEmisorFacturaAnulada: '89890001K',
      numSerieFacturaAnulada: '12345679/G34',
      fechaExpedicionFacturaAnulada: '01-01-2024',
      huellaAnterior: HUELLA_2,
      fechaHoraHusoGenRegistro: '2024-01-01T19:20:40+01:00',
    };
    expect(laCadenaDeUnaAnulacion(caso3)).toBe(
      `IDEmisorFacturaAnulada=89890001K&NumSerieFacturaAnulada=12345679/G34&FechaExpedicionFacturaAnulada=01-01-2024&Huella=${HUELLA_2}&FechaHoraHusoGenRegistro=2024-01-01T19:20:40+01:00`,
    );
    expect(await laHuellaDeUnaAnulacion(caso3)).toBe(HUELLA_3);
  });

  it('los espacios de los bordes no cuentan, los de dentro sí (apartado 3)', async () => {
    const conEspacios = { ...caso1, numSerieFactura: '  12345678/G33 ' };
    expect(await laHuellaDeUnAlta(conEspacios)).toBe(HUELLA_1);
    const conEspacioDentro = { ...caso1, numSerieFactura: '12345678 / G33' };
    expect(await laHuellaDeUnAlta(conEspacioDentro)).not.toBe(HUELLA_1);
  });

  it('un evento escribe vacío el campo que no lleva, con su nombre y el igual', () => {
    const cadena = laCadenaDeUnEvento({
      nifProductor: '89890001K',
      idOtroProductor: '',
      idSistemaInformatico: 'ES',
      version: '1.5.0',
      numeroInstalacion: '20261130180500',
      nifObligado: 'B12345674',
      tipoEvento: '10',
      huellaEventoAnterior: '',
      fechaHoraHusoGenEvento: '2027-01-14T21:58:00+01:00',
    });
    expect(cadena.startsWith('NIF=89890001K&ID=&IdSistemaInformatico=ES&')).toBe(true);
    expect(cadena).toContain('&HuellaEvento=&FechaHoraHusoGenEvento=');
  });

  it('sale en hexadecimal y mayúsculas, 64 caracteres', async () => {
    const h = await calcularHuella('cualquier cosa');
    expect(esUnaHuella(h)).toBe(true);
    expect(esUnaHuella(h.toLowerCase())).toBe(false);
  });
});
