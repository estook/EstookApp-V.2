import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import type { CorreoParaMandar } from '../../servidor/infraestructura/correo.ts';
import { CLAVE_DE_EJEMPLO } from '../semillas/claves-de-ejemplo.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Una cuenta en dos empresas** (0221; la auditoría a fondo, la base): lo que hace una empresa no
 * abre la puerta de la otra, no cuenta lo que esa persona hace en la otra y no le cambia la cara.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const almacen = almacenEnMemoria();
const correos: CorreoParaMandar[] = [];

const ELENA = 'elena@ejemplo.estook.com'; // dirección de Grupo Costa, con Bar Puerto
const IGNACIO = 'ignacio@ejemplo.estook.com'; // lleva una zona de Grupo Costa
const LUIS = 'luis@ejemplo.estook.com'; // jefe de cocina de Bar Puerto, y de ningún sitio más
const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera de Bar Centro
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero de Bar Centro

const LA_DE_FUERA = 'una frase que puso otra empresa';
const LA_QUE_CAMBIO = 'Y otra frase puesta después, 2';
const LA_SUYA = 'La frase que elige ella misma, 1';

const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([20, 0, 0, 0]),
  Buffer.from('WEBPVP8 '),
  Buffer.from([1, 2, 3, 4]),
]).toString('base64');

let costa: string;
let centro: string;
let barPuerto: string;
let barCentro: string;

const laEmpresa = async (codigo: string) =>
  (
    await base.bd.query<{ id: string }>(
      `select id::text as id from estook.organizacion where codigo = $1`,
      [codigo],
    )
  ).rows[0]?.id ?? '';

const invitar = async (
  quien: string,
  donde: { org: string; local: string },
  correo: string,
  nombre: string,
) =>
  api.ejecutar(await api.entrar(quien), 'invitar_persona', {
    correo,
    nombre,
    rol: 'camarero',
    local_id: donde.local,
    organizacion_id: donde.org,
  });

const conClave = (correo: string, contrasena: string) =>
  api.ejecutar(null, 'entrar', { correo, contrasena });

const ponerFoto = async (quien: string, personaId: string) =>
  api.ejecutar(await api.entrar(quien), 'poner_foto_de_persona', {
    persona_id: personaId,
    tipo: 'image/webp',
    foto: WEBP,
  });

interface UnAcceso {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly foto: string | null;
  readonly ultimoAccesoEn: string | null;
  readonly enLinea: boolean;
}
const enElEquipoDe = async (quien: string, local: string, personaId: string) =>
  losDatos<UnAcceso[]>(
    await api.consultar(await api.entrar(quien), 'quien_tiene_acceso', { local_id: local }),
  ).find((p) => p.personaId === personaId);

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    almacen,
    correo: {
      mandar: (c) => {
        correos.push(c);
        return Promise.resolve();
      },
    },
  });
  [costa, centro, barPuerto, barCentro] = await Promise.all([
    laEmpresa('grupo-costa'),
    laEmpresa('bar-centro'),
    base.localPorCodigo('bar-puerto'),
    base.localPorCodigo('bar-centro'),
  ]);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('la contraseña que puso una empresa', () => {
  const NUEVA = 'nueva-en-estook@correo-de-prueba.com';
  let personaId: string;
  let dentro: string;

  it('vale mientras la persona es solo de esa empresa', async () => {
    personaId = losDatos<{ personaId: string }>(
      await invitar(ELENA, { org: costa, local: barPuerto }, NUEVA, 'Carla'),
    ).personaId;
    losDatos(
      await api.ejecutar(await api.entrar(ELENA), 'poner_clave_a', {
        persona_id: personaId,
        organizacion_id: costa,
        nueva: LA_DE_FUERA,
      }),
    );
    dentro = losDatos<{ token: string }>(await conClave(NUEVA, LA_DE_FUERA)).token;
    losDatos(
      await api.ejecutar(dentro, 'cambiar_mi_clave', { actual: LA_DE_FUERA, nueva: LA_QUE_CAMBIO }),
    );
    losDatos(await conClave(NUEVA, LA_QUE_CAMBIO));
  });

  it('deja de valer al entrar en otra, con sus sesiones, y le llega el enlace para poner la suya', async () => {
    correos.length = 0;
    losDatos(await invitar(ROSA, { org: centro, local: barCentro }, NUEVA, 'Carla'));
    expect(elFallo(await conClave(NUEVA, LA_QUE_CAMBIO))).toBe('no_cuadra');
    expect((await api.consultar(dentro, 'quien_soy')).estado).not.toBe('ok');

    // Un correo se lo dice, y pone la suya como quien la ha olvidado.
    expect(correos.filter((c) => c.para === NUEVA).map((c) => c.asunto)).toEqual([
      'Pon tu contraseña de Estook',
    ]);
    losDatos(await api.ejecutar(null, 'pedir_enlace_de_contrasena', { correo: NUEVA }));
    const enlace = /contrasena=([A-Za-z0-9_-]+)/.exec(correos.at(-1)?.texto ?? '')?.[1] ?? '';
    losDatos(
      await api.ejecutar(null, 'poner_contrasena_con_enlace', { enlace, contrasena: LA_SUYA }),
    );
    losDatos(await conClave(NUEVA, LA_SUYA));
  });

  it('y la que puso ella con el enlace no se la quita una tercera empresa', async () => {
    const casaLola = {
      org: await laEmpresa('casa-lola'),
      local: await base.localPorCodigo('casa-lola'),
    };
    losDatos(await invitar('pablo@ejemplo.estook.com', casaLola, NUEVA, 'Carla'));
    losDatos(await conClave(NUEVA, LA_SUYA));
  });

  it('a quien tenía la suya de siempre no se le toca', async () => {
    losDatos(await invitar(ELENA, { org: costa, local: barPuerto }, MARCOS, 'Marcos'));
    losDatos(await conClave(MARCOS, CLAVE_DE_EJEMPLO));
  });
});

