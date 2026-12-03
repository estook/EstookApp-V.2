import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  firmarComoTapaya,
  TapayaNoLoAcepta,
  TapayaSinPreparar,
  type DatosDelAlta,
  type ElAltaEnTapaya,
  type InvitacionDeTapaya,
  type LoQueFaltaDelAlta,
  type LoQueNoAcepta,
  type PapelParaSubir,
  type RespuestaATapaya,
  type Tapaya,
} from '../../servidor/infraestructura/tapaya.ts';
import {
  conPrefijo,
  type MiCobroConTarjeta,
} from '../../servidor/aplicacion/comandos/cobro-con-tarjeta.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * Estook Pay · 2 · 1 · El alta del cobro con tarjeta (0161), entera y con un Tapaya de mentira:
 * de Ajustes al aviso firmado que la activa.
 *
 *   · sin la clave de Tapaya, «todavía no está abierto», y nada se rompe
 *   · con el de pruebas, solo las cuentas que lo prueban: a las demás ni se les enseña
 *   · lo empieza la dirección, no el area manager; lo que falta se dice campo a campo
 *   · lo que Tapaya no acepta (su 422) se dice, y en Estook no queda nada
 *   · empezado, «revisando», con el local como nuestro identificador y la IP del dueño
 *   · su aviso, firmado, se apunta una vez y **se confirma en su API**; sin firma, nada
 *   · activado, a la campana de quien lleva la facturación
 *   · «Mirar cómo va» lee su API si el aviso no llega
 *   · los papeles, uno a uno, con el número del documento de la persona, y nada se guarda
 *   · lo que pide Tapaya se contesta (con un papel o un texto) y se le manda a revisar
 *   · lo de una persona: su enlace, solo suyo y sin guardarlo, y el correo otra vez
 */

const SECRETO = 'twhsec_el-secreto-de-pruebas';

function tapayaDeMentira() {
  const altas: { datos: DatosDelAlta; ip: string | null }[] = [];
  let estado: ElAltaEnTapaya = { estado: 'revisando', motivo: null, loQueFalta: [] };
  let noAcepta: readonly LoQueNoAcepta[] | null = null;
  let sinPreparar = false;
  let preguntas = 0;
  const papeles: { comercio: string; papel: PapelParaSubir }[] = [];
  const respuestas: { comercio: string; item: string; respuesta: RespuestaATapaya }[] = [];
  const invitaciones: { comercio: string; persona: string; correo: boolean }[] = [];
  let invitacion: InvitacionDeTapaya = {
    como: 'hecho',
    enlace: 'https://platform.tapaya.com/stakeholder/el-enlace-de-pruebas',
    caduca: '2026-12-10T19:02:22Z',
  };
  const tapaya: Tapaya = {
    entorno: 'pruebas',
    pruebanEn: ['grupo-costa'],
    darDeAlta(datos, ip) {
      if (noAcepta !== null) return Promise.reject(new TapayaNoLoAcepta(noAcepta));
      if (sinPreparar) {
        return Promise.reject(
          new TapayaSinPreparar(400, 'API-0001', 'Set a default commission profile'),
        );
      }
      altas.push({ datos, ip });
      return Promise.resolve({ comercio: `comercio-${String(altas.length)}` });
    },
    elAlta() {
      preguntas += 1;
      return Promise.resolve(estado);
    },
    subirUnPapel(comercio, papel) {
      papeles.push({ comercio, papel });
      return Promise.resolve();
    },
    contestar(comercio, item, respuesta) {
      respuestas.push({ comercio, item, respuesta });
      return Promise.resolve();
    },
    invitar(comercio, persona, correo) {
      invitaciones.push({ comercio, persona, correo });
      return Promise.resolve(invitacion);
    },
  };
  return {
    tapaya,
    altas,
    papeles,
    respuestas,
    invitaciones,
    invitara: (nueva: InvitacionDeTapaya) => {
      invitacion = nueva;
    },
    preguntas: () => preguntas,
    decir: (nuevo: ElAltaEnTapaya) => {
      estado = nuevo;
    },
    noAceptar: (errores: readonly LoQueNoAcepta[] | null) => {
      noAcepta = errores;
    },
    sinPreparar: (si: boolean) => {
      sinPreparar = si;
    },
  };
}

