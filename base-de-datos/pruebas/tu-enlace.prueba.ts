import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **Tu enlace de la carta** (la 0196; migración 0171), contra la base:
 *
 *   · el local elige su enlace, y **el de antes sigue llevando a su carta** (y a lo agotado)
 *   · un enlace usado, de hoy o de antes, **no se le da a nadie más**: ni al cambiarlo, ni a un local nuevo
 *   · se puede volver a uno suyo de antes
 *   · la camarera no lo cambia, y otro negocio no toca el de este local
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

const elDeHoy = async (codigo: string) =>
  (
    await comoDuena<{ direccion: string }>(
      `select direccion_de_la_carta as direccion from estook.local where codigo = $1`,
      [codigo],
    )
  )[0]?.direccion;

const laCarta = (direccion: string) => api.consultar(null, 'la_carta', { direccion });

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar('rosa@ejemplo.estook.com');
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('tu enlace de la carta', () => {
  it('mientras se escribe: libre, el tuyo, ocupado o mal escrito', async () => {
    const libre = async (direccion: string) =>
      losDatos<{ libre: boolean; porque: string | null }>(
        await api.consultar(rosa, 'el_enlace_esta_libre', { direccion }),
      );
    expect(await libre('bar-centro-bilbao')).toEqual({ libre: true, porque: null });
    expect((await libre('bar-centro')).libre).toBe(false);
    const deLola = await elDeHoy('casa-lola');
    expect(await libre(deLola ?? '')).toEqual({
      libre: false,
      porque: 'Ese enlace ya lo usa otro local.',
    });
    expect((await libre('estook')).libre).toBe(false);
    expect((await libre('ab')).libre).toBe(false);
  });

  it('lo cambia, y el de antes sigue llevando a la misma carta', async () => {
    const hecho = losDatos<{ direccion: string }>(
      await api.ejecutar(rosa, 'cambiar_el_enlace_de_la_carta', {
        direccion: 'Bar-Centro-Bilbao',
      }),
    );
    expect(hecho.direccion).toBe('bar-centro-bilbao');
    expect(await elDeHoy('bar-centro')).toBe('bar-centro-bilbao');

    const nueva = losDatos<{ nombre: string; enlace: string }>(await laCarta('bar-centro-bilbao'));
    const vieja = losDatos<{ nombre: string; enlace: string }>(await laCarta('bar-centro'));
    expect(vieja.nombre).toBe(nueva.nombre);
    expect(vieja.enlace).toBe('bar-centro-bilbao');
    losDatos(await api.consultar(null, 'los_agotados_de_la_carta', { direccion: 'bar-centro' }));

    const [apunte] = await comoDuena<{ entidad: string }>(
      `select entidad from estook.auditoria where entidad = 'enlace_de_la_carta' limit 1`,
    );
    expect(apunte?.entidad).toBe('enlace_de_la_carta');
  });

  it('el enlace de antes no se le da a nadie: ni al cambiarlo ni a un local nuevo', async () => {
    const pablo = await api.entrar('pablo@ejemplo.estook.com');
    expect(
      elFallo(
        await api.ejecutar(pablo, 'cambiar_el_enlace_de_la_carta', { direccion: 'bar-centro' }),
      ),
    ).toBe('faltan_datos');
    const [nueva] = await comoDuena<{ d: string }>(
      `select estook.direccion_libre_para_la_carta('bar-centro') as d`,
    );
    expect(nueva?.d).toBe('bar-centro-2');
  });

  it('se puede volver al de antes, y entonces el otro pasa a ser el de antes', async () => {
    losDatos(
      await api.ejecutar(rosa, 'cambiar_el_enlace_de_la_carta', { direccion: 'bar-centro' }),
    );
    expect(await elDeHoy('bar-centro')).toBe('bar-centro');
    const deAntes = await comoDuena<{ direccion: string }>(
      `select direccion from estook.direccion_antigua_de_la_carta order by direccion`,
    );
    expect(deAntes.map((d) => d.direccion)).toEqual(['bar-centro-bilbao']);
    expect(losDatos<{ enlace: string }>(await laCarta('bar-centro-bilbao')).enlace).toBe(
      'bar-centro',
    );
  });

  it('la camarera no lo cambia', async () => {
    const sara = await api.entrar('sara@ejemplo.estook.com');
    expect(
      elFallo(
        await api.ejecutar(sara, 'cambiar_el_enlace_de_la_carta', { direccion: 'el-de-sara' }),
      ),
    ).toBe('sin_permiso');
    expect(await elDeHoy('bar-centro')).toBe('bar-centro');
  });

  it('otro negocio solo cambia el suyo, y no ve los enlaces de antes de este', async () => {
    const pablo = await api.entrar('pablo@ejemplo.estook.com');
    losDatos(
      await api.ejecutar(pablo, 'cambiar_el_enlace_de_la_carta', { direccion: 'casa-lola-nueva' }),
    );
    expect(await elDeHoy('bar-centro')).toBe('bar-centro');
    expect(await elDeHoy('casa-lola')).toBe('casa-lola-nueva');
  });

  it('como mucho cinco cambios', async () => {
    for (const n of [1, 2, 3, 4]) {
      losDatos(
        await api.ejecutar(rosa, 'cambiar_el_enlace_de_la_carta', {
          direccion: `bar-centro-${String(n)}x`,
        }),
      );
    }
    expect(
      elFallo(
        await api.ejecutar(rosa, 'cambiar_el_enlace_de_la_carta', { direccion: 'bar-centro-5x' }),
      ),
    ).toBe('faltan_datos');
    // Volver a uno suyo de antes sí se puede: no gasta ninguno más.
    losDatos(
      await api.ejecutar(rosa, 'cambiar_el_enlace_de_la_carta', { direccion: 'bar-centro' }),
    );
  });
});
