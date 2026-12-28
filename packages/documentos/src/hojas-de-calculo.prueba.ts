import { describe, expect, it } from 'vitest';
import { unCalc, unExcel, unZip } from './hojas-de-calculo.ts';

const letras = new TextDecoder();

/** Lee el ZIP por su índice, como lo hace quien lo abre. */
function loDeDentro(zip: Uint8Array): Map<string, string> {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const fin = zip.length - 22;
  expect(v.getUint32(fin, true)).toBe(0x06054b50);
  const dentro = new Map<string, string>();
  let i = v.getUint32(fin + 16, true);
  for (let n = 0; n < v.getUint16(fin + 10, true); n += 1) {
    expect(v.getUint32(i, true)).toBe(0x02014b50);
    const largo = v.getUint32(i + 24, true);
    const delNombre = v.getUint16(i + 28, true);
    const donde = v.getUint32(i + 42, true);
    const nombre = letras.decode(zip.subarray(i + 46, i + 46 + delNombre));
    expect(v.getUint32(donde, true)).toBe(0x04034b50);
    const empieza = donde + 30 + v.getUint16(donde + 26, true);
    dentro.set(nombre, letras.decode(zip.subarray(empieza, empieza + largo)));
    i += 46 + delNombre;
  }
  return dentro;
}

const HOJA = {
  nombre: 'Cobros, con IVA: octubre/2026 y lo que venga después',
  filas: [
    ['Día', 'Total', 'Veces', 'Quién'],
    [{ fecha: '2026-10-01' }, { centimos: -123_456 }, 3, 'Peña & «Hijos» <S.L.>\u0007'],
    [null, { centimos: 5 }, 0.5, ''],
  ],
} as const;

describe('las hojas de cálculo', () => {
  it('un ZIP lleva cada fichero con su suma', () => {
    const zip = unZip([{ nombre: 'LÉEME.txt', contenido: new TextEncoder().encode('123456789') }]);
    // La suma de «123456789» es la de cualquier CRC-32: cbf43926.
    expect(new DataView(zip.buffer).getUint32(14, true)).toBe(0xcbf43926);
    expect(loDeDentro(zip).get('LÉEME.txt')).toBe('123456789');
  });

  it('Excel: las fechas son fechas, los importes números y nada rompe el fichero', () => {
    const dentro = loDeDentro(unExcel([HOJA, { nombre: 'Otra', filas: [['A']] }]));
    const hoja = dentro.get('xl/worksheets/sheet1.xml') ?? '';
    // El 1 de octubre de 2026 es el día 46.296 de Excel.
    expect(hoja).toContain('<c r="A2" s="3"><v>46296</v></c>');
    expect(hoja).toContain('<c r="B2" s="2"><v>-1234.56</v></c>');
    expect(hoja).toContain('<c r="C2"><v>3</v></c>');
    expect(hoja).toContain('Peña &amp; «Hijos» &lt;S.L.&gt;</t>');
    const libro = dentro.get('xl/workbook.xml') ?? '';
    const nombre = /<sheet name="([^"]*)"/.exec(libro)?.[1] ?? '';
    expect(nombre.length).toBeLessThanOrEqual(31);
    expect(nombre).not.toMatch(/[\\/?*[\]:]/);
    expect(dentro.has('xl/worksheets/sheet2.xml')).toBe(true);
  });

  it('Calc: el tipo va el primero, y las fechas en DD/MM/AAAA', () => {
    const zip = unCalc([HOJA]);
    const dentro = loDeDentro(zip);
    expect([...dentro.keys()][0]).toBe('mimetype');
    expect(dentro.get('mimetype')).toBe('application/vnd.oasis.opendocument.spreadsheet');
    const hoja = dentro.get('content.xml') ?? '';
    expect(hoja).toContain('office:date-value="2026-10-01"><text:p>01/10/2026</text:p>');
    expect(hoja).toContain('office:value="-1234.56"><text:p>-1234,56</text:p>');
  });
});
