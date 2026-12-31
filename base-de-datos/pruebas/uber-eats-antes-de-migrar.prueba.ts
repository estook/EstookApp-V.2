import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { firmarComoUber, laFirmaEsDeUber, type Uber } from '../../servidor/infraestructura/uber.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **La API de Uber Eats antes de la 0161** (lección 225): Richi despliega la API y migra después.
 * En ese rato, con las claves de Uber ya puestas, lo de siempre no puede fallar: Integraciones, el
 * reloj y un aviso de Uber que llegue sin la tabla.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const SECRETO_DE_UBER = 'el-secreto-de-uber-antes-de-migrar';
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-antes-de-migrar';

const uber = {
  entorno: 'pruebas',
  vuelta: 'https://api.ejemplo.estook.com/uber/vuelta',
  laFirmaEsSuya: (cuerpo: string, cabecera: string | null) =>
    laFirmaEsDeUber(cuerpo, cabecera, SECRETO_DE_UBER),
} as unknown as Uber;

beforeAll(async () => {
  base = await levantarBase();
  // En su orden, de la última a la primera: la 0215 apunta en la tabla de la 0161, y la 0184 cambia lo que
  // devuelve una función que la vuelta atrás de la 0161 deja como estaba.
  for (const migracion of [
    '0216_pagar_online',
    '0215_pedidos_online',
    '0184_lo_vendido_es_lo_cobrado',
    '0161_uber_eats_los_pedidos',
  ]) {
    const revertir = await readFile(
      new URL(`../migraciones/${migracion}.revertir.sql`, import.meta.url),
      'utf8',
    );
    await base.bd.exec(revertir);
  }
  await base.bd.query(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  api = montarLaApi(base.bd, { uber });
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Uber Eats con la API desplegada antes de migrar', () => {
  it('la base de verdad no tiene la 0161', async () => {
    const { rows } = await base.bd.query<{ hay: boolean }>(
      `select to_regclass('estook.pedido_de_uber') is not null as hay`,
    );
    expect(rows[0]?.hay).toBe(false);
  });

  it('Integraciones se lee, sin tienda y con lo de fábrica', async () => {
    const rosa = await api.entrar('rosa@ejemplo.estook.com');
    const integraciones = losDatos<{
      suenaEn: string;
      imprimirAlAceptar: boolean;
      uber: { abierto: boolean; tienda: unknown };
    }>(await api.consultar(rosa, 'uber_eats_del_local', {}));
    expect(integraciones).toMatchObject({
      suenaEn: 'todos',
      imprimirAlAceptar: true,
      uber: { abierto: true, tienda: null },
    });
  });

  it('un aviso firmado se contesta sin romperse, y el reloj late', async () => {
    const cuerpo =
      '{"event_id":"e1","event_type":"orders.notification","meta":{"resource_id":"p"}}';
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(
      await api.despachador.avisoDeUber(
        quien,
        cuerpo,
        await firmarComoUber(cuerpo, SECRETO_DE_UBER),
      ),
    ).toEqual({ firmaValida: true, porAtender: null });
    expect(await api.despachador.repasarUber(quien, SECRETO_DEL_RELOJ)).toEqual({
      atendidos: 0,
      listos: 0,
    });
    expect(await api.despachador.latir(quien, SECRETO_DEL_RELOJ)).not.toBeNull();
  });
});
