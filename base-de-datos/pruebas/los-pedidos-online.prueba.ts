import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { elFallo, losDatos } from './despachador.ts';
import { levantarUnBar, ROSA, SARA, type UnBar } from './un-bar-que-cobra.ts';
import type { Resultado } from '../../servidor/aplicacion/despachador.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Los pedidos online** (0262 y 0265), contra la base de verdad, de punta a punta:
 *
 *   · el local empieza su tienda, y solo se vende lo que ha marcado, a su precio
 *   · sin una caja abierta que dé señales no se pide, y con la pausa tampoco
 *   · el precio lo pone el servidor: si el cliente leyó otro, no se pide
 *   · aceptado, es una cuenta de Para llevar como las demás: cocina, almacén, envase, envío y ticket
 *   · tocar dos veces, o dos cajas a la vez, no hace dos pedidos
 *   · un pedido solo lo ve quien tiene su llave, y solo lo acepta su local
 */
const SECRETO_DEL_RELOJ = 'el-reloj-de-las-pruebas';
const DIRECCION = 'bar-centro-de-prueba';

let bar: UnBar;
const publico = (nombre: string, entrada: unknown) => bar.api.ejecutar(null, nombre, entrada);
const mirar = async <T>(nombre: string) =>
  losDatos<T>(await bar.api.consultar(null, nombre, { direccion: DIRECCION }));

interface Tienda {
  readonly secciones: readonly {
    readonly platos: readonly {
      readonly id: string;
      readonly nombre: string;
      precioCentimos: number;
    }[];
  }[];
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly ahora: {
    readonly abierta: boolean;
    readonly porque: string | null;
    readonly sinDomicilio: boolean;
    readonly horasDeRecoger: readonly { readonly hora: string; readonly instante: string }[];
    readonly agotados: readonly string[];
  };
}
interface Tablero {
  readonly enMarcha: readonly Record<string, unknown>[];
  readonly listos: readonly Record<string, unknown>[];
  readonly online: {
    readonly tienda: { readonly abierta: boolean; readonly porque: string | null } | null;
    readonly nuevos: readonly Record<string, unknown>[];
    readonly anulados: readonly Record<string, unknown>[];
  };
}
interface MiPedido {
  readonly paso: string;
  readonly porque: string | null;
  readonly numero: number | null;
  readonly hora: string | null;
  readonly totalCentimos: number;
}

