import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  deQuienEsElPin,
  laClaveConLaCaja,
  tokenDelAparato,
  type PersonaDelCentro,
} from '@estook/dominio';
import { alSegundoDeMentira } from '../../servidor/infraestructura/al-segundo.ts';
import { huellaDeToken } from '../../servidor/dominio/secretos.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * T1 · La puerta de Estook TPV (decisión 0107, migración 0083), contra una base de
 * verdad: las pruebas del Anexo 11.15 que son de T1, en el orden en que pasan en Bar
 * Centro el primer día.
 *
 *   · Rosa vincula **la caja** entrando con su correo, y su sesión ya no está al acabar
 *   · Sara no puede vincular nada: es camarera
 *   · desde la caja, Rosa saca un código para **el móvil de Sara** (comandero personal) y
 *     otro para **la tablet de la terraza** (comandero para todos); llegan con su función
 *   · el código no sirve dos veces, ni pasados diez minutos, ni a la vigésima primera
 *     prueba desde la misma dirección
 *   · en el móvil de Sara **no entra Marcos**; en un comandero se cae en la sala, y en la
 *     caja, el primero del día o sin mesas, en el inicio (0115)
 *   · **Estook TPV no se abre con la sesión de Estook**, y un aparato no es una puerta a
 *     la gestión
 *   · bloquear deja el turno sin valer, y lo pedido sin mandar sigue en la mesa
 *   · lo que Sara no puede quitar de cocina **lo aprueba Rosa con su PIN** ahí mismo
 *   · en un comandero no se entra sin fichar ni se ficha: **se ficha en la caja** (0115), y
 *     fichar la salida pasa las mesas; en la caja, «solo entra quien ha fichado»
 *   · la tablet de la barra pasa a ser la caja 2 sin volver a vincularla
 *   · desvincular la tablet: su siguiente petición ya no vale
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const alSegundo = alSegundoDeMentira();
let reloj = new Date(Date.now());
function pasan(minutos: number): void {
  reloj = new Date(reloj.getTime() + minutos * 60_000);
}

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero

let barCentro: string;
let saraId: string;
let llaveDeLaCaja: string;
let llaveDelMovil: string;
let llaveDeLaTablet: string;
let tablet: string;

interface Aparato {
  terminalId: string;
  nombre: string;
  funcion: string;
  esPersonal: boolean;
  dueno: { id: string; nombre: string } | null;
  cajon: string | null;
  local: { id: string; nombre: string };
  temaAlSegundo: string | null;
  fichados: { nombre: string }[];
}

interface UnAparato {
  id: string;
  sistema: string | null;
  camino: string | null;
  esElCentro: boolean;
  centroPor: string | null;
}

interface Dentro {
  turno: string;
  persona: { id: string; nombre: string; iniciales: string };
  fichaje: string;
  caeEn: string;
}

/** Rosa permite que la caja sea la de centro, en Aparatos (0211). */
async function permitirQueSeaElCentro(): Promise<void> {
  const rosa = await entrarEn(llaveDeLaCaja, ROSA);
  const { este } = losDatos<{ este: string }>(await api.consultar(rosa.token, 'los_aparatos'));
  losDatos(await api.ejecutar(rosa.token, 'permitir_la_caja_de_centro', { terminal_id: este }));
}

/** Entrar con el PIN; en un comandero, fichando antes en la caja si hace falta (0115). */
async function entrarEn(llave: string, correo: string): Promise<{ token: string; dentro: Dentro }> {
  const dentro = losDatos<Dentro>(
    await entrarFichando(api, llave, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return { token: tokenDelAparato(dentro.turno, llave), dentro };
}

async function codigoPara(token: string, que: Record<string, unknown>): Promise<string> {
  return losDatos<{ codigo: string }>(await api.ejecutar(token, 'sacar_codigo_para_vincular', que))
    .codigo;
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { alSegundo, ahora: () => reloj });
  barCentro = await base.localPorCodigo('bar-centro');
  saraId = await base.personaPorCorreo(SARA);
}, 60_000);

afterAll(async () => {
  await base.cerrar();
});

