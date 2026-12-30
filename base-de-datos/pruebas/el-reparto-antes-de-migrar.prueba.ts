import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { elFallo } from './despachador.ts';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **La API antes de la 0212** (lección 225): Richi puede desplegar la API y migrar después. En ese rato se
 * entra con el PIN, se apunta, se cobra y se cierra como siempre; el reparto no sale, y al llegar la
 * migración se puede encender. Y la migración se deshace y se vuelve a poner con el bar en marcha.
 */
let bar: UnBar;
const deLa0212 = async (cual: string) =>
  bar.base.bd.exec(
    await readFile(
      new URL(`../migraciones/0212_quien_lo_lleva_y_su_dinero${cual}.sql`, import.meta.url),
      'utf8',
    ),
  );

const aDomicilio = async () => {
  const cuenta = crypto.randomUUID();
  await bar.hacerEnLaCaja('abrir_mesa', {
    cuenta_id: cuenta,
    tipo: 'para_llevar',
    nombre: 'Marta',
    entrega: { como: 'domicilio', telefono: '600111222', direccion: 'Calle de Alcalá, 100' },
  });
  await bar.hacerEnLaCaja('mandar_a_cocina', {
    cuenta_id: cuenta,
    platos: [{ id: crypto.randomUUID(), plato_id: bar.plato['Hamburguesa'] }],
  });
  return cuenta;
};

beforeAll(async () => {
  bar = await levantarUnBar();
  await deLa0212('.revertir');
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('Para llevar sin la 0212', () => {
  it('se apunta, se da por listo, se cobra y se mira la caja como siempre', async () => {
    const cuenta = await aDomicilio();
    await bar.hacerEnLaCaja('listo_para_llevar', { cuenta_id: cuenta });
    const t = await bar.leerEnLaCaja<{ apuntaElReparto: boolean; gente: unknown[] }>(
      'lo_de_llevar',
    );
    expect(t).toMatchObject({ apuntaElReparto: false, gente: [], listos: [{ reparto: null }] });
    await bar.cobrar(cuenta, { importe: 1100, forma: 'efectivo' });
    expect(await bar.leerEnLaCaja('como_va_la_caja')).toMatchObject({ porTraer: [] });
    expect(await bar.leerEnLaCaja('la_caja')).toMatchObject({ porTraer: [] });
    expect(await bar.leerEnLaCaja('el_reparto')).toMatchObject({ apuntarElReparto: null });
    // Los minutos se guardan; el interruptor, todavía no.
    await bar.hacerEnLaCaja('guardar_el_reparto', { minutos_de_reparto: 15 });
    expect(
      elFallo(
        await bar.api.ejecutar(await bar.enLaCaja(), 'salir_a_repartir', { cuentas: [cuenta] }),
      ),
    ).toBe('faltan_datos');
  });

  it('al llegar la migración, se enciende y se sale', async () => {
    await deLa0212('');
    const cuenta = await aDomicilio();
    await bar.hacerEnLaCaja('guardar_el_reparto', {
      minutos_de_reparto: 15,
      apuntar_el_reparto: true,
    });
    await bar.hacerEnLaCaja('salir_a_repartir', { cuentas: [cuenta] });
    expect(await bar.leerEnLaCaja('lo_de_llevar')).toMatchObject({ gente: [{ enLaCalle: 1 }] });
  });
});
