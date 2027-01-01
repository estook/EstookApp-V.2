import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { elMesAnterior, elMesSiguiente } from '@estook/dominio';
import type {
  ElPagoDeUnMes,
  FichaDeVendedor,
  SalidaLosVendedores,
} from '../../servidor/aplicacion/consultas/vendedores.ts';
import { elFallo, losDatos } from './despachador.ts';
import {
  enTodos,
  montarLasOfertas,
  type EscalonDePrueba,
  type UnMontaje,
} from './un-montaje-de-ofertas.ts';

/**
 * La comisión de cada vendedor y sus pagos, de punta a punta (0245, 0248): se pacta, los clientes pagan con
 * el Stripe de mentira, el reloj cierra cada mes y se apunta el pago. La cuenta en sí se prueba en el dominio.
 *
 * El reloj empieza el 10 de enero del año que viene, siempre por delante de la hora de la base.
 */
const ANO = new Date(Date.now()).getUTCFullYear() + 1;
const mes = (n: number) => `${String(ANO)}-${String(n).padStart(2, '0')}`;
const dia = (n: number, d: number, hora = '10:00') =>
  new Date(`${mes(n)}-${String(d).padStart(2, '0')}T${hora}:00Z`);
const SECRETO = 'el-reloj-de-las-comisiones';

interface ComisionDePrueba {
  tipo: 'lineal' | 'escalonado' | 'inicial';
  escalones: EscalonDePrueba[];
  inicial: { mes: number; importes: Record<'gestion' | 'esencial' | 'pro' | 'pay', number> } | null;
}
const lineal = (n: number): ComisionDePrueba => ({
  tipo: 'lineal',
  escalones: [enTodos(null, n)],
  inicial: null,
});

let m: UnMontaje;
let ana: string;

beforeAll(async () => {
  m = await montarLasOfertas(dia(1, 10));
  await m.comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
}, 180_000);
afterAll(async () => {
  await m.base.cerrar();
});

let numero = 0;
async function unVendedor(
  nombre: string,
  comision?: ComisionDePrueba,
): Promise<{ id: string; codigo: string }> {
  const { vendedorId } = losDatos<{ vendedorId: string }>(
    await m.api.ejecutar(m.admin, 'admin_crear_vendedor', {
      nombre,
      telefono: null,
      correo: null,
      notas: null,
      ...(comision === undefined ? {} : { comision }),
    }),
  );
  numero += 1;
  const codigo = `SIN-${String(numero)}`;
  losDatos(
    await m.api.ejecutar(m.admin, 'admin_crear_un_codigo', {
      vendedor_id: vendedorId,
      codigo,
      tipo: 'sin',
      escalones: [],
      dias: null,
      una_vez: false,
      se_usa_meses: null,
    }),
  );
  return { id: vendedorId, codigo };
}
/** Una cuenta que paga desde el momento del reloj. */
async function unCliente(codigo: string, que?: Record<string, unknown>) {
  const cuenta = await m.cuenta(codigo);
  await m.pagar(cuenta.token, que);
  await m.pagos.cobrar(cuenta.org);
  await m.pagos.queLleguenLosAvisos();
  return cuenta;
}
const latir = () =>
  m.api.despachador.latir({ tokenDeSesion: null, correlacionId: crypto.randomUUID() }, SECRETO);
const laLista = async () =>
  losDatos<SalidaLosVendedores>(await m.api.consultar(m.admin, 'admin_los_vendedores'));
const laFicha = async (id: string) =>
  losDatos<FichaDeVendedor>(
    await m.api.consultar(m.admin, 'admin_un_vendedor', { vendedor_id: id }),
  );
const elPago = async (id: string, cual: string) =>
  losDatos<ElPagoDeUnMes>(
    await m.api.consultar(m.admin, 'admin_el_pago_de_un_mes', { vendedor_id: id, mes: cual }),
  );
const pagarle = (id: string, cual: string, pagado_el: string, retencion = 15) =>
  m.api.ejecutar(m.admin, 'admin_apuntar_el_pago_al_vendedor', {
    vendedor_id: id,
    mes: cual,
    retencion,
    factura: 'F-1',
    pagado_el,
  });

