import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import {
  pagosDeMentira,
  SIN_IVA_DE_MENTIRA,
} from '../../servidor/infraestructura/pagos-de-mentira.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **La ficha de la empresa, desde que se paga** (M36, 0281), con el Stripe de mentira, que avisa por la misma
 * puerta que el de verdad:
 *
 *   · lo que se escribe al pagar se guarda, y la facturación y el cobro con tarjeta salen ya rellenos
 *   · en Canarias, Ceuta y Melilla la cuota va sin IVA; con un local fuera, o sin saberlo, con él
 *   · mudarse lo cambia desde la próxima factura, también con un cambio de plan pedido
 *   · lo cambiado en «Tarjeta y facturas» vuelve a la ficha, y lo cambiado en la facturación llega a Stripe
 *   · un plan con Estook TPV no se cobra a quien es seguro que no podrá hacer tickets
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const correo = correoEnMemoria();
const ahora = new Date(Date.now());
const pagos = pagosDeMentira('http://localhost/api', () => ahora.getTime());
let direccion = 0;

const DE_MADRID = {
  nif: 'b-12345674',
  nombre: 'Ikatz Restauración SL',
  calle: 'Calle Mayor',
  numero: '12',
  codigo_postal: '28013',
  municipio: 'Madrid',
};
const DE_LAS_PALMAS = {
  ...DE_MADRID,
  codigo_postal: '35001',
  municipio: 'Las Palmas de Gran Canaria',
};

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

interface Cuenta {
  token: string;
  readonly org: string;
  readonly local: string;
}

async function cuentaNueva(): Promise<Cuenta> {
  direccion += 1;
  const para = `ficha${String(direccion)}@correo-de-prueba.com`;
  losDatos(
    await api.ejecutarDesde(`10.11.0.${String(direccion)}`, null, 'pedir_codigo_de_registro', {
      nombre: 'Lucía',
      negocio: `Bar Ficha ${String(direccion)}`,
      correo: para,
      contrasena: 'Una frase que me sé, 1',
      aceptaCondiciones: true,
    }),
  );
  const ultimo = [...correo.mandados].reverse().find((c) => c.para === para);
  const codigo = ultimo?.asunto.match(/^(\d{6}) es tu código/)?.[1] ?? '';
  const { token } = losDatos<{ token: string }>(
    await api.ejecutar(null, 'confirmar_registro', { correo: para, codigo }),
  );
  const [fila] = await comoDuena<{ org: string; local: string }>(
    `select l.organizacion_id::text as org, l.id::text as local
       from estook.local l join estook.membresia m on m.organizacion_id = l.organizacion_id
       join estook.persona p on p.id = m.persona_id where p.correo = $1`,
    [para],
  );
  if (fila === undefined) throw new Error('No hay cuenta');
  return { token, ...fila };
}

async function pagar(c: Cuenta, factura: Record<string, string>, plan = 'pro'): Promise<string> {
  const { url } = losDatos<{ url: string }>(
    await api.ejecutar(c.token, 'empezar_a_pagar', { plan, intervalo: 'mes', locales: 1, factura }),
  );
  const sesion = new URL(url).searchParams.get('sesion') ?? '';
  await pagos.pagar(sesion);
  losDatos(await api.ejecutar(c.token, 'volver_del_pago', { sesion }));
  return sesion;
}
const laFicha = async (c: Cuenta) =>
  (
    await comoDuena<Record<string, string>>(
      `select nif, nombre, calle, numero, codigo_postal, municipio, provincia
         from estook.datos_fiscales where organizacion_id = $1`,
      [c.org],
    )
  )[0] ?? null;
const suCliente = async (c: Cuenta) =>
  (
    await comoDuena<{ cliente: string }>(
      'select stripe_cliente as cliente from estook.suscripcion where organizacion_id = $1',
      [c.org],
    )
  )[0]?.cliente ?? '';
const elLocalEn = (c: Cuenta, codigo: string | null) =>
  comoDuena('update estook.local set codigo_postal = $2 where id = $1', [c.local, codigo]);

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    correo,
    pagos,
    ahora: () => ahora,
    facturacion: verifactiDeMentira(),
  });
  pagos.enganchar((cuerpo, firma) =>
    api.despachador.avisoDeStripe(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      cuerpo,
      firma,
    ),
  );
}, 120_000);

