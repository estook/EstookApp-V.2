import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PapelCompuesto } from '@estook/dominio';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **La API antes de la 0189** (lección 225): Richi puede desplegar la API y migrar después. En ese rato se
 * cobra a partes iguales y el ticket sale como salía. Y **un ticket de entonces, reimpreso con la tabla ya
 * puesta, sale igual**: a uno emitido no se le añade nada.
 */
let bar: UnBar;
const deLa0189 = async (cual: string) =>
  bar.base.bd.exec(
    await readFile(
      new URL(`../migraciones/0189_lo_consumido_en_la_mesa${cual}.sql`, import.meta.url),
      'utf8',
    ),
  );

beforeAll(async () => {
  bar = await levantarUnBar();
  await deLa0189('.revertir');
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('cobrar a partes iguales sin la 0189', () => {
  it('se cobra y se ve como siempre; y al llegar la migración, el de antes no cambia', async () => {
    const cuenta = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const { documentoId } = await bar.cobrar(cuenta, {
      que: 'parte',
      parte: 1,
      de: 2,
      importe: 1100,
    });
    const papel = async (id: string) =>
      (await bar.leer<{ papel: PapelCompuesto | null }>('un_documento', { documento_id: id }))
        .papel;
    const antes = await papel(documentoId);
    expect(antes).not.toBeNull();
    expect(JSON.stringify(antes)).not.toContain('CONSUMIDO');

    await deLa0189('');
    expect(await papel(documentoId)).toEqual(antes);
    // El siguiente, ya sí.
    const otro = await bar.cobrar(cuenta, { que: 'parte', parte: 2, de: 2, importe: 1100 });
    expect(JSON.stringify(await papel(otro.documentoId))).toContain('LO CONSUMIDO EN LA MESA');
  });
});