describe('pactar la comisión', () => {
  it('se pone al dar de alta, y queda en la auditoría', async () => {
    const v = await unVendedor('Ana Ejemplo', {
      tipo: 'escalonado',
      escalones: [enTodos(1, 20), enTodos(null, 10)],
      inicial: { mes: 2, importes: { gestion: 1000, esencial: 2500, pro: 4500, pay: 5500 } },
    });
    ana = v.id;
    const { comisiones } = await laLista();
    expect(comisiones?.de[ana]).toMatchObject({
      comision: { tipo: 'escalonado', inicial: { mes: 2 } },
      pagado: 0,
      gana: 0,
    });
    const [linea] = await m.comoDuena<{ despues: { comision: string } }>(
      `select despues from plataforma.auditoria where accion = 'crear' and entidad_id = $1`,
      [ana],
    );
    expect(linea?.despues.comision).toBe(
      'Pago escalonado · 20 → 10 %, y 45 € al empezar con un Pro',
    );
  });

  it('una que no tiene sentido no se guarda, y no deja el vendedor a medias', async () => {
    const crear = (comision: unknown) =>
      m.api.ejecutar(m.admin, 'admin_crear_vendedor', {
        nombre: 'Nadie',
        telefono: null,
        correo: null,
        notas: null,
        comision,
      });
    expect(elFallo(await crear({ ...lineal(20), escalones: [] }))).toBe('faltan_datos');
    expect(elFallo(await crear({ ...lineal(20), escalones: [enTodos(null, 0)] }))).toBe(
      'faltan_datos',
    );
    expect(elFallo(await crear({ ...lineal(20), tipo: 'inicial', escalones: [] }))).toBe(
      'faltan_datos',
    );
    const [nadie] = await m.comoDuena<{ n: number }>(
      `select count(*)::integer as n from plataforma.vendedor where nombre = 'Nadie'`,
    );
    expect(nadie?.n).toBe(0);
  });
});

