import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CLAVE_DE_EJEMPLO } from '../semillas/acceso.ts';
import { elFallo, losDatos } from './despachador.ts';
import { enTodos, montarLasOfertas, type UnMontaje } from './un-montaje-de-ofertas.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Los códigos, el registro y el descuento para todos** (0245, 0247):
 *
 *   · los cuatro tipos, y lo que no se puede: una oferta a medias, un código repetido
 *   · una sola vez, y el último día que se puede usar
 *   · el código se pone hasta el primer pago, y solo quien lleva la facturación
 *   · el general sale para todos, no se suma, y apagarlo no se lo quita a nadie
 *   · los clientes de vendedores y los de la web, contados
 */
let m: UnMontaje;
beforeAll(async () => {
  m = await montarLasOfertas();
}, 120_000);
afterAll(async () => {
  await m.base.cerrar();
});

interface Ofertas {
  ofertas: {
    codigo: { codigo: string; tipo: string; escalones: unknown[]; dias: number | null } | null;
    general: { escalones: unknown[] } | null;
  } | null;
  suOferta: { codigo: string | null; escalones: unknown[]; cuota: number } | null;
}
const laMia = async (token: string) =>
  losDatos<Ofertas>(await m.api.consultar(token, 'mi_suscripcion'));
const queDa = (codigo: string) => m.api.consultar(null, 'el_codigo_de_vendedor', { codigo });
const elGeneral = async (que: Record<string, unknown>) =>
  m.api.ejecutar(m.admin, 'admin_cambiar_el_descuento_general', {
    activo: true,
    porcentaje: 25,
    meses: 6,
    planes: ['gestion', 'esencial', 'pro', 'pay'],
    hasta: null,
    ...que,
  });

describe('los códigos de un vendedor', () => {
  it('con cada vendedor se hace solo su código sin descuento, si no se dice que no', async () => {
    const nuevo = (nombre: string) => ({ nombre, telefono: null, correo: null, notas: null });
    const { codigo } = losDatos<{ codigo: string | null }>(
      await m.api.ejecutar(m.admin, 'admin_crear_vendedor', {
        ...nuevo('Íñigo Muñoz'),
        con_codigo: true,
      }),
    );
    expect(codigo).toMatch(/^[A-Z0-9-]{3,20}$/);
    expect(losDatos(await queDa(codigo ?? ''))).toMatchObject({
      descuento: 0,
      oferta: { tipo: 'sin', escalones: [], dias: null },
    });
    // Otro que se llama igual no choca.
    const otro = losDatos<{ codigo: string | null }>(
      await m.api.ejecutar(m.admin, 'admin_crear_vendedor', {
        ...nuevo('Íñigo Muñoz'),
        con_codigo: true,
      }),
    );
    expect(otro.codigo).not.toBe(codigo);
  });

  it('una oferta a medias no se guarda, ni un código que ya existió', async () => {
    for (const mala of [
      { tipo: 'fijo', escalones: [] },
      { tipo: 'fijo', escalones: [enTodos(1, 20), enTodos(2, 10)] },
      { tipo: 'escalonado', escalones: [enTodos(null, 20), enTodos(2, 10)] },
      { tipo: 'fijo', escalones: [enTodos(5, 0)] },
      { tipo: 'fijo', escalones: [enTodos(5, 20.3)] },
      { tipo: 'dias', escalones: [] },
      { tipo: 'sin', escalones: [enTodos(5, 20)] },
    ]) {
      expect(elFallo(await m.intentarUnCodigo('MALO', mala)), JSON.stringify(mala)).toBe(
        'faltan_datos',
      );
    }
    await m.unCodigo('REPE', { tipo: 'sin' });
    expect(elFallo(await m.intentarUnCodigo('repe', { tipo: 'sin' }))).toBe('ya_hecho');
  });

  it('la oferta de un código no cambia por debajo', async () => {
    await m.unCodigo('QUIETO', { escalones: [enTodos(5, 20)] });
    for (const cambio of [
      `escalones = '[]'`,
      `tipo = 'sin'`,
      `una_vez = true`,
      `vale_hasta = '2030-01-01'`,
    ]) {
      await expect(
        m.comoDuena(`update plataforma.codigo_de_vendedor set ${cambio} where codigo = 'QUIETO'`),
      ).rejects.toThrow(/no se cambia/);
    }
  });

  it('el que vale una vez solo lo usa el primero, y el caducado ya no vale', async () => {
    await m.unCodigo('UNAVEZ', { escalones: [enTodos(5, 20)], una_vez: true });
    const primero = await m.cuenta('UNAVEZ');
    expect((await laMia(primero.token)).ofertas?.codigo?.codigo).toBe('UNAVEZ');
    expect(elFallo(await queDa('UNAVEZ'))).toBe('no_existe');
    const segundo = await m.cuenta('UNAVEZ');
    expect((await laMia(segundo.token)).ofertas?.codigo).toBeNull();

    await m.unCodigo('UNMES', { escalones: [enTodos(5, 20)], se_usa_meses: 1 });
    const [fila] = await m.comoDuena<{ hasta: string }>(
      `select to_char(vale_hasta, 'YYYY-MM-DD') as hasta from plataforma.codigo_de_vendedor
        where codigo = 'UNMES'`,
    );
    expect(fila?.hasta).toBe('2027-02-10');
    // Uno cuyo día ya pasó.
    await m.comoDuena(
      `insert into plataforma.codigo_de_vendedor (vendedor_id, codigo, tipo, vale_hasta)
       values ($1, 'PASADO', 'sin', current_date - 1)`,
      [m.vendedor],
    );
    expect(elFallo(await queDa('PASADO'))).toBe('no_existe');
  });
});