afterAll(async () => {
  await pagos.queLleguenLosAvisos();
  await base.cerrar();
});

describe('se escribe una vez', () => {
  it('lo del pago queda en la ficha, y la facturación y el cobro con tarjeta lo traen puesto', async () => {
    const c = await cuentaNueva();
    const sesion = await pagar(c, DE_MADRID);
    expect(await laFicha(c)).toEqual({
      ...DE_MADRID,
      nif: 'B12345674',
      provincia: 'Madrid',
    });
    // La página de Stripe no vuelve a pedir ni pisa lo que ya se escribió.
    expect(pagos.elPago(sesion)).toMatchObject({ conSuFactura: true });
    expect(pagos.laFacturaDe(await suCliente(c))).toMatchObject({
      nif: 'B12345674',
      linea: 'Calle Mayor 12',
      codigoPostal: '28013',
      municipio: 'Madrid',
    });
    const mia = losDatos<{ empresa: null; datosFiscales: { nif: string; calle: string } }>(
      await api.consultar(c.token, 'mi_facturacion'),
    );
    expect(mia).toMatchObject({
      empresa: null,
      datosFiscales: { nif: 'B12345674', calle: 'Calle Mayor', codigoPostal: '28013' },
    });
  });

  it('un código postal que no es de España no se guarda', async () => {
    const c = await cuentaNueva();
    const no = await api.ejecutar(c.token, 'empezar_a_pagar', {
      plan: 'pro',
      intervalo: 'mes',
      locales: 1,
      factura: { ...DE_MADRID, codigo_postal: '99001' },
    });
    expect(elFallo(no)).toBe('faltan_datos');
    expect(await laFicha(c)).toBeNull();
  });

  it('la app de antes, con la dirección de corrido, sigue pagando', async () => {
    const c = await cuentaNueva();
    await pagar(c, {
      nif: 'B12345674',
      nombre: 'Bar Sol, S. L.',
      direccion: 'Calle Mayor, 1, Madrid',
    });
    expect(pagos.elIvaDe(c.org)).not.toBe(SIN_IVA_DE_MENTIRA);
  });
});