describe('un mes detrás de otro', () => {
  let paga: { token: string; org: string };
  let falla: { token: string; org: string };
  let seVa: { token: string; org: string };

  it('en los días gratis no hay nada, y al pagar gana su parte de lo pagado sin IVA', async () => {
    const [codigo] = await m.comoDuena<{ codigo: string }>(
      `select codigo from plataforma.codigo_de_vendedor where vendedor_id = $1`,
      [ana],
    );
    const suyo = codigo?.codigo ?? '';
    const sinPagar = await m.cuenta(suyo);
    expect((await laFicha(ana)).comisiones?.clientes[sinPagar.org]).toEqual({
      pagado: 0,
      gana: 0,
      porque: '',
      mes: null,
    });

    paga = await unCliente(suyo);
    falla = await unCliente(suyo);
    seVa = await unCliente(suyo);
    const { comisiones } = await laFicha(ana);
    expect(comisiones).toMatchObject({ mes: mes(1), pagado: 3 * 6900, gana: 3 * 1380, baja: null });
    expect(comisiones?.clientes[paga.org]).toEqual({
      pagado: 6900,
      gana: 1380,
      porque: '20 %',
      mes: 1,
    });
    // En Clientes, lo mismo.
    const enClientes = losDatos<{ comisiones: Record<string, unknown> }>(
      await m.api.consultar(m.admin, 'admin_los_clientes'),
    );
    expect(enClientes.comisiones[paga.org]).toEqual(comisiones?.clientes[paga.org]);
  });

  it('antes del día 1 no se cierra; el día 1, una vez, y no cambia más', async () => {
    m.reloj.ahora = dia(1, 31, '22:30');
    await latir();
    // A las 22:30 en Madrid son las 23:30: sigue siendo enero.
    expect((await laLista()).comisiones?.ultimoCerrado).toBe(elMesAnterior(mes(1)));
    expect(
      elFallo(
        await m.api.consultar(m.admin, 'admin_el_pago_de_un_mes', {
          vendedor_id: ana,
          mes: mes(1),
        }),
      ),
    ).toBe('no_existe');

    m.reloj.ahora = dia(1, 31, '23:30');
    await latir();
    await latir();
    const { comisiones } = await laLista();
    expect(comisiones?.ultimoCerrado).toBe(mes(1));
    expect(comisiones?.pagos).toEqual([
      {
        mes: mes(1),
        vendedorId: ana,
        nombre: 'Ana Ejemplo',
        clientes: 3,
        importe: 3 * 1380,
        pagado: false,
      },
    ]);
    await expect(
      m.comoDuena(`update plataforma.comision_ganada set importe = 1 where vendedor_id = $1`, [
        ana,
      ]),
    ).rejects.toThrow('solo se añaden');
    // El primer latido hace todo lo de un mes: con el ordenador ocupado pasa de cinco segundos.
  }, 30_000);

  it('se paga con su IVA y su retención, una sola vez, y nunca antes del cierre ni en el futuro', async () => {
    m.reloj.ahora = dia(2, 5);
    expect(elFallo(await pagarle(ana, mes(1), `${mes(1)}-31`))).toBe('faltan_datos');
    expect(elFallo(await pagarle(ana, mes(1), `${mes(2)}-06`))).toBe('faltan_datos');
    expect(elFallo(await pagarle(ana, mes(2), `${mes(2)}-05`))).toBe('faltan_datos');
    // 41,40 € + 8,69 € − 6,21 €.
    expect(losDatos(await pagarle(ana, mes(1), `${mes(2)}-05`))).toEqual({ total: 4388 });
    expect(elFallo(await pagarle(ana, mes(1), `${mes(2)}-05`))).toBe('ya_hecho');
    const { comisiones } = await laFicha(ana);
    expect(comisiones?.meses[0]).toMatchObject({
      mes: mes(1),
      importe: 4140,
      pago: { iva: 869, retencion: 621, total: 4388, factura: 'F-1', pagadoEl: `${mes(2)}-05` },
    });
    expect((await laLista()).comisiones?.pagos).toMatchObject([{ mes: mes(1), pagado: true }]);
  });

  it('quien no paga o se da de baja no cuenta, y sale con su porqué', async () => {
    m.reloj.ahora = dia(2, 10);
    await m.pagos.cobrar(paga.org);
    await m.pagos.fallarElCobro(falla.org);
    await m.pagos.acabar(seVa.org);
    await m.pagos.queLleguenLosAvisos();
    // En su mes 2: el 10 % y el pago inicial.
    expect((await laFicha(ana)).comisiones).toMatchObject({ pagado: 6900, gana: 690 + 4500 });

    m.reloj.ahora = dia(3, 1, '03:00');
    await latir();
    const p = await elPago(ana, mes(2));
    expect(p.pagaron).toMatchObject([
      { pagado: 6900, importe: 5190, porque: '10 % + pago inicial', mesDelCliente: 2 },
    ]);
    expect(p.noCuentan.map((x) => x.motivo).sort()).toEqual(['baja', 'impago']);
    expect(p).toMatchObject({ comision: 5190, retencionDeAntes: 15, pago: null, despues: [] });
  });

  it('su resumen sale en PDF', async () => {
    const pdf = losDatos<{ nombre: string; base64: string }>(
      await m.api.consultar(m.admin, 'admin_el_resumen_de_un_vendedor', {
        vendedor_id: ana,
        mes: mes(2),
      }),
    );
    expect(pdf.nombre).toBe(`comision-${mes(2)}.pdf`);
    expect(pdf.base64.length).toBeGreaterThan(20);
  });

  it('lo devuelto después de cerrar no toca ese mes: se resta en el siguiente, y si falta, pasa al otro', async () => {
    m.reloj.ahora = dia(3, 5);
    await m.pagos.devolver(paga.org, 8349);
    await m.pagos.queLleguenLosAvisos();
    const p = await elPago(ana, mes(2));
    expect(p.comision).toBe(5190);
    expect(p.despues).toMatchObject([{ importe: -5190 }]);

    // Marzo se queda en negativo: no se paga nada, y abril empieza con eso restado.
    m.reloj.ahora = dia(4, 1, '03:00');
    await latir();
    expect((await elPago(ana, mes(3))).comision).toBe(-5190);
    expect(elFallo(await pagarle(ana, mes(3), `${mes(4)}-01`))).toBe('faltan_datos');
    expect((await laFicha(ana)).comisiones?.gana).toBe(-5190);
    // Quien se dio de baja ya no sale; quien sigue sin pagar, sí.
    expect((await elPago(ana, mes(3))).noCuentan.map((x) => x.motivo)).toContain('impago');
    expect((await elPago(ana, mes(3))).noCuentan.map((x) => x.motivo)).not.toContain('baja');
  });

  it('el reloj, si estuvo parado, cierra los que falten, sin contar nada dos veces', async () => {
    m.reloj.ahora = dia(7, 2);
    await latir();
    expect((await laLista()).comisiones?.ultimoCerrado).toBe(mes(6));
    const claves = await m.comoDuena<{ n: number; distintas: number }>(
      `select count(*)::integer as n, count(distinct clave)::integer as distintas from plataforma.comision_ganada`,
    );
    expect(claves[0]?.n).toBe(claves[0]?.distintas);
    // Lo que se le restaba sigue una sola vez, no una por mes.
    expect((await laFicha(ana)).comisiones?.gana).toBe(-5190);
  });
});

