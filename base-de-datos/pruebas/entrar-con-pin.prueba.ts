import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENTRAR_CON_PIN } from '@estook/dominio';
import { correoEnMemoria, CorreoNoSale } from '../../servidor/infraestructura/correo.ts';
import type { LoQueVaAlMovil } from '../../servidor/infraestructura/movil.ts';
import { CLAVE_DE_EJEMPLO } from '../semillas/claves-de-ejemplo.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * Entrar en Estook con el PIN (0200), contra una base de verdad:
 *
 *   · en un aparato nuevo, primero el código del correo: sin él no se prueba ni un PIN
 *   · diez fallos y el PIN deja de abrir Estook, pero sigue valiendo en el TPV
 *   · un PIN nuevo, lo saque quien lo saque, desbloquea
 *   · quien lleva un local, también, con el código cada vez; y a quien ascienden hoy, hoy (0228)
 *   · cerrar la sesión de un móvil perdido olvida ese móvil
 *   · no se dice si un correo existe, tampoco al fallar la contraseña
 *   · si el correo deja de salir, quien administra Estook se entera
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const correo = correoEnMemoria();
let noSale = false;
const alMovil: LoQueVaAlMovil[] = [];
let reloj = new Date(Date.now());
function pasan(minutos: number): void {
  reloj = new Date(reloj.getTime() + minutos * 60_000);
}

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera de Bar Centro
const NADIE = 'nadie@correo-de-prueba.com';

let ultimaDireccion = 0;
const otraDireccion = () => `10.8.0.${String(++ultimaDireccion)}`;
const elUltimoPara = (para: string) => [...correo.mandados].reverse().find((c) => c.para === para);
const cuantosA = (para: string) => correo.mandados.filter((c) => c.para === para).length;

const aparato = (huella: string) => ({ huella, nombre: 'Chrome en Android', tipo: 'movil' });

async function pedirCodigo(para: string, desde = otraDireccion()) {
  return losDatos<{ peticion: string; minutos: number }>(
    await api.ejecutarDesde(desde, null, 'pedir_codigo_para_entrar', { correo: para }),
  );
}
const elCodigoDe = (para: string) =>
  /es: (\d{6})/.exec(elUltimoPara(para)?.texto ?? '')?.[1] ?? 'no ha llegado';

/** La llave de un aparato ya confirmado con el código del correo. */
async function confirmar(para: string): Promise<string> {
  // Más de una hora después de lo anterior, para no gastar el tope de correos por persona.
  pasan(61);
  const { peticion } = await pedirCodigo(para);
  return losDatos<{ llave: string }>(
    await api.ejecutar(null, 'confirmar_codigo_para_entrar', {
      peticion,
      codigo: elCodigoDe(para),
    }),
  ).llave;
}
const conPin = (llave: string, pin: string, huella?: string) =>
  api.ejecutar(null, 'entrar_en_estook_con_pin', {
    llave,
    pin,
    ...(huella === undefined ? {} : { aparato: aparato(huella) }),
  });
/** Un PIN que no es el suyo. */
const otroQue = (pin: string) => (pin === '000000' ? '000001' : '000000');