describe('vincular', () => {
  it('Sara, camarera, no vincula nada: ni ve dónde', async () => {
    const sara = await api.entrar(SARA);
    expect(
      losDatos<{ locales: unknown[] }>(await api.consultar(sara, 'donde_puedo_vincular')).locales,
    ).toEqual([]);
    expect(
      elFallo(
        await api.ejecutar(sara, 'vincular_el_primer_aparato', {
          local_id: barCentro,
          funcion: 'comandero',
          nombre: 'Mi móvil',
        }),
      ),
    ).toBe('sin_permiso');
  });

  it('Rosa vincula la caja con su correo, con su cajón, y su sesión ya no está', async () => {
    const rosa = await api.entrar(ROSA);
    const donde = losDatos<{ locales: { id: string; nombre: string }[] }>(
      await api.consultar(rosa, 'donde_puedo_vincular'),
    );
    expect(donde.locales.map((l) => l.nombre)).toContain('Bar Centro');

    const vinculado = losDatos<{ llave: string; aparato: Aparato }>(
      await api.ejecutar(rosa, 'vincular_el_primer_aparato', {
        local_id: barCentro,
        funcion: 'caja',
        nombre: 'Caja 1',
        cajon_nuevo: 'Cajón de la barra',
      }),
    );
    llaveDeLaCaja = vinculado.llave;
    expect(vinculado.aparato).toMatchObject({
      nombre: 'Caja 1',
      funcion: 'caja',
      esPersonal: false,
      cajon: 'Cajón de la barra',
      local: { id: barCentro, nombre: 'Bar Centro' },
    });
    // **La sesión personal no se queda en el aparato** (Anexo 11.3).
    expect(elFallo(await api.consultar(rosa, 'quien_soy'))).toBe('sin_sesion');

    // Lo que guarda Estook es la huella de la llave, nunca la llave.
    const { rows } = await base.bd.query<{ huella: string }>(
      'select huella from estook.terminal where id = $1',
      [vinculado.aparato.terminalId],
    );
    expect(rows[0]?.huella).not.toBe(llaveDeLaCaja);
    expect(rows[0]?.huella).toMatch(/^[0-9a-f]{64}$/);
  });

  it('una caja siempre tiene cajón, y un comandero nunca', async () => {
    const rosa = await api.entrar(ROSA);
    expect(
      elFallo(
        await api.ejecutar(rosa, 'vincular_el_primer_aparato', {
          local_id: barCentro,
          funcion: 'comandero',
          nombre: 'Tablet',
          cajon_nuevo: 'Otro cajón',
        }),
      ),
    ).toBe('faltan_datos');
    // Y la base no deja una caja sin cajón aunque alguien se salte la API.
    await expect(
      base.bd.query(
        `insert into estook.terminal (local_id, nombre, funcion, huella)
         values ($1, 'Caja sin cajón', 'caja', repeat('a', 64))`,
        [barCentro],
      ),
    ).rejects.toThrow(/terminal_cajon_en_la_caja/);
  });

  it('desde la caja, el código del móvil de Sara llega con su función, su nombre y su dueña', async () => {
    const { token } = await entrarEn(llaveDeLaCaja, ROSA);
    const codigo = await codigoPara(token, {
      funcion: 'comandero',
      nombre: 'Móvil de Sara',
      persona_id: saraId,
    });
    expect(codigo).toMatch(/^[0-9]{6}$/);

    const vinculado = losDatos<{ llave: string; aparato: Aparato }>(
      await api.ejecutar(null, 'vincular_con_codigo', { codigo }),
    );
    llaveDelMovil = vinculado.llave;
    expect(vinculado.aparato).toMatchObject({
      nombre: 'Móvil de Sara',
      funcion: 'comandero',
      esPersonal: true,
      dueno: { id: saraId, nombre: 'Sara' },
      cajon: null,
    });

    // **No sirve dos veces.**
    expect(elFallo(await api.ejecutar(null, 'vincular_con_codigo', { codigo }))).toBe(
      'codigo_no_vale',
    );

    // Y en la base queda quién lo sacó, desde dónde y qué aparato salió de él.
    const { rows } = await base.bd.query<{ usado: boolean; desde_la_caja: boolean }>(
      `select c.usado_en is not null as usado,
              c.creado_desde = (select id from estook.terminal where nombre = 'Caja 1') as desde_la_caja
         from estook.codigo_para_vincular c where c.nombre = 'Móvil de Sara'`,
    );
    expect(rows[0]).toEqual({ usado: true, desde_la_caja: true });
  });

  it('el código caduca a los diez minutos', async () => {
    const { token } = await entrarEn(llaveDeLaCaja, ROSA);
    const codigo = await codigoPara(token, { funcion: 'comandero', nombre: 'Tablet que no llega' });
    pasan(11);
    expect(elFallo(await api.ejecutar(null, 'vincular_con_codigo', { codigo }))).toBe(
      'codigo_no_vale',
    );
  });

  it('la tablet de la terraza, para todos', async () => {
    const { token } = await entrarEn(llaveDeLaCaja, ROSA);
    const codigo = await codigoPara(token, { funcion: 'comandero', nombre: 'Tablet terraza' });
    const vinculado = losDatos<{ llave: string; aparato: Aparato }>(
      await api.ejecutar(null, 'vincular_con_codigo', { codigo }),
    );
    llaveDeLaTablet = vinculado.llave;
    tablet = vinculado.aparato.terminalId;
    expect(vinculado.aparato).toMatchObject({ funcion: 'comandero', esPersonal: false });

    // Y en Ajustes del TPV › Aparatos salen los tres, la caja la primera, y los tres
    // en línea: cada uno late cada minuto.
    for (const llave of [llaveDeLaCaja, llaveDelMovil]) {
      losDatos(await api.ejecutar(null, 'latir_el_aparato', { llave, version: '2026.10.24' }));
    }
    const aparatos = losDatos<{ este: string; aparatos: { nombre: string; enLinea: boolean }[] }>(
      await api.consultar(token, 'los_aparatos'),
    );
    expect(aparatos.aparatos.map((a) => a.nombre)).toEqual([
      'Caja 1',
      'Móvil de Sara',
      'Tablet terraza',
    ]);
    expect(aparatos.aparatos.every((a) => a.enLinea)).toBe(true);
  });

  it('una dirección no prueba más de veinte códigos en una hora', async () => {
    const desde = '203.0.113.9';
    for (let i = 0; i < 20; i++) {
      expect(
        elFallo(await api.ejecutarDesde(desde, null, 'vincular_con_codigo', { codigo: '000001' })),
      ).toBe('codigo_no_vale');
    }
    expect(
      elFallo(await api.ejecutarDesde(desde, null, 'vincular_con_codigo', { codigo: '000001' })),
    ).toBe('demasiados_codigos');
    // Desde otra dirección se sigue pudiendo.
    expect(
      elFallo(
        await api.ejecutarDesde('203.0.113.10', null, 'vincular_con_codigo', { codigo: '000001' }),
      ),
    ).toBe('codigo_no_vale');
  });

  // **La Auditoría 3, M1**: cambiando de dirección en cada intento, el tope de arriba no frenaba nada.
  it('con trescientos fallos en diez minutos en todo Estook, se para, venga de donde venga', async () => {
    await base.bd.query(
      `insert into estook.intento_de_vincular (desde, en, acerto)
       select encode(sha256(convert_to('otra-' || n, 'UTF8')), 'hex'), $1::timestamptz, false
         from generate_series(1, 300) n`,
      [reloj.toISOString()],
    );
    expect(
      elFallo(
        await api.ejecutarDesde('198.51.100.77', null, 'vincular_con_codigo', { codigo: '000001' }),
      ),
    ).toBe('demasiados_codigos');
    // Pasados los diez minutos, vuelve a dejar.
    await base.bd.query(
      `update estook.intento_de_vincular set en = $1::timestamptz - interval '11 minutes'
        where desde in (select encode(sha256(convert_to('otra-' || n, 'UTF8')), 'hex')
                          from generate_series(1, 300) n)`,
      [reloj.toISOString()],
    );
    expect(
      elFallo(
        await api.ejecutarDesde('198.51.100.78', null, 'vincular_con_codigo', { codigo: '000001' }),
      ),
    ).toBe('codigo_no_vale');
  });
});

