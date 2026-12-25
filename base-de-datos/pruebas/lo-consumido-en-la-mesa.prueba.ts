import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { LoConsumido, PapelCompuesto } from '@estook/dominio';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

// Cada prueba cobra varias veces, con su ticket: con toda la batería a la vez, 5 s no llegan.
vi.setConfig({ testTimeout: 60_000 });

/**
 * **«Lo consumido en la mesa»** (decisión 0220, migración 0189), contra la base y el Verifacti de mentira:
 *
 *   · un ticket a partes iguales lleva debajo los platos de toda la mesa, en el papel, en la pantalla y al
 *     reimprimirlo; y **lo que se firma, el total, el impuesto y lo que va a Hacienda no cambian**
 *   · uno que ya dice sus platos no lo lleva; ni uno de antes, que sale como salió
 *   · «el resto» con descuento lo dice; lo pagado aparte, también; el menú, con sus platos debajo
 *   · la lista no se cambia ni se borra, y solo la ve quien ve el ticket
 *   · sin la 0189 (la API, antes que la migración), se cobra y se imprime como siempre
 */
let bar: UnBar;

beforeAll(async () => {
  bar = await levantarUnBar();
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

/** Lo que dice un papel, línea a línea: «Izquierda|derecha». */
const loQueDice = (papel: PapelCompuesto | null): string[] =>
  (papel?.piezas ?? []).flatMap((p) =>
    p.tipo === 'texto'
      ? [p.texto]
      : p.tipo === 'dos_columnas'
        ? [`${p.izquierda.trim()}|${p.derecha}`]
        : [],
  );

/** Desde el título de lo consumido, hasta su suma. */
function elBloque(papel: PapelCompuesto | null): string[] {
  const dice = loQueDice(papel);
  const desde = dice.findIndex((t) => /^LO (CONSUMIDO|QUE LLEVA)/.test(t));
  const hasta = dice.findIndex((t) => /^Tod[ao] (la|el) /.test(t));
  return desde < 0 ? [] : dice.slice(desde, hasta + 1);
}

const enPantalla = async (documentoId: string) =>
  (await bar.leer<{ papel: PapelCompuesto | null }>('un_documento', { documento_id: documentoId }))
    .papel;

const loGuardado = async (documentoId: string) =>
  (
    await bar.comoDuena<{ lo: LoConsumido }>(
      'select lo from facturacion.lo_consumido where documento_id = $1',
      [documentoId],
    )
  )[0]?.lo;

describe('lo consumido en la mesa, debajo del ticket a partes iguales', () => {
  it('sale en los dos tickets, con cantidades y precios, y el ticket es el de siempre', async () => {
    // En dos veces: lo pedido antes va antes, y las cañas de las dos rondas, juntas.
    const cuenta = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    await bar.pedirMas(cuenta, [{ plato: 'Caña' }]);
    await bar.pedirMas(cuenta, [{ plato: 'Caña', cantidad: 3 }]);
    const uno = await bar.cobrar(cuenta, { que: 'parte', parte: 1, de: 2, importe: 1540 });
    const otro = await bar.cobrar(cuenta, { que: 'parte', parte: 2, de: 2, importe: 1540 });

    for (const { documentoId } of [uno, otro]) {
      expect(elBloque(await enPantalla(documentoId))).toEqual([
        'LO CONSUMIDO EN LA MESA',
        'Es lo de toda la mesa, solo como información: este ticket cobra el TOTAL de arriba.',
        '2 Hamburguesa|22,00',
        '4 Caña|8,80',
        'Toda la mesa|30,80',
      ]);
    }

    // **El documento no cambia**: una línea, su total y su impuesto; los platos no están en él.
    const [doc] = await bar.comoDuena<{ total: number; lineas: { nombre: string }[] }>(
      'select total, lineas from facturacion.documento where id = $1',
      [uno.documentoId],
    );
    expect(doc?.total).toBe(1540);
    expect(doc?.lineas).toHaveLength(1);
    expect(doc?.lineas[0]?.nombre).toContain('parte 1 de 2');
    // Y a Hacienda no le llega ni un plato.
    expect(JSON.stringify(bar.verifacti.registros)).not.toContain('Hamburguesa');
    // El TOTAL del papel, una vez, es lo que paga esa persona.
    const dice = loQueDice(await enPantalla(uno.documentoId));
    expect(dice.filter((t) => /^TOTAL\|/i.test(t))).toEqual(['TOTAL|15,40 EUR']);
  });

  it('un ticket que ya dice sus platos no lo lleva', async () => {
    const cuenta = await bar.pedir('mesa', [{ plato: 'Hamburguesa' }]);
    const { documentoId } = await bar.cobrar(cuenta, { importe: 1100 });
    expect(elBloque(await enPantalla(documentoId))).toEqual([]);
    expect(await loGuardado(documentoId)).toBeUndefined();
  });

  it('el menú, con sus platos debajo; y lo pagado aparte, se dice', async () => {
    // La botella se paga y la mesa se queda (0167): lo que piden después es otra ronda.
    const cuenta = await bar.pedir('mesa', [{ plato: 'Botella' }]);
    await bar.cobrar(cuenta, { importe: 1210, liberar: false });
    await bar.pedirMas(cuenta, [{ menu: bar.menu, lleva: ['Hamburguesa', 'Caña'], cantidad: 2 }]);
    const { documentoId } = await bar.cobrar(cuenta, {
      que: 'parte',
      parte: 1,
      de: 3,
      importe: 1100,
    });
    const dice = elBloque(await enPantalla(documentoId));
    // Los dos platos del menú se piden a la vez: su orden entre ellos no se mira.
    expect([...dice.slice(0, 3), ...dice.slice(3, 5).sort(), ...dice.slice(5)]).toEqual([
      'LO CONSUMIDO EN LA MESA',
      'Es lo de toda la mesa, solo como información: este ticket cobra el TOTAL de arriba. Sin los platos que ya se pagaron aparte.',
      '2 Menú del día|33,00',
      '  · 2 Caña',
      '  · 2 Hamburguesa',
      'Toda la mesa|33,00',
    ]);
  });

  it('a cuenta y el resto, con su descuento: lo dice, y los precios son los de la carta', async () => {
    const cuenta = await bar.pedir('barra', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const aCuenta = await bar.cobrar(cuenta, { que: 'importe', importe: 1000 });
    expect(elBloque(await enPantalla(aCuenta.documentoId))).toEqual([
      'LO CONSUMIDO EN LA CUENTA',
      'Es lo de toda la cuenta, solo como información: este ticket cobra el TOTAL de arriba.',
      '2 Hamburguesa|22,00',
      'Toda la cuenta|22,00',
    ]);
    const resto = await bar.cobrar(cuenta, {
      que: 'toda',
      importe: 1200,
      pagado: 1080,
      descuento: { tipo: 'porcentaje', valor: 10 },
    });
    expect(elBloque(await enPantalla(resto.documentoId))[1]).toBe(
      'Es lo de toda la cuenta, solo como información: este ticket cobra el TOTAL de arriba. A precio de carta, sin el descuento.',
    );
  });

  it('la lista no se cambia ni se borra, ni se pone en un ticket de antes', async () => {
    const cuenta = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const { documentoId } = await bar.cobrar(cuenta, {
      que: 'parte',
      parte: 1,
      de: 2,
      importe: 1100,
    });
    await expect(
      bar.comoDuena(`update facturacion.lo_consumido set lo = lo where documento_id = $1`, [
        documentoId,
      ]),
    ).rejects.toThrow();
    await expect(
      bar.comoDuena(`delete from facturacion.lo_consumido where documento_id = $1`, [documentoId]),
    ).rejects.toThrow();
    // Otra vez, sobre el mismo ticket, tampoco.
    await expect(
      bar.comoDuena(`select facturacion.apuntar_lo_consumido($1::uuid, $2::text::jsonb, now())`, [
        documentoId,
        JSON.stringify({
          donde: 'mesa',
          platos: [{ cantidad: 1, nombre: 'X', importeCentimos: 1 }],
        }),
      ]),
    ).rejects.toThrow();
  });

  it('la ve quien ve el ticket, y nadie de otro negocio', async () => {
    const [una] = await bar.comoDuena<{ id: string }>(
      'select documento_id as id from facturacion.lo_consumido limit 1',
    );
    const cuantas = async (correo: string) =>
      bar.base.comoPersona(await bar.base.personaPorCorreo(correo), async () => {
        const { rows } = await bar.base.bd.query(
          'select 1 from facturacion.lo_consumido where documento_id = $1',
          [una?.id],
        );
        return rows.length;
      });
    expect(await cuantas('rosa@ejemplo.estook.com')).toBe(1);
    const [deFuera] = await bar.comoDuena<{ correo: string }>(
      `select p.correo from estook.persona p
        where p.correo is not null and exists (select 1 from estook.membresia m where m.persona_id = p.id)
          and not exists (select 1 from estook.membresia m where m.persona_id = p.id and m.organizacion_id =
            (select organizacion_id from estook.local where id = $1)) limit 1`,
      [bar.local],
    );
    expect(deFuera).toBeDefined();
    expect(await cuantas(deFuera?.correo ?? '')).toBe(0);
  });
});
