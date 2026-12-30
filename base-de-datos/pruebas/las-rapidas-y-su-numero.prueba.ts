import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { entrarFichando, losDatos } from './despachador.ts';
import { ROSA, SARA, levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **La venta rápida y su número del día** (0260; Richi, 30-dic: «no repetir jamás la numeración»), contra la
 * base:
 *
 *   · la rápida y lo de llevar cuentan juntas, y ni abriendo varias a la vez se repite un número
 *   · se llama «Rápida 3 · Laura», también en la mesa, y nunca «Barra»
 *   · la que se deshace sin cobrar no devuelve su número a nadie
 *   · la que se quedó sin cerrar otro día lo dice con su día, y no cuenta entre lo que hay que hacer ahora;
 *     y al día siguiente se empieza otra vez en 1
 *   · **la API antes de la 0214** (lección 225): se deja el efectivo en la caja y se cobra como siempre
 */
let bar: UnBar;
const deLa0214 = async (cual: string) =>
  bar.base.bd.exec(
    await readFile(
      new URL(`../migraciones/0214_un_solo_cobro${cual}.sql`, import.meta.url),
      'utf8',
    ),
  );

interface EnElPlano {
  readonly cuentaId: string;
  readonly titulo: string;
  readonly numero: number | null;
  readonly nombre: string | null;
  readonly deOtroDia: string | null;
}
const enElPlano = async (cuentaId: string): Promise<EnElPlano | undefined> =>
  (await bar.leerEnLaCaja<{ sinMesa: EnElPlano[] }>('el_plano')).sinMesa.find(
    (c) => c.cuentaId === cuentaId,
  );

async function abrir(tipo: 'barra' | 'para_llevar', nombre?: string): Promise<string> {
  const cuenta = crypto.randomUUID();
  await bar.hacerEnLaCaja('abrir_mesa', {
    cuenta_id: cuenta,
    tipo,
    por_pases: false,
    ...(nombre === undefined ? {} : { nombre }),
  });
  return cuenta;
}
const conHamburguesa = async (cuenta: string) =>
  bar.hacerEnLaCaja('mandar_a_cocina', {
    cuenta_id: cuenta,
    platos: [{ id: crypto.randomUUID(), plato_id: bar.plato['Hamburguesa'] }],
  });
const suNumero = async (cuenta: string) =>
  (
    await bar.base.bd.query<{ n: number }>(
      'select numero_de_llevar as n from estook.cuenta where id = $1',
      [cuenta],
    )
  ).rows[0]?.n;

beforeAll(async () => {
  bar = await levantarUnBar();
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('El número del día', () => {
  it('la rápida y lo de llevar cuentan juntas, y se llama por su número', async () => {
    const una = await abrir('barra', 'Laura');
    const otra = await abrir('para_llevar', 'Ane');
    const sinNombre = await abrir('barra');
    const primero = (await suNumero(una)) ?? 0;
    expect(await suNumero(otra)).toBe(primero + 1);
    expect(await suNumero(sinNombre)).toBe(primero + 2);
    expect(await enElPlano(una)).toMatchObject({
      titulo: `Rápida ${String(primero)} · Laura`,
      numero: primero,
      nombre: 'Laura',
      deOtroDia: null,
    });
    expect((await enElPlano(sinNombre))?.titulo).toBe(`Rápida ${String(primero + 2)}`);
    // Al tocarla y al cobrarla, el mismo nombre.
    expect(await bar.leerEnLaCaja('la_mesa', { cuenta_id: una })).toMatchObject({
      titulo: `Rápida ${String(primero)} · Laura`,
    });
  });

  it('abiertas a la vez, ninguna se repite; y la que se deshace no devuelve su número', async () => {
    const caja = await bar.enLaCaja();
    const varias = await Promise.all(
      Array.from({ length: 6 }, async (_, i) => {
        const cuenta = crypto.randomUUID();
        losDatos(
          await bar.api.ejecutar(caja, 'abrir_mesa', {
            cuenta_id: cuenta,
            tipo: i % 2 === 0 ? 'barra' : 'para_llevar',
            por_pases: false,
            nombre: 'A la vez',
          }),
        );
        return cuenta;
      }),
    );
    const numeros = await Promise.all(varias.map(suNumero));
    expect(new Set(numeros).size).toBe(6);
    const laDeshecha = await abrir('barra');
    const suyo = (await suNumero(laDeshecha)) ?? 0;
    await bar.hacerEnLaCaja('volver_sin_cobrar', { cuenta_id: laDeshecha });
    expect(await suNumero(await abrir('barra'))).toBe(suyo + 1);
  });

  it('la que se quedó sin cerrar otro día lo dice, y el día siguiente empieza en 1', async () => {
    const olvidada = await abrir('barra');
    await conHamburguesa(olvidada);
    const suyo = await suNumero(olvidada);
    const porHacer = async () =>
      losDatos<{ deUnVistazo: { sala: { porHacer: number } } | null }>(
        await bar.api.ejecutar(null, 'latir_el_aparato', {
          llave: bar.llaveDeLaCaja,
          version: 'prueba',
        }),
      ).deUnVistazo?.sala.porHacer;
    // Dos días y pico atrás: todo lo de hoy pasa a ser de aquel día, con su número.
    await bar.base.bd.query(
      `update estook.cuenta set abierta_en = abierta_en - interval '2 days',
              dia_de_llevar = dia_de_llevar - 2 where local_id = $1`,
      [bar.local],
    );
    const laVieja = await enElPlano(olvidada);
    expect(laVieja).toMatchObject({ numero: suyo });
    expect(laVieja?.deOtroDia).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // Lleva dos días abierta y no se cuenta entre lo de ahora: tiene su sitio aparte.
    expect(await porHacer()).toBe(0);
    const deHoy = await abrir('barra');
    expect(await suNumero(deHoy)).toBe(1);
    expect((await enElPlano(deHoy))?.deOtroDia).toBeNull();
  });
});

describe('La API antes de la 0214', () => {
  /** El móvil de Sara: vinculado con su código, y con ella dentro. */
  let comandero: string;

  it('el efectivo se deja en la caja con lo que paga, y se cobra como siempre', async () => {
    await deLa0214('.revertir');
    const { codigo } = await bar.hacerEnLaCaja<{ codigo: string }>('sacar_codigo_para_vincular', {
      funcion: 'comandero',
      nombre: 'Móvil de Sara',
    });
    const { llave } = losDatos<{ llave: string }>(
      await bar.api.ejecutar(null, 'vincular_con_codigo', { codigo }),
    );
    const { turno } = losDatos<{ turno: string }>(
      await entrarFichando(bar.api, llave, bar.base.pinDe(SARA, 'bar-centro'), bar.llaveDeLaCaja),
    );
    comandero = tokenDelAparato(turno, llave);
    const cuenta = await abrir('barra');
    await conHamburguesa(cuenta);
    const dejar = {
      pendiente_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 1100,
      ya_pagado: [],
      entregado: 2000,
    };
    losDatos(await bar.api.ejecutar(comandero, 'dejar_el_cobro_en_la_caja', dejar));
    expect(await enElPlano(cuenta)).toMatchObject({
      pendientes: [{ id: dejar.pendiente_id, enEfectivo: 1100 }],
    });
    losDatos(
      await bar.api.ejecutar(await bar.enLaCaja(ROSA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 1100,
        pendiente_id: dejar.pendiente_id,
        pagos: [{ forma: 'efectivo', importe: 1100, entregado: 2000 }],
      }),
    );
  });

  it('con uno esperando llega la migración: sigue ahí, y desde entonces lleva con cuánto paga', async () => {
    const [antes, despues] = [await abrir('barra'), await abrir('barra')];
    const dejar = async (cuenta: string) => {
      await conHamburguesa(cuenta);
      losDatos(
        await bar.api.ejecutar(comandero, 'dejar_el_cobro_en_la_caja', {
          pendiente_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 1100,
          ya_pagado: [],
          entregado: 2000,
        }),
      );
    };
    await dejar(antes);
    await deLa0214('');
    await dejar(despues);
    expect(await enElPlano(antes)).toMatchObject({ pendientes: [{ enEfectivo: 1100 }] });
    expect(await enElPlano(despues)).toMatchObject({
      pendientes: [{ enEfectivo: 1100, entregado: 2000 }],
    });
    // Y otra vez atrás y adelante, con los dos esperando: no se pierde ninguno.
    await deLa0214('.revertir');
    await deLa0214('');
    expect(await enElPlano(antes)).toMatchObject({ pendientes: [{ enEfectivo: 1100 }] });
    expect(await enElPlano(despues)).toMatchObject({ pendientes: [{ enEfectivo: 1100 }] });
  });
});