describe('entrar con el PIN', () => {
  it('en el móvil de Sara solo entra Sara', async () => {
    expect(
      elFallo(
        await api.ejecutar(null, 'entrar_con_pin', {
          llave: llaveDelMovil,
          pin: base.pinDe(MARCOS, 'bar-centro'),
        }),
      ),
    ).toBe('aparato_de_otra_persona');
    const { dentro } = await entrarEn(llaveDelMovil, SARA);
    expect(dentro.persona).toMatchObject({ nombre: 'Sara', iniciales: 'SA' });
  });

  it('un PIN que no es de nadie no dice nada de nadie, y diez seguidos paran el aparato', async () => {
    const malo = (n: number) => String(100_000 + n).slice(-6);
    const conocidos = new Set(base.acceso.pines.map((p) => p.pin));
    let fallos = 0;
    for (let n = 0; fallos < 10; n++) {
      if (conocidos.has(malo(n))) continue;
      expect(
        elFallo(
          await api.ejecutar(null, 'entrar_con_pin', { llave: llaveDeLaTablet, pin: malo(n) }),
        ),
      ).toBe('pin_desconocido');
      fallos += 1;
    }
    expect(
      elFallo(
        await api.ejecutar(null, 'entrar_con_pin', {
          llave: llaveDeLaTablet,
          pin: base.pinDe(SARA, 'bar-centro'),
        }),
      ),
    ).toBe('aparato_parado');
    // Se para cinco minutos: lo que dice la base es lo que cuenta.
    await base.bd.query(
      'update estook.terminal set parado_hasta = null, intentos_fallidos = 0 where id = $1',
      [tablet],
    );
  });

  it('se cae siempre en la sala: en el comandero y en la caja, con mesas o sin ellas', async () => {
    // La tablet no ha tenido a nadie todavía hoy, y aun así: a la sala (0115).
    expect((await entrarEn(llaveDeLaTablet, SARA)).dentro.caeEn).toBe('mesas');
    // En la caja, sin mesas dibujadas, también (la entrada nueva): ya no hay inicio.
    const enLaCaja = await entrarEn(llaveDeLaCaja, ROSA);
    expect(enLaCaja.dentro.caeEn).toBe('mesas');

    // Rosa dibuja una mesa en la caja (desde T2, la sala se dibuja en el TPV).
    const zona = losDatos<{ zonaId: string }>(
      await api.ejecutar(enLaCaja.token, 'crear_zona_de_sala', { nombre: 'Salón' }),
    ).zonaId;
    losDatos(
      await api.ejecutar(enLaCaja.token, 'crear_mesa', { zona_id: zona, nombre: '1', plazas: 4 }),
    );
    expect((await entrarEn(llaveDeLaCaja, ROSA)).dentro.caeEn).toBe('mesas');
  });

  it('quien entra después deja sin valer el turno del de antes', async () => {
    const antes = await entrarEn(llaveDeLaTablet, SARA);
    expect((await api.consultar(antes.token, 'yo_en_el_tpv')).estado).toBe('ok');
    await entrarEn(llaveDeLaTablet, ROSA);
    expect(elFallo(await api.consultar(antes.token, 'yo_en_el_tpv'))).toBe('sin_sesion');
  });

  it('el turno sin la llave de su aparato no vale, ni con la llave de otro', async () => {
    const { dentro } = await entrarEn(llaveDeLaTablet, SARA);
    expect(
      elFallo(await api.consultar(tokenDelAparato(dentro.turno, llaveDeLaCaja), 'yo_en_el_tpv')),
    ).toBe('sin_sesion');
    expect(elFallo(await api.consultar(dentro.turno, 'yo_en_el_tpv'))).toBe('sin_sesion');
  });
});

describe('una puerta en cada sentido', () => {
  it('Estook TPV no se abre con la sesión de Estook', async () => {
    const sara = await api.entrar(SARA);
    expect(elFallo(await api.consultar(sara, 'el_plano'))).toBe('sin_permiso');
    expect(elFallo(await api.consultar(sara, 'yo_en_el_tpv'))).toBe('sin_permiso');
    expect(
      elFallo(
        await api.ejecutar(sara, 'abrir_mesa', { cuenta_id: crypto.randomUUID(), tipo: 'barra' }),
      ),
    ).toBe('sin_permiso');
  });

  it('y un aparato vinculado no es una puerta a la gestión, aunque teclee la gerente', async () => {
    const { token } = await entrarEn(llaveDeLaCaja, ROSA);
    for (const consulta of ['quien_soy', 'mis_locales', 'mis_productos', 'mis_menus']) {
      expect(elFallo(await api.consultar(token, consulta)), consulta).toBe('sin_permiso');
    }
    expect(elFallo(await api.ejecutar(token, 'crear_seccion', { nombre: 'Desde la caja' }))).toBe(
      'sin_permiso',
    );
    // Ni vincula otro aparato con el correo desde dentro del TPV.
    expect(
      elFallo(
        await api.ejecutar(token, 'vincular_el_primer_aparato', {
          local_id: barCentro,
          funcion: 'comandero',
          nombre: 'Comandero',
        }),
      ),
    ).toBe('sin_permiso');
  });

  it('la tablet de la sala tampoco, aunque teclee la gerente: los ajustes, en la caja (0115)', async () => {
    const { token } = await entrarEn(llaveDeLaTablet, ROSA);
    expect(
      elFallo(
        await api.ejecutar(token, 'sacar_codigo_para_vincular', {
          funcion: 'comandero',
          nombre: 'Otro',
        }),
      ),
    ).toBe('sin_permiso');
    expect(elFallo(await api.consultar(token, 'el_plano_del_local'))).toBe('sin_permiso');
  });

  it('el móvil de Sara no toca los Ajustes del TPV', async () => {
    const { token } = await entrarEn(llaveDelMovil, SARA);
    expect(
      elFallo(
        await api.ejecutar(token, 'sacar_codigo_para_vincular', {
          funcion: 'comandero',
          nombre: 'Otro',
        }),
      ),
    ).toBe('sin_permiso');
  });
});