let pinDeSara: string;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    correo: {
      mandar: (c) =>
        noSale
          ? Promise.reject(new CorreoNoSale(403, 'The estook.com domain is not verified'))
          : correo.mandar(c),
    },
    movil: {
      clavePublica: 'x',
      mandar: (_s, carga) => {
        alMovil.push(carga);
        return Promise.resolve('entregado');
      },
    },
    ahora: () => reloj,
  });
  pinDeSara = base.pinDe(SARA, 'bar-centro');
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('la primera vez en un aparato', () => {
  it('la puerta dice que se puede, y Sara entra con el código de su correo y su PIN', async () => {
    expect(losDatos(await api.consultar(null, 'como_se_entra'))).toMatchObject({ conPin: true });
    const llave = await confirmar(SARA);
    const dentro = losDatos<{ token: string; localId: string; faltaDobleFactor: boolean }>(
      await conPin(llave, pinDeSara, 'el-movil-de-sara'),
    );
    expect(dentro.localId).toBe(await base.localPorCodigo('bar-centro'));
    expect(losDatos(await api.consultar(dentro.token, 'quien_soy'))).toMatchObject({
      nombre: 'Sara',
    });

    // Y la siguiente, solo con el PIN: sin otro correo.
    const antes = cuantosA(SARA);
    losDatos(await conPin(llave, pinDeSara, 'el-movil-de-sara'));
    expect(cuantosA(SARA)).toBe(antes);
  });

  it('sin el código no se puede probar ni un PIN', async () => {
    expect(elFallo(await conPin('una-llave-inventada-por-alguien', pinDeSara))).toBe(
      'aparato_sin_confirmar',
    );
  });

  it('el código sirve una vez, caduca, y a los cinco fallos hay que pedir otro', async () => {
    const uno = await pedirCodigo(SARA);
    const codigo = elCodigoDe(SARA);
    const confirma = (peticion: string, elCodigo: string) =>
      api.ejecutar(null, 'confirmar_codigo_para_entrar', { peticion, codigo: elCodigo });
    losDatos(await confirma(uno.peticion, codigo));
    expect(elFallo(await confirma(uno.peticion, codigo))).toBe('codigo_incorrecto');

    const dos = await pedirCodigo(SARA);
    pasan(ENTRAR_CON_PIN.minutosDelCodigo + 1);
    expect(elFallo(await confirma(dos.peticion, elCodigoDe(SARA)))).toBe('codigo_incorrecto');

    const tres = await pedirCodigo(SARA);
    const bueno = elCodigoDe(SARA);
    for (let i = 0; i < ENTRAR_CON_PIN.intentosDelCodigo; i++) {
      expect(elFallo(await confirma(tres.peticion, otroQue(bueno)))).toBe('codigo_incorrecto');
    }
    expect(elFallo(await confirma(tres.peticion, bueno))).toBe('codigo_incorrecto');
  });
});

