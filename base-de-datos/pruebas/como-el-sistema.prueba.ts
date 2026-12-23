import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Contexto } from '../../servidor/aplicacion/contrato.ts';
import { enNombreDelSistema } from '../../servidor/aplicacion/pago.ts';
import { elSqlDePglite } from '../herramientas/el-sql-de-pglite.mjs';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **`enNombreDelSistema`, también cuando se pide a la vez** (0205). `la_caja` y otras lecturas piden
 * varias cosas juntas, y cada una entraba y salía como el sistema por su cuenta. Lleva la cuenta la
 * base: el primero guarda cómo estaba y el último lo deja igual.
 */
let base: BaseDePrueba;

beforeAll(async () => {
  base = await levantarBase();
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

/** Una transacción con su `sql`, que se tira al acabar. */
async function enUna<T>(hacer: (contexto: Contexto) => Promise<T>): Promise<T> {
  await base.bd.exec('begin');
  try {
    return await hacer({ sql: elSqlDePglite(base.bd).sql } as unknown as Contexto);
  } finally {
    await base.bd.exec('rollback');
  }
}

const comoEsta = async (contexto: Contexto): Promise<boolean> => {
  const [fila] = await contexto.sql<{ es: boolean }[]>`select estook.es_el_sistema() as es`;
  return fila?.es === true;
};

/** Mira cómo está `veces` veces seguidas: la que más mira, la que más tarda en salir. */
const mirar = async (contexto: Contexto, veces: number): Promise<boolean[]> => {
  const visto: boolean[] = [];
  for (let i = 0; i < veces; i += 1) visto.push(await comoEsta(contexto));
  return visto;
};

describe('como el sistema', () => {
  it('uno detrás de otro: dentro sí, y al salir como estaba', async () => {
    await enUna(async (c) => {
      expect(await comoEsta(c)).toBe(false);
      expect(await enNombreDelSistema(c, () => comoEsta(c))).toBe(true);
      expect(await comoEsta(c)).toBe(false);
    });
  });

  it('**varios a la vez**: ninguno se queda sin serlo a medias, y al acabar todos ya no lo es', async () => {
    await enUna(async (c) => {
      const visto = await Promise.all(
        [1, 5, 2, 4, 3].map((veces) => enNombreDelSistema(c, () => mirar(c, veces))),
      );
      expect(visto.flat()).toEqual(Array.from({ length: 15 }, () => true));
      expect(await comoEsta(c)).toBe(false);
    });
  });

  it('uno dentro de otro: el de dentro no se lo quita al de fuera', async () => {
    await enUna(async (c) => {
      const visto = await enNombreDelSistema(c, async () => {
        const dentro = await enNombreDelSistema(c, () => comoEsta(c));
        return [dentro, await comoEsta(c)];
      });
      expect(visto).toEqual([true, true]);
      expect(await comoEsta(c)).toBe(false);
    });
  });

  it('si ya lo era (la web, sin sesión), lo sigue siendo al salir', async () => {
    await enUna(async (c) => {
      await c.sql`select set_config('estook.sistema', 'si', true)`;
      await Promise.all([1, 3].map((v) => enNombreDelSistema(c, () => mirar(c, v))));
      expect(await comoEsta(c)).toBe(true);
    });
  });

  it('si lo de dentro falla, se sale igual y el fallo es el suyo', async () => {
    await enUna(async (c) => {
      await expect(
        enNombreDelSistema(c, () => Promise.reject(new Error('el de dentro'))),
      ).rejects.toThrow('el de dentro');
      expect(await comoEsta(c)).toBe(false);
      // Y si lo que falla es una consulta, el fallo que se ve es el de esa consulta.
      await expect(
        c.sql.savepoint((sql) => {
          const aparte = { ...c, sql };
          return enNombreDelSistema(aparte, () => sql`select 'no'::uuid`);
        }),
      ).rejects.toMatchObject({ code: '22P02' });
      expect(await comoEsta(c)).toBe(false);
      expect(await enNombreDelSistema(c, () => comoEsta(c))).toBe(true);
      expect(await comoEsta(c)).toBe(false);
    });
  });
});