describe('servicio', () => {
  it('bloquear deja el turno sin valer, y lo pedido sin mandar sigue en la mesa', async () => {
    const rosa = await api.entrar(ROSA);
    const seccion = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Principales' }),
    ).seccionId;
    const plato = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: seccion,
        platos: [{ nombre: 'Entrecot', precio_centimos: 2200 }],
      }),
    ).creados[0]?.platoId;

    const sara = await entrarEn(llaveDeLaTablet, SARA);
    const cuenta = crypto.randomUUID();
    losDatos(await api.ejecutar(sara.token, 'abrir_mesa', { cuenta_id: cuenta, tipo: 'barra' }));
    losDatos(
      await api.ejecutar(sara.token, 'pedir', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato, cantidad: 1 }],
      }),
    );
    losDatos(await api.ejecutar(sara.token, 'bloquear', {}));
    expect(elFallo(await api.consultar(sara.token, 'la_mesa', { cuenta_id: cuenta }))).toBe(
      'sin_sesion',
    );

    const rosaEnLaTablet = await entrarEn(llaveDeLaTablet, ROSA);
    const mesa = losDatos<{ platos: { nombre: string; estado: string }[] }>(
      await api.consultar(rosaEnLaTablet.token, 'la_mesa', { cuenta_id: cuenta }),
    );
    expect(mesa.platos).toEqual([
      expect.objectContaining({ nombre: 'Entrecot', estado: 'sin_mandar' }),
    ]);
  });

  it('lo que Sara no puede quitar de cocina lo aprueba Rosa con su PIN, en el mismo aparato', async () => {
    const sara = await entrarEn(llaveDeLaTablet, SARA);
    const yo = losDatos<{ misMesas: { cuentaId: string }[] }>(
      await api.consultar(sara.token, 'yo_en_el_tpv'),
    );
    const cuenta = yo.misMesas[0]?.cuentaId ?? '';
    losDatos(await api.ejecutar(sara.token, 'mandar_a_cocina', { cuenta_id: cuenta }));
    const mesa = losDatos<{ platos: { id: string }[] }>(
      await api.consultar(sara.token, 'la_mesa', { cuenta_id: cuenta }),
    );
    const linea = mesa.platos[0]?.id ?? '';
    const quitar = (pin?: string) =>
      api.ejecutar(sara.token, 'quitar_plato', {
        linea_id: linea,
        motivo: 'Se equivocó de plato',
        ...(pin === undefined ? {} : { pin_del_encargado: pin }),
      });

    expect(elFallo(await quitar())).toBe('lo_aprueba_un_encargado');
    // Marcos es cocinero: su PIN no aprueba esto.
    expect(elFallo(await quitar(base.pinDe(MARCOS, 'bar-centro')))).toBe('sin_permiso');
    expect(losDatos<{ borrado: boolean }>(await quitar(base.pinDe(ROSA, 'bar-centro')))).toEqual({
      lineaId: linea,
      borrado: false,
      // No dijo que estuviera hecho: nada a merma (0199, 27).
      aMerma: 0,
    });

    const { rows } = await base.bd.query<{
      quitada_por: string;
      pedida_por: string;
      aprobada_por: string;
      usada: boolean;
    }>(
      `select l.quitada_por::text, a.pedida_por::text, a.aprobada_por::text,
              a.usada_en is not null as usada
         from estook.linea_de_cuenta l join estook.aprobacion a on a.id = l.aprobacion_id
        where l.id = $1`,
      [linea],
    );
    expect(rows[0]).toEqual({
      quitada_por: saraId,
      pedida_por: saraId,
      aprobada_por: await base.personaPorCorreo(ROSA),
      usada: true,
    });
  });

  it('lo que cambia en la sala le llega al aparato, no a quien lo usa', async () => {
    const latido = losDatos<Aparato>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaCaja }),
    );
    expect(latido.temaAlSegundo).not.toBeNull();
    alSegundo.toques.length = 0;
    const sara = await entrarEn(llaveDeLaTablet, SARA);
    losDatos(
      await api.ejecutar(sara.token, 'abrir_mesa', {
        cuenta_id: crypto.randomUUID(),
        tipo: 'barra',
      }),
    );
    expect(alSegundo.toques.map((t) => t.tema)).toContain(latido.temaAlSegundo);
  });

  it('en un comandero no se entra sin fichar, ni se ficha: se ficha en la caja, con su PIN (0115)', async () => {
    const pinDeSara = base.pinDe(SARA, 'bar-centro');
    const rosa = await entrarEn(llaveDeLaCaja, ROSA);
    // Sara está dentro (fichó en la caja para coger la tablet). Con mesas abiertas, en la caja
    // no se va: las pasa antes, dentro.
    expect(
      elFallo(
        await api.ejecutar(null, 'fichar_en_la_caja', {
          llave: llaveDeLaCaja,
          pin: pinDeSara,
          que: 'salida',
        }),
      ),
    ).toBe('faltan_datos');
    const sara = await entrarEn(llaveDeLaTablet, SARA);
    expect(elFallo(await api.ejecutar(sara.token, 'fichar_en_el_tpv', { que: 'salida' }))).toBe(
      'faltan_datos',
    );
    const salida = losDatos<{ turnoAcabado: boolean; fichaje: { estado: string } }>(
      await api.ejecutar(sara.token, 'fichar_en_el_tpv', {
        que: 'salida',
        pasar_mesas_a: await base.personaPorCorreo(ROSA),
      }),
    );
    expect(salida).toMatchObject({ turnoAcabado: true, fichaje: { estado: 'fuera' } });
    expect(elFallo(await api.consultar(sara.token, 'yo_en_el_tpv'))).toBe('sin_sesion');
    const deRosa = losDatos<{ misMesas: unknown[] }>(
      await api.consultar(rosa.token, 'yo_en_el_tpv'),
    );
    expect(deRosa.misMesas.length).toBeGreaterThanOrEqual(2);

    // Ya fuera, en la tablet no entra, y no se puede fichar desde ahí.
    const enLaTablet = await api.ejecutar(null, 'entrar_con_pin', {
      llave: llaveDeLaTablet,
      pin: pinDeSara,
      fichar_la_entrada: true,
    });
    expect(elFallo(enLaTablet)).toBe('falta_fichar');
    expect(enLaTablet.estado === 'fallo' ? enLaTablet.detalle : null).toMatchObject({
      enLaCaja: false,
    });
    expect(
      elFallo(
        await api.ejecutar(null, 'fichar_en_la_caja', {
          llave: llaveDeLaTablet,
          pin: pinDeSara,
          que: 'entrada',
        }),
      ),
    ).toBe('sin_permiso');

    // En la caja, con el botón naranja: quién es, y fichar. Sin entrar en la caja.
    expect(
      losDatos<{ estado: string }>(
        await api.ejecutar(null, 'quien_ficha_en_la_caja', {
          llave: llaveDeLaCaja,
          pin: pinDeSara,
        }),
      ).estado,
    ).toBe('fuera');
    expect(
      losDatos<{ estado: string }>(
        await api.ejecutar(null, 'fichar_en_la_caja', {
          llave: llaveDeLaCaja,
          pin: pinDeSara,
          que: 'entrada',
        }),
      ).estado,
    ).toBe('dentro');
    expect(
      losDatos<Dentro>(
        await api.ejecutar(null, 'entrar_con_pin', { llave: llaveDeLaTablet, pin: pinDeSara }),
      ).fichaje,
    ).toBe('dentro');
  });

  it('en la caja, «solo entra quien ha fichado» y se ficha al entrar', async () => {
    const rosa = await entrarEn(llaveDeLaCaja, ROSA);
    losDatos(
      await api.ejecutar(rosa.token, 'guardar_pin_y_bloqueo', {
        minutos: 3,
        al_cobrar: true,
        personal_minutos: 10,
        solo_entra_quien_ficha: true,
      }),
    );
    // Marcos no ha fichado hoy.
    const pin = base.pinDe(MARCOS, 'bar-centro');
    const sinFichar = await api.ejecutar(null, 'entrar_con_pin', { llave: llaveDeLaCaja, pin });
    expect(elFallo(sinFichar)).toBe('falta_fichar');
    expect(sinFichar.estado === 'fallo' ? sinFichar.detalle : null).toMatchObject({
      enLaCaja: true,
    });
    const dentro = losDatos<Dentro>(
      await api.ejecutar(null, 'entrar_con_pin', {
        llave: llaveDeLaCaja,
        pin,
        fichar_la_entrada: true,
      }),
    );
    expect(dentro.fichaje).toBe('dentro');
  });
});

