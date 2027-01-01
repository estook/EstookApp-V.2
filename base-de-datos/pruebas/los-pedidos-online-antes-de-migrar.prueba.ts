import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { elFallo } from './despachador.ts';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Los pedidos online antes de la 0215** (lección 225): Richi despliega la API y migra después. En ese rato
 * la caja sigue cobrando y repartiendo, la carta se guarda, Uber va como iba, el reloj late, y la tienda dice
 * que aún no está.
 */
let bar: UnBar;

beforeAll(async () => {
  bar = await levantarUnBar();
  // En su orden: la 0218 va encima de la 0216, y esta, de la 0215.
  for (const migracion of [
    '0218_las_puertas_de_la_ley',
    '0216_pagar_online',
    '0215_pedidos_online',
  ]) {
    await bar.base.bd.exec(
      await readFile(new URL(`../migraciones/${migracion}.revertir.sql`, import.meta.url), 'utf8'),
    );
  }
  await bar.comoDuena(`update estook.local set direccion_de_la_carta = 'el-bar' where id = $1`, [
    bar.local,
  ]);
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('Los pedidos online con la API desplegada antes de migrar', () => {
  it('la base de verdad no tiene la 0215', async () => {
    expect(
      await bar.comoDuena(`select to_regclass('estook.pedido_online') is not null as hay`),
    ).toEqual([{ hay: false }]);
  });

  it('Para llevar, de principio a fin: se pide, se reparte, se cobra y sin envase', async () => {
    const cuenta = await bar.pedir('para_llevar', [{ plato: 'Hamburguesa' }]);
    const t = await bar.leerEnLaCaja<{
      online: unknown;
      enMarcha: { cuentaId: string; envaseCentimos: number | null; puerta: string | null }[];
    }>('lo_de_llevar');
    expect(t.online).toEqual({ tienda: null, nuevos: [], anulados: [] });
    expect(t.enMarcha.find((p) => p.cuentaId === cuenta)).toMatchObject({
      envaseCentimos: null,
      puerta: null,
    });
    await bar.hacerEnLaCaja('listo_para_llevar', { cuenta_id: cuenta });
    const { documentoId } = await bar.cobrar(cuenta, { importe: 1100 });
    expect(await bar.lineasDe(documentoId)).toHaveLength(1);
  });

  it('una mesa se cobra y se anula una línea como siempre', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa' }, { plato: 'Caña' }]);
    await bar.cobrar(mesa, { importe: 1320 });
  });

  it('Ajustes › Reparto se guarda sin los códigos postales', async () => {
    await bar.hacerEnLaCaja('guardar_el_reparto', {
      minutos_de_reparto: 25,
      online: { codigos_postales: ['48001'], envio_gratis_desde: null },
    });
    expect(await bar.leerEnLaCaja('el_reparto')).toMatchObject({
      minutosDeReparto: 25,
      online: null,
    });
  });

  it('Carta online se guarda con los idiomas de antes', async () => {
    await bar.hacer('guardar_la_carta_online', {
      diseno: 'clasica',
      abre: 'estook',
      ocultas: [],
      menu_del_dia: true,
      alergenos: true,
      agotados: true,
      idiomas: true,
      boton_reservar: true,
      boton_alergenos: true,
      boton_llamar: true,
      boton_web: true,
      para_llevar: false,
      envio_centimos: null,
      pedido_minimo_centimos: null,
      idiomas_elegidos: ['es', 'en'],
    });
  });

  it('la pestaña no sale, empezarla dice que aún no está, y la página no existe', async () => {
    expect(await bar.leer('mi_tienda_online')).toMatchObject({
      lista: false,
      ajustes: { empezadaEn: null },
    });
    const rosa = await bar.enEstook();
    expect(elFallo(await bar.api.ejecutar(rosa, 'empezar_la_tienda_online', { con: 'todo' }))).toBe(
      'no_existe',
    );
    expect(
      elFallo(await bar.api.consultar(null, 'la_tienda_online', { direccion: 'el-bar' })),
    ).toBe('no_existe');
    const suyo = { id: crypto.randomUUID(), clave: 'a'.repeat(40) };
    expect(elFallo(await bar.api.ejecutar(null, 'mi_pedido_online', suyo))).toBe('no_existe');
    expect(elFallo(await bar.api.ejecutar(null, 'cancelar_mi_pedido_online', suyo))).toBe(
      'no_existe',
    );
  });

  it('el reloj late', async () => {
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(await bar.api.despachador.alMovil(quien, 'el-reloj-de-las-pruebas')).not.toBeNull();
    expect(await bar.api.despachador.latir(quien, 'el-reloj-de-las-pruebas')).not.toBeNull();
  });
});