/** La caja está encendida: da señales. */
const laCajaLate = () => publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
const elReloj = () =>
  bar.api.despachador.alMovil(
    { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
    SECRETO_DEL_RELOJ,
  );
const tablero = () => bar.leerEnLaCaja<Tablero>('lo_de_llevar');
const ajustar = (entrada: Record<string, unknown>) =>
  bar.hacer('guardar_la_tienda_online', entrada);

let cuantos = 0;
interface Pedido {
  readonly id: string;
  readonly clave: string;
}
async function pedir(
  mas: Record<string, unknown> = {},
  platos: readonly (readonly [string, number])[] = [['Hamburguesa', 1]],
): Promise<{ readonly pedido: Pedido; readonly resultado: Resultado }> {
  cuantos += 1;
  const pedido = {
    id: crypto.randomUUID(),
    clave: `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '').slice(0, 40),
  };
  const resultado = await bar.api.ejecutarDesde(
    `10.0.0.${String(cuantos)}`,
    null,
    'pedir_en_la_tienda',
    {
      direccion: DIRECCION,
      ...pedido,
      como: 'recoge',
      platos: platos.map(([p, cantidad]) => ({ plato_id: bar.plato[p], cantidad })),
      total_centimos: 1100,
      nombre: 'Marta',
      telefono: `6001${String(10_000 + cuantos)}`,
      ...mas,
    },
  );
  return { pedido, resultado };
}
const queFalla = (r: Resultado) =>
  r.estado === 'fallo' ? (r.detalle as { que?: string } | undefined)?.que : r.estado;
const comoVa = async (p: Pedido) => losDatos<MiPedido>(await publico('mi_pedido_online', p));
const aceptar = (p: Pedido) =>
  bar.hacerEnLaCaja<{ cuentaId: string; yaEstaba: boolean }>('aceptar_pedido_online', { id: p.id });

beforeAll(async () => {
  bar = await levantarUnBar();
  await bar.comoDuena(
    'update estook.local set direccion_de_la_carta = $1, google_tramos = null where id = $2',
    [DIRECCION, bar.local],
  );
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

beforeEach(async () => {
  await laCajaLate();
});

describe('empezar', () => {
  it('sin empezar la tienda, la página no existe y la caja no enseña nada', async () => {
    expect(
      elFallo(await bar.api.consultar(null, 'la_tienda_online', { direccion: DIRECCION })),
    ).toBe('no_existe');
    expect((await tablero()).online).toEqual({ tienda: null, nuevos: [], anulados: [] });
    expect(await bar.leer('mi_tienda_online')).toMatchObject({
      lista: true,
      esDePro: true,
      ajustes: { empezadaEn: null },
      ahora: { abierta: false },
    });
  });

  it('uno a uno: nace sin nada a la venta, y se vende lo que se marca', async () => {
    expect(await bar.hacer('empezar_la_tienda_online', { con: 'uno_a_uno' })).toEqual({
      platos: 0,
    });
    expect((await mirar<Tienda>('la_tienda_online')).secciones).toEqual([]);
    await bar.hacer('poner_platos_online', {
      platos: [bar.plato['Hamburguesa'], bar.plato['Botella']],
      va: true,
    });
    const tienda = await mirar<Tienda>('la_tienda_online');
    expect(tienda.secciones.flatMap((s) => s.platos.map((p) => p.nombre)).sort()).toEqual([
      'Botella',
      'Hamburguesa',
    ]);
    expect(tienda).toMatchObject({ recoger: true, aDomicilio: false, ahora: { abierta: true } });
  });

  it('empezar otra vez no vuelve a marcar lo quitado', async () => {
    expect(await bar.hacer('empezar_la_tienda_online', { con: 'todo' })).toEqual({ platos: 0 });
    expect(
      (await mirar<Tienda>('la_tienda_online')).secciones.flatMap((s) => s.platos),
    ).toHaveLength(2);
  });

  it('el precio: la regla, y uno puesto a mano que manda sobre ella', async () => {
    const precios = async () =>
      Object.fromEntries(
        (await mirar<Tienda>('la_tienda_online')).secciones
          .flatMap((s) => s.platos)
          .map((p) => [p.nombre, p.precioCentimos]),
      );
    await ajustar({ regla: { porcentaje: 10, redondeo: 10 } });
    expect(await precios()).toEqual({ Hamburguesa: 1210, Botella: 1330 });
    await bar.hacer('poner_precio_online', {
      plato_id: bar.plato['Hamburguesa'],
      precio_centimos: 1250,
    });
    expect(await precios()).toEqual({ Hamburguesa: 1250, Botella: 1330 });
    // El de sala no se ha tocado.
    expect(
      await bar.comoDuena('select precio_centimos::int as p from estook.plato where id = $1', [
        bar.plato['Hamburguesa'],
      ]),
    ).toEqual([{ p: 1100 }]);
    await bar.hacer('poner_precio_online', {
      plato_id: bar.plato['Hamburguesa'],
      precio_centimos: null,
    });
    await ajustar({ regla: { porcentaje: 0, redondeo: 10 } });
    expect(await precios()).toEqual({ Hamburguesa: 1100, Botella: 1210 });
  });
});

describe('cuándo se puede pedir', () => {
  it('con la caja apagada no, y al volver a dar señales sí', async () => {
    bar.adelantar(5);
    expect((await mirar<Tienda>('la_tienda_online')).ahora).toMatchObject({
      abierta: false,
      horasDeRecoger: [],
    });
    expect(queFalla((await pedir()).resultado)).toBe('cerrada');
    await laCajaLate();
    expect((await mirar<Tienda['ahora']>('la_tienda_online_ahora')).abierta).toBe(true);
  });

  it('en pausa no, y se abre al quitarla o cuando acaba', async () => {
    await bar.hacerEnLaCaja('pausar_la_tienda_online', { pausa: '15' });
    expect((await tablero()).online.tienda).toMatchObject({ abierta: false, porque: 'pausada' });
    expect(queFalla((await pedir()).resultado)).toBe('cerrada');
    // El encargado, desde Estook.
    await bar.hacer('abrir_la_tienda_online', {});
    expect((await tablero()).online.tienda).toMatchObject({ abierta: true });
    await bar.hacer('pausar_la_tienda_online', { pausa: '15' });
    bar.adelantar(16);
    await laCajaLate();
    expect((await tablero()).online.tienda).toMatchObject({ abierta: true });
  });

  it('en pausa hasta que la abra el local: pasan los días y sigue cerrada', async () => {
    await bar.hacerEnLaCaja('pausar_la_tienda_online', { pausa: 'a_mano' });
    expect((await tablero()).online.tienda).toMatchObject({
      abierta: false,
      porque: 'pausada',
      pausa: { hasta: null },
    });
    bar.adelantar(16 * 60);
    await laCajaLate();
    expect((await tablero()).online.tienda).toMatchObject({ porque: 'pausada' });
    await bar.hacerEnLaCaja('abrir_la_tienda_online', {});
    expect((await tablero()).online.tienda).toMatchObject({ abierta: true, pausa: null });
  });

  it('un plato agotado no se vende, y se dice', async () => {
    await bar.hacerEnLaCaja('marcar_agotado', {
      plato_id: bar.plato['Hamburguesa'],
      hasta: 'jornada',
    });
    expect((await mirar<Tienda['ahora']>('la_tienda_online_ahora')).agotados).toContain(
      bar.plato['Hamburguesa'],
    );
    expect(queFalla((await pedir()).resultado)).toBe('agotado');
    await bar.hacerEnLaCaja('quitar_agotado', { plato_id: bar.plato['Hamburguesa'] });
  });

  it('lo que no está marcado para vender online, tampoco', async () => {
    const { resultado } = await pedir({ total_centimos: 220 }, [['Caña', 1]]);
    expect(queFalla(resultado)).toBe('agotado');
  });
});

describe('pedir', () => {
  it('el precio lo pone el servidor: si no es el que leyó, no se pide', async () => {
    const { resultado } = await pedir({ total_centimos: 1 });
    expect(resultado).toMatchObject({
      estado: 'fallo',
      detalle: { que: 'ha_cambiado', totalCentimos: 1100 },
    });
    expect((await tablero()).online.nuevos).toEqual([]);
  });

  it('entra en Nuevos con su puerta, y no toca ni la cocina ni el almacén', async () => {
    const carne = await bar.hay('Carne');
    const { pedido, resultado } = await pedir({ puerta: 'web' });
    losDatos(resultado);
    expect((await tablero()).online.nuevos).toMatchObject([
      { id: pedido.id, nombre: 'Marta', como: 'recoge', totalCentimos: 1100, puerta: 'web' },
    ]);
    expect(await bar.hay('Carne')).toBe(carne);
    expect(await comoVa(pedido)).toMatchObject({ paso: 'recibido', numero: null, hora: null });
    // Un camarero también lo ve y lo acepta: está de cara al público.
    expect(
      losDatos<Tablero>(await bar.api.consultar(await bar.enLaCaja(SARA), 'lo_de_llevar', {}))
        .online.nuevos,
    ).toHaveLength(1);
    losDatos(
      await bar.api.ejecutar(await bar.enLaCaja(SARA), 'aceptar_pedido_online', { id: pedido.id }),
    );
    expect((await tablero()).online.nuevos).toEqual([]);
    expect(await comoVa(pedido)).toMatchObject({ paso: 'en_la_cocina' });
  });

  it('repetir la petición no hace dos pedidos', async () => {
    const { pedido, resultado } = await pedir();
    losDatos(resultado);
    const otra = await pedir({ ...pedido });
    expect(losDatos(otra.resultado)).toEqual({ id: pedido.id, yaEstaba: true, pagar: null });
    // Con el id de otro y sin su llave, no se entera de nada.
    expect(elFallo((await pedir({ id: pedido.id })).resultado)).toBe('ya_hecho');
    expect((await tablero()).online.nuevos).toHaveLength(1);
    losDatos(await publico('cancelar_mi_pedido_online', pedido));
  });

  it('a una hora que ofrece la tienda, y a otra no', async () => {
    const { ahora } = await mirar<Tienda>('la_tienda_online');
    const hora = ahora.horasDeRecoger[2];
    const { pedido, resultado } = await pedir({ para_las: hora?.instante });
    losDatos(resultado);
    expect(await comoVa(pedido)).toMatchObject({ hora: hora?.hora });
    await aceptar(pedido);
    expect(await comoVa(pedido)).toMatchObject({ hora: hora?.hora, paso: 'en_la_cocina' });
    const ayer = new Date(bar.ahora().getTime() - 86_400_000).toISOString();
    expect(queFalla((await pedir({ para_las: ayer })).resultado)).toBe('hora');
  });

  it('un mismo teléfono no llena la caja', async () => {
    const suyos: Pedido[] = [];
    for (let i = 0; i < 3; i += 1) {
      const { pedido, resultado } = await pedir({ telefono: '600 999 888' });
      losDatos(resultado);
      suyos.push(pedido);
    }
    expect(queFalla((await pedir({ telefono: '+34600999888' })).resultado)).toBe('demasiados');
    for (const p of suyos) losDatos(await publico('cancelar_mi_pedido_online', p));
    const { pedido, resultado } = await pedir({ telefono: '600 999 888' });
    losDatos(resultado);
    losDatos(await publico('cancelar_mi_pedido_online', pedido));
  });
});

describe('un plato con opciones', () => {
  it('se ofrecen, la obligatoria no se salta, y las elegidas suman y llegan a la cocina', async () => {
    const queso = { nombre: 'Queso', precio_centimos: 100 };
    const { grupoId } = await bar.hacerEnLaCaja<{ grupoId: string }>('guardar_grupo_de_opciones', {
      nombre: 'Punto de la carne',
      minimo: 1,
      maximo: 1,
      opciones: [{ nombre: 'Al punto' }, queso],
      plato_id: bar.plato['Hamburguesa'],
    });
    const { secciones } = await mirar<{
      secciones: {
        platos: {
          nombre: string;
          grupos: { minimo: number; opciones: { id: string; nombre: string }[] }[];
        }[];
      }[];
    }>('la_tienda_online');
    const grupos = secciones.flatMap((s) => s.platos).find((p) => p.nombre === 'Hamburguesa');
    expect(grupos?.grupos).toMatchObject([
      { minimo: 1, opciones: [{ nombre: 'Al punto' }, { nombre: queso.nombre }] },
    ]);
    const opcion = grupos?.grupos[0]?.opciones[1]?.id;
    expect(queFalla((await pedir()).resultado)).toBe('ha_cambiado');
    const con = (opciones: unknown[], total: number) =>
      pedir({
        platos: [{ plato_id: bar.plato['Hamburguesa'], cantidad: 1, opciones }],
        total_centimos: total,
      });
    // Sin contar lo que suma la opción, no es el precio.
    expect(queFalla((await con([opcion], 1100)).resultado)).toBe('ha_cambiado');
    expect(queFalla((await con([opcion, opcion], 1300)).resultado)).toBe('ha_cambiado');
    // Quien pide en catalán lo lee en catalán; a la cocina le llega en castellano, como siempre (0266).
    const [suLocal] = await bar.comoDuena<{ organizacion_id: string }>(
      'select organizacion_id from estook.local where id = $1',
      [bar.local],
    );
    for (const [entidad, entidadId, texto] of [
      ['plato', bar.plato['Hamburguesa'], 'Hamburguesa de la casa, en català'],
      ['opcion', opcion, 'Formatge'],
    ]) {
      await bar.comoDuena(
        `insert into estook.traduccion (organizacion_id, entidad, entidad_id, campo, idioma, texto)
         values ($1, $2, $3, 'nombre', 'ca', $4)`,
        [suLocal?.organizacion_id, entidad, entidadId, texto],
      );
    }
    const { pedido, resultado } = await pedir({
      platos: [{ plato_id: bar.plato['Hamburguesa'], cantidad: 1, opciones: [opcion] }],
      total_centimos: 1200,
      lengua: 'ca',
    });
    expect(resultado.estado).toBe('ok');
    expect(await comoVa(pedido)).toMatchObject({
      platos: [
        {
          nombre: 'Hamburguesa',
          enSuIdioma: 'Hamburguesa de la casa, en català',
          opciones: ['Queso'],
          opcionesEnSuIdioma: ['Formatge'],
        },
      ],
    });
    const { cuentaId } = await aceptar(pedido);
    expect(
      await bar.comoDuena(
        `select precio_centimos::int as precio, opciones::text as opciones
           from estook.linea_de_cuenta where cuenta_id = $1 and plato_id = $2`,
        [cuentaId, bar.plato['Hamburguesa']],
      ),
    ).toEqual([{ precio: 1200, opciones: expect.stringContaining('Queso') as string }]);
    // En la cuenta, ni rastro del idioma: el ticket y la cocina, como cualquier otra.
    expect(
      await bar.comoDuena(
        `select opciones::text as opciones from estook.linea_de_cuenta
          where cuenta_id = $1 and opciones::text like '%Formatge%'`,
        [cuentaId],
      ),
    ).toEqual([]);
    await bar.hacerEnLaCaja('quitar_grupo_de_opciones', { grupo_id: grupoId });
  });
});

describe('a domicilio, con envase y envío', () => {
  const aCasa = {
    como: 'domicilio',
    calle: 'Calle Mayor, 12',
    piso: '3.º B',
    codigo_postal: '48001',
    nota: 'El timbre no va',
    forma: 'efectivo',
    paga_con: 5000,
  };

  it('sin códigos postales no se reparte, aunque esté encendido', async () => {
    await ajustar({ a_domicilio: true, envase: { como: 'plato', centimos: 30 } });
    expect((await mirar<Tienda>('la_tienda_online')).aDomicilio).toBe(false);
    expect(queFalla((await pedir(aCasa)).resultado)).toBe('no_llegamos');
    await bar.hacerEnLaCaja('guardar_el_reparto', {
      minutos_de_reparto: 20,
      envio: { envio_centimos: 200, pedido_minimo_centimos: 1000 },
      online: { codigos_postales: ['48002', '48001'], envio_gratis_desde: 4000 },
    });
    expect(await bar.leerEnLaCaja('el_reparto')).toMatchObject({
      online: { codigosPostales: ['48001', '48002'], envioGratisDesde: 4000 },
    });
    expect((await mirar<Tienda>('la_tienda_online')).aDomicilio).toBe(true);
  });

  it('falla el repartidor: se quita solo el domicilio, y se sigue pidiendo para recoger', async () => {
    await bar.hacerEnLaCaja('pausar_la_tienda_online', { que: 'domicilio', pausa: '30' });
    expect((await tablero()).online.tienda).toMatchObject({
      abierta: true,
      pausa: null,
      aDomicilio: true,
    });
    expect((await mirar<Tienda['ahora']>('la_tienda_online_ahora')).sinDomicilio).toBe(true);
    expect(queFalla((await pedir(aCasa)).resultado)).toBe('sin_domicilio');
    expect((await pedir({ total_centimos: 1130 })).resultado.estado).toBe('ok');
    // Solo con domicilio, sin él no queda ninguna forma de pedir.
    await ajustar({ recoger: false });
    expect((await tablero()).online.tienda).toMatchObject({ abierta: false, porque: 'pausada' });
    await ajustar({ recoger: true });
    // Se vuelve a repartir solo, a su hora.
    bar.adelantar(31);
    await laCajaLate();
    expect((await mirar<Tienda['ahora']>('la_tienda_online_ahora')).sinDomicilio).toBe(false);
    await bar.hacerEnLaCaja('pausar_la_tienda_online', { que: 'domicilio', pausa: 'a_mano' });
    expect((await tablero()).online.tienda).toMatchObject({ pausaDelDomicilio: { hasta: null } });
    await bar.hacerEnLaCaja('abrir_la_tienda_online', { que: 'domicilio' });
    expect((await tablero()).online.tienda).toMatchObject({ pausaDelDomicilio: null });
  });

  it('fuera de la zona, sin decir cómo paga o por debajo del mínimo, no se pide', async () => {
    expect(queFalla((await pedir({ ...aCasa, codigo_postal: '28001' })).resultado)).toBe(
      'no_llegamos',
    );
    expect(queFalla((await pedir({ ...aCasa, forma: 'bizum' })).resultado)).toBe('forma');
    expect(queFalla((await pedir({ ...aCasa, telefono: '1234567' })).resultado)).toBe('telefono');
  });

  it('de principio a fin: el total que leyó es el que se cobra, y el ticket cuadra', async () => {
    const carne = await bar.hay('Carne');
    // Dos hamburguesas y una botella: 34,10; dos envases (la botella ya trae el suyo); y el envío.
    const total = 2 * 1100 + 1210 + 2 * 30 + 200;
    const { pedido, resultado } = await pedir({ ...aCasa, total_centimos: total }, [
      ['Hamburguesa', 2],
      ['Botella', 1],
    ]);
    losDatos(resultado);
    const { cuentaId, yaEstaba } = await aceptar(pedido);
    expect(yaEstaba).toBe(false);
    const enElTablero = (await tablero()).enMarcha.find((p) => p['cuentaId'] === cuentaId);
    expect(enElTablero).toMatchObject({
      puerta: 'enlace',
      nombre: 'Marta',
      totalCentimos: total,
      unidades: 3,
      envaseCentimos: 60,
      envioCentimos: 200,
    });
    expect(enElTablero?.['numero']).toEqual(expect.any(Number));
    // El envase y el envío no van a la cocina; la comida, sí.
    const lineas = await bar.comoDuena<{ nombre: string; mandada: boolean }>(
      `select nombre, mandada_en is not null as mandada from estook.linea_de_cuenta
        where cuenta_id = $1 and quitada_en is null order by nombre`,
      [cuentaId],
    );
    expect(lineas.filter((l) => l.mandada).map((l) => l.nombre)).toEqual([
      'Botella',
      'Hamburguesa',
    ]);
    expect(lineas).toHaveLength(4);
    const cobrado = await bar.cobrar(cuentaId, { importe: total });
    const enElTicket = await bar.lineasDe(cobrado.documentoId);
    expect(enElTicket.reduce((n, l) => n + l.importe, 0)).toBe(total);
    expect(enElTicket.map((l) => l.nombre)).toContain('Envase');
    expect(await bar.hay('Carne')).toBe(carne - 400);
  });

  it('desde lo que dice el local, el envío es gratis', async () => {
    const total = 4 * 1100 + 4 * 30;
    const { pedido, resultado } = await pedir({ ...aCasa, total_centimos: total }, [
      ['Hamburguesa', 4],
    ]);
    losDatos(resultado);
    losDatos(await publico('cancelar_mi_pedido_online', pedido));
  });

  it('lo que cambie el local después no cambia lo ya pedido', async () => {
    const total = 1100 + 30 + 200;
    const { pedido, resultado } = await pedir({ ...aCasa, total_centimos: total });
    losDatos(resultado);
    await bar.hacer('poner_precio_online', {
      plato_id: bar.plato['Hamburguesa'],
      precio_centimos: 1500,
    });
    await ajustar({ envase: { como: 'pedido', centimos: 100 } });
    const { cuentaId } = await aceptar(pedido);
    expect(
      (await tablero()).enMarcha.find((p) => p['cuentaId'] === cuentaId)?.['totalCentimos'],
    ).toBe(total);
    await bar.hacer('poner_precio_online', {
      plato_id: bar.plato['Hamburguesa'],
      precio_centimos: null,
    });
    await ajustar({ envase: { como: 'no', centimos: 0 } });
  });
});

describe('aceptar, rechazar, cancelar y caducar', () => {
  it('dos cajas a la vez: una cuenta, y no dos', async () => {
    const { pedido, resultado } = await pedir();
    losDatos(resultado);
    const caja = await bar.enLaCaja();
    const [una, otra] = (
      await Promise.all(
        [1, 2].map(() => bar.api.ejecutar(caja, 'aceptar_pedido_online', { id: pedido.id })),
      )
    ).map((r) => losDatos<{ cuentaId: string; yaEstaba: boolean }>(r));
    expect(una?.cuentaId).toBe(otra?.cuentaId);
    expect([una?.yaEstaba, otra?.yaEstaba].sort()).toEqual([false, true]);
  });

  it('rechazado, el cliente sabe por qué y ya no se acepta', async () => {
    const { pedido, resultado } = await pedir();
    losDatos(resultado);
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: pedido.id, motivo: 'cocina_a_tope' });
    expect(await comoVa(pedido)).toMatchObject({ paso: 'no', porque: 'cocina_a_tope' });
    expect(
      elFallo(
        await bar.api.ejecutar(await bar.enLaCaja(), 'aceptar_pedido_online', { id: pedido.id }),
      ),
    ).toBe('ya_hecho');
  });

  it('el cliente lo cancela mientras nadie lo acepta, y después no', async () => {
    const uno = await pedir();
    losDatos(uno.resultado);
    expect(losDatos(await publico('cancelar_mi_pedido_online', uno.pedido))).toEqual({
      cancelado: true,
    });
    expect((await tablero()).online.anulados.map((p) => p['id'])).toContain(uno.pedido.id);
    const otro = await pedir();
    losDatos(otro.resultado);
    await aceptar(otro.pedido);
    expect(losDatos(await publico('cancelar_mi_pedido_online', otro.pedido))).toEqual({
      cancelado: false,
    });
    expect(await comoVa(otro.pedido)).toMatchObject({ paso: 'en_la_cocina' });
  });

  it('sin su llave, el pedido no existe', async () => {
    const { pedido, resultado } = await pedir();
    losDatos(resultado);
    const sinLlave = { id: pedido.id, clave: 'a'.repeat(40) };
    expect(elFallo(await publico('mi_pedido_online', sinLlave))).toBe('no_existe');
    expect(elFallo(await publico('cancelar_mi_pedido_online', sinLlave))).toBe('no_existe');
    expect(await comoVa(pedido)).toMatchObject({ paso: 'recibido' });
    losDatos(await publico('cancelar_mi_pedido_online', pedido));
  });

  it('nadie lo acepta: a los dos minutos avisa, y a los diez se anula y se le escribe', async () => {
    const { pedido, resultado } = await pedir({ correo: 'marta@ejemplo.estook.com' });
    losDatos(resultado);
    await elReloj();
    const suyos = () => bar.correo.mandados.filter((c) => c.para === 'marta@ejemplo.estook.com');
    expect(suyos()).toHaveLength(1);
    expect(suyos()[0]?.texto).toContain('/pedir/' + DIRECCION + '#/mi-pedido');
    bar.adelantar(3);
    await elReloj();
    const avisos = await bar.comoDuena(
      `select 1 from estook.aviso where tipo = 'pedido_online.espera' and clave = $1`,
      [pedido.id],
    );
    expect(avisos.length).toBeGreaterThan(0);
    bar.adelantar(8);
    await elReloj();
    await elReloj();
    expect(await comoVa(pedido)).toMatchObject({ paso: 'no', porque: 'caducado' });
    expect(suyos()).toHaveLength(2);
    await laCajaLate();
    expect((await tablero()).online.nuevos).toEqual([]);
  });

  it('la cocina lo acaba: el cliente que lo recoge lo sabe, por la página y por correo', async () => {
    const { pedido, resultado } = await pedir({ correo: 'ana@ejemplo.estook.com' });
    losDatos(resultado);
    const { cuentaId } = await aceptar(pedido);
    await elReloj();
    await bar.hacerEnLaCaja('listo_para_llevar', { cuenta_id: cuentaId });
    expect(await comoVa(pedido)).toMatchObject({ paso: 'listo' });
    await elReloj();
    const suyos = bar.correo.mandados.filter((c) => c.para === 'ana@ejemplo.estook.com');
    // El «recibido» ya no era verdad cuando pasó el reloj: aceptado y listo.
    expect(suyos).toHaveLength(2);
    expect(suyos.every((c) => !/<script/i.test(c.html))).toBe(true);
  });
});

describe('cada uno, lo suyo', () => {
  it('la base no enseña los pedidos ni la tienda a otra empresa', async () => {
    const vera = await bar.api.entrar('vera@ejemplo.estook.com');
    const vistos = await bar.api.porDentro(vera, async (c) => ({
      pedidos: (await c.sql`select id from estook.pedido_online`).length,
      platos: (await c.sql`select plato_id from estook.plato_online`).length,
      tiendas: (await c.sql`select local_id from estook.tienda_online`).length,
    }));
    expect(vistos).toEqual({ pedidos: 0, platos: 0, tiendas: 0 });
    // Marcar un plato que no es suyo no marca nada.
    expect(
      await bar.api.ejecutar(vera, 'poner_platos_online', {
        platos: [bar.plato['Caña']],
        va: true,
      }),
    ).not.toMatchObject({ estado: 'hecho', datos: { cambiados: 1 } });
    expect(
      (await mirar<Tienda>('la_tienda_online')).secciones
        .flatMap((s) => s.platos)
        .some((p) => p.id === bar.plato['Caña']),
    ).toBe(false);
  });

  it('la página no cuenta nada que el cliente no deba saber', async () => {
    const todo = JSON.stringify(await mirar('la_tienda_online'));
    expect(todo).not.toMatch(/coste|margen|receta|organizacion|existencias/i);
    expect(todo).not.toContain(bar.local);
    expect(todo).not.toContain(ROSA);
  });

  it('sin Pro, la página se cierra', async () => {
    const ejemplo = (si: boolean) =>
      bar.comoDuena(
        `update estook.organizacion o set es_ejemplo = $2 from estook.local l
          where l.id = $1 and o.id = l.organizacion_id`,
        [bar.local, si],
      );
    const [antes] = await bar.comoDuena<{ si: boolean }>(
      `select o.es_ejemplo as si from estook.organizacion o join estook.local l on l.organizacion_id = o.id
        where l.id = $1`,
      [bar.local],
    );
    await ejemplo(false);
    await bar.comoDuena(
      `update estook.suscripcion s set de_la_casa = false, plan = 'gestion', estado = 'activa'
         from estook.local l where l.id = $1 and s.organizacion_id = l.organizacion_id`,
      [bar.local],
    );
    expect(
      elFallo(await bar.api.consultar(null, 'la_tienda_online', { direccion: DIRECCION })),
    ).toBe('no_existe');
    expect(elFallo((await pedir()).resultado)).toBe('no_existe');
    await ejemplo(antes?.si === true);
    await bar.comoDuena(
      `update estook.suscripcion s set de_la_casa = true
         from estook.local l where l.id = $1 and s.organizacion_id = l.organizacion_id`,
      [bar.local],
    );
  });

  it('a los ocho meses se quedan los platos sin la persona', async () => {
    await bar.comoDuena(
      `update estook.pedido_online set llego_en = llego_en - interval '9 months',
              caduca_en = caduca_en - interval '9 months'`,
    );
    const { limpiarLosPedidosOnline } = await import('../../servidor/aplicacion/pedidos-online.ts');
    const { enNombreDelSistema } = await import('../../servidor/aplicacion/pago.ts');
    await bar.api.porDentro(null, (c) =>
      enNombreDelSistema(c, () => limpiarLosPedidosOnline(c, 8)),
    );
    const [quedan] = await bar.comoDuena<{ con: number; platos: number }>(
      `select count(*) filter (where coalesce(nombre, telefono, correo, direccion, piso, nota) is not null)::int as con,
              count(platos)::int as platos from estook.pedido_online`,
    );
    expect(quedan?.con).toBe(0);
    expect(quedan?.platos).toBeGreaterThan(5);
  });
});

describe('la vuelta atrás', () => {
  it('con tiendas, pedidos y cuentas dentro, se deshace y se vuelve a poner', async () => {
    const leer = (cual: string, de = '0215_pedidos_online') =>
      readFile(new URL(`../migraciones/${de}${cual}.sql`, import.meta.url), 'utf8');
    const cobrado = `select count(*)::int as cuantos from facturacion.documento`;
    const antes = await bar.comoDuena(cobrado);
    // La 0216 va encima: se deshace antes y se pone después.
    await bar.base.bd.exec(await leer('.revertir', '0216_pagar_online'));
    await bar.base.bd.exec(await leer('.revertir'));
    expect(await bar.comoDuena(cobrado)).toEqual(antes);
    await bar.base.bd.exec(await leer(''));
    await bar.base.bd.exec(await leer('', '0216_pagar_online'));
    expect(
      await bar.comoDuena('select count(*)::int as cuantos from estook.pedido_online'),
    ).toEqual([{ cuantos: 0 }]);
  });
});
