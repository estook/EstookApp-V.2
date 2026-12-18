import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **La carta online antes de la 0170** (lección 225): Richi despliega la API y migra después. En ese
 * rato, lo de siempre no puede fallar: el QR enseña la carta de antes, Carta online se abre con lo de
 * serie, guardar dice que aún no está, y el reloj late.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-antes-de-la-0170';

beforeAll(async () => {
  base = await levantarBase();
  const revertir = await readFile(
    new URL('../migraciones/0170_la_carta_online.revertir.sql', import.meta.url),
    'utf8',
  );
  await base.bd.exec(revertir);
  await base.bd.query(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  api = montarLaApi(base.bd);
  rosa = await api.entrar('rosa@ejemplo.estook.com');
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('La carta online con la API desplegada antes de migrar', () => {
  it('la base de verdad no tiene la 0170', async () => {
    const { rows } = await base.bd.query<{ hay: boolean }>(
      `select to_regclass('estook.carta_online') is not null as hay`,
    );
    expect(rows[0]?.hay).toBe(false);
  });

  it('el QR enseña la carta de antes, sin la online', async () => {
    const carta = losDatos<{ nombre: string; online: unknown }>(
      await api.consultar(null, 'la_carta', { direccion: 'bar-centro' }),
    );
    expect(carta.nombre).toBe('Bar Centro');
    expect(carta.online).toBeNull();
  });

  it('Carta online se abre con lo de serie, y guardar dice que aún no está', async () => {
    const pantalla = losDatos<{ abierta: boolean; ajustes: { diseno: string } }>(
      await api.consultar(rosa, 'la_carta_online', {}),
    );
    expect(pantalla.abierta).toBe(false);
    expect(pantalla.ajustes.diseno).toBe('con_fotos');
    expect(
      elFallo(
        await api.ejecutar(rosa, 'guardar_la_carta_online', {
          diseno: 'clasica',
          abre: 'estook',
          ocultas: [],
          menu_del_dia: true,
          alergenos: true,
          agotados: true,
          idiomas: true,
          boton_reservar: true,
          boton_alergenos: true,
          boton_llamar: true,
          boton_web: true,
          para_llevar: false,
          envio_centimos: null,
          pedido_minimo_centimos: null,
        }),
      ),
    ).toBe('no_existe');
    expect(elFallo(await api.ejecutar(rosa, 'traducir_la_carta', {}))).toBe('no_existe');
  });

  it('lo agotado al momento y la Carta se leen, y el reloj late', async () => {
    losDatos(await api.consultar(null, 'los_agotados_de_la_carta', { direccion: 'bar-centro' }));
    losDatos(await api.consultar(rosa, 'mi_carta', {}));
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(await api.despachador.latir(quien, SECRETO_DEL_RELOJ)).not.toBeNull();
  });
});
