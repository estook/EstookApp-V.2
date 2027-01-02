import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import type { QuienLlevaLaEmpresa } from '../../servidor/aplicacion/consultas/quien-lleva-la-empresa.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **Invitar por correo a quien lleva la empresa** (0284): otro propietario, un manager de varios locales o la
 * oficina. Lo que se prueba es lo que no puede fallar: a quién se le abre la puerta, y cuándo no.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const correo = correoEnMemoria();

const ELENA = 'elena@ejemplo.estook.com'; // la propietaria de Grupo Costa
const NURIA = 'nuria@ejemplo.estook.com'; // camarera de Bar Puerto y de Bar Playa
const VERA = 'vera@ejemplo.estook.com'; // gerente de Bar Ribera, de la misma cadena
const SU_CLAVE = 'Una frase nueva que recuerdo, 1';

let costa: string;
let puerto: string;
let playa: string;
let elena: string;

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

const elUltimoA = (para: string) => [...correo.mandados].reverse().find((c) => c.para === para);

function elEnlaceDe(para: string): string {
  const encontrado = elUltimoA(para)?.texto.match(/#\/correo\?invitacion=(\S+)/);
  if (!encontrado?.[1]) throw new Error(`No ha llegado ninguna invitación a ${para}`);
  return decodeURIComponent(encontrado[1]);
}

interface Aceptada {
  readonly correo: string;
  readonly sesion: { readonly token: string; readonly destino: string } | null;
}

async function invitar(quien: string, para: string, rol: string, locales?: string[]) {
  return api.ejecutar(quien, 'invitar_por_correo', {
    correo: para,
    nombre: 'Marta',
    apellidos: 'Soler',
    rol,
    ...(locales === undefined ? {} : { locales }),
  });
}

const aceptar = (enlace: string, contrasena?: string) =>
  api.ejecutar(null, 'aceptar_invitacion', {
    invitacion: enlace,
    ...(contrasena === undefined ? {} : { contrasena }),
  });

/** Alguien de la empresa, ya dentro, con ese puesto. */
async function dentro(para: string, rol: string, locales?: string[]): Promise<string> {
  losDatos(await invitar(elena, para, rol, locales));
  const a = losDatos<Aceptada>(await aceptar(elEnlaceDe(para), SU_CLAVE));
  if (a.sesion === null) throw new Error('tenía que entrar');
  return a.sesion.token;
}

const quienSoy = async (token: string) =>
  losDatos<{
    organizacion: {
      alcance: string;
      faltaSuPin: boolean;
      laLlevo: boolean;
      puedoInvitar: boolean;
    };
    destino: string;
    locales: { nombre: string }[];
    rolesQuePuedoDar: string[];
    condiciones: { alUnirse: boolean; porLaCuenta: boolean };
  }>(await api.consultar(token, 'quien_soy', {}));

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { correo });
  const [o] = await q(
    `select id::text as id from estook.organizacion where codigo = 'grupo-costa'`,
  );
  costa = String(o?.['id']);
  puerto = await base.localPorCodigo('bar-puerto');
  playa = await base.localPorCodigo('bar-playa');
  elena = await api.entrar(ELENA);
  // La cadena entera: la invitación es de la empresa, no de un local.
  losDatos(
    await api.ejecutar(elena, 'cambiar_de_contexto', { organizacion_id: costa, local_id: null }),
  );
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('otro propietario', () => {
  const SOCIA = 'socia@correo-de-prueba.com';

  it('hasta que acepta no existe ni tiene acceso a nada', async () => {
    losDatos(await invitar(elena, SOCIA, 'direccion'));
    expect(await q(`select 1 from estook.persona where correo = $1`, [SOCIA])).toEqual([]);
    const ella = elUltimoA(SOCIA);
    expect(ella?.asunto).toMatch(/te invita a llevar Grupo Costa en Estook$/);
    expect(ella?.texto).toContain('Dirección o propietario');

    const ve = losDatos(
      await api.ejecutar(null, 'mirar_invitacion', { invitacion: elEnlaceDe(SOCIA) }),
    );
    expect(ve).toMatchObject({ negocio: 'Grupo Costa', nombre: 'Marta', conCuenta: false });
  });

  it('se pone su contraseña y entra en el Centro de control, viéndolo todo', async () => {
    const enlace = elEnlaceDe(SOCIA);
    // Ni sin contraseña ni con una mala: y el enlace no se gasta.
    expect(elFallo(await aceptar(enlace))).toBe('faltan_datos');
    expect(elFallo(await aceptar(enlace, '123'))).toBe('faltan_datos');
    const a = losDatos<Aceptada>(await aceptar(enlace, SU_CLAVE));
    expect(a.sesion?.destino).toBe('vista_de_cadena');

    const yo = await quienSoy(a.sesion?.token ?? '');
    const todos = await q(`select 1 from estook.local where organizacion_id = $1 and activo`, [
      costa,
    ]);
    expect(yo.locales.length).toBe(todos.length);
    // Está en el Centro de control, sin restaurante: lo de la empresa se sabe igual.
    expect(yo.organizacion).toMatchObject({
      alcance: 'organizacion',
      faltaSuPin: true,
      laLlevo: true,
      puedoInvitar: true,
    });
    expect(yo.rolesQuePuedoDar).toContain('direccion');
    // Ha aceptado las condiciones al unirse: no se le vuelven a poner delante.
    expect(yo.condiciones.alUnirse).toBe(false);

    // Su PIN: el mismo en todos, y ya no se le ofrece más.
    const pin = losDatos<{ pin: string; locales: string[] }>(
      await api.ejecutar(a.sesion?.token ?? '', 'crear_mi_pin', {}),
    );
    expect(pin.pin).toMatch(/^\d{6}$/);
    expect(pin.locales.length).toBe(todos.length);
    expect((await quienSoy(a.sesion?.token ?? '')).organizacion.faltaSuPin).toBe(false);
    const puestos = await q(
      `select 1 from estook.pin n join estook.persona p on p.id = n.persona_id where p.correo = $1`,
      [SOCIA],
    );
    expect(puestos.length).toBe(todos.length);
  });

  it('el enlace sirve una vez, y Elena se entera de que hay otra propietaria', async () => {
    expect(elFallo(await aceptar(elEnlaceDe(SOCIA), SU_CLAVE))).toBe('no_existe');
    const aviso = elUltimoA(ELENA);
    expect(aviso?.texto).toContain(SOCIA);
    expect(aviso?.texto).toContain('como propietario');
  });

  it('a quien ya tiene el puesto no se le invita otra vez', async () => {
    expect(elFallo(await invitar(elena, SOCIA, 'direccion'))).toBe('faltan_datos');
  });
});