describe('lo que ve una empresa de quien invita', () => {
  let sara: string;

  it('ni su nombre completo, ni su foto, ni cuándo entró por su otro trabajo', async () => {
    sara = await base.personaPorCorreo(SARA);
    losDatos(await ponerFoto(SARA, sara));
    const enBarCentro = await api.entrar(SARA);
    losDatos(await api.ejecutar(enBarCentro, 'sigo_aqui', { a_la_vista: true }));

    losDatos(await invitar(ELENA, { org: costa, local: barPuerto }, SARA, 'S. de prueba'));
    const vista = await enElEquipoDe(ELENA, barPuerto, sara);
    expect(vista).toMatchObject({
      nombre: 'S. de prueba',
      apellidos: null,
      foto: null,
      ultimoAccesoEn: null,
      enLinea: false,
    });
    const caras = losDatos<{ caras: { personaId: string }[] }>(
      await api.consultar(await api.entrar(ELENA), 'las_caras'),
    ).caras;
    expect(caras.map((c) => c.personaId)).not.toContain(sara);

    // En su bar de siempre, como siempre.
    expect(await enElEquipoDe(ROSA, barCentro, sara)).toMatchObject({
      nombre: 'Sara',
      apellidos: 'Nunez',
      enLinea: true,
    });
  });

  it('en cuanto ella entra en esa empresa, se la ve entera', async () => {
    const suya = await api.entrar(SARA);
    losDatos(
      await api.ejecutar(suya, 'cambiar_de_contexto', {
        organizacion_id: costa,
        local_id: barPuerto,
      }),
    );
    const vista = await enElEquipoDe(ELENA, barPuerto, sara);
    expect(vista).toMatchObject({ nombre: 'Sara', apellidos: 'Nunez' });
    expect(vista?.foto).toMatch(/^data:image/);
    expect(vista?.ultimoAccesoEn).not.toBeNull();
  });
});

describe('la foto de otra persona', () => {
  it('la pone quien manda más, si trabaja solo ahí', async () => {
    losDatos(await ponerFoto(ELENA, await base.personaPorCorreo(LUIS)));
  });

  it('a quien también es de otra empresa, solo ella', async () => {
    const sara = await base.personaPorCorreo(SARA);
    expect(elFallo(await ponerFoto(ELENA, sara))).toBe('no_existe');
    expect(elFallo(await ponerFoto(ROSA, sara))).toBe('no_existe');
    losDatos(await ponerFoto(SARA, sara));
  });

  it('a quien manda más que uno, no; ni a quien ya no trabaja ahí', async () => {
    const elena = await base.personaPorCorreo(ELENA);
    expect(elFallo(await ponerFoto(IGNACIO, elena))).toBe('no_existe');
    const luis = await base.personaPorCorreo(LUIS);
    await base.bd.query(`update estook.membresia set revocada_en = now() where persona_id = $1`, [
      luis,
    ]);
    expect(elFallo(await ponerFoto(ELENA, luis))).toBe('no_existe');
  });

  it('la base también lo niega, sin pasar por el servidor', async () => {
    const sara = await base.personaPorCorreo(SARA);
    const elena = await base.personaPorCorreo(ELENA);
    await expect(
      base.comoPersona(elena, () =>
        base.bd.query(
          `update estook.persona set foto_clave = null, foto_puesta_en = null where id = $1`,
          [sara],
        ),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });
});