const autonomo = {
  forma: 'autonomo',
  nombre_fiscal: 'Elena Prueba Costa',
  nif: '12345678Z',
  correo: 'elena@ejemplo.estook.com',
  telefono: '+34 600 000 000',
  direccion: { linea1: 'Paseo Marítimo 1', ciudad: 'Málaga', codigo_postal: '29016' },
  personas: [
    {
      correo: 'elena@ejemplo.estook.com',
      nombre: 'Elena',
      apellidos: 'Prueba Costa',
      nacimiento: '1985-03-02',
      nacionalidad: 'es',
      nacio_en: 'es',
      documento: { tipo: 'dni', numero: '12345678Z', caduca: '2031-01-01' },
      domicilio: { linea1: 'Calle Larios 2', ciudad: 'Málaga', codigo_postal: '29005' },
      socio: true,
      administrador: true,
      firma: true,
      contacto: true,
      porcentaje: 100,
      cargo: 'Titular',
    },
  ],
  cuenta: {
    iban: 'ES91 2100 0418 4502 0005 1332',
    titular: 'Elena Prueba Costa',
    bic: 'caixesbbxxx',
    banco: 'CaixaBank',
  },
  cifras: { empleados: 3, facturacion: 18_000_000, constituida: '2021-02-01', balance: 1_200_000 },
  ticket_medio: 1850,
  al_mes: 3_000_000,
  aparatos: 2,
  acepta_las_condiciones: true,
};

let base: BaseDePrueba;
let api: ApiDePrueba;
let mentira: ReturnType<typeof tapayaDeMentira>;
let elena: string;
let ignacio: string;
let localId: string;

const mio = async (token: string) =>
  losDatos<MiCobroConTarjeta>(await api.consultar(token, 'mi_cobro_con_tarjeta'));