describe('un manager de varios restaurantes', () => {
  const MANAGER = 'manager@correo-de-prueba.com';
  let token: string;

  it('ve los suyos y ninguno más, y entra en su Centro de control', async () => {
    expect(elFallo(await invitar(elena, MANAGER, 'area_manager', []))).toBe('faltan_datos');
    token = await dentro(MANAGER, 'area_manager', [puerto, playa]);
    const yo = await quienSoy(token);
    expect(yo.locales.map((l) => l.nombre).sort()).toEqual(['Bar Playa', 'Bar Puerto']);
    expect(['vista_de_cadena', 'elegir_local']).toContain(yo.destino);
    expect(yo.organizacion).toMatchObject({ laLlevo: false, puedoInvitar: false });
    const suyos = losDatos<{ restaurantes: { nombre: string; ventas: unknown }[] }>(
      await api.consultar(token, 'mis_restaurantes', { periodo: 'hoy' }),
    );
    expect(suyos.restaurantes.length).toBe(2);
    expect(suyos.restaurantes.every((r) => r.ventas !== null)).toBe(true);
    // La empresa no es suya: ni invita a quien la lleva, ni ve la lista.
    expect(
      elFallo(await invitar(token, 'otro@correo-de-prueba.com', 'area_manager', [puerto])),
    ).toBe('sin_permiso');
    expect(elFallo(await api.consultar(token, 'quien_lleva_la_empresa', {}))).toBe('sin_permiso');
  });

  it('dos managers pueden llevar el mismo restaurante', async () => {
    const otro = await dentro('manager2@correo-de-prueba.com', 'area_manager', [puerto]);
    expect((await quienSoy(otro)).locales.map((l) => l.nombre)).toEqual(['Bar Puerto']);
    expect((await quienSoy(token)).locales.length).toBe(2);
  });

  it('se le cambian los restaurantes al momento, sin echarle', async () => {
    const lista = losDatos<QuienLlevaLaEmpresa>(
      await api.consultar(elena, 'quien_lleva_la_empresa', {}),
    );
    const ella = lista.personas.find((p) => p.rol === 'area_manager' && p.locales.length === 2);
    expect(ella?.puedoGestionar).toBe(true);
    const ribera = await base.localPorCodigo('bar-ribera');
    losDatos(
      await api.ejecutar(elena, 'cambiar_los_locales_de_un_manager', {
        persona_id: ella?.personaId,
        locales: [ribera],
      }),
    );
    expect((await quienSoy(token)).locales.map((l) => l.nombre)).toEqual(['Bar Ribera']);
  });

  it('y al quitarle, deja de entrar en ese momento', async () => {
    const quien = await base.personaPorCorreo(MANAGER);
    losDatos(await api.ejecutar(elena, 'quitar_de_la_empresa', { persona_id: quien }));
    expect((await api.consultar(token, 'quien_soy', {})).estado).toBe('fallo');
  });
});