describe('el IVA de la cuota', () => {
  const enLlano = async (c: Cuenta) =>
    losDatos<{ llevaIva: boolean }>(await api.consultar(c.token, 'mi_suscripcion')).llevaIva;

  it('en Madrid lo lleva; en Canarias, en Ceuta y en Melilla, no', async () => {
    for (const [codigo, lleva] of [
      ['28013', true],
      ['48001', true],
      ['35001', false],
      ['38001', false],
      ['51001', false],
      ['52001', false],
    ] as const) {
      const c = await cuentaNueva();
      // Gestión, que se puede pagar en los seis.
      const r = await api.ejecutar(c.token, 'empezar_a_pagar', {
        plan: 'gestion',
        intervalo: 'mes',
        locales: 1,
        factura: { ...DE_MADRID, codigo_postal: codigo },
      });
      const { url } = losDatos<{ url: string }>(r);
      await pagos.pagar(new URL(url).searchParams.get('sesion') ?? '');
      expect(pagos.elIvaDe(c.org) !== SIN_IVA_DE_MENTIRA, codigo).toBe(lleva);
      expect(await enLlano(c), codigo).toBe(lleva);
    }
  });

  it('con la sede en Canarias y un restaurante en la Península, lo lleva', async () => {
    const c = await cuentaNueva();
    await elLocalEn(c, '28013');
    await pagar(c, DE_LAS_PALMAS);
    // Y lo sigue llevando cuando lo mira Estook solo, al avisar Stripe.
    await pagos.cobrar(c.org);
    await pagos.queLleguenLosAvisos();
    expect(pagos.elIvaDe(c.org)).not.toBe(SIN_IVA_DE_MENTIRA);
  });

  it('mudarse en «Tarjeta y facturas» cambia la ficha y el IVA de la próxima, y volver lo devuelve', async () => {
    const c = await cuentaNueva();
    await pagar(c, DE_MADRID);
    const cliente = await suCliente(c);
    const suya = pagos.laFacturaDe(cliente);
    if (suya === null) throw new Error('No tiene factura');
    await pagos.cambiarEnElPortal(cliente, {
      ...suya,
      linea: 'Calle Triana 8',
      codigoPostal: '35002',
      municipio: 'Las Palmas',
    });
    expect(await laFicha(c)).toMatchObject({
      calle: 'Calle Triana',
      numero: '8',
      codigo_postal: '35002',
      provincia: 'Las Palmas',
    });
    expect(pagos.elIvaDe(c.org)).toBe(SIN_IVA_DE_MENTIRA);
    await pagos.cambiarEnElPortal(cliente, suya);
    expect(pagos.elIvaDe(c.org)).not.toBe(SIN_IVA_DE_MENTIRA);
  });

  it('con un cambio pedido para el día de la renovación, se muda y el cambio sigue pedido', async () => {
    const c = await cuentaNueva();
    await pagar(c, DE_MADRID);
    losDatos(
      await api.ejecutar(c.token, 'cambiar_de_plan', {
        plan: 'gestion',
        intervalo: 'mes',
      }),
    );
    const cliente = await suCliente(c);
    const suya = pagos.laFacturaDe(cliente);
    if (suya === null) throw new Error('No tiene factura');
    await pagos.cambiarEnElPortal(cliente, { ...suya, codigoPostal: '35002' });
    expect(pagos.elIvaDe(c.org)).toBe(SIN_IVA_DE_MENTIRA);
    expect(
      losDatos<{ pide: { plan: string } | null }>(await api.consultar(c.token, 'mi_suscripcion'))
        .pide?.plan,
    ).toBe('gestion');
  });

  it('un dato a medias en el portal no borra la ficha', async () => {
    const c = await cuentaNueva();
    await pagar(c, DE_MADRID);
    const cliente = await suCliente(c);
    await pagos.cambiarEnElPortal(cliente, { nif: 'B12345674', nombre: '', linea: '' });
    expect(await laFicha(c)).toMatchObject({ calle: 'Calle Mayor', codigo_postal: '28013' });
  });
});

describe('la facturación y Stripe', () => {
  it('guardar la empresa con otro domicilio cambia la ficha y la factura de Estook', async () => {
    const c = await cuentaNueva();
    await pagar(c, DE_MADRID);
    const [persona] = await comoDuena<{ id: string }>(
      `select persona_id::text as id from estook.membresia where organizacion_id = $1`,
      [c.org],
    );
    losDatos(
      await api.ejecutar(c.token, 'guardar_la_empresa', {
        ...DE_MADRID,
        empresa_id: null,
        numero: '40',
        titular_id: persona?.id,
      }),
    );
    expect(await laFicha(c)).toMatchObject({ numero: '40', nombre: 'IKATZ RESTAURACION SL' });
    expect(pagos.laFacturaDe(await suCliente(c))).toMatchObject({
      linea: 'Calle Mayor 40',
      nombre: 'IKATZ RESTAURACION SL',
    });
  });
});

describe('no se cobra lo que no se va a poder usar', () => {
  const intentar = (c: Cuenta, plan: string, codigo: string) =>
    api.ejecutar(c.token, 'empezar_a_pagar', {
      plan,
      intervalo: 'mes',
      locales: 1,
      factura: { ...DE_MADRID, codigo_postal: codigo },
    });

  it('Pro en Bilbao, no; Gestión, sí; y en Pamplona se avisa, pero se puede', async () => {
    const c = await cuentaNueva();
    expect(elFallo(await intentar(c, 'pro', '48001'))).toBe('sin_tickets_ahi');
    losDatos(await intentar(c, 'gestion', '48001'));
    losDatos(await intentar(c, 'pro', '31001'));
  });

  it('con el local en Ceuta, Pro no; con la sede en Ceuta y el local en Cádiz, sí', async () => {
    const c = await cuentaNueva();
    await elLocalEn(c, '51001');
    expect(elFallo(await intentar(c, 'pro', '28013'))).toBe('sin_tickets_ahi');
    await elLocalEn(c, '11001');
    losDatos(await intentar(c, 'pro', '51001'));
  });
});
