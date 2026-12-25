import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarUnaCaja } from './un-servicio-de-verdad.ts';

/**
 * **Un plato ya servido que se cambia de pase** (0223). Un pase no puede haber salido sin haberse
 * marchado, y al rehacerlo se daba por salido sin mirarlo: la sala leía «ha fallado algo nuestro».
 * Salía a veces, en un servicio revuelto (la 0216, semilla 3); aquí, siempre.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa = '';
let marcos = '';
let plato = '';
const mesas: string[] = [];
let mesa = 0;
let cuenta = '';

const ROSA = 'rosa@ejemplo.estook.com';

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira() });
  const caja = await montarUnaCaja(api, base, { local: 'bar-centro', quien: ROSA, series: 'PAS' });
  rosa = await caja.enLaCaja(ROSA);
  marcos = await api.entrar('marcos@ejemplo.estook.com');
  const gerente = await api.entrar(ROSA);
  const { seccionId } = losDatos<{ seccionId: string }>(
    await api.ejecutar(gerente, 'crear_seccion', { nombre: 'Platos' }),
  );
  plato =
    losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(gerente, 'crear_platos', {
        seccion_id: seccionId,
        platos: [{ nombre: 'Croquetas', precio_centimos: 900 }],
      }),
    ).creados[0]?.platoId ?? '';
  const { zonaId } = losDatos<{ zonaId: string }>(
    await api.ejecutar(rosa, 'crear_zona_de_sala', { nombre: 'Salón' }),
  );
  for (let i = 0; i < 5; i += 1) {
    mesas.push(
      losDatos<{ mesaId: string }>(
        await api.ejecutar(rosa, 'crear_mesa', { zona_id: zonaId, x: 60 + i * 120, y: 60 }),
      ).mesaId,
    );
  }
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

async function abrir(): Promise<string> {
  const id = crypto.randomUUID();
  losDatos(
    await api.ejecutar(rosa, 'abrir_mesa', {
      cuenta_id: id,
      mesa_id: mesas[(mesa += 1) - 1],
      personas: 2,
    }),
  );
  return id;
}

/** Manda un plato a su pase y devuelve su línea. */
async function mandar(cuentaId: string, pase: number): Promise<string> {
  const id = crypto.randomUUID();
  losDatos(
    await api.ejecutar(rosa, 'mandar_a_cocina', {
      cuenta_id: cuentaId,
      platos: [{ id, plato_id: plato, pase }],
    }),
  );
  return id;
}

const pasar = (lineaId: string, pase: number) =>
  api.ejecutar(rosa, 'cambiar_plato_de_la_mesa', { linea_id: lineaId, pase });

async function losPases(cuentaId: string) {
  const { pases } = losDatos<{
    pases: { numero: number; marchadoEn: string | null; haSalido: boolean }[];
  }>(await api.consultar(rosa, 'la_mesa', { cuenta_id: cuentaId }));
  return pases.map((p) => [p.numero, p.marchadoEn !== null, p.haSalido]);
}

describe('un plato ya servido, a un pase que nadie ha marchado', () => {
  let servido = '';
  /** El del segundo pase, que se mandó a la vez que el primero y espera a que la sala lo marche. */
  let espera = '';
  beforeEach(async () => {
    cuenta = await abrir();
    servido = await mandar(cuenta, 1);
    espera = await mandar(cuenta, 2);
    losDatos(await api.ejecutar(marcos, 'tachar', { linea_id: servido }));
  });

  it('solo en el pase: ya ha salido, y para eso consta como marchado', async () => {
    losDatos(await pasar(servido, 3));
    expect(await losPases(cuenta)).toEqual([
      [1, true, false],
      [2, false, false],
      [3, true, true],
    ]);
  });

  it('con otro que espera: el pase sigue esperando, y nadie lo pone en marcha', async () => {
    losDatos(await pasar(servido, 2));
    expect((await losPases(cuenta)).at(-1)).toEqual([2, false, false]);

    // Y si el que esperaba se quita, en el pase no queda nada por salir.
    losDatos(
      await api.ejecutar(rosa, 'quitar_plato', { linea_id: espera, motivo: 'no lo pidieron' }),
    );
    expect((await losPases(cuenta)).at(-1)).toEqual([2, true, true]);
  });

  it('al juntar dos mesas, igual', async () => {
    losDatos(await pasar(servido, 2));
    const otra = await abrir();
    await mandar(otra, 1);
    losDatos(await api.ejecutar(rosa, 'juntar_mesas', { cuenta_id: otra, con: cuenta }));
    expect((await losPases(otra)).at(-1)).toEqual([2, false, false]);
    losDatos(await api.ejecutar(rosa, 'quitar_plato', { linea_id: espera, motivo: 'se va' }));
    expect((await losPases(otra)).at(-1)).toEqual([2, true, true]);
  });
});