describe('quien ya tenía cuenta', () => {
  it('no cambia su contraseña ni entra por el enlace, y sube de puesto donde toca', async () => {
    losDatos(await invitar(elena, NURIA, 'area_manager', [puerto]));
    const enlace = elEnlaceDe(NURIA);
    expect(
      losDatos(await api.ejecutar(null, 'mirar_invitacion', { invitacion: enlace })),
    ).toMatchObject({ conCuenta: true });
    // Aunque alguien mande una contraseña con el enlace, la suya sigue siendo la suya.
    const a = losDatos<Aceptada>(await aceptar(enlace, SU_CLAVE));
    expect(a.sesion).toBeNull();
    const nuria = await api.entrar(NURIA);
    expect((await quienSoy(nuria)).locales.map((l) => l.nombre).sort()).toEqual([
      'Bar Playa',
      'Bar Puerto',
    ]);
    const vivos = await q(
      `select m.rol, l.nombre from estook.membresia m join estook.local l on l.id = m.local_id
         join estook.persona p on p.id = m.persona_id
        where p.correo = $1 and m.revocada_en is null order by l.nombre`,
      [NURIA],
    );
    expect(vivos).toEqual([
      { rol: 'camarero', nombre: 'Bar Playa' },
      { rol: 'area_manager', nombre: 'Bar Puerto' },
    ]);
  });

  it('si deja de llevar la empresa, donde trabaja sigue fichando con su PIN', async () => {
    const quien = await base.personaPorCorreo(NURIA);
    losDatos(await api.ejecutar(elena, 'quitar_de_la_empresa', { persona_id: quien }));
    const pines = await q(
      `select l.nombre from estook.pin n join estook.local l on l.id = n.local_id where n.persona_id = $1`,
      [quien],
    );
    expect(pines).toEqual([{ nombre: 'Bar Playa' }]);
  });
});

