import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CLAVE_DE_GLOVO_DE_MENTIRA,
  glovoDeMentira,
  unPedidoDeGlovo,
} from '../../servidor/infraestructura/glovo-de-mentira.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **La API de Glovo antes de la 0162** (lección 225): Richi despliega la API y migra después. En ese
 * rato, con `GLOVO_TOKEN` ya puesto, lo de siempre no puede fallar: Integraciones, el reloj y un aviso
 * de Glovo que llegue sin la tabla (se le contesta 200, para que no lo repita sin fin).
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-antes-de-migrar-glovo';

beforeAll(async () => {
  base = await levantarBase();
  const revertir = await readFile(
    new URL('../migraciones/0162_glovo_los_pedidos.revertir.sql', import.meta.url),
    'utf8',
  );
  await base.bd.exec(revertir);
  await base.bd.query(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  api = montarLaApi(base.bd, { glovo: glovoDeMentira().glovo });
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Glovo con la API desplegada antes de migrar', () => {
  it('la base de verdad no tiene la 0162', async () => {
    const { rows } = await base.bd.query<{ hay: boolean }>(
      `select to_regclass('estook.pedido_de_glovo') is not null as hay`,
    );
    expect(rows[0]?.hay).toBe(false);
  });

  it('Integraciones se lee, con Glovo abierto y sin tienda', async () => {
    const rosa = await api.entrar('rosa@ejemplo.estook.com');
    const integraciones = losDatos<{
      glovo: { abierto: boolean; tienda: unknown };
      plataformas: { id: string; estado: string }[];
    }>(await api.consultar(rosa, 'uber_eats_del_local', {}));
    expect(integraciones.glovo).toEqual({ abierto: true, tienda: null });
    expect(integraciones.plataformas.find((p) => p.id === 'glovo')?.estado).toBe('sin_conectar');
  });

  it('un aviso con la clave se contesta sin romperse, y el reloj late', async () => {
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(
      await api.despachador.avisoDeGlovo(
        quien,
        'pedido',
        JSON.stringify(unPedidoDeGlovo('1', 'EST-AAAAAA')),
        CLAVE_DE_GLOVO_DE_MENTIRA,
      ),
    ).toEqual({ claveValida: true, porAtender: null });
    expect(await api.despachador.repasarGlovo(quien, SECRETO_DEL_RELOJ)).toEqual({
      atendidos: 0,
      dichos: 0,
    });
  });
});