describe('poner el código después de crear la cuenta', () => {
  it('hasta el primer pago, y con el precio ya rebajado; después, no', async () => {
    await m.unCodigo('TARDE', { escalones: [enTodos(5, 20)] });
    const { token, org } = await m.cuenta();
    expect((await laMia(token)).ofertas).toEqual({ codigo: null, general: null });
    expect(elFallo(await m.api.ejecutar(token, 'poner_mi_codigo', { codigo: 'NOEXISTE' }))).toBe(
      'no_existe',
    );
    expect(losDatos(await m.api.ejecutar(token, 'poner_mi_codigo', { codigo: 'tarde' }))).toEqual({
      codigo: 'TARDE',
    });
    expect((await laMia(token)).ofertas?.codigo).toMatchObject({
      codigo: 'TARDE',
      tipo: 'fijo',
      escalones: [enTodos(5, 20)],
    });
    // Es de su vendedor, como si lo hubiera traído desde el principio.
    const [llegada] = await m.comoDuena<{ origen: string }>(
      `select origen from plataforma.llegada where organizacion_id = $1`,
      [org],
    );
    expect(llegada?.origen).toBe('vendedor');

    await m.pagar(token);
    await m.pagos.cobrar(org);
    expect(elFallo(await m.api.ejecutar(token, 'poner_mi_codigo', { codigo: 'QUIETO' }))).toBe(
      'ya_hecho',
    );
    const ahora = await laMia(token);
    expect(ahora.ofertas).toBeNull();
    // Queda lo suyo, contado desde el próximo cobro.
    expect(ahora.suOferta).toEqual({ codigo: 'TARDE', escalones: [enTodos(4, 20)], cuota: 5520 });
    expect(await m.loCobrado(org)).toEqual([5520]);
  });

  it('la base tampoco deja: ni a otra cuenta, ni a quien no lleva la facturación', async () => {
    const { org } = await m.cuenta();
    const otra = await m.cuenta();
    const [deOtra] = await m.comoDuena<{ id: string }>(
      `select persona_id as id from estook.membresia where organizacion_id = $1`,
      [otra.org],
    );
    await expect(
      m.base.comoPersona(deOtra?.id ?? '', () =>
        m.base.bd.query(`select plataforma.poner_mi_codigo($1, 'TARDE', false)`, [org]),
      ),
    ).rejects.toThrow(/facturación/);
    const vistas = await m.base.comoPersona(deOtra?.id ?? '', async () => [
      ...(await m.base.bd.query('select * from plataforma.oferta_del_cliente')).rows,
      ...(await m.base.bd.query('select * from plataforma.descuento_general')).rows,
    ]);
    expect(vistas).toEqual([]);
  });
});

