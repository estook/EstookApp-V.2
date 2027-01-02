import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { VERSION_DE_LAS_CONDICIONES } from '@estook/dominio';
import { CorreoNoSale, correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import type { QuienSoy } from '../../servidor/aplicacion/consultas/quien-soy.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * Lo que se informa (0278), contra Postgres de verdad:
 *
 *   · quién acepta las condiciones, por quién, y que nadie las acepta por otro ni por una empresa que no lleva
 *   · que al cambiar la versión se le dice solo a quien lleva la cuenta
 *   · que del sitio de un fichaje quedan los metros y nunca el punto, también si lo manda la API de antes
 *   · que la bienvenida llega con la cuenta hecha, y que si no sale, la cuenta se queda hecha
 *   · y que sin la 0219 se entra y se ficha igual
 */
const ELENA = 'elena@ejemplo.estook.com'; // dirección de Grupo Costa: lleva su cuenta
const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera de Bar Centro
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero de Bar Centro

const deLa = (nombre: string) =>
  readFile(new URL(`../migraciones/${nombre}`, import.meta.url), 'utf8');

/** Nadie ha aceptado nada todavía: como al llegar la migración a una cuenta de antes. */
const sinAceptar = (base: BaseDePrueba) => base.bd.exec('delete from estook.condiciones_aceptadas');

const quien = async (api: ApiDePrueba, token: string) =>
  losDatos<QuienSoy>(await api.consultar(token, 'quien_soy'));

describe('aceptar las condiciones', () => {
  let base: BaseDePrueba;
  let api: ApiDePrueba;
  beforeAll(async () => {
    base = await levantarBase();
    api = montarLaApi(base.bd);
  }, 120_000);
  afterAll(async () => {
    await base.cerrar();
  });

  it('las personas de ejemplo ya han aceptado la versión de ahora', async () => {
    const { rows } = await base.bd.query<{ version: string }>(
      'select distinct version from estook.condiciones_aceptadas',
    );
    expect(rows).toEqual([{ version: VERSION_DE_LAS_CONDICIONES }]);
    const sara = await api.entrar(SARA);
    expect((await quien(api, sara)).condiciones).toEqual({ alUnirse: false, porLaCuenta: false });
  });

  it('alguien del equipo las acepta una vez, por sí mismo, y no se le vuelve a pedir', async () => {
    await sinAceptar(base);
    const sara = await api.entrar(SARA);
    expect((await quien(api, sara)).condiciones).toEqual({ alUnirse: true, porLaCuenta: false });

    losDatos(await api.ejecutar(sara, 'aceptar_las_condiciones', { por: 'mi' }));
    // Tocar dos veces no deja dos.
    losDatos(await api.ejecutar(sara, 'aceptar_las_condiciones', { por: 'mi' }));
    expect((await quien(api, sara)).condiciones).toEqual({ alUnirse: false, porLaCuenta: false });
    const { rows } = await base.bd.query(
      `select c.version, c.donde, c.organizacion_id from estook.condiciones_aceptadas c
         join estook.persona p on p.id = c.persona_id where p.correo = $1`,
      [SARA],
    );
    expect(rows).toEqual([
      { version: VERSION_DE_LAS_CONDICIONES, donde: 'al_unirse', organizacion_id: null },
    ]);
  });

  it('cuando cambian, se le dice a quien lleva la cuenta, y con «Vale» acepta por la empresa', async () => {
    await base.bd.exec(`update estook.condiciones_aceptadas set version = 'una de antes'`);
    const elena = await api.entrar(ELENA);
    const sara = await api.entrar(SARA);
    expect((await quien(api, elena)).condiciones).toEqual({ alUnirse: false, porLaCuenta: true });
    // A la camarera, que ya aceptó al unirse, no se le dice nada.
    expect((await quien(api, sara)).condiciones).toEqual({ alUnirse: false, porLaCuenta: false });

    losDatos(await api.ejecutar(elena, 'aceptar_las_condiciones', { por: 'la_empresa' }));
    expect((await quien(api, elena)).condiciones).toEqual({ alUnirse: false, porLaCuenta: false });
  });

  it('quien no lleva la cuenta no acepta por la empresa, ni llamando a la API a pelo', async () => {
    const sara = await api.entrar(SARA);
    expect(
      elFallo(await api.ejecutar(sara, 'aceptar_las_condiciones', { por: 'la_empresa' })),
    ).toBe('sin_permiso');
  });

  it('la base tampoco deja aceptar por otro, ni cambiar o borrar lo aceptado', async () => {
    const sara = await base.personaPorCorreo(SARA);
    const marcos = await base.personaPorCorreo(MARCOS);
    const { rows } = await base.bd.query<{ id: string }>(
      `select l.organizacion_id::text as id from estook.local l where l.codigo = 'bar-centro'`,
    );
    const como = (consulta: string, parametros: unknown[]) =>
      base.comoPersona(sara, () => base.bd.query(consulta, parametros));
    const apuntar = `insert into estook.condiciones_aceptadas (persona_id, organizacion_id, version, donde)
                     values ($1, $2, 'otra', $3)`;
    await expect(como(apuntar, [marcos, null, 'al_unirse'])).rejects.toThrow(/row-level security/);
    await expect(como(apuntar, [sara, rows[0]?.id, 'al_cambiar'])).rejects.toThrow(
      /row-level security/,
    );
    await expect(
      como(`update estook.condiciones_aceptadas set version = 'x' where persona_id = $1`, [sara]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      como(`delete from estook.condiciones_aceptadas where persona_id = $1`, [sara]),
    ).rejects.toThrow(/permission denied/);
  });

  it('el aviso del cartel lo contesta quien lleva los ajustes, y no vuelve a salir', async () => {
    await base.bd.exec(`update estook.local set cartel_de_envases_visto_en = null`);
    const sara = await api.entrar(SARA);
    const rosa = await api.entrar(ROSA);
    expect((await quien(api, rosa)).local?.cartelDeEnvasesSinVer).toBe(true);
    expect(elFallo(await api.ejecutar(sara, 'ya_he_visto_el_cartel_de_envases', {}))).toBe(
      'sin_permiso',
    );
    losDatos(await api.ejecutar(rosa, 'ya_he_visto_el_cartel_de_envases', {}));
    expect((await quien(api, rosa)).local?.cartelDeEnvasesSinVer).toBe(false);
    // Solo en ese local: en los demás, lo dice a quien los lleva.
    const { rows } = await base.bd.query<{ codigo: string }>(
      `select codigo from estook.local where cartel_de_envases_visto_en is not null`,
    );
    expect(rows).toEqual([{ codigo: 'bar-centro' }]);
  });
});

describe('el punto de un fichaje no se guarda', () => {
  let base: BaseDePrueba;
  let api: ApiDePrueba;
  beforeAll(async () => {
    base = await levantarBase();
    api = montarLaApi(base.bd);
    await base.bd.exec(
      `update estook.local set latitud = 43.3, longitud = -1.98 where codigo = 'bar-centro'`,
    );
  }, 120_000);
  afterAll(async () => {
    await base.cerrar();
  });

  const elDe = async (correo: string) => {
    const { rows } = await base.bd.query<Record<string, unknown>>(
      `select f.entro_latitud, f.entro_longitud, f.salio_latitud, f.salio_longitud,
              f.entro_metros is not null as con_metros, f.salio_metros is not null as con_metros_al_salir,
              f.entro_sin_donde
         from estook.fichaje f join estook.persona p on p.id = f.persona_id
        where p.correo = $1 order by f.id desc limit 1`,
      [correo],
    );
    return rows[0];
  };
  const aqui = { donde: { latitud: 43.3001, longitud: -1.9801, precision: 12 } };
  const SIN_EL_PUNTO = {
    entro_latitud: null,
    entro_longitud: null,
    salio_latitud: null,
    salio_longitud: null,
  };

  it('fichando con la ubicación quedan los metros, al entrar y al salir', async () => {
    const sara = await api.entrar(SARA);
    losDatos(await api.ejecutar(sara, 'fichar_entrada', aqui));
    losDatos(await api.ejecutar(sara, 'fichar_salida', aqui));
    expect(await elDe(SARA)).toEqual({
      ...SIN_EL_PUNTO,
      con_metros: true,
      con_metros_al_salir: true,
      entro_sin_donde: null,
    });
  });

  it('y si la API de antes manda el punto, la base lo tira', async () => {
    const marcos = await base.personaPorCorreo(MARCOS);
    const centro = await base.localPorCodigo('bar-centro');
    await base.comoPersona(marcos, () =>
      base.bd.query(
        `insert into estook.fichaje
           (local_id, persona_id, fecha_operativa, entro_en, entro_latitud, entro_longitud, entro_metros)
         values ($1, $2, current_date, now() - interval '1 hour', 43.3, -1.98, 7)`,
        [centro, marcos],
      ),
    );
    expect(await elDe(MARCOS)).toEqual({
      ...SIN_EL_PUNTO,
      con_metros: true,
      con_metros_al_salir: false,
      entro_sin_donde: null,
    });
  });

  it('con un turno abierto y la 0219 deshecha, todavía se puede fichar la salida', async () => {
    await base.bd.exec(await deLa('0219_lo_que_se_informa.revertir.sql'));
    const marcos = await api.entrar(MARCOS);
    losDatos(await api.ejecutar(marcos, 'fichar_salida', { sin_donde: 'sin_senal' }));
  });
});

describe('lo que había al llegar la 0219', () => {
  let base: BaseDePrueba;
  beforeAll(async () => {
    base = await levantarBase();
    await base.bd.exec(await deLa('0219_lo_que_se_informa.revertir.sql'));
    const rosa = await base.personaPorCorreo(ROSA);
    const centro = await base.localPorCodigo('bar-centro');
    await base.bd.query(
      `insert into estook.fichaje (local_id, persona_id, fecha_operativa, entro_en, entro_latitud, entro_longitud, entro_metros, version)
       values ($1, $2, current_date, now() - interval '2 hours', 43.3, -1.98, 15, 3)`,
      [centro, rosa],
    );
    await base.bd.query(
      `insert into estook.auditoria (persona_id, organizacion_id, accion, entidad, entidad_id, despues)
       select $1::uuid, l.organizacion_id, 'crear_cuenta', 'organizacion', l.organizacion_id::text,
              '{"condiciones":"10 de diciembre de 2026"}'::jsonb
         from estook.local l where l.id = $2`,
      [rosa, centro],
    );
    await base.bd.exec(await deLa('0219_lo_que_se_informa.sql'));
  }, 120_000);
  afterAll(async () => {
    await base.cerrar();
  });

  it('borra los puntos y deja la hora, los metros y su versión', async () => {
    const { rows } = await base.bd.query(
      `select entro_latitud, entro_longitud, entro_metros, version, correcciones from estook.fichaje`,
    );
    expect(rows).toEqual([
      { entro_latitud: null, entro_longitud: null, entro_metros: 15, version: 3, correcciones: 0 },
    ]);
  });

  it('y pasa lo que aceptó cada uno al crear su cuenta', async () => {
    const { rows } = await base.bd.query(`select version, donde from estook.condiciones_aceptadas`);
    expect(rows).toEqual([{ version: '10 de diciembre de 2026', donde: 'al_crear' }]);
  });
});

describe('con la API nueva y sin la 0219', () => {
  let base: BaseDePrueba;
  let api: ApiDePrueba;
  beforeAll(async () => {
    base = await levantarBase();
    await base.bd.exec(await deLa('0219_lo_que_se_informa.revertir.sql'));
    api = montarLaApi(base.bd);
  }, 120_000);
  afterAll(async () => {
    await base.cerrar();
  });

  it('se entra, no se pregunta nada, y se ficha con ubicación como siempre', async () => {
    const sara = await api.entrar(SARA);
    const yo = await quien(api, sara);
    expect(yo.condiciones).toEqual({ alUnirse: false, porLaCuenta: false });
    expect(yo.local?.cartelDeEnvasesSinVer).toBe(false);
    losDatos(await api.ejecutar(sara, 'aceptar_las_condiciones', { por: 'mi' }));
    const aqui = { donde: { latitud: 43.3, longitud: -1.98, precision: 12 } };
    losDatos(await api.ejecutar(sara, 'fichar_entrada', aqui));
    losDatos(await api.ejecutar(sara, 'fichar_salida', aqui));
  });
});

describe('la bienvenida, al crear la cuenta', () => {
  let base: BaseDePrueba;
  beforeAll(async () => {
    base = await levantarBase();
  }, 120_000);
  afterAll(async () => {
    await base.cerrar();
  });

  const crear = async (api: ApiDePrueba, para: string, codigo: () => string, desde: string) => {
    losDatos(
      await api.ejecutarDesde(desde, null, 'pedir_codigo_de_registro', {
        nombre: 'Lucía',
        negocio: 'La <Marina>',
        correo: para,
        contrasena: 'Una frase que me sé, 1',
        aceptaCondiciones: true,
      }),
    );
    return losDatos<{ token: string }>(
      await api.ejecutar(null, 'confirmar_registro', { correo: para, codigo: codigo() }),
    );
  };

  it('llega una vez, con el logo, el botón y los tres textos', async () => {
    const correo = correoEnMemoria();
    const api = montarLaApi(base.bd, { correo });
    const para = 'lucia@correo-de-prueba.com';
    const { token } = await crear(
      api,
      para,
      () => correo.mandados.at(-1)?.asunto.slice(0, 6) ?? '',
      '10.9.0.1',
    );
    expect(correo.mandados.map((c) => c.asunto).slice(1)).toEqual([
      'Ya tienes tu cuenta de Estook',
    ]);
    const carta = correo.mandados.at(-1);
    expect(carta?.para).toBe(para);
    expect(carta?.html).toContain('https://estook.com/marca/estook-logo-correo.png');
    expect(carta?.html).toContain('alt="Estook"');
    // Lo que escribe quien crea la cuenta va escapado.
    expect(carta?.html).toContain('La &lt;Marina&gt;');
    for (const texto of ['condiciones', 'contrato-de-datos', 'privacidad'])
      expect(carta?.texto).toContain(`https://estook.com/${texto}/`);
    // Y quien la crea ya las ha aceptado, por su empresa: no se le pide otra vez.
    expect((await quien(api, token)).condiciones).toEqual({ alUnirse: false, porLaCuenta: false });
  });

  it('si no sale, la cuenta está hecha igual', async () => {
    const correo = correoEnMemoria();
    const api = montarLaApi(base.bd, {
      correo: {
        mandar(carta) {
          if (carta.asunto.startsWith('Ya tienes'))
            return Promise.reject(new CorreoNoSale(503, 'Service Unavailable'));
          return correo.mandar(carta);
        },
      },
    });
    const { token } = await crear(
      api,
      'sin-bienvenida@correo-de-prueba.com',
      () => correo.mandados.at(-1)?.asunto.slice(0, 6) ?? '',
      '10.9.0.2',
    );
    expect((await quien(api, token)).destino).toBe('elegir_plan');
  });
});
