import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalogo } from './catalogo.ts';

/**
 * **Lo que zod 4 cambia sin avisar** (30-dic): al subirlo se compararon las 746 órdenes con las dos
 * versiones. Dos cosas de la API habrían dejado de entrar, y ningún tipo lo decía.
 */
describe('las entradas de la API, con zod 4', () => {
  it('la tablet del APPCC pide sin «entrada» cuando la orden no lleva datos', () => {
    // Al mandarlo, el JSON se come lo que vale `undefined`: con `z.unknown()` a secas, faltaría.
    const llave = 'una-llave-de-la-tablet-que-sea-bastante-larga-para-valer';
    const persona_id = crypto.randomUUID();
    const ver = catalogo.comandos['ver_en_la_tablet_del_appcc'];
    const hacer = catalogo.comandos['hacer_en_la_tablet_del_appcc'];
    const faltan = (r: ReturnType<NonNullable<typeof ver>['entrada']['safeParse']> | undefined) =>
      r?.success === false ? r.error.issues.map((i) => i.path.join('.')) : [];
    expect(ver).toBeDefined();
    expect(hacer).toBeDefined();
    expect(faltan(ver?.entrada.safeParse({ llave, persona_id, consulta: 'x' }))).not.toContain(
      'entrada',
    );
    expect(faltan(hacer?.entrada.safeParse({ llave, persona_id, operacion: 'x' }))).not.toContain(
      'entrada',
    );
  });

  it('los números internos se miran con «guid», que admite los mismos que antes', () => {
    // `.uuid()` de zod 4 rechaza los que no siguen la norma al pie de la letra, y alguno hay sembrado.
    const deTodos = readdirSync(new URL('.', import.meta.url), {
      recursive: true,
      encoding: 'utf8',
    })
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.prueba.ts'))
      .filter((f) =>
        /\.uuid\(/.test(readFileSync(new URL(f.replaceAll('\\', '/'), import.meta.url), 'utf8')),
      );
    expect(deTodos).toEqual([]);
  });
});