describe('el descuento para todos', () => {
  it('sale sin haber entrado, solo lo cambia un admin total, y se apunta en la auditoría', async () => {
    const seVe = async () =>
      losDatos<{ descuentoGeneral: unknown }>(await m.api.consultar(null, 'como_se_entra'))
        .descuentoGeneral;
    expect(await seVe()).toBeNull();
    const rosa = losDatos<{ token: string }>(
      await m.api.ejecutar(null, 'entrar', {
        correo: 'rosa@ejemplo.estook.com',
        contrasena: CLAVE_DE_EJEMPLO,
      }),
    ).token;
    expect(
      elFallo(
        await m.api.ejecutar(rosa, 'admin_cambiar_el_descuento_general', {
          activo: true,
          porcentaje: 99,
          meses: null,
          planes: ['pro'],
          hasta: null,
        }),
      ),
    ).toBe('sin_permiso');
    expect(elFallo(await elGeneral({ hasta: '2027-01-01' }))).toBe('faltan_datos');
    losDatos(await elGeneral({ planes: ['pay', 'pro'] }));
    expect(await seVe()).toEqual({ porcentaje: 25, meses: 6, planes: ['pro', 'pay'], hasta: null });
    const [apuntada] = await m.comoDuena<{ n: number }>(
      `select count(*)::int as n from plataforma.auditoria where accion = 'cambiar_descuento_general'`,
    );
    expect(apuntada?.n).toBe(1);
  });

  it('no se suma al del código: se elige uno, y sigue siendo de su vendedor', async () => {
    losDatos(await elGeneral({}));
    const con = await m.cuenta('TARDE');
    const { ofertas } = await laMia(con.token);
    expect(ofertas?.codigo?.codigo).toBe('TARDE');
    expect(ofertas?.general?.escalones).toEqual([enTodos(6, 25)]);
    await m.pagar(con.token, { oferta: 'general' });
    await m.pagos.cobrar(con.org);
    expect(await m.loCobrado(con.org)).toEqual([5175]);
    const [suya] = await m.comoDuena<{ codigo: string; de: string }>(
      `select c.codigo, o.de from plataforma.llegada l
         join plataforma.codigo_de_vendedor c on c.id = l.codigo_id
         join plataforma.oferta_del_cliente o on o.organizacion_id = l.organizacion_id
        where l.organizacion_id = $1`,
      [con.org],
    );
    expect(suya).toEqual({ codigo: 'TARDE', de: 'general' });

    // Sin decir cuál, la de su código.
    const callado = await m.cuenta('TARDE');
    await m.pagar(callado.token);
    await m.pagos.cobrar(callado.org);
    expect(await m.loCobrado(callado.org)).toEqual([5520]);
  });

  it('con un código sin descuento se lleva la de todos sin preguntarle', async () => {
    const { token, org } = await m.cuenta('REPE');
    await m.pagar(token);
    await m.pagos.cobrar(org);
    expect(await m.loCobrado(org)).toEqual([5175]);
  });

  it('apagarlo no se lo quita a quien ya lo tiene, y quien llega después paga el precio normal', async () => {
    const { token, org } = await m.cuenta();
    await m.pagar(token);
    await m.pagos.cobrar(org);
    losDatos(await elGeneral({ activo: false }));
    await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([5175, 5175]);
    const nuevo = await m.cuenta();
    await m.pagar(nuevo.token);
    await m.pagos.cobrar(nuevo.org);
    expect(await m.loCobrado(nuevo.org)).toEqual([6900]);
    // Y el admin sabe cuándo se apagó, para avisar antes de treinta días.
    expect(
      losDatos<{ descuento: { activo: boolean; acaboEl: string | null } }>(
        await m.api.consultar(m.admin, 'admin_oferta'),
      ).descuento,
    ).toMatchObject({ activo: false, acaboEl: expect.stringMatching(/^2027-/) as string });
  });
});

describe('en el admin', () => {
  it('los de vendedores y los de la web, contados y separados', async () => {
    interface Lista {
      total: number;
      porOrigen: { todos: number; vendedores: number; web: number };
    }
    const lista = async (que = {}) =>
      losDatos<Lista>(await m.api.consultar(m.admin, 'admin_los_clientes', que));
    const { porOrigen } = await lista();
    expect(porOrigen.vendedores).toBeGreaterThan(0);
    expect(porOrigen.web).toBeGreaterThan(0);
    expect(porOrigen.todos).toBe(porOrigen.vendedores + porOrigen.web);
    const suyos = await lista({ vendedor: 'alguno' });
    expect(suyos.total).toBe(porOrigen.vendedores);
    // Al filtrar no cambian las cuentas de al lado.
    expect(suyos.porOrigen).toEqual(porOrigen);
    expect((await lista({ vendedor: 'ninguno' })).total).toBe(porOrigen.web);
  });

  it('ponerle un vendedor en sus días gratis le pone su descuento; después del primer pago, no', async () => {
    const poner = async (org: string, codigo: string | null) =>
      losDatos(
        await m.api.ejecutar(m.admin, 'admin_poner_el_vendedor', {
          organizacion_id: org,
          codigo,
          motivo: 'Lo trajo Juan',
        }),
      );
    const { token, org } = await m.cuenta();
    await m.comoDuena(
      `update estook.suscripcion set dias_de_prueba = 15 where organizacion_id = $1`,
      [org],
    );
    await m.pagar(token);
    expect(m.pagos.elCuponDe(org)).toBeNull();
    await poner(org, 'TARDE');
    await m.pagos.queLleguenLosAvisos();
    expect(m.pagos.elCuponDe(org)).toBe('estook-rebaja-20-siempre');
    await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([5520]);
    // Ya ha pagado: cambiarle el código no toca lo que se le prometió.
    await poner(org, 'REPE');
    await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([5520, 5520]);
    const ficha = losDatos<{
      llegada: { oferta: { enPalabras: string; elegida: boolean } | null };
    }>(await m.api.consultar(m.admin, 'admin_un_cliente', { organizacion_id: org }));
    expect(ficha.llegada.oferta).toMatchObject({ elegida: true });
    expect(ficha.llegada.oferta?.enPalabras).toContain('20 %');
  });
});
