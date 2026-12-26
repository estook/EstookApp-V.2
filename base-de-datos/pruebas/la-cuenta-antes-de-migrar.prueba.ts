import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import type { CorreoParaMandar } from '../../servidor/infraestructura/correo.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **La API antes de la 0190** (lección 225): Richi puede desplegar la API y migrar después. En ese rato
 * se invita, se mira el equipo, se cambia una foto, se entra y se recupera la contraseña como siempre.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const correos: CorreoParaMandar[] = [];

const ROSA = 'rosa@ejemplo.estook.com';
const LUIS = 'luis@ejemplo.estook.com';

beforeAll(async () => {
  base = await levantarBase();
  await base.bd.exec(
    await readFile(
      new URL('../migraciones/0190_la_cuenta_el_pin_y_la_foto.revertir.sql', import.meta.url),
      'utf8',
    ),
  );
  api = montarLaApi(base.bd, {
    almacen: almacenEnMemoria(),
    correo: {
      mandar: (c) => {
        correos.push(c);
        return Promise.resolve();
      },
    },
  });
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

it('invitar a quien ya tenía cuenta, y verlo en el equipo y con su foto', async () => {
  const rosa = await api.entrar(ROSA);
  const local = await base.localPorCodigo('bar-centro');
  const [org] = (
    await base.bd.query<{ id: string }>(
      `select organizacion_id::text as id from estook.local where id = $1`,
      [local],
    )
  ).rows;
  const { personaId } = losDatos<{ personaId: string }>(
    await api.ejecutar(rosa, 'invitar_persona', {
      correo: LUIS,
      nombre: 'L.',
      rol: 'camarero',
      local_id: local,
      organizacion_id: org?.id ?? '',
    }),
  );
  const equipo = losDatos<{ personaId: string }[]>(
    await api.consultar(rosa, 'quien_tiene_acceso', { local_id: local }),
  );
  expect(equipo.some((p) => p.personaId === personaId)).toBe(true);

  const sara = await base.personaPorCorreo('sara@ejemplo.estook.com');
  const foto = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([20, 0, 0, 0]),
    Buffer.from('WEBPVP8 '),
    Buffer.from([1, 2, 3, 4]),
  ]).toString('base64');
  losDatos(
    await api.ejecutar(rosa, 'poner_foto_de_persona', {
      persona_id: sara,
      tipo: 'image/webp',
      foto,
    }),
  );
});

it('una contraseña mala se niega, y la nueva se pone con el enlace del correo', async () => {
  expect(
    elFallo(await api.ejecutar(null, 'entrar', { correo: LUIS, contrasena: 'no es esta frase' })),
  ).toBe('no_cuadra');
  losDatos(await api.ejecutar(null, 'pedir_enlace_de_contrasena', { correo: LUIS }));
  const enlace = /contrasena=([A-Za-z0-9_-]+)/.exec(correos.at(-1)?.texto ?? '')?.[1] ?? '';
  const contrasena = 'La frase que elige él mismo, 1';
  losDatos(await api.ejecutar(null, 'poner_contrasena_con_enlace', { enlace, contrasena }));
  losDatos(await api.ejecutar(null, 'entrar', { correo: LUIS, contrasena }));
});