describe('renegociar, cambiar de vendedor y darlo de baja', () => {
  it('la nueva vale para los que traiga desde ese día: los de antes conservan la suya', async () => {
    const v = await unVendedor('Berta Ejemplo', lineal(20));
    const deAntes = await unCliente(v.codigo);
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_cambiar_la_comision', {
        vendedor_id: v.id,
        comision: lineal(5),
      }),
    );
    // Pactada mañana: para el de hoy sigue valiendo la de hoy.
    await m.comoDuena(`alter table plataforma.comision_de_vendedor disable trigger user`);
    await m.comoDuena(
      `update plataforma.comision_de_vendedor set desde = desde + interval '1 day'
        where vendedor_id = $1 and escalones -> 0 -> 'menos' ->> 'pro' = '5'`,
      [v.id],
    );
    await m.comoDuena(`alter table plataforma.comision_de_vendedor enable trigger user`);
    const nuevo = await unCliente(v.codigo);
    await m.comoDuena(
      `update plataforma.quien_lo_trajo set desde = desde + interval '2 days' where organizacion_id = $1`,
      [nuevo.org],
    );
    const { comisiones } = await laFicha(v.id);
    expect(comisiones?.comision?.escalones[0]?.menos.pro).toBe(5);
    expect(comisiones?.clientes[deAntes.org]).toMatchObject({ gana: 1380, porque: '20 %' });
    expect(comisiones?.clientes[nuevo.org]).toMatchObject({ gana: 345, porque: '5 %' });
  });

  it('el año entero se reparte en doce meses', async () => {
    const v = await unVendedor('Carla Ejemplo', lineal(20));
    const c = await unCliente(v.codigo, { intervalo: 'ano' });
    // 759 € entre doce son 63,25 €, y su 20 %, 12,65 €.
    expect((await laFicha(v.id)).comisiones?.clientes[c.org]).toMatchObject({
      pagado: 6325,
      gana: 1265,
      mes: 1,
    });
  });

  it('a quien ha fallado a su contrato no se le cuenta nada desde ese día, y hay que decir qué pasó', async () => {
    const v = await unVendedor('Diego Ejemplo', lineal(20));
    const c = await unCliente(v.codigo);
    const baja = (que: Record<string, unknown>) =>
      m.api.ejecutar(m.admin, 'admin_dar_de_baja_al_vendedor', { vendedor_id: v.id, ...que });
    expect(elFallo(await baja({ porque: 'fallo' }))).toBe('faltan_datos');
    expect(elFallo(await baja({ porque: 'se_va' }))).toBe('faltan_datos');
    m.reloj.ahora = new Date(m.reloj.ahora.getTime() + 3_600_000);
    losDatos(await baja({ porque: 'fallo', motivo: 'Vendía otra cosa' }));
    await m.pasaElPeriodo(c.org);
    const f = await laFicha(v.id);
    // Lo de antes de la baja se le paga; lo de después, no.
    expect(f.comisiones?.baja).toMatchObject({ porque: 'fallo', aunGana: false });
    expect(f.comisiones?.gana).toBe(0);
    expect(
      elFallo(
        await m.api.ejecutar(m.admin, 'admin_cambiar_la_comision', {
          vendedor_id: v.id,
          comision: lineal(30),
        }),
      ),
    ).toBe('faltan_datos');
    await latir();
    const ultimo = (await laLista()).comisiones?.ultimoCerrado ?? '';
    expect((await laFicha(v.id)).comisiones?.meses.map((x) => x.importe)).toContain(1380);
    expect(ultimo < elMesSiguiente(ultimo)).toBe(true);
    // Late la noche entera del reloj, y con el ordenador cargado pasa de los cinco segundos.
  }, 30_000);

  it('quien se va sin haber fallado sigue ganando los meses que se escriban', async () => {
    const v = await unVendedor('Elena Ejemplo', lineal(20));
    const c = await unCliente(v.codigo);
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_dar_de_baja_al_vendedor', {
        vendedor_id: v.id,
        porque: 'se_va',
        meses: 2,
      }),
    );
    await m.pasaElPeriodo(c.org);
    expect((await laFicha(v.id)).comisiones).toMatchObject({
      gana: 1380,
      baja: { porque: 'se_va', aunGana: true },
    });
    await m.pasaElPeriodo(c.org);
    await m.pasaElPeriodo(c.org);
    expect((await laFicha(v.id)).comisiones).toMatchObject({ gana: 0, baja: { aunGana: false } });
  });

  it('si un administrador cambia quién lo trajo, el nuevo gana desde el siguiente cobro', async () => {
    const [uno, otro] = [
      await unVendedor('Félix Ejemplo', lineal(20)),
      await unVendedor('Gema Ejemplo', lineal(10)),
    ];
    const c = await unCliente(uno.codigo);
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_poner_el_vendedor', {
        organizacion_id: c.org,
        codigo: otro.codigo,
        motivo: 'Lo trajo Gema',
      }),
    );
    await m.comoDuena(
      `update plataforma.quien_lo_trajo set desde = $2 where organizacion_id = $1 and vendedor_id = $3`,
      [c.org, new Date(m.reloj.ahora.getTime() + 60_000).toISOString(), otro.id],
    );
    // Con la comisión que tenía ese día: la suya es de antes.
    expect((await laFicha(uno.id)).comisiones?.gana).toBe(1380);
    await m.pasaElPeriodo(c.org);
    expect((await laFicha(otro.id)).comisiones?.gana).toBe(690);
    expect((await laFicha(uno.id)).comisiones?.gana).toBe(0);
  });
});

