import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * 0150 · Estook Pay · 2 · 1 · El alta del cobro con tarjeta (decisión 0161), contra el SQL y con
 * las políticas aplicando (`set role estook_api`):
 *
 *   · lo empieza quien lleva la facturación (la dirección), no el area manager ni la sala
 *   · lo ve quien ve la organización, porque el TPV tiene que saber si enseña «Tarjeta»
 *   · lo mueve el sistema (los avisos de Tapaya), que no trae persona
 *   · no hay «activado» sin fecha, ni estados que no sean los de la maqueta
 *   · un aviso repetido de Tapaya no entra dos veces, y solo lo ve el sistema
 */
let base: BaseDePrueba;
let elena: string;
let ignacio: string;
let sara: string;
let localDeGrupoCosta: string;
let organizacionDeGrupoCosta: string;

beforeAll(async () => {
  base = await levantarBase();
  elena = await base.personaPorCorreo('elena@ejemplo.estook.com');
  ignacio = await base.personaPorCorreo('ignacio@ejemplo.estook.com');
  sara = await base.personaPorCorreo('sara@ejemplo.estook.com');
  const { rows } = await base.bd.query<{ id: string; organizacion_id: string }>(
    `select l.id, l.organizacion_id from estook.local l
       join estook.organizacion o on o.id = l.organizacion_id
      where o.codigo = 'grupo-costa' order by l.codigo limit 1`,
  );
  localDeGrupoCosta = rows[0]?.id ?? '';
  organizacionDeGrupoCosta = rows[0]?.organizacion_id ?? '';
}, 60_000);

afterAll(async () => {
  await base.cerrar();
});

async function comoSistema<T>(consulta: () => Promise<T>): Promise<T> {
  return base.comoPersona(null, async () => {
    await base.bd.exec("set estook.sistema = 'si'");
    try {
      return await consulta();
    } finally {
      await base.bd.exec("set estook.sistema = ''");
    }
  });
}

const empezar = (persona: string) =>
  base.comoPersona(persona, () =>
    base.bd.query(
      `insert into estook.cobro_con_tarjeta (local_id, organizacion_id, empezado_por)
       values ($1, $2, $3)`,
      [localDeGrupoCosta, organizacionDeGrupoCosta, persona],
    ),
  );

describe('el alta del cobro con tarjeta (0150)', () => {
  it('no lo empieza el area manager, que no toca la facturación', async () => {
    await expect(empezar(ignacio)).rejects.toThrow();
  });

  it('lo empieza la dirección, y nace «revisando» en el Tapaya de pruebas', async () => {
    await empezar(elena);
    const { rows } = await base.bd.query<{ estado: string; entorno: string }>(
      'select estado, entorno from estook.cobro_con_tarjeta where local_id = $1',
      [localDeGrupoCosta],
    );
    expect(rows[0]).toEqual({ estado: 'revisando', entorno: 'pruebas' });
  });

  it('lo ve quien ve la organización, y nadie de fuera', async () => {
    const deIgnacio = await base.comoPersona(ignacio, async () => {
      const { rows } = await base.bd.query('select local_id from estook.cobro_con_tarjeta');
      return rows;
    });
    expect(deIgnacio).toHaveLength(1);
    const deSara = await base.comoPersona(sara, async () => {
      const { rows } = await base.bd.query('select local_id from estook.cobro_con_tarjeta');
      return rows;
    });
    expect(deSara).toHaveLength(0);
  });

  it('lo mueve el sistema, sin persona: activado, con su fecha', async () => {
    await comoSistema(() =>
      base.bd.query(
        `update estook.cobro_con_tarjeta
            set estado = 'activado', activado_en = now(), tapaya_comercio = 'comercio-1'
          where local_id = $1`,
        [localDeGrupoCosta],
      ),
    );
    const { rows } = await base.bd.query<{ estado: string }>(
      'select estado from estook.cobro_con_tarjeta where local_id = $1',
      [localDeGrupoCosta],
    );
    expect(rows[0]?.estado).toBe('activado');
  });

  it('sin persona y sin ser el sistema, no se toca', async () => {
    const tocadas = await base.comoPersona(null, async () => {
      const { affectedRows } = await base.bd.query(
        "update estook.cobro_con_tarjeta set estado = 'rechazado', rechazado_en = now()",
      );
      return affectedRows;
    });
    expect(tocadas).toBe(0);
  });

  it('ni «activado» sin fecha ni estados que no son de la maqueta', async () => {
    await expect(
      base.bd.query(
        "update estook.cobro_con_tarjeta set estado = 'activado', activado_en = null where local_id = $1",
        [localDeGrupoCosta],
      ),
    ).rejects.toThrow(/cobro_con_tarjeta_activado_con_fecha/);
    await expect(
      base.bd.query(
        "update estook.cobro_con_tarjeta set estado = 'pendiente' where local_id = $1",
        [localDeGrupoCosta],
      ),
    ).rejects.toThrow(/cobro_con_tarjeta_estado_conocido/);
  });

  it('un aviso repetido de Tapaya no entra dos veces, y solo lo ve el sistema', async () => {
    const apuntar = () =>
      comoSistema(() =>
        base.bd.query(
          `insert into plataforma.aviso_de_tapaya (id, tipo, comercio)
           values ('evt-1', 'merchant.onboarding.approved', 'comercio-1')
           on conflict (id) do nothing`,
        ),
      );
    await apuntar();
    await apuntar();
    const { rows } = await base.bd.query('select id from plataforma.aviso_de_tapaya');
    expect(rows).toHaveLength(1);
    const deElena = await base.comoPersona(elena, async () => {
      const { rows: suyas } = await base.bd.query('select id from plataforma.aviso_de_tapaya');
      return suyas;
    });
    expect(deElena).toHaveLength(0);
  });
});
