import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { callejeroDeMentira } from '../../servidor/infraestructura/cartociudad.ts';
import { losDatos, montarLaApi } from './despachador.ts';
import { levantarUnBar, SARA, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **El envío y el pedido mínimo** (el reparto del local, entrega 4; decisión 0257), contra la base:
 *
 *   · son los de la carta online: se cambian desde Ajustes › Reparto y no se toca nada más de ella
 *   · el envío se suma solo a domicilio, y se quita al pasar a «Lo recoge»
 *   · **no es un plato**: ni cocina, ni almacén, ni lo que más se vende; sí el ticket y las ventas
 *   · su IVA, el de lo que se envía, y repartido si hay varios
 *   · sin internet, el que se le dijo al cliente
 */
let bar: UnBar;
const ENVIO = 'Envío a domicilio';

const entrega = {
  como: 'domicilio',
  telefono: '600111222',
  direccion: 'Calle Mayor, 12',
  forma_prevista: 'efectivo',
};
async function abrir(suya: Record<string, unknown> = entrega, hechoHaceMs?: number) {
  const cuenta = crypto.randomUUID();
  losDatos(
    await bar.api.ejecutar(
      await bar.enLaCaja(),
      'abrir_mesa',
      { cuenta_id: cuenta, tipo: 'para_llevar', nombre: 'Marta', entrega: suya },
      undefined,
      hechoHaceMs === undefined ? {} : { hechoHaceMs },
    ),
  );
  return cuenta;
}
const mandar = (cuenta: string, ...platos: string[]) =>
  bar.hacerEnLaCaja('mandar_a_cocina', {
    cuenta_id: cuenta,
    platos: platos.map((p) => ({ id: crypto.randomUUID(), plato_id: bar.plato[p] })),
  });
interface Linea {
  readonly id: string;
  readonly nombre: string;
  readonly importe: number;
  readonly mandada: boolean;
}
const elEnvio = async (cuenta: string) =>
  (
    await bar.comoDuena<Linea>(
      `select id::text as id, nombre, precio_centimos as importe, mandada_en is not null as mandada
         from estook.linea_de_cuenta where cuenta_id = $1 and nombre = $2 and quitada_en is null`,
      [cuenta, ENVIO],
    )
  )[0];
interface Pedido {
  readonly cuentaId: string;
  readonly envioCentimos: number | null;
  readonly totalCentimos: number;
  readonly unidades: number;
  readonly platos: readonly { readonly nombre: string }[];
}
const enElTablero = async (cuenta: string) => {
  const t = await bar.leerEnLaCaja<{ enMarcha: Pedido[]; listos: Pedido[] }>('lo_de_llevar');
  return [...t.enMarcha, ...t.listos].find((p) => p.cuentaId === cuenta);
};
const poner = (envio: number | null, minimo: number | null) =>
  bar.hacerEnLaCaja('guardar_el_reparto', {
    minutos_de_reparto: 20,
    envio: { envio_centimos: envio, pedido_minimo_centimos: minimo },
  });

beforeAll(async () => {
  bar = await levantarUnBar();
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('en Ajustes › Reparto', () => {
  it('sin ponerlo, a domicilio no se suma nada', async () => {
    expect(await bar.leerEnLaCaja('el_reparto')).toMatchObject({
      envio: { envioCentimos: null, pedidoMinimoCentimos: null },
    });
    expect(await elEnvio(await abrir())).toBeUndefined();
  });

  it('es el de la carta online, y lo demás de ella se queda como estaba', async () => {
    const antes = await bar.leer<{ ajustes: Record<string, unknown> }>('la_carta_online');
    await poner(200, 1500);
    const ahora = await bar.leer<{ ajustes: Record<string, unknown> }>('la_carta_online');
    expect(ahora.ajustes).toEqual({
      ...antes.ajustes,
      envioCentimos: 200,
      pedidoMinimoCentimos: 1500,
    });
    expect(await bar.leerEnLaCaja('lo_de_llevar')).toMatchObject({
      envioCentimos: 200,
      pedidoMinimoCentimos: 1500,
    });
    // Un TPV de antes guarda los minutos y no lo dice: se queda.
    await bar.hacerEnLaCaja('guardar_el_reparto', { minutos_de_reparto: 15 });
    expect(await bar.leerEnLaCaja('el_reparto')).toMatchObject({
      minutosDeReparto: 15,
      envio: { envioCentimos: 200, pedidoMinimoCentimos: 1500 },
    });
  });

  it('un camarero también lo ve al apuntar', async () => {
    expect(
      losDatos(await bar.api.consultar(await bar.enLaCaja(SARA), 'lo_de_llevar', {})),
    ).toMatchObject({ envioCentimos: 200 });
  });
});

describe('el envío en el pedido', () => {
  it('de principio a fin: se suma, no va a la cocina, sale en el ticket y no es un plato', async () => {
    const carne = await bar.hay('Carne');
    const cuenta = await abrir();
    expect(await elEnvio(cuenta)).toMatchObject({ id: cuenta, importe: 200, mandada: false });
    await mandar(cuenta, 'Hamburguesa', 'Botella');
    // Mandar no lo manda: a la cocina no le dice nada.
    expect(await elEnvio(cuenta)).toMatchObject({ mandada: false });
    const papeles = await bar.comoDuena<{ papel: unknown }>(
      `select papel from estook.trabajo_de_impresion where tipo <> 'ticket'`,
    );
    expect(JSON.stringify(papeles)).not.toMatch(/env[ií]o a domicilio/i);
    expect(await enElTablero(cuenta)).toMatchObject({
      envioCentimos: 200,
      totalCentimos: 2510,
      unidades: 2,
    });
    expect((await enElTablero(cuenta))?.platos.map((p) => p.nombre).sort()).toEqual([
      'Botella',
      'Hamburguesa',
    ]);
    // Entre las dos: 11,00 € al 10 % y 12,10 € al 21 %.
    await bar.hacerEnLaCaja('listo_para_llevar', { cuenta_id: cuenta });
    const { documentoId } = await bar.cobrar(cuenta, { importe: 2510 });
    const suyas = (await bar.lineasDe(documentoId)).filter((l) => l.nombre === ENVIO);
    expect(suyas.map((l) => l.importe).sort()).toEqual([105, 95]);
    // Cobrado, el pedido se cierra o se entrega sin decir que falta algo por mandar.
    const [cerrada] = await bar.comoDuena<{ liberada: boolean }>(
      'select liberada_en is not null as liberada from estook.cuenta where id = $1',
      [cuenta],
    );
    if (cerrada?.liberada !== true) {
      await bar.hacerEnLaCaja('entregar_el_pedido', { cuenta_id: cuenta });
    }
    expect(await bar.hay('Carne')).toBe(carne - 200);
    // En lo que más se vende, los platos; en las ventas, todo.
    const vendido = await bar.leer<unknown>('lo_que_se_vende', { periodo: 'mes' });
    expect(JSON.stringify(vendido)).toContain('Hamburguesa');
    expect(JSON.stringify(vendido)).not.toContain(ENVIO);
    expect(JSON.stringify(await bar.leer('los_platos', { periodo: 'mes' }))).not.toContain(ENVIO);
    expect(
      await bar.comoDuena(`select 1 from estook.linea_bajada where nombre = $1`, [ENVIO]),
    ).toEqual([]);
  });

  it('para uno que lo recoge no hay envío; al cambiar cómo se lo lleva, se pone y se quita', async () => {
    const cuenta = await abrir({ como: 'recoge', forma_prevista: 'efectivo' });
    await mandar(cuenta, 'Hamburguesa');
    expect((await enElTablero(cuenta))?.totalCentimos).toBe(1100);
    const cambiar = (como: string) =>
      bar.hacerEnLaCaja('cambiar_la_entrega', {
        cuenta_id: cuenta,
        nombre: 'Marta',
        entrega: { ...entrega, como },
      });
    await cambiar('domicilio');
    expect((await enElTablero(cuenta))?.totalCentimos).toBe(1300);
    await cambiar('recoge');
    expect(await enElTablero(cuenta)).toMatchObject({ totalCentimos: 1100, envioCentimos: null });
  });

  it('invitado, no vuelve al corregir la calle; y queda quién lo quitó', async () => {
    const cuenta = await abrir();
    await mandar(cuenta, 'Hamburguesa');
    await bar.hacerEnLaCaja('quitar_plato', { linea_id: cuenta });
    await bar.hacerEnLaCaja('cambiar_la_entrega', {
      cuenta_id: cuenta,
      nombre: 'Marta',
      entrega: { ...entrega, direccion: 'Calle Mayor, 21' },
    });
    expect(await enElTablero(cuenta)).toMatchObject({ totalCentimos: 1100, envioCentimos: null });
    const apuntado = await bar.comoDuena<{ despues: unknown }>(
      `select despues from estook.auditoria where accion = 'quitar_plato' and entidad_id = $1`,
      [cuenta],
    );
    expect(JSON.stringify(apuntado)).toContain(ENVIO);
  });

  it('se paga aparte y se devuelve como lo demás', async () => {
    const cuenta = await abrir();
    await mandar(cuenta, 'Hamburguesa');
    const { documentoId, queda } = await bar.cobrar(cuenta, {
      que: 'platos',
      lineas: [cuenta],
      importe: 200,
    });
    expect(queda).toBe(1100);
    expect(await bar.lineasDe(documentoId)).toMatchObject([{ nombre: ENVIO, importe: 200 }]);
    // Ya cobrado, pasar a «Lo recoge» no lo borra del ticket.
    await bar.hacerEnLaCaja('cambiar_la_entrega', {
      cuenta_id: cuenta,
      nombre: 'Marta',
      entrega: { ...entrega, como: 'recoge' },
    });
    expect(await elEnvio(cuenta)).toMatchObject({ importe: 200 });
    await bar.cobrar(cuenta, { importe: 1100 });
    const otra = await abrir();
    await mandar(otra, 'Hamburguesa');
    const entera = await bar.cobrar(otra, { importe: 1300 });
    const corrige = await bar.devolver(entera.documentoId, ENVIO, 1, 'de_mas');
    expect((await bar.lineasDe(corrige)).map((l) => Math.abs(l.importe))).toEqual([200]);
  });

  it('en la mesa no hay envío, y dos pedidos juntos llevan uno', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa' }]);
    const [uno, otro] = [await abrir(), await abrir()];
    await mandar(uno, 'Hamburguesa');
    await mandar(otro, 'Hamburguesa');
    await bar.hacerEnLaCaja('juntar_mesas', { cuenta_id: uno, con: otro });
    expect(await elEnvio(otro)).toBeUndefined();
    expect(await enElTablero(uno)).toMatchObject({ totalCentimos: 2400, envioCentimos: 200 });
    await bar.hacerEnLaCaja('anular_mesa', { cuenta_id: mesa, motivo: 'La prueba' });
    const [sitio] = await bar.comoDuena<{ id: string }>(
      `select mesa_id::text as id from estook.cuenta where id = $1`,
      [mesa],
    );
    await bar.hacerEnLaCaja('cambiar_de_mesa', { cuenta_id: uno, mesa_id: sitio?.id });
    expect(await elEnvio(uno)).toBeUndefined();
  });

  it('con quién lo lleva encendido, sale con su ticket, que ya lleva el envío', async () => {
    await bar.hacerEnLaCaja('guardar_el_reparto', {
      minutos_de_reparto: 20,
      apuntar_el_reparto: true,
    });
    const cuenta = await abrir();
    await mandar(cuenta, 'Hamburguesa');
    expect(
      await bar.hacerEnLaCaja('salir_a_repartir', {
        cuentas: [cuenta],
        persona_id: await bar.base.personaPorCorreo(SARA),
        cambio: 0,
      }),
    ).toMatchObject({ salen: 1 });
    expect(
      await bar.comoDuena(
        `select d.total from facturacion.ticket_del_reparto t
           join facturacion.documento d on d.id = t.documento_id where t.cuenta_id = $1`,
        [cuenta],
      ),
    ).toEqual([{ total: 1300 }]);
  });
});

describe('sin internet', () => {
  it('sube con el envío que se le dijo al cliente, no con el de ahora', async () => {
    const cuenta = await abrir({ ...entrega, envio_centimos: 150 }, 20 * 60_000);
    expect(await elEnvio(cuenta)).toMatchObject({ id: cuenta, importe: 150 });
  });

  it('un TPV de antes, que no lo dijo, no lo cobra', async () => {
    expect(await elEnvio(await abrir(entrega, 20 * 60_000))).toBeUndefined();
  });

  it('con internet manda el del local, diga lo que diga el aparato', async () => {
    expect(await elEnvio(await abrir({ ...entrega, envio_centimos: 1 }))).toMatchObject({
      importe: 200,
    });
  });
});

describe('la calle', () => {
  it('sin callejero no propone nada, y con él dice dónde está el local y nada más', async () => {
    expect(await bar.hacerEnLaCaja('buscar_la_calle', { texto: 'mayor' })).toEqual([]);
    const preguntas: unknown[] = [];
    const conCallejero = montarLaApi(bar.base.bd, {
      callejero: {
        buscar: (texto, donde) => {
          preguntas.push({ texto, ...donde });
          return callejeroDeMentira().buscar(texto, donde);
        },
      },
    });
    const calles = losDatos<{ texto: string }[]>(
      await conCallejero.ejecutar(await bar.enLaCaja(), 'buscar_la_calle', { texto: 'mayor' }),
    );
    expect(calles[0]?.texto).toBe('Calle Mayor, 12');
    expect(Object.keys(preguntas[0] as object).sort()).toEqual([
      'codigoPostal',
      'poblacion',
      'texto',
    ]);
  });
});