describe('quién lo ve', () => {
  it('ni el dueño del restaurante ni nadie sin sesión de administrador', async () => {
    const [codigo] = await m.comoDuena<{ codigo: string }>(
      `select codigo from plataforma.codigo_de_vendedor where vendedor_id = $1`,
      [ana],
    );
    const { token } = await unCliente(codigo?.codigo ?? '');
    for (const quien of [token, null]) {
      for (const [consulta, entrada] of [
        ['admin_los_vendedores', {}],
        ['admin_el_pago_de_un_mes', { vendedor_id: ana, mes: mes(1) }],
        ['admin_el_resumen_de_un_vendedor', { vendedor_id: ana, mes: mes(1) }],
      ] as const) {
        expect(['sin_sesion', 'sin_permiso', 'no_existe']).toContain(
          elFallo(await m.api.consultar(quien, consulta, entrada)),
        );
      }
      const cambiar = await m.api.ejecutar(quien, 'admin_cambiar_la_comision', {
        vendedor_id: ana,
        comision: lineal(50),
      });
      expect(['sin_sesion', 'sin_permiso', 'no_existe']).toContain(elFallo(cambiar));
    }
    // Y en lo que ve de su cuenta no hay ni rastro de su vendedor.
    const suya = JSON.stringify(losDatos(await m.api.consultar(token, 'mi_suscripcion')));
    expect(suya).not.toMatch(/vendedor|comisi|Ana Ejemplo/i);
  });
});