describe('quién puede invitar, y a qué', () => {
  it('quien lleva un solo local, a nadie de la empresa', async () => {
    const vera = await api.entrar(VERA);
    for (const rol of ['direccion', 'area_manager', 'gerente', 'rrhh']) {
      expect(elFallo(await invitar(vera, 'x@correo-de-prueba.com', rol, [puerto]))).toBe(
        'sin_permiso',
      );
    }
  });

  it('el administrador de la cuenta, a los de abajo; a un propietario, no', async () => {
    const admin = await dentro('admin@correo-de-prueba.com', 'administrador_de_cuenta');
    expect(elFallo(await invitar(admin, 'x@correo-de-prueba.com', 'direccion'))).toBe(
      'sin_permiso',
    );
    losDatos(await invitar(admin, 'gerente@correo-de-prueba.com', 'gerente', [playa]));
    const lista = losDatos<QuienLlevaLaEmpresa>(
      await api.consultar(admin, 'quien_lleva_la_empresa', {}),
    );
    expect(lista.puedoDar.map((p) => p.rol)).toEqual([
      'area_manager',
      'gerente',
      'rrhh',
      'chef_corporativo',
      'compras_central',
      'gestoria',
    ]);
    expect(lista.personas.find((p) => p.rol === 'direccion')?.puedoGestionar).toBe(false);
    expect(lista.invitaciones).toMatchObject([
      { correo: 'gerente@correo-de-prueba.com', rol: 'gerente', caducada: false },
    ]);
  });

  it('recursos humanos no da la gestoría, que ve el dinero de todos', async () => {
    const rrhh = await dentro('rrhh@correo-de-prueba.com', 'rrhh');
    expect((await quienSoy(rrhh)).rolesQuePuedoDar).not.toContain('gestoria');
    expect(elFallo(await invitar(rrhh, 'x@correo-de-prueba.com', 'gestoria'))).toBe('sin_permiso');
    // Tampoco por el camino de siempre.
    expect(
      elFallo(
        await api.ejecutar(rrhh, 'invitar_persona', {
          correo: 'x@correo-de-prueba.com',
          nombre: 'X',
          rol: 'gestoria',
          organizacion_id: costa,
        }),
      ),
    ).toBe('sin_permiso');
  });
});

describe('cuando una invitación deja de valer', () => {
  const QUIEN = 'tarde@correo-de-prueba.com';

  it('al reenviarla, el enlace de antes no abre; al anularla, ninguno', async () => {
    const { id } = losDatos<{ id: string }>(await invitar(elena, QUIEN, 'rrhh'));
    const primero = elEnlaceDe(QUIEN);
    losDatos(await api.ejecutar(elena, 'reenviar_invitacion', { invitacion_id: id }));
    const segundo = elEnlaceDe(QUIEN);
    expect(segundo).not.toBe(primero);
    expect(elFallo(await aceptar(primero, SU_CLAVE))).toBe('no_existe');
    losDatos(await api.ejecutar(elena, 'anular_invitacion', { invitacion_id: id }));
    expect(elFallo(await aceptar(segundo, SU_CLAVE))).toBe('no_existe');
    expect(await q(`select 1 from estook.persona where correo = $1`, [QUIEN])).toEqual([]);
  });

  it('a la semana', async () => {
    losDatos(await invitar(elena, QUIEN, 'rrhh'));
    await q(
      `update estook.invitacion set caduca_en = now() - interval '1 minute' where correo = $1`,
      [QUIEN],
    );
    expect(elFallo(await aceptar(elEnlaceDe(QUIEN), SU_CLAVE))).toBe('no_existe');
  });

  it('si a quien la mandó se le quita el acceso', async () => {
    const socio = await dentro('socio@correo-de-prueba.com', 'direccion');
    const DEL_SOCIO = 'delsocio@correo-de-prueba.com';
    losDatos(await invitar(socio, DEL_SOCIO, 'direccion'));
    losDatos(
      await api.ejecutar(elena, 'quitar_de_la_empresa', {
        persona_id: await base.personaPorCorreo('socio@correo-de-prueba.com'),
      }),
    );
    expect(elFallo(await aceptar(elEnlaceDe(DEL_SOCIO), SU_CLAVE))).toBe('no_existe');
  });
});

describe('que la empresa no se quede sin nadie', () => {
  it('a quien se le ha quitado el acceso hoy no cuenta como que queda', async () => {
    await q(`update estook.organizacion set correo_de_recuperacion = null where id = $1`, [costa]);
    await q(
      `update estook.membresia set revocada_en = now(), hasta = current_date
        where organizacion_id = $1 and alcance = 'organizacion' and revocada_en is null
          and rol in ('direccion', 'administrador_de_cuenta')
          and persona_id <> (select id from estook.persona where correo = $2)`,
      [costa, ELENA],
    );
    const [queda] = await q(
      `select estook.tiene_como_volver_a_entrar($1, (select id from estook.persona where correo = $2)) as si`,
      [costa, ELENA],
    );
    expect(queda?.['si']).toBe(false);
  });
});