describe('cambiar lo que es un aparato', () => {
  it('la tablet de la barra pasa a ser la caja 2, con el cajón de la barra, sin volver a vincularla', async () => {
    const rosa = await entrarEn(llaveDeLaCaja, ROSA);
    const codigo = await codigoPara(rosa.token, {
      funcion: 'comandero',
      nombre: 'Tablet de la barra',
    });
    const vinculado = losDatos<{ llave: string; aparato: Aparato }>(
      await api.ejecutar(null, 'vincular_con_codigo', { codigo }),
    );
    // Rosa, que sigue fichada: el local pide fichar para usar el TPV desde la prueba de antes.
    const enLaTablet = await entrarEn(vinculado.llave, ROSA);

    const { cajones } = losDatos<{ cajones: { id: string; nombre: string }[] }>(
      await api.consultar(rosa.token, 'los_aparatos'),
    );
    const delaBarra = cajones.find((c) => c.nombre === 'Cajón de la barra')?.id;

    // Un comandero nunca tiene cajón, tampoco al cambiarlo.
    expect(
      elFallo(
        await api.ejecutar(rosa.token, 'cambiar_aparato', {
          terminal_id: vinculado.aparato.terminalId,
          funcion: 'comandero',
          nombre: 'Tablet de la barra',
          cajon_id: delaBarra,
        }),
      ),
    ).toBe('faltan_datos');

    expect(
      losDatos(
        await api.ejecutar(rosa.token, 'cambiar_aparato', {
          terminal_id: vinculado.aparato.terminalId,
          funcion: 'caja',
          nombre: 'Caja 2',
          cajon_id: delaBarra,
        }),
      ),
    ).toEqual({ terminalId: vinculado.aparato.terminalId });

    // La misma llave sigue valiendo, ya como caja y con el cajón compartido…
    expect(
      losDatos<Aparato>(await api.ejecutar(null, 'latir_el_aparato', { llave: vinculado.llave })),
    ).toMatchObject({ nombre: 'Caja 2', funcion: 'caja', cajon: 'Cajón de la barra' });
    // …y quien estaba dentro vuelve a teclear su PIN: el aparato ya es otra cosa.
    expect(elFallo(await api.consultar(enLaTablet.token, 'yo_en_el_tpv'))).toBe('sin_sesion');
  });
});

describe('volver a vincular (28-oct): el mismo aparato, sin duplicarlo', () => {
  it('desde la caja, el móvil de Sara que borró la app vuelve con su nombre y su dueña', async () => {
    const rosa = await entrarEn(llaveDeLaCaja, ROSA);
    const { rows: antes } = await base.bd.query<{ id: string }>(
      `select id::text as id from estook.terminal where nombre = 'Móvil de Sara' and retirado_en is null`,
    );
    const movil = antes[0]?.id ?? '';
    const { codigo } = losDatos<{ codigo: string }>(
      await api.ejecutar(rosa.token, 'sacar_codigo_para_volver_a_vincular', {
        terminal_id: movil,
      }),
    );
    const vuelto = losDatos<{ llave: string; aparato: Aparato }>(
      await api.ejecutar(null, 'vincular_con_codigo', { codigo }),
    );
    expect(vuelto.aparato).toMatchObject({
      terminalId: movil,
      nombre: 'Móvil de Sara',
      esPersonal: true,
      dueno: { id: saraId },
    });
    // La llave de antes, la del móvil sin la app, ya no vale.
    expect(elFallo(await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDelMovil }))).toBe(
      'aparato_retirado',
    );
    llaveDelMovil = vuelto.llave;
    const { rows } = await base.bd.query<{ cuantos: number }>(
      `select count(*)::int as cuantos from estook.terminal
        where nombre = 'Móvil de Sara' and retirado_en is null`,
    );
    expect(rows[0]?.cuantos).toBe(1);
  });

  it('con el correo, «Es uno que ya tenía»: la Caja 1 vuelve, y no sale una Caja 2', async () => {
    const rosa = await api.entrar(ROSA);
    const donde = losDatos<{
      locales: { id: string; deAntes: { id: string; nombre: string; funcion: string }[] }[];
    }>(await api.consultar(rosa, 'donde_puedo_vincular'));
    const caja1 = donde.locales
      .find((l) => l.id === barCentro)
      ?.deAntes.find((a) => a.nombre === 'Caja 1');
    expect(caja1?.funcion).toBe('caja');
    const { rows: cajasAntes } = await base.bd.query<{ cuantas: number }>(
      `select count(*)::int as cuantas from estook.terminal
        where local_id = $1 and funcion = 'caja' and retirado_en is null`,
      [barCentro],
    );

    const vuelta = losDatos<{ llave: string; aparato: Aparato }>(
      await api.ejecutar(rosa, 'vincular_el_primer_aparato', {
        local_id: barCentro,
        funcion: 'caja',
        nombre: 'Caja 1',
        vuelve_terminal_id: caja1?.id,
      }),
    );
    expect(vuelta.aparato).toMatchObject({ terminalId: caja1?.id, nombre: 'Caja 1' });
    expect(elFallo(await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaCaja }))).toBe(
      'aparato_retirado',
    );
    llaveDeLaCaja = vuelta.llave;
    const { rows: cajasDespues } = await base.bd.query<{ cuantas: number }>(
      `select count(*)::int as cuantas from estook.terminal
        where local_id = $1 and funcion = 'caja' and retirado_en is null`,
      [barCentro],
    );
    expect(cajasDespues[0]?.cuantas).toBe(cajasAntes[0]?.cuantas);
    // Y su sesión tampoco se queda.
    expect(elFallo(await api.consultar(rosa, 'quien_soy'))).toBe('sin_sesion');
  });

  it('un aparato que no es de este local no se vuelve a vincular, y Sara no saca el código', async () => {
    const rosa = await api.entrar(ROSA);
    expect(
      elFallo(
        await api.ejecutar(rosa, 'vincular_el_primer_aparato', {
          local_id: barCentro,
          funcion: 'caja',
          nombre: 'Caja 1',
          vuelve_terminal_id: crypto.randomUUID(),
        }),
      ),
    ).toBe('no_existe');
    const sara = await entrarEn(llaveDeLaCaja, SARA);
    expect(
      elFallo(
        await api.ejecutar(sara.token, 'sacar_codigo_para_volver_a_vincular', {
          terminal_id: tablet,
        }),
      ),
    ).toBe('sin_permiso');
  });

  it('en la caja, el «Fichar» de arriba sabe de quién es el PIN', async () => {
    expect(
      losDatos<{ personaId: string }>(
        await api.ejecutar(null, 'quien_ficha_en_la_caja', {
          llave: llaveDeLaCaja,
          pin: base.pinDe(SARA, 'bar-centro'),
        }),
      ).personaId,
    ).toBe(saraId);
  });
});