async function avisar(cuerpo: unknown, firma?: string | null) {
  const texto = JSON.stringify(cuerpo);
  const puesta =
    firma === undefined
      ? await firmarComoTapaya(texto, SECRETO, Math.floor(Date.now() / 1000))
      : firma;
  return api.despachador.avisoDeTapaya(
    { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
    texto,
    puesta,
  );
}

beforeAll(async () => {
  process.env['TAPAYA_SECRETO_DE_LOS_AVISOS'] = SECRETO;
  base = await levantarBase();
  mentira = tapayaDeMentira();
  api = montarLaApi(base.bd, { cobroConTarjeta: mentira.tapaya });
  const { rows } = await base.bd.query<{ id: string }>(
    `select l.id from estook.local l join estook.organizacion o on o.id = l.organizacion_id
      where o.codigo = 'grupo-costa' order by l.codigo limit 1`,
  );
  localId = rows[0]?.id ?? '';
  elena = await dentro(api, 'elena@ejemplo.estook.com');
  ignacio = await dentro(api, 'ignacio@ejemplo.estook.com');
}, 60_000);

/** Entra y se pone en el local de Grupo Costa, como quien elige el local en la app. */
async function dentro(laApi: ApiDePrueba, correo: string): Promise<string> {
  const token = await laApi.entrar(correo);
  losDatos(await laApi.ejecutar(token, 'cambiar_de_contexto', { local_id: localId }));
  return token;
}

afterAll(async () => {
  delete process.env['TAPAYA_SECRETO_DE_LOS_AVISOS'];
  await base.cerrar();
});

describe('el alta del cobro con tarjeta, con Tapaya (0161)', { timeout: 30_000 }, () => {
  it('sin la clave de Tapaya, todavía no está abierto: se dice, no se rompe', async () => {
    const sinClave = montarLaApi(base.bd, { cobroConTarjeta: null });
    const token = await dentro(sinClave, 'elena@ejemplo.estook.com');
    const dice = losDatos<MiCobroConTarjeta>(
      await sinClave.consultar(token, 'mi_cobro_con_tarjeta'),
    );
    expect(dice).toMatchObject({ abierto: false, sePuedeEmpezar: false, estado: 'sin_empezar' });
    expect(elFallo(await sinClave.ejecutar(token, 'empezar_el_cobro_con_tarjeta', autonomo))).toBe(
      'tarjeta_sin_abrir',
    );
  });

  it('con el Tapaya de pruebas, la cuenta que lo prueba puede, con su nombre puesto', async () => {
    const dice = await mio(elena);
    expect(dice).toMatchObject({
      abierto: true,
      entorno: 'pruebas',
      sePuedeEmpezar: true,
      estado: 'sin_empezar',
      cuentaAcabaEn: null,
    });
    expect(dice.delLocal.nombre.length).toBeGreaterThan(0);
    // Sin ventas de verdad en Estook TPV, una estimación que el dueño corrige.
    expect(dice.ventas).toEqual({ ticketMedio: 2000, alMes: 1_500_000, deSusVentas: false });
  });

  it('una cuenta que no lo prueba no puede empezarlo, y la app no se lo enseña', async () => {
    const otra = montarLaApi(base.bd, {
      cobroConTarjeta: { ...mentira.tapaya, pruebanEn: ['ikatz'] },
    });
    const token = await dentro(otra, 'elena@ejemplo.estook.com');
    const dice = losDatos<MiCobroConTarjeta>(await otra.consultar(token, 'mi_cobro_con_tarjeta'));
    expect(dice).toMatchObject({ abierto: true, sePuedeEmpezar: false, estado: 'sin_empezar' });
    expect(elFallo(await otra.ejecutar(token, 'empezar_el_cobro_con_tarjeta', autonomo))).toBe(
      'plan_proximamente',
    );
    expect(mentira.altas).toHaveLength(0);
  });

  it('no lo empieza el area manager, que no lleva la facturación', async () => {
    expect(elFallo(await api.ejecutar(ignacio, 'empezar_el_cobro_con_tarjeta', autonomo))).toBe(
      'sin_permiso',
    );
  });

  it('sin la casilla de las condiciones, o con lo del autónomo a medias, no sale nada', async () => {
    const sinCasilla = { ...autonomo, acepta_las_condiciones: false };
    expect(elFallo(await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', sinCasilla))).toBe(
      'faltan_datos',
    );
    const [el] = autonomo.personas;
    const aMedias = { ...autonomo, personas: [{ ...el, documento: undefined }] };
    const fallo = await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', aMedias);
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(mentira.altas).toHaveLength(0);
  });

  it('lo que Tapaya exige de una sociedad se pide antes de mandarle nada', async () => {
    // Su 422 del 3-dic: el cargo de cada persona y la parte de cada socio.
    const sociedad = {
      ...autonomo,
      forma: 'sociedad',
      nif: 'B12345674',
      personas: [
        {
          correo: 'ane@ejemplo.estook.com',
          socio: true,
          administrador: true,
          firma: true,
          contacto: true,
        },
      ],
    };
    const fallo = await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', sociedad);
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(fallo).toMatchObject({
      detalle: { campos: ['personas.0.cargo', 'personas.0.porcentaje'] },
    });
    // Sin la fecha de alta (o de constitución) ni el balance no pasa ni de la entrada.
    const sinFecha = { ...autonomo, cifras: { empleados: 3, facturacion: 0 } };
    expect(await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', sinFecha)).toMatchObject({
      detalle: { campos: ['cifras.constituida', 'cifras.balance'] },
    });
    // Con pasaporte, dónde se expidió.
    const [el] = autonomo.personas;
    const conPasaporte = {
      ...autonomo,
      personas: [
        { ...el, documento: { tipo: 'pasaporte', numero: 'PAB123456', caduca: '2031-01-01' } },
      ],
    };
    const sinLugar = await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', conPasaporte);
    expect(sinLugar).toMatchObject({ detalle: { campos: ['personas.0.expedido_en'] } });
    expect(mentira.altas).toHaveLength(0);
  });

  it('lo que Tapaya no acepta se dice campo a campo, y en Estook no queda nada', async () => {
    mentira.noAceptar([
      { paso: 'kyb', campo: 'iban', mensaje: 'IBAN no válido', codigo: 'INVALID_IBAN' },
    ]);
    const fallo = await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', autonomo);
    mentira.noAceptar(null);
    expect(elFallo(fallo)).toBe('tarjeta_no_acepta');
    expect(fallo).toMatchObject({ detalle: { campos: [{ paso: 'kyb', campo: 'iban' }] } });
    expect((await mio(elena)).estado).toBe('sin_empezar');
  });

  it('lo que falla de nuestro lado (la comisión en Tapaya) se dice así, no «no ha contestado»', async () => {
    mentira.sinPreparar(true);
    const fallo = await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', autonomo);
    mentira.sinPreparar(false);
    expect(elFallo(fallo)).toBe('tarjeta_sin_preparar');
    expect((await mio(elena)).estado).toBe('sin_empezar');
  });

  it('empezado: «revisando», con el local como su identificador, y no se empieza dos veces', async () => {
    const hecho = losDatos<{ estado: string }>(
      await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', autonomo),
    );
    expect(hecho.estado).toBe('revisando');
    expect(mentira.altas).toHaveLength(1);
    const alta = mentira.altas[0]?.datos;
    expect(alta?.nif).toBe('12345678Z');
    expect(alta?.telefono).toBe('+34600000000');
    // Sin prefijo, el de España; con 00, el + en su lugar.
    expect(conPrefijo('600 111 222')).toBe('+34600111222');
    expect(conPrefijo('0033 6 12 34 56 78')).toBe('+33612345678');
    expect(alta?.personas[0]?.nacionalidad).toBe('ES');
    expect(alta?.personas[0]?.domicilio?.codigoPostal).toBe('29005');
    // Lo que pide Tapaya además: cargo, país de nacimiento, banco, BIC y las cifras.
    expect(alta?.personas[0]).toMatchObject({ cargo: 'Titular', nacioEn: 'ES' });
    expect(alta?.cuenta).toMatchObject({ bic: 'CAIXESBBXXX', banco: 'CaixaBank' });
    expect(alta?.cifras).toEqual({
      empleados: 3,
      facturacion: 18_000_000,
      constituida: '2021-02-01',
      balance: 1_200_000,
    });
    const dice = await mio(elena);
    expect(dice.estado).toBe('revisando');
    expect(dice.empezadoEn).not.toBeNull();
    // De la cuenta solo quedan sus cuatro últimas cifras; el IBAN entero, ni el DNI, en ningún sitio.
    expect(dice.cuentaAcabaEn).toBe('1332');
    const { rows } = await base.bd.query<{ fila: string }>(
      `select row_to_json(c)::text as fila from estook.cobro_con_tarjeta c where local_id = $1`,
      [localId],
    );
    expect(rows[0]?.fila).not.toContain('0418');
    expect(rows[0]?.fila).not.toContain('12345678Z');
    expect(elFallo(await api.ejecutar(elena, 'empezar_el_cobro_con_tarjeta', autonomo))).toBe(
      'ya_hecho',
    );
  });

  it('un papel de una persona necesita el número de su documento; uno roto no sale', async () => {
    const jpg =
      'data:image/jpeg;base64,' +
      Buffer.from(
        new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array<number>(120).fill(7)]),
      ).toString('base64');
    const sinNumero = await api.ejecutar(elena, 'subir_un_papel_del_cobro_con_tarjeta', {
      papel: 'domicilio',
      ficheros: [{ mime: 'image/jpeg', base64: jpg }],
    });
    expect(elFallo(sinNumero)).toBe('faltan_datos');
    const mentiroso = await api.ejecutar(elena, 'subir_un_papel_del_cobro_con_tarjeta', {
      papel: 'cuenta',
      ficheros: [{ mime: 'application/pdf', base64: jpg }],
    });
    expect(elFallo(mentiroso)).toBe('faltan_datos');
    expect(mentira.papeles).toHaveLength(0);

    const hecho = await api.ejecutar(elena, 'subir_un_papel_del_cobro_con_tarjeta', {
      papel: 'identidad',
      ficheros: [
        { mime: 'image/jpeg', base64: jpg },
        { mime: 'image/jpeg', base64: jpg },
      ],
      documento_de_la_persona: '12345678z',
    });
    expect(losDatos<{ estado: string }>(hecho).estado).toBe('revisando');
    expect(mentira.papeles).toHaveLength(1);
    expect(mentira.papeles[0]).toMatchObject({
      comercio: 'comercio-1',
      papel: { papel: 'identidad', documentoDeLaPersona: '12345678Z' },
    });
    expect(mentira.papeles[0]?.papel.trasera?.formato).toBe('image/jpeg');
    expect((await mio(elena)).papelesEn).not.toBeNull();

    // La cuenta y el negocio no son de una persona: sin número.
    losDatos(
      await api.ejecutar(elena, 'subir_un_papel_del_cobro_con_tarjeta', {
        papel: 'cuenta',
        ficheros: [{ mime: 'image/jpeg', base64: jpg }],
      }),
    );
    expect(mentira.papeles[1]?.papel).not.toHaveProperty('documentoDeLaPersona');
  });

  it('lo que pide Tapaya se contesta con un texto, desde la dirección', async () => {
    const item = crypto.randomUUID();
    expect(
      elFallo(
        await api.ejecutar(ignacio, 'contestar_el_cobro_con_tarjeta', { item, texto: 'Hola' }),
      ),
    ).toBe('sin_permiso');
    losDatos(
      await api.ejecutar(elena, 'contestar_el_cobro_con_tarjeta', {
        item,
        texto: 'Abrimos de martes a domingo',
      }),
    );
    expect(mentira.respuestas).toEqual([
      { comercio: 'comercio-1', item, respuesta: { texto: 'Abrimos de martes a domingo' } },
    ]);
  });

  it('lo de una persona: su enlace se pide cada vez, solo de quien lo tiene pendiente', async () => {
    const persona = crypto.randomUUID();
    const deLaPersona = { enQueVa: 'sin_empezar', motivo: null, caduca: '2026-12-10T19:02:22Z' };
    mentira.decir({
      estado: 'revisando',
      motivo: null,
      loQueFalta: [
        {
          item: null,
          codigo: 'stakeholderKyb',
          persona,
          nombre: 'socia@ejemplo.estook.com',
          papeles: [],
          texto: null,
          comoSeContesta: null,
          pedido: false,
          deLaPersona: { enQueVa: 'sin_empezar', motivo: null, caduca: '2026-12-10T19:02:22Z' },
        },
      ],
    });
    losDatos(await api.ejecutar(elena, 'mirar_el_cobro_con_tarjeta', {}));
    expect((await mio(elena)).loQueFalta[0]).toMatchObject({ persona, deLaPersona });

    // Quien no lleva la facturación, no; y de alguien que no tiene nada pendiente, tampoco.
    expect(
      elFallo(await api.ejecutar(ignacio, 'abrir_los_datos_de_una_persona', { persona })),
    ).toBe('sin_permiso');
    expect(
      elFallo(
        await api.ejecutar(elena, 'abrir_los_datos_de_una_persona', {
          persona: crypto.randomUUID(),
        }),
      ),
    ).toBe('no_existe');
    expect(mentira.invitaciones).toHaveLength(0);

    const abierto = losDatos<{ enlace: string | null; caduca: string | null }>(
      await api.ejecutar(elena, 'abrir_los_datos_de_una_persona', { persona }),
    );
    expect(abierto.enlace).toBe('https://platform.tapaya.com/stakeholder/el-enlace-de-pruebas');
    // Sin correo: solo el enlace, que no se guarda para repetirlo.
    expect(mentira.invitaciones).toEqual([{ comercio: 'comercio-1', persona, correo: false }]);
    const { rows } = await base.bd.query<{ n: string }>(
      `select count(*)::text as n from estook.clave_de_idempotencia
        where respuesta::text like '%el-enlace-de-pruebas%'`,
    );
    expect(rows[0]?.n).toBe('0');

    expect(
      losDatos<{ como: string }>(
        await api.ejecutar(elena, 'mandar_otra_vez_el_correo_de_una_persona', { persona }),
      ).como,
    ).toBe('mandado');
    expect(mentira.invitaciones[1]).toEqual({ comercio: 'comercio-1', persona, correo: true });

    mentira.invitara({ como: 'espera' });
    expect(
      losDatos<{ como: string }>(
        await api.ejecutar(elena, 'mandar_otra_vez_el_correo_de_una_persona', { persona }),
      ).como,
    ).toBe('espera');

    // Si ya no le falta nada, se pone al día cómo va, y la lista se queda sin ella.
    mentira.invitara({ como: 'ya_esta' });
    mentira.decir({ estado: 'revisando', motivo: null, loQueFalta: [] });
    const yaEsta = losDatos<{ enlace: string | null }>(
      await api.ejecutar(elena, 'abrir_los_datos_de_una_persona', { persona }),
    );
    expect(yaEsta.enlace).toBeNull();
    expect((await mio(elena)).loQueFalta).toEqual([]);
  });

  it('un aviso sin la firma de Tapaya no hace nada', async () => {
    const hecho = await avisar(
      { id: 'evt-falso', type: 'merchant.onboarding.approved', merchantId: 'comercio-1' },
      't=1,v1=' + '0'.repeat(64),
    );
    expect(hecho.firmaValida).toBe(false);
    expect((await mio(elena)).estado).toBe('revisando');
  });

  it('su aviso, firmado, se confirma en su API: activado, y a la campana de la dirección', async () => {
    mentira.decir({ estado: 'activado', motivo: null, loQueFalta: [] });
    const antes = mentira.preguntas();
    const aviso = { id: 'evt-1', type: 'merchant.onboarding.approved', merchantId: 'comercio-1' };
    expect(await avisar(aviso)).toEqual({ firmaValida: true, nuevo: true, cambiado: true });
    expect(mentira.preguntas()).toBe(antes + 1);
    const dice = await mio(elena);
    expect(dice.estado).toBe('activado');
    expect(dice.activadoEn).not.toBeNull();
    const { rows } = await base.bd.query<{ titulo: string }>(
      `select a.titulo from estook.aviso a join estook.persona p on p.id = a.persona_id
        where a.tipo = 'tarjeta.alta' and p.correo = 'elena@ejemplo.estook.com'`,
    );
    expect(rows.map((r) => r.titulo)).toEqual(['Ya cobras con tarjeta']);
    // El mismo aviso otra vez (Tapaya reintenta con el mismo id): no hace nada.
    expect(await avisar(aviso)).toEqual({ firmaValida: true, nuevo: false, cambiado: false });
    expect(mentira.preguntas()).toBe(antes + 1);
  });

  it('un aviso de un comercio que no es nuestro se apunta y no toca nada', async () => {
    const aviso = { id: 'evt-2', type: 'merchant.onboarding.rejected', merchantId: 'de-otro' };
    expect(await avisar(aviso)).toEqual({ firmaValida: true, nuevo: true, cambiado: false });
    expect((await mio(elena)).estado).toBe('activado');
  });

  it('activado, ya no se suben papeles', async () => {
    const jpg = Buffer.from(
      new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array<number>(120).fill(7)]),
    ).toString('base64');
    const fallo = await api.ejecutar(elena, 'subir_un_papel_del_cobro_con_tarjeta', {
      papel: 'cuenta',
      ficheros: [{ mime: 'image/jpeg', base64: jpg }],
    });
    expect(elFallo(fallo)).toBe('ya_hecho');
  });

  it('«Mirar cómo va» lee su API si el aviso no llega: lo que falta, con su motivo', async () => {
    const falta: LoQueFaltaDelAlta = {
      item: null,
      codigo: 'document',
      persona: null,
      nombre: null,
      papeles: [3],
      texto: null,
      comoSeContesta: null,
      pedido: true,
    };
    mentira.decir({
      estado: 'falta_algo',
      motivo: 'Falta un justificante de domicilio.',
      loQueFalta: [falta],
    });
    const hecho = losDatos<{ estado: string }>(
      await api.ejecutar(elena, 'mirar_el_cobro_con_tarjeta', {}),
    );
    expect(hecho.estado).toBe('falta_algo');
    const dice = await mio(elena);
    expect(dice).toMatchObject({
      estado: 'falta_algo',
      motivo: 'Falta un justificante de domicilio.',
      loQueFalta: [falta],
      activadoEn: null,
    });
  });
});