describe('diez intentos', () => {
  it('al décimo, el PIN bueno ya no abre Estook; y en el TPV sigue igual', async () => {
    const llave = await confirmar(SARA);
    for (let quedan = ENTRAR_CON_PIN.intentos - 1; quedan > 0; quedan--) {
      const fallo = await conPin(llave, otroQue(pinDeSara));
      expect(elFallo(fallo)).toBe('pin_incorrecto');
      expect(fallo.estado === 'fallo' && fallo.detalle).toMatchObject({ quedan });
    }
    expect(elFallo(await conPin(llave, otroQue(pinDeSara)))).toBe('pin_bloqueado');
    expect(elFallo(await conPin(llave, pinDeSara))).toBe('pin_bloqueado');
    // No se pasa esperando: hay que sacar uno nuevo.
    pasan(24 * 60);
    expect(elFallo(await conPin(llave, pinDeSara))).toBe('pin_bloqueado');

    // Los del local no se han movido: ni un fallo, ni parado.
    const { rows } = await base.bd.query<{ intentos_fallidos: number; bloqueado_hasta: unknown }>(
      `select intentos_fallidos, bloqueado_hasta from estook.pin n
         join estook.persona p on p.id = n.persona_id where p.correo = $1`,
      [SARA],
    );
    for (const fila of rows) {
      expect(fila.intentos_fallidos).toBe(0);
      expect(fila.bloqueado_hasta).toBeNull();
    }
  });

  it('con «He olvidado mi PIN» saca uno nuevo, entra desde ahí y todo vuelve a su sitio', async () => {
    pasan(61);
    losDatos(
      await api.ejecutarDesde(otraDireccion(), null, 'pedir_pin_para_entrar', { correo: SARA }),
    );
    const enlace = decodeURIComponent(
      /#\/correo\?pin=(\S+)/.exec(elUltimoPara(SARA)?.texto ?? '')?.[1] ?? '',
    );
    const nuevo = losDatos<{
      pin: string;
      local: string;
      entrar: { llave: string; correo: string; nombre: string } | null;
    }>(await api.ejecutar(null, 'pin_con_enlace', { enlace }));
    expect(nuevo).toMatchObject({ local: 'Bar Centro', entrar: { correo: SARA, nombre: 'Sara' } });
    losDatos(await conPin(nuevo.entrar?.llave ?? '', nuevo.pin));
    // El de antes cuenta como cualquier otro equivocado.
    expect(elFallo(await conPin(nuevo.entrar?.llave ?? '', pinDeSara))).toBe('pin_incorrecto');
    pinDeSara = nuevo.pin;
    losDatos(await conPin(nuevo.entrar?.llave ?? '', pinDeSara));
  });

  it('quien trabaja en dos locales recibe un enlace por cada uno', async () => {
    // En otra empresa, que es lo más difícil: el PIN es de cada local.
    const { rows } = await base.bd.query<{ id: string; nombre: string; org: string }>(
      `select id, nombre, organizacion_id as org from estook.local
        where codigo <> 'bar-centro' and activo order by nombre limit 1`,
    );
    const otro = rows[0];
    if (otro === undefined) throw new Error('solo hay un local de ejemplo');
    const { rows: puesta } = await base.bd.query<{ id: string }>(
      `insert into estook.membresia (persona_id, organizacion_id, alcance, local_id, rol)
       values ($1, $2, 'local', $3, 'camarero') returning id`,
      [await base.personaPorCorreo(SARA), otro.org, otro.id],
    );
    pasan(61);
    losDatos(
      await api.ejecutarDesde(otraDireccion(), null, 'pedir_pin_para_entrar', { correo: SARA }),
    );
    const texto = elUltimoPara(SARA)?.texto ?? '';
    expect(texto.match(/#\/correo\?pin=/g)).toHaveLength(2);
    expect(texto).toContain('Bar Centro');
    expect(texto).toContain(otro.nombre);
    await base.bd.query('delete from estook.membresia where id = $1', [puesta[0]?.id]);
  });
});

describe('quien lleva un local: el código cada vez, y después su PIN (0228)', () => {
  /** Le pone a Sara estos puestos y, al acabar, la deja como estaba. */
  async function conOtroPuesto(rol: string, hacer: () => Promise<void>): Promise<void> {
    const suya = `persona_id = '${await base.personaPorCorreo(SARA)}'`;
    await base.bd.query(`update estook.membresia set rol = '${rol}' where ${suya}`);
    try {
      await hacer();
    } finally {
      await base.bd.query(`update estook.membresia set rol = 'camarero' where ${suya}`);
    }
  }

  it('Rosa, gerente, entra con el código y su PIN; y la siguiente vez, otro código', async () => {
    const pinDeRosa = base.pinDe(ROSA, 'bar-centro');
    const llave = await confirmar(ROSA);
    expect(elUltimoPara(ROSA)?.texto).toContain('cada vez que entres');
    const dentro = losDatos<{ token: string; codigoCadaVez: boolean }>(
      await conPin(llave, pinDeRosa, 'el-movil-de-rosa'),
    );
    expect(dentro.codigoCadaVez).toBe(true);
    expect(losDatos(await api.consultar(dentro.token, 'quien_soy'))).toMatchObject({
      nombre: 'Rosa',
    });
    // La misma llave, otra vez: una app sin actualizar la tiene guardada, y no le vale.
    expect(elFallo(await conPin(llave, pinDeRosa, 'el-movil-de-rosa'))).toBe(
      'aparato_sin_confirmar',
    );
    losDatos(await conPin(await confirmar(ROSA), pinDeRosa, 'el-movil-de-rosa'));
  });

  it('si tiene el segundo factor puesto, el PIN no se lo salta', async () => {
    const rosa = await base.personaPorCorreo(ROSA);
    await base.bd.query(
      `insert into estook.doble_factor (persona_id, secreto, confirmado_en) values ($1, $2, now())`,
      [rosa, 'JBSWY3DPEHPK3PXP'],
    );
    try {
      const dentro = losDatos<{ token: string; faltaDobleFactor: boolean }>(
        await conPin(await confirmar(ROSA), base.pinDe(ROSA, 'bar-centro')),
      );
      expect(dentro.faltaDobleFactor).toBe(true);
      expect(elFallo(await api.consultar(dentro.token, 'mi_fichaje'))).toBe('falta_doble_factor');
    } finally {
      await base.bd.query('delete from estook.doble_factor where persona_id = $1', [rosa]);
    }
  });

  it('el mismo código en dos inicios de sesión a la vez abre uno solo', async () => {
    const pinDeRosa = base.pinDe(ROSA, 'bar-centro');
    const llave = await confirmar(ROSA);
    const salen = await Promise.all([conPin(llave, pinDeRosa), conPin(llave, pinDeRosa)]);
    expect(salen.filter((r) => r.estado !== 'fallo')).toHaveLength(1);
    expect(salen.map(elFallo)).toContain('aparato_sin_confirmar');
  });

  it('un código sin usar no se queda para mañana', async () => {
    const pinDeRosa = base.pinDe(ROSA, 'bar-centro');
    const llave = await confirmar(ROSA);
    pasan(ENTRAR_CON_PIN.minutosDelCodigo + 1);
    expect(elFallo(await conPin(llave, pinDeRosa))).toBe('aparato_sin_confirmar');
  });

  it('gerente en un sitio y jefe de sala en otro: entra con cualquiera de sus PIN, con código', async () => {
    const { rows } = await base.bd.query<{ id: string; org: string }>(
      `select id, organizacion_id as org from estook.local
        where codigo <> 'bar-centro' and activo order by nombre limit 1`,
    );
    const otro = rows[0];
    if (otro === undefined) throw new Error('solo hay un local de ejemplo');
    const sara = await base.personaPorCorreo(SARA);
    const { rows: puesta } = await base.bd.query<{ id: string }>(
      `insert into estook.membresia (persona_id, organizacion_id, alcance, local_id, rol)
       values ($1, $2, 'local', $3, 'gerente') returning id`,
      [sara, otro.org, otro.id],
    );
    try {
      await base.bd.query(
        `update estook.membresia set rol = 'jefe_de_sala' where persona_id = $1 and local_id = $2`,
        [sara, await base.localPorCodigo('bar-centro')],
      );
      const llave = await confirmar(SARA);
      const dentro = losDatos<{ token: string; codigoCadaVez: boolean }>(
        await conPin(llave, pinDeSara),
      );
      expect(dentro.codigoCadaVez).toBe(true);
      expect(losDatos(await api.consultar(dentro.token, 'quien_soy'))).toMatchObject({
        nombre: 'Sara',
      });
      expect(elFallo(await conPin(llave, pinDeSara))).toBe('aparato_sin_confirmar');
    } finally {
      await base.bd.query('delete from estook.membresia where id = $1', [puesta[0]?.id]);
      await base.bd.query(`update estook.membresia set rol = 'camarero' where persona_id = $1`, [
        sara,
      ]);
    }
  });

  it('a quien ascienden hoy, hoy se le pide el código aunque su aparato estuviera confirmado', async () => {
    const llave = await confirmar(SARA);
    expect(
      losDatos<{ codigoCadaVez: boolean }>(await conPin(llave, pinDeSara, 'el-de-sara')),
    ).toMatchObject({ codigoCadaVez: false });
    await conOtroPuesto('gerente', async () => {
      expect(elFallo(await conPin(llave, pinDeSara, 'el-de-sara'))).toBe('aparato_sin_confirmar');
    });
    // De camarera otra vez, su aparato sigue siendo suyo.
    losDatos(await conPin(llave, pinDeSara, 'el-de-sara'));
  });

  it('diez fallos también la bloquean, aunque pida otro código; y «He olvidado mi PIN» le da uno', async () => {
    const pinDeRosa = base.pinDe(ROSA, 'bar-centro');
    const primera = await confirmar(ROSA);
    for (let i = 0; i < 6; i++) {
      expect(elFallo(await conPin(primera, otroQue(pinDeRosa)))).toBe('pin_incorrecto');
    }
    const segunda = await confirmar(ROSA);
    for (let i = 0; i < 3; i++) {
      expect(elFallo(await conPin(segunda, otroQue(pinDeRosa)))).toBe('pin_incorrecto');
    }
    expect(elFallo(await conPin(segunda, otroQue(pinDeRosa)))).toBe('pin_bloqueado');
    expect(elFallo(await conPin(await confirmar(ROSA), pinDeRosa))).toBe('pin_bloqueado');

    pasan(61);
    losDatos(
      await api.ejecutarDesde(otraDireccion(), null, 'pedir_pin_para_entrar', { correo: ROSA }),
    );
    const enlace = decodeURIComponent(
      /#\/correo\?pin=(\S+)/.exec(elUltimoPara(ROSA)?.texto ?? '')?.[1] ?? '',
    );
    const nuevo = losDatos<{ pin: string; entrar: { llave: string } | null }>(
      await api.ejecutar(null, 'pin_con_enlace', { enlace }),
    );
    // «Entrar ya»: el correo ya ha hecho de código, y sirve una vez.
    losDatos(await conPin(nuevo.entrar?.llave ?? '', nuevo.pin));
    expect(elFallo(await conPin(nuevo.entrar?.llave ?? '', nuevo.pin))).toBe(
      'aparato_sin_confirmar',
    );
  });

  it('quien lleva toda la empresa también saca su PIN con el correo, de sus locales', async () => {
    const { rows } = await base.bd.query<{ correo: string }>(
      `select p.correo from estook.membresia m join estook.persona p on p.id = m.persona_id
        where m.alcance = 'organizacion' and m.rol = 'direccion' and p.correo is not null
          and p.activa and m.revocada_en is null limit 1`,
    );
    const direccion = rows[0]?.correo ?? '';
    pasan(61);
    losDatos(
      await api.ejecutarDesde(otraDireccion(), null, 'pedir_pin_para_entrar', {
        correo: direccion,
      }),
    );
    const enlace = decodeURIComponent(
      /#\/correo\?pin=(\S+)/.exec(elUltimoPara(direccion)?.texto ?? '')?.[1] ?? '',
    );
    const nuevo = losDatos<{ pin: string; entrar: { llave: string } | null }>(
      await api.ejecutar(null, 'pin_con_enlace', { enlace }),
    );
    losDatos(await conPin(nuevo.entrar?.llave ?? '', nuevo.pin));
  });
});

describe('quien no tiene PIN en ningún local', () => {
  it('no recibe un código que no le sirve: su correo le dice cómo entrar, y la pantalla lo mismo', async () => {
    const sara = await base.personaPorCorreo(SARA);
    const { rows: suyos } = await base.bd.query<{ todo: string }>(
      'select to_jsonb(n)::text as todo from estook.pin n where persona_id = $1',
      [sara],
    );
    await base.bd.query('delete from estook.pin where persona_id = $1', [sara]);
    pasan(61);
    const suya = await pedirCodigo(SARA);
    expect(Object.keys(suya)).toEqual(Object.keys(await pedirCodigo(NADIE)));
    const texto = elUltimoPara(SARA)?.texto ?? '';
    expect(elUltimoPara(SARA)?.asunto).toBe('Todavía no tienes un PIN en Estook');
    expect(texto).toContain('contraseña');
    expect(texto).toContain('He olvidado mi PIN');
    expect(texto).not.toMatch(/\b\d{6}\b/);
    for (const { todo } of suyos) {
      await base.bd.query(
        'insert into estook.pin select * from jsonb_populate_record(null::estook.pin, $1::jsonb)',
        [todo],
      );
    }
    losDatos(await conPin(await confirmar(SARA), pinDeSara));
  });

  it('a nadie le llega ya que entre con su contraseña por su puesto', () => {
    expect(correo.mandados.filter((c) => /con tu contraseña/.test(c.asunto))).toEqual([]);
    expect(elUltimoPara(NADIE)?.asunto).toMatch(/No hay ninguna cuenta/);
  });
});

describe('olvidar un aparato', () => {
  it('cerrar la sesión de un móvil perdido le vuelve a pedir el código; salir, no', async () => {
    const perdido = await confirmar(SARA);
    const enMano = await confirmar(SARA);
    losDatos(await conPin(perdido, pinDeSara, 'el-movil-perdido'));
    const { token } = losDatos<{ token: string }>(
      await conPin(enMano, pinDeSara, 'el-movil-en-la-mano'),
    );
    losDatos(await api.ejecutar(token, 'cerrar_sesion', { todas_las_demas: true }));
    expect(elFallo(await conPin(perdido, pinDeSara))).toBe('aparato_sin_confirmar');

    losDatos(await api.ejecutar(token, 'salir', {}));
    losDatos(await conPin(enMano, pinDeSara, 'el-movil-en-la-mano'));
  });

  it('ponerse una contraseña nueva con el enlace olvida todos', async () => {
    const llave = await confirmar(SARA);
    await base.bd.query('select estook.cerrar_sesiones_de($1, null)', [
      await base.personaPorCorreo(SARA),
    ]);
    expect(elFallo(await conPin(llave, pinDeSara))).toBe('aparato_sin_confirmar');
  });

  it('a los tres meses sin usarlo, también', async () => {
    const llave = await confirmar(SARA);
    pasan((ENTRAR_CON_PIN.diasDelAparato + 1) * 24 * 60);
    expect(elFallo(await conPin(llave, pinDeSara))).toBe('aparato_sin_confirmar');
  });
});

describe('los topes', () => {
  it('a una persona no le llegan más de cinco códigos en una hora, y no se nota', async () => {
    pasan(61);
    const antes = cuantosA(SARA);
    for (let i = 0; i < ENTRAR_CON_PIN.codigosPorHoraAUnaPersona + 2; i++) {
      expect((await pedirCodigo(SARA)).minutos).toBe(ENTRAR_CON_PIN.minutosDelCodigo);
    }
    expect(cuantosA(SARA) - antes).toBe(ENTRAR_CON_PIN.codigosPorHoraAUnaPersona);
  });

  it('desde una dirección, treinta en una hora, exista el correo o no', async () => {
    const desde = otraDireccion();
    for (let i = 0; i < ENTRAR_CON_PIN.codigosPorHoraDesdeUnaDireccion; i++) {
      await pedirCodigo(`nadie-${String(i)}@correo-de-prueba.com`, desde);
    }
    for (const quien of [SARA, NADIE]) {
      expect(
        elFallo(
          await api.ejecutarDesde(desde, null, 'pedir_codigo_para_entrar', { correo: quien }),
        ),
      ).toBe('demasiados_enlaces');
    }
  }, 60_000);

  it('la contraseña se para a los cinco fallos exista o no el correo', async () => {
    // Los de quien existe los para la base con su reloj: aquí, el de la prueba va en hora.
    const elDeLaPrueba = reloj;
    reloj = new Date(Date.now());
    const loQueSale = async (quien: string) => {
      const salen: (string | null)[] = [];
      for (let i = 0; i < 6; i++) {
        salen.push(
          elFallo(await api.ejecutar(null, 'entrar', { correo: quien, contrasena: 'no es esta' })),
        );
      }
      return salen;
    };
    const deNadie = await loQueSale(NADIE);
    expect(deNadie.at(-1)).toBe('demasiados_intentos');
    expect(await loQueSale(ROSA)).toEqual(deNadie);
    // Y el cuarto de hora, también igual.
    pasan(16);
    expect(
      elFallo(await api.ejecutar(null, 'entrar', { correo: NADIE, contrasena: 'no es esta' })),
    ).toBe('no_cuadra');
    reloj = elDeLaPrueba;
  });
});

describe('lo que se guarda', () => {
  it('ni el código, ni la llave, ni el correo de quien no tiene cuenta', async () => {
    const { rows } = await base.bd.query<{ todo: string }>(
      `select to_jsonb(c)::text as todo from estook.codigo_para_entrar c
       union all select to_jsonb(a)::text from estook.aparato_de_confianza a
       union all select to_jsonb(i)::text from estook.intento_sin_cuenta i`,
    );
    expect(rows.length).toBeGreaterThan(3);
    for (const { todo } of rows) {
      expect(todo).not.toContain('@');
      expect(todo).not.toMatch(/"(derivada|huella|peticion)": "\d{6}"/);
    }
  });
});

describe('si el correo deja de salir', () => {
  it('se dice en la pantalla, y quien administra Estook recibe un aviso al día', async () => {
    const { rows } = await base.bd.query<{ persona_id: string }>(
      `select persona_id from plataforma.administrador where quitado_en is null limit 1`,
    );
    const admin = rows[0]?.persona_id ?? (await base.personaPorCorreo(ROSA));
    if (rows.length === 0) {
      await base.bd.query(
        `insert into plataforma.administrador (persona_id, nivel) values ($1, 'total')`,
        [admin],
      );
    }
    await base.bd.query(
      `insert into estook.movil_suscrito (persona_id, direccion, p256dh, auth)
       values ($1, 'https://fcm.googleapis.com/fcm/send/admin', $2, $3)`,
      [admin, 'B'.repeat(87), 'a'.repeat(22)],
    );
    await base.bd.query(
      `insert into plataforma.reloj (url, huella)
       values ('https://x.test', encode(sha256('el-secreto'::bytea), 'hex'))
       on conflict (unica) do update set huella = excluded.huella`,
    );
    const late = () => api.despachador.latir({ correlacionId: 'x' } as never, 'el-secreto');
    const losDelCorreo = () => alMovil.filter((m) => m.titulo === 'Los correos de Estook no salen');

    pasan(61);
    await late();
    expect(losDelCorreo()).toHaveLength(0);

    noSale = true;
    for (const nombre of ['pedir_codigo_para_entrar', 'pedir_pin_para_entrar']) {
      expect(
        elFallo(await api.ejecutarDesde(otraDireccion(), null, nombre, { correo: SARA })),
      ).toBe('correo_no_sale');
    }
    noSale = false;
    await late();
    await late();
    expect(losDelCorreo()).toHaveLength(1);
  });
});

describe('lo de siempre', () => {
  it('con la contraseña se entra igual', async () => {
    pasan(16);
    losDatos(await api.ejecutar(null, 'entrar', { correo: ROSA, contrasena: CLAVE_DE_EJEMPLO }));
  });
});