// ── Sin internet (T5 · 2 · 1) ─────────────────────────────────────────────────

/** Lo que hace el aparato con lo tecleado sin internet: el PIN, cifrado con su pública (0070). */
async function cifrar(publica: string, pin: string): Promise<string> {
  const llave = await crypto.subtle.importKey(
    'spki',
    new Uint8Array(Buffer.from(publica, 'base64url')),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );
  const numero = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('hex');
  const cifrado = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    llave,
    new TextEncoder().encode(JSON.stringify({ pin, n: numero })),
  );
  return Buffer.from(new Uint8Array(cifrado)).toString('base64url');
}

const MINUTO = 60_000;

describe('la caja de centro (T5 · 2 · 2, 0123): la caja dice dónde escucha y los demás lo saben', () => {
  interface ConCentro {
    terminalId: string;
    elCentro: { direcciones: string[]; clave: string } | null;
  }
  const latir = async (llave: string, mas: Record<string, unknown> = {}) =>
    api.ejecutar(null, 'latir_el_aparato', { llave, ...mas });

  it('la caja dice su dirección del wifi; el comandero la recibe con su clave, y dice si llega', async () => {
    // Una dirección de internet no es la de un local.
    expect(elFallo(await latir(llaveDeLaCaja, { centro: ['8.8.8.8:47100'] }))).toBe('faltan_datos');
    losDatos(await latir(llaveDeLaCaja, { centro: ['192.168.1.20:47100'] }));
    await permitirQueSeaElCentro();

    const enLaTablet = losDatos<ConCentro>(await latir(llaveDeLaTablet, { llega_al_centro: true }));
    expect(enLaTablet.elCentro?.direcciones).toEqual(['192.168.1.20:47100']);
    // La clave sale de la huella de la llave de la caja: la caja la calcula sin preguntar.
    expect(enLaTablet.elCentro?.clave).toBe(
      await laClaveConLaCaja(await huellaDeToken(llaveDeLaCaja), enLaTablet.terminalId),
    );
    const { rows } = await base.bd.query<{ llega: Date | null }>(
      `select llega_al_centro_en as llega from estook.terminal where id = $1`,
      [enLaTablet.terminalId],
    );
    expect(rows[0]?.llega).not.toBeNull();

    // Un comandero no puede hacerse pasar por el centro.
    losDatos(await latir(llaveDeLaTablet, { centro: ['192.168.1.99:47100'] }));
    const otraVez = losDatos<ConCentro>(await latir(llaveDeLaTablet));
    expect(otraVez.elCentro?.direcciones).toEqual(['192.168.1.20:47100']);
  });
});

