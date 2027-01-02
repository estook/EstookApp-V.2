import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **El primer día de quien trabaja** (0285): a cada puesto sus tres pasos, lo hecho de verdad, y nada a quien ya
 * estaba ni a quien lleva el local.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let centro: string;
let organizacion: string;
let rosa: string;

interface MiPrimerDia {
  readonly pasos: readonly { readonly paso: string; readonly hecho: boolean }[];
}
const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

/** Alguien que empieza hoy en Bar Centro, ya dentro. */
async function empieza(rol: string): Promise<{ token: string; id: string }> {
  const correo = `${rol.replaceAll('_', '-')}@correo-de-prueba.com`;
  const { personaId } = losDatos<{ personaId: string }>(
    await api.ejecutar(rosa, 'invitar_persona', {
      correo,
      nombre: 'Nueva',
      rol,
      organizacion_id: organizacion,
      local_id: centro,
    }),
  );
  await q(
    `insert into estook.credencial (persona_id, derivada)
     select $1, c.derivada from estook.credencial c join estook.persona p on p.id = c.persona_id
      where p.correo = 'rosa@ejemplo.estook.com'
     on conflict (persona_id) do update set derivada = excluded.derivada, debe_cambiarla = false`,
    [personaId],
  );
  return { token: await api.entrar(correo), id: personaId };
}

const susPasos = async (token: string) =>
  losDatos<MiPrimerDia>(await api.consultar(token, 'mi_primer_dia', {})).pasos;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  centro = await base.localPorCodigo('bar-centro');
  const [l] = await q(`select organizacion_id::text as id from estook.local where id = $1`, [
    centro,
  ]);
  organizacion = String(l?.['id']);
  rosa = await api.entrar('rosa@ejemplo.estook.com');
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('tu primer día', () => {
  it('a la sala, su horario; a la cocina, las fichas. El PIN que ya le dieron sale hecho', async () => {
    const sala = await empieza('camarero');
    expect(await susPasos(sala.token)).toEqual([
      { paso: 'pin', hecho: true },
      { paso: 'horario', hecho: false },
      { paso: 'fichar', hecho: false },
    ]);
    const cocina = await empieza('cocinero');
    expect((await susPasos(cocina.token)).map((p) => p.paso)).toEqual(['pin', 'fichas', 'fichar']);

    // Lo que solo se mira lo apunta quien lo abre; fichar, el fichaje de verdad.
    losDatos(await api.ejecutar(sala.token, 'ya_lo_he_mirado', { que: 'horario' }));
    losDatos(await api.ejecutar(sala.token, 'ya_lo_he_mirado', { que: 'horario' }));
    expect((await susPasos(sala.token)).filter((p) => !p.hecho)).toEqual([
      { paso: 'fichar', hecho: false },
    ]);
    losDatos(await api.ejecutar(sala.token, 'fichar_entrada', { sin_donde: 'sin_senal' }));
    expect(await susPasos(sala.token)).toEqual([]);
  });

  it('quien lo quita no lo vuelve a ver, y a las dos semanas se va solo', async () => {
    const jefe = await empieza('jefe_de_sala');
    expect((await susPasos(jefe.token)).length).toBe(3);
    await q(`update estook.membresia set desde = current_date - 15 where persona_id = $1`, [
      jefe.id,
    ]);
    expect(await susPasos(jefe.token)).toEqual([]);
    await q(`update estook.membresia set desde = current_date where persona_id = $1`, [jefe.id]);
    losDatos(await api.ejecutar(jefe.token, 'ya_lo_he_mirado', { que: 'quitado' }));
    expect(await susPasos(jefe.token)).toEqual([]);
  });

  it('a quien lleva el local, no: tiene la Puesta en marcha', async () => {
    expect(await susPasos(rosa)).toEqual([]);
  });
});
