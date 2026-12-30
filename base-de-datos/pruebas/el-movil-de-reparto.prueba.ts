import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { elFallo, entrarFichando, losDatos } from './despachador.ts';
import { levantarUnBar, ROSA, SARA, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **El móvil que solo reparte** (el reparto del local, entrega 3; decisión 0256), contra la base:
 *
 *   · antes de la 0213 no se ofrece, y todo lo demás sigue como estaba
 *   · siempre es de alguien que puede cobrar; solo entra su PIN, y habiendo fichado
 *   · su PIN da **la llave del reparto y ninguna otra**: ni la sala, ni la caja, ni los tickets
 *   · cambiarle el nombre no acaba el reparto; desvincularlo, sí, en su petición siguiente
 *   · al fichar la salida deja de ver las calles; con un pedido encima, no
 */
let bar: UnBar;
let caja: string;
let sara: string;
const deLa0213 = async (cual: string) =>
  bar.base.bd.exec(
    await readFile(
      new URL(`../migraciones/0213_el_movil_que_solo_reparte${cual}.sql`, import.meta.url),
      'utf8',
    ),
  );

const elCodigo = async (que: Record<string, unknown>) =>
  bar.api.ejecutar(await bar.enLaCaja(), 'sacar_codigo_para_vincular', {
    funcion: 'reparto',
    nombre: 'Móvil de Sara',
    ...que,
  });
const vincular = async () => {
  const { codigo } = losDatos<{ codigo: string }>(await elCodigo({ persona_id: sara }));
  return losDatos<{ llave: string; aparato: Record<string, unknown> }>(
    await bar.api.ejecutar(null, 'vincular_con_codigo', { codigo }),
  );
};
/** El token de quien teclea su PIN en ese móvil. */
const entrar = async (llave: string, quien = SARA) =>
  tokenDelAparato(
    losDatos<{ turno: string }>(
      await entrarFichando(bar.api, llave, bar.base.pinDe(quien, 'bar-centro'), caja),
    ).turno,
    llave,
  );
const aparatos = () =>
  bar.leerEnLaCaja<{
    aparatos: { id: string; nombre: string; funcion: string; vale: boolean }[];
    reparten: { id: string }[] | null;
  }>('los_aparatos');
const suMovil = async () => (await aparatos()).aparatos.find((a) => a.funcion === 'reparto');

async function aDomicilio(): Promise<string> {
  const cuenta = crypto.randomUUID();
  await bar.hacerEnLaCaja('abrir_mesa', {
    cuenta_id: cuenta,
    tipo: 'para_llevar',
    nombre: 'Marta',
    entrega: {
      como: 'domicilio',
      telefono: '600111222',
      direccion: 'Calle de Alcalá, 100',
      forma_prevista: 'efectivo',
    },
  });
  await bar.hacerEnLaCaja('mandar_a_cocina', {
    cuenta_id: cuenta,
    platos: [{ id: crypto.randomUUID(), plato_id: bar.plato['Hamburguesa'] }],
  });
  await bar.hacerEnLaCaja('listo_para_llevar', { cuenta_id: cuenta });
  return cuenta;
}

beforeAll(async () => {
  bar = await levantarUnBar();
  caja = (await bar.enLaCaja()).split('.').at(-1) ?? '';
  sara = await bar.base.personaPorCorreo(SARA);
  await bar.hacerEnLaCaja('guardar_el_reparto', {
    minutos_de_reparto: 10,
    apuntar_el_reparto: true,
  });
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('la API antes de la 0213 (lección 225)', () => {
  it('no lo ofrece, lo dice si se pide, y lo demás se vincula y se usa igual', async () => {
    await deLa0213('.revertir');
    expect((await aparatos()).reparten).toBeNull();
    const no = await elCodigo({ persona_id: sara });
    expect(elFallo(no)).toBe('faltan_datos');
    losDatos(await elCodigo({ funcion: 'comandero', persona_id: sara }));
    expect(
      (await bar.leerEnLaCaja<{ personas: unknown[] }>('quien_lo_lleva')).personas.length,
    ).toBeGreaterThan(0);
    await deLa0213('');
    expect((await aparatos()).reparten?.some((p) => p.id === sara)).toBe(true);
  });
});

describe('se vincula', () => {
  it('siempre es de alguien, y sin cajón', async () => {
    expect(elFallo(await elCodigo({}))).toBe('faltan_datos');
    expect(elFallo(await elCodigo({ persona_id: crypto.randomUUID() }))).toBe('no_existe');
    expect(elFallo(await elCodigo({ persona_id: sara, cajon_nuevo: 'Cajón 9' }))).toBe(
      'faltan_datos',
    );
    // Y la base también lo dice, sin pasar por la API.
    await expect(
      bar.comoDuena(
        `update estook.terminal set funcion = 'reparto', cajon_id = null where funcion = 'caja'`,
      ),
    ).rejects.toThrow(/terminal_el_de_reparto_es_de_alguien/);
  });

  it('en el latido no lleva ni la caja, ni la sala, ni quién ha fichado', async () => {
    const { llave } = await vincular();
    await entrar(llave);
    const late = losDatos<Record<string, unknown>>(
      await bar.api.ejecutar(null, 'latir_el_aparato', { llave, camino_al_centro: 'no_llega' }),
    );
    expect(late).toMatchObject({
      funcion: 'reparto',
      esPersonal: true,
      fichados: [],
      cobrosPendientes: [],
      deUnVistazo: null,
      clavePublica: null,
      elCentro: null,
      cajaAbierta: null,
    });
    expect(
      (
        await bar.leerEnLaCaja<{ aparatos: { funcion: string; camino: string | null }[] }>(
          'los_aparatos',
        )
      ).aparatos.find((a) => a.funcion === 'reparto')?.camino,
    ).toBeNull();
    // Su llave sola, sin PIN, no abre una pantalla de cocina ni ficha.
    for (const [nombre, entrada] of [
      ['la_pantalla_de_cocina', { llave }],
      ['quien_ficha_en_la_caja', { llave, pin: '000000' }],
      ['los_pin_del_centro', { llave }],
    ] as const) {
      expect(elFallo(await bar.api.ejecutar(null, nombre, entrada)), nombre).toMatch(
        /sin_permiso|no_existe/,
      );
    }
  });
});

describe('con el PIN de su dueña', () => {
  it('reparte de principio a fin, y no abre nada más', async () => {
    const llave = (await vincular()).llave;
    // Rosa no entra en el móvil de Sara, aunque sea la gerente.
    expect(
      elFallo(
        await bar.api.ejecutar(null, 'entrar_con_pin', {
          llave,
          pin: bar.base.pinDe(ROSA, 'bar-centro'),
        }),
      ),
    ).toBe('aparato_de_otra_persona');
    const token = await entrar(llave);
    const cuenta = await aDomicilio();
    const mio = losDatos<{ listos: { cuentaId: string }[] }>(
      await bar.api.consultar(token, 'mi_reparto', {}),
    );
    expect(mio.listos.map((p) => p.cuentaId)).toContain(cuenta);

    // Ni la sala, ni la caja, ni los tickets, ni los clientes.
    for (const [nombre, entrada] of [
      ['yo_en_el_tpv', {}],
      ['el_plano', {}],
      ['lo_de_llevar', {}],
      ['la_caja', {}],
      ['tickets_y_facturas', {}],
      ['quien_lo_lleva', {}],
      ['los_aparatos', {}],
    ] as const) {
      expect(elFallo(await bar.api.consultar(token, nombre, entrada)), nombre).toBe('sin_permiso');
    }
    // Ni lo que hace la caja con el reparto.
    for (const [nombre, entrada] of [
      ['empezar_el_reparto', {}],
      ['dar_el_cambio', { salida_id: crypto.randomUUID() }],
      ['recibir_el_reparto', { salida_id: crypto.randomUUID(), tiene_que: 0 }],
      ['deshacer_la_entrega', { cuenta_id: cuenta }],
      ['volver_a_enviarlo', { cuenta_id: cuenta }],
      ['anular_lo_no_entregado', { cuenta_id: cuenta, hechas: [] }],
    ] as const) {
      expect(elFallo(await bar.api.ejecutar(token, nombre, entrada)), nombre).toBe('sin_permiso');
    }
    expect(
      elFallo(
        await bar.api.ejecutar(token, 'apuntar_el_cambio', { que: 'corregir', importe: 100 }),
      ),
    ).toBe('sin_permiso');
    // Ni se lleva un pedido a nombre de otra persona.
    expect(
      elFallo(
        await bar.api.ejecutar(token, 'salir_a_repartir', {
          cuentas: [cuenta],
          persona_id: await bar.base.personaPorCorreo(ROSA),
        }),
      ),
    ).toBe('sin_permiso');

    losDatos(await bar.api.ejecutar(token, 'salir_a_repartir', { cuentas: [cuenta], cambio: 900 }));
    // En la caja, a quién se le da: con su móvil.
    expect(
      (
        await bar.leerEnLaCaja<{ personas: { personaId: string; conSuMovil: boolean }[] }>(
          'quien_lo_lleva',
        )
      ).personas
        .filter((p) => p.conSuMovil)
        .map((p) => p.personaId),
    ).toEqual([sara]);

    // **Cambiarle el nombre no la echa en plena calle.**
    const elSuyo = await suMovil();
    await bar.hacerEnLaCaja('cambiar_aparato', {
      terminal_id: elSuyo?.id,
      funcion: 'reparto',
      nombre: 'Móvil de la moto',
      persona_id: sara,
    });
    losDatos(await bar.api.consultar(token, 'mi_reparto', {}));

    // **Con un pedido encima, fichar la salida no se lo quita**; entregado y con el dinero en la caja, sí.
    const fichar = async (que: string) =>
      losDatos(
        await bar.api.ejecutar(null, 'fichar_en_la_caja', {
          llave: caja,
          pin: bar.base.pinDe(SARA, 'bar-centro'),
          que,
        }),
      );
    await fichar('salida');
    losDatos(await bar.api.consultar(token, 'mi_reparto', {}));
    losDatos(
      await bar.api.ejecutar(token, 'entregar_en_la_puerta', {
        cuenta_id: cuenta,
        cobro_id: crypto.randomUUID(),
        forma: 'efectivo',
      }),
    );
    losDatos(await bar.api.consultar(token, 'mi_reparto', {}));
    const [gente] = (
      await bar.leerEnLaCaja<{ gente: { salidaId: string; tieneQueEntregar: number }[] }>(
        'lo_de_llevar',
      )
    ).gente;
    expect(gente?.tieneQueEntregar).toBe(2000);
    await bar.hacerEnLaCaja('recibir_el_reparto', { salida_id: gente?.salidaId, tiene_que: 2000 });
    expect(elFallo(await bar.api.consultar(token, 'mi_reparto', {}))).toBe('sin_sesion');
  });

  it('sin haber fichado no entra, y al fichar la salida deja de ver las calles', async () => {
    const { llave } = await vincular();
    const pin = bar.base.pinDe(SARA, 'bar-centro');
    await bar.api.ejecutar(null, 'fichar_en_la_caja', { llave: caja, pin, que: 'salida' });
    expect(elFallo(await bar.api.ejecutar(null, 'entrar_con_pin', { llave, pin }))).toBe(
      'falta_fichar',
    );
    const token = await entrar(llave);
    await aDomicilio();
    losDatos(await bar.api.consultar(token, 'mi_reparto', {}));
    losDatos(
      await bar.api.ejecutar(null, 'fichar_en_la_caja', { llave: caja, pin, que: 'salida' }),
    );
    expect(elFallo(await bar.api.consultar(token, 'mi_reparto', {}))).toBe('sin_sesion');
  });

  it('entrar otra vez deja sin valer la llave de antes, y desvincularlo, la última', async () => {
    const { llave } = await vincular();
    const antes = await entrar(llave);
    const ahora = await entrar(llave);
    expect(elFallo(await bar.api.consultar(antes, 'mi_reparto', {}))).toBe('sin_sesion');
    losDatos(await bar.api.consultar(ahora, 'mi_reparto', {}));
    for (const a of (await aparatos()).aparatos.filter((x) => x.funcion === 'reparto')) {
      await bar.hacerEnLaCaja('desvincular_aparato', { terminal_id: a.id });
    }
    expect(elFallo(await bar.api.consultar(ahora, 'mi_reparto', {}))).toBe('sin_sesion');
    expect(elFallo(await bar.api.ejecutar(null, 'latir_el_aparato', { llave }))).toBe(
      'aparato_retirado',
    );
  });

  it('si deja el equipo, su móvil deja de valer; y al deshacer la migración pasa a ser su comandero', async () => {
    const { llave } = await vincular();
    await bar.comoDuena(`update estook.persona set activa = false where id = $1`, [sara]);
    expect(elFallo(await bar.api.ejecutar(null, 'latir_el_aparato', { llave }))).toBe(
      'aparato_retirado',
    );
    expect(await suMovil()).toMatchObject({ vale: false });
    await bar.comoDuena(`update estook.persona set activa = true where id = $1`, [sara]);
    losDatos(await bar.api.ejecutar(null, 'latir_el_aparato', { llave }));
    // Deshacer la migración no borra un aparato con tickets: pasa a ser el comandero de quien lo llevaba.
    await deLa0213('.revertir');
    expect(losDatos(await bar.api.ejecutar(null, 'latir_el_aparato', { llave }))).toMatchObject({
      funcion: 'comandero',
      esPersonal: true,
    });
    await deLa0213('');
  });
});