describe('sin internet (T5 · 2 · 1): lo guardado sube una vez, a nombre de quien lo hizo', () => {
  it('la caja y el comandero reciben en su latido la pública con la que cifrar el PIN', async () => {
    const latido = losDatos<{ clavePublica: string | null }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaTablet }),
    );
    expect(latido.clavePublica).toMatch(/^[A-Za-z0-9_-]{300,}$/);
    const otra = losDatos<{ clavePublica: string | null }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaTablet }),
    );
    expect(otra.clavePublica).toBe(latido.clavePublica);
  });

  it('lo que Sara hizo sin internet sube con su turno: la mesa, lo pedido y lo mandado, una vez', async () => {
    const sara = await entrarEn(llaveDeLaTablet, SARA);
    const cuenta = crypto.randomUUID();
    const linea = crypto.randomUUID();
    const plato = losDatos<{ paginas: { platos: { id: string }[] }[] }>(
      await api.consultar(sara.token, 'la_carta_de_la_sala'),
    ).paginas.flatMap((p) => p.platos)[0]?.id;
    // Lo que guardó la tablet, en orden y con su clave, como lo sube al volver.
    const guardado: [string, unknown, string, number][] = [
      ['abrir_mesa', { cuenta_id: cuenta, tipo: 'barra' }, crypto.randomUUID(), 9 * MINUTO],
      [
        'pedir',
        { cuenta_id: cuenta, platos: [{ id: linea, plato_id: plato, cantidad: 2 }] },
        crypto.randomUUID(),
        8 * MINUTO,
      ],
      ['mandar_a_cocina', { cuenta_id: cuenta }, crypto.randomUUID(), 8 * MINUTO],
    ];
    for (const [nombre, entrada, clave, hace] of guardado) {
      losDatos(await api.ejecutar(sara.token, nombre, entrada, clave, { hechoHaceMs: hace }));
    }
    // Se perdió la respuesta y la tablet lo vuelve a subir entero: nada se hace dos veces.
    for (const [nombre, entrada, clave, hace] of guardado) {
      losDatos(await api.ejecutar(sara.token, nombre, entrada, clave, { hechoHaceMs: hace + 1 }));
    }
    const mesa = losDatos<{ platos: { cantidad: number; estado: string }[] }>(
      await api.consultar(sara.token, 'la_mesa', { cuenta_id: cuenta }),
    );
    expect(mesa.platos).toHaveLength(1);
    expect(mesa.platos[0]?.cantidad).toBe(2);
    expect(mesa.platos[0]?.estado).not.toBe('sin_mandar');

    // Y lo que no se puede hacer sin internet no se acepta diciendo «hecho hace».
    expect(
      elFallo(
        await api.ejecutar(
          sara.token,
          'sacar_codigo_para_vincular',
          { funcion: 'comandero' },
          undefined,
          {
            hechoHaceMs: MINUTO,
          },
        ),
      ),
    ).toBe('faltan_datos');

    // Bloqueada sin internet: el turno se cierra al subir, detrás de lo suyo.
    losDatos(
      await api.ejecutar(sara.token, 'bloquear', {}, undefined, { hechoHaceMs: 5 * MINUTO }),
    );
    expect(elFallo(await api.consultar(sara.token, 'yo_en_el_tpv'))).toBe('sin_sesion');
  });

  it('quien entró sin internet sube con su PIN cifrado, desde la hora en que entró, y sin echar a nadie', async () => {
    const { clavePublica } = losDatos<{ clavePublica: string }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaTablet }),
    );
    // Sara está dentro ahora, con internet; Rosa entró sin él hace veinte minutos.
    const sara = await entrarEn(llaveDeLaTablet, SARA);
    const cifrado = await cifrar(clavePublica, base.pinDe(ROSA, 'bar-centro'));
    const rosa = losDatos<Dentro>(
      await api.ejecutar(
        null,
        'entrar_con_pin',
        { llave: llaveDeLaTablet, pin_cifrado: cifrado },
        crypto.randomUUID(),
        { hechoHaceMs: 20 * MINUTO },
      ),
    );
    expect(rosa.persona.nombre).toMatch(/^Rosa/);
    const turnoDeRosa = tokenDelAparato(rosa.turno, llaveDeLaTablet);
    expect(
      losDatos<{ persona: { id: string } }>(await api.consultar(turnoDeRosa, 'yo_en_el_tpv')),
    ).toBeTruthy();
    // Sara sigue dentro: subir lo de Rosa no la echa.
    expect(losDatos(await api.consultar(sara.token, 'yo_en_el_tpv'))).toBeTruthy();
    const { rows } = await base.bd.query<{ desde: Date }>(
      'select desde from estook.turno_del_operador where huella = $1',
      [await huellaDeToken(rosa.turno)],
    );
    const desde = new Date(rows[0]?.desde ?? 0).getTime();
    expect((reloj.getTime() - desde) / MINUTO).toBeCloseTo(20, 0);

    // El mismo cifrado otra vez no abre otro turno.
    expect(
      elFallo(
        await api.ejecutar(
          null,
          'entrar_con_pin',
          { llave: llaveDeLaTablet, pin_cifrado: cifrado },
          crypto.randomUUID(),
          { hechoHaceMs: 21 * MINUTO },
        ),
      ),
    ).toBe('ya_hecho');
  });

  it('lo tecleado sin internet no vale sin decir cuándo, ni pasado un servicio, ni con otro PIN', async () => {
    const { clavePublica } = losDatos<{ clavePublica: string }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaTablet }),
    );
    const pinDeRosa = base.pinDe(ROSA, 'bar-centro');
    const entrar = async (entrada: Record<string, unknown>, hechoHaceMs?: number) =>
      elFallo(
        await api.ejecutar(
          null,
          'entrar_con_pin',
          { llave: llaveDeLaTablet, ...entrada },
          crypto.randomUUID(),
          hechoHaceMs === undefined ? undefined : { hechoHaceMs },
        ),
      );
    expect(await entrar({ pin_cifrado: await cifrar(clavePublica, pinDeRosa) })).toBe(
      'hecho_hace_demasiado',
    );
    expect(
      await entrar({ pin_cifrado: await cifrar(clavePublica, pinDeRosa) }, 17 * 60 * MINUTO),
    ).toBe('hecho_hace_demasiado');
    expect(await entrar({ pin_cifrado: await cifrar(clavePublica, '000000') }, MINUTO)).toBe(
      'pin_desconocido',
    );
    // Un PIN tal cual se teclea ahora: no llega diciendo «hecho hace».
    expect(await entrar({ pin: pinDeRosa }, MINUTO)).toBe('faltan_datos');
    // Y uno de otro aparato no se puede leer con la llave de este.
    const { clavePublica: deLaCaja } = losDatos<{ clavePublica: string }>(
      await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaCaja }),
    );
    expect(await entrar({ pin_cifrado: await cifrar(deLaCaja, pinDeRosa) }, MINUTO)).toBe(
      'pin_desconocido',
    );
  });
});

