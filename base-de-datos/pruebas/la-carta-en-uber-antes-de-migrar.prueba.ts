import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { uberDeMentira } from '../../servidor/infraestructura/uber-de-mentira.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **La carta en Uber antes de la 0168** (lección 225): Richi despliega la API y migra después. En ese
 * rato, con Uber abierto, lo de siempre no puede fallar: la Carta, marcar y quitar un agotado, las
 * Integraciones de la caja, los escandallos y el reloj.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-antes-de-la-0168';

beforeAll(async () => {
  base = await levantarBase();
  const revertir = await readFile(
    new URL('../migraciones/0168_la_carta_en_uber.revertir.sql', import.meta.url),
    'utf8',
  );
  await base.bd.exec(revertir);
  await base.bd.query(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  const { uber } = uberDeMentira({
    vuelta: 'https://api.ejemplo.estook.com/uber/vuelta',
    tiendas: [],
  });
  api = montarLaApi(base.bd, { uber });
  rosa = await api.entrar('rosa@ejemplo.estook.com');
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('La carta en Uber con la API desplegada antes de migrar', () => {
  it('la base de verdad no tiene la 0168', async () => {
    const { rows } = await base.bd.query<{ hay: boolean }>(
      `select to_regclass('estook.plato_en_plataforma') is not null as hay`,
    );
    expect(rows[0]?.hay).toBe(false);
  });

  it('Carta online no enseña Uber Eats, y la carta se lee', async () => {
    expect(
      losDatos<{ conectada: boolean }>(await api.consultar(rosa, 'la_carta_en_uber', {})).conectada,
    ).toBe(false);
    losDatos(await api.consultar(rosa, 'mi_carta', {}));
    losDatos(await api.consultar(rosa, 'mis_fichas', {}));
  });

  it('marcar y quitar un agotado funciona como siempre', async () => {
    const plato =
      losDatos<{ creados: { platoId: string }[] }>(
        await api.ejecutar(rosa, 'crear_platos', {
          seccion_id: null,
          platos: [{ nombre: 'Tortilla antes de migrar', precio_centimos: 800 }],
        }),
      ).creados[0]?.platoId ?? '';
    const hecho = losDatos<{ recordatorio: string }>(
      await api.ejecutar(rosa, 'marcar_agotado', { plato_id: plato, hasta: 'sin_fecha' }),
    );
    expect(hecho.recordatorio).toContain('Quítalo también de tu TPV');
    expect(
      losDatos<{ estaba: boolean }>(await api.ejecutar(rosa, 'quitar_agotado', { plato_id: plato }))
        .estaba,
    ).toBe(true);
  });

  it('las Integraciones se leen, sin horario de Uber, y el reloj late', async () => {
    const integraciones = losDatos<{ horarioEnUber: unknown }>(
      await api.consultar(rosa, 'uber_eats_del_local', {}),
    );
    expect(integraciones.horarioEnUber).toBeNull();
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(await api.despachador.repasarUber(quien, SECRETO_DEL_RELOJ)).not.toBeNull();
  });
});