describe('los PIN y Aparatos (T5 · 2 · 2 · 2, 0124): la caja comprueba el PIN de cualquiera', () => {
  interface LosPin {
    pausasEnUso: boolean;
    personas: (PersonaDelCentro & Record<string, unknown>)[];
  }
  const latir = async (llave: string, mas: Record<string, unknown> = {}) =>
    api.ejecutar(null, 'latir_el_aparato', { llave, ...mas });
  const losPin = async (llave: string) => api.ejecutar(null, 'los_pin_del_centro', { llave });

  it('solo la caja que hace de centro recibe los PIN del local, y la huella de Rosa se comprueba con su PIN', async () => {
    losDatos(await latir(llaveDeLaCaja, { centro: ['192.168.1.20:47100'] }));
    expect(elFallo(await losPin(llaveDeLaTablet))).toBe('sin_permiso');

    const lista = losDatos<LosPin>(await losPin(llaveDeLaCaja));
    const rosaId = await base.personaPorCorreo(ROSA);
    const rosa = await deQuienEsElPin(base.pinDe(ROSA, 'bar-centro'), lista.personas);
    expect(rosa?.id).toBe(rosaId);
    expect(await deQuienEsElPin('000000', lista.personas)).toBeNull();
    // Lo que puede hacer cada uno va con él; lo que no, no viaja.
    const sara = lista.personas.find((p) => p.id === saraId);
    expect(sara?.permisos['accion.tomar_nota']).toBe('ver_y_editar');
    expect(Object.values(sara?.permisos ?? {})).not.toContain('sin_acceso');
    expect(['fuera', 'dentro', 'en_pausa']).toContain(sara?.fichaje);
    // Nunca un PIN: solo su huella.
    expect(JSON.stringify(lista)).not.toContain(`"${base.pinDe(ROSA, 'bar-centro')}"`);

    // Una caja que no ha dicho dónde escucha (en un navegador) no los recibe.
    const cajaId = await base.bd.query<{ id: string }>(
      `select id from estook.terminal where huella = $1`,
      [await huellaDeToken(llaveDeLaCaja)],
    );
    await base.bd.query(`update estook.terminal set centro_en = null where id = $1`, [
      cajaId.rows[0]?.id,
    ]);
    expect(elFallo(await losPin(llaveDeLaCaja))).toBe('sin_permiso');
    losDatos(await latir(llaveDeLaCaja, { centro: ['192.168.1.20:47100'] }));
  });

  it('Aparatos dice qué es cada uno, cómo llega a la caja y si la caja va por cable', async () => {
    losDatos(await latir(llaveDeLaCaja, { centro: ['192.168.1.20:47100'], centro_por: 'cable' }));
    expect(elFallo(await latir(llaveDeLaTablet, { camino_al_centro: 'por_arte_de_magia' }))).toBe(
      'faltan_datos',
    );
    losDatos(await latir(llaveDeLaTablet, { sistema: 'android', camino_al_centro: 'con_datos' }));

    const rosa = await entrarEn(llaveDeLaCaja, ROSA);
    const aparatos = async () =>
      losDatos<{ aparatos: (UnAparato & { funcion: string })[] }>(
        await api.consultar(rosa.token, 'los_aparatos'),
      ).aparatos;
    const antes = await aparatos();
    expect(antes.find((a) => a.id === tablet)).toMatchObject({
      sistema: 'android',
      camino: 'con_datos',
      esElCentro: false,
      centroPor: null,
    });
    expect(antes.find((a) => a.funcion === 'caja' && a.esElCentro)).toMatchObject({
      centroPor: 'cable',
    });

    // Un latido que no sabe cómo llega lo deja sin saber; lo que es, se queda.
    losDatos(await latir(llaveDeLaTablet));
    expect((await aparatos()).find((a) => a.id === tablet)).toMatchObject({
      sistema: 'android',
      camino: null,
    });
  });

  it('se ficha sin internet en la caja: sube con el PIN cifrado, a la hora en que se fichó, una vez', async () => {
    const pinDeMarcos = base.pinDe(MARCOS, 'bar-centro');
    const marcosId = await base.personaPorCorreo(MARCOS);
    const { clavePublica } = losDatos<{ clavePublica: string }>(
      await latir(llaveDeLaCaja, { centro: ['192.168.1.20:47100'] }),
    );
    const comoEsta = async () =>
      losDatos<{ estado: string }>(
        await api.ejecutar(null, 'quien_ficha_en_la_caja', {
          llave: llaveDeLaCaja,
          pin: pinDeMarcos,
        }),
      ).estado;
    if ((await comoEsta()) !== 'fuera') {
      losDatos(
        await api.ejecutar(null, 'fichar_en_la_caja', {
          llave: llaveDeLaCaja,
          pin: pinDeMarcos,
          que: 'salida',
        }),
      );
    }
    const fichar = async (cifrado: string, hechoHaceMs?: number) =>
      api.ejecutar(
        null,
        'fichar_en_la_caja',
        { llave: llaveDeLaCaja, pin_cifrado: cifrado, que: 'entrada' },
        crypto.randomUUID(),
        hechoHaceMs === undefined ? undefined : { hechoHaceMs },
      );

    const cifrado = await cifrar(clavePublica, pinDeMarcos);
    // Un PIN cifrado es de algo hecho sin internet: dice cuánto hace.
    expect(elFallo(await fichar(cifrado))).toBe('faltan_datos');
    expect(losDatos(await fichar(cifrado, 10 * MINUTO))).toEqual({ apuntado: true });
    expect(await comoEsta()).toBe('dentro');
    const { rows } = await base.bd.query<{ entro_en: Date }>(
      `select entro_en from estook.fichaje where persona_id = $1 and salio_en is null`,
      [marcosId],
    );
    expect(rows).toHaveLength(1);
    expect((reloj.getTime() - new Date(rows[0]?.entro_en ?? 0).getTime()) / MINUTO).toBeCloseTo(
      10,
      0,
    );
    // Y la caja, la próxima vez que recoja los PIN, ya lo sabe.
    const marcos = losDatos<LosPin>(await losPin(llaveDeLaCaja)).personas.find(
      (p) => p.id === marcosId,
    );
    expect(marcos?.fichaje).toBe('dentro');

    // La respuesta se perdió y se manda otra vez: no ficha dos veces.
    expect(losDatos(await fichar(cifrado, 11 * MINUTO))).toEqual({ apuntado: true });
    // Otra entrada estando dentro no se apunta: le llega a quien lleva el equipo.
    expect(losDatos(await fichar(await cifrar(clavePublica, pinDeMarcos), 5 * MINUTO))).toEqual({
      apuntado: false,
      porque: 'ya_estaba',
    });
    const otraVez = await base.bd.query<{ n: number }>(
      `select count(*)::int as n from estook.fichaje where persona_id = $1 and salio_en is null`,
      [marcosId],
    );
    expect(otraVez.rows[0]?.n).toBe(1);
    // Un PIN tal cual no llega diciendo «hecho hace».
    expect(
      elFallo(
        await api.ejecutar(
          null,
          'fichar_en_la_caja',
          { llave: llaveDeLaCaja, pin: pinDeMarcos, que: 'salida' },
          crypto.randomUUID(),
          { hechoHaceMs: MINUTO },
        ),
      ),
    ).toBe('faltan_datos');
  });
});

describe('desvincular', () => {
  it('la tablet de la terraza deja de valer en su petición siguiente', async () => {
    const enLaTablet = await entrarEn(llaveDeLaTablet, ROSA);
    const rosa = await entrarEn(llaveDeLaCaja, ROSA);
    expect(
      losDatos(await api.ejecutar(rosa.token, 'desvincular_aparato', { terminal_id: tablet })),
    ).toEqual({ terminalId: tablet, eraEste: false });
    expect(elFallo(await api.consultar(enLaTablet.token, 'yo_en_el_tpv'))).toBe('sin_sesion');
    expect(elFallo(await api.ejecutar(null, 'latir_el_aparato', { llave: llaveDeLaTablet }))).toBe(
      'aparato_retirado',
    );
  });
});
