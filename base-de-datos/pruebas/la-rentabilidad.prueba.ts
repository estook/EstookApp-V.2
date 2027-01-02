import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SalidaLosClientes } from '../../servidor/aplicacion/consultas/clientes.ts';
import type { LaRentabilidad } from '../../servidor/aplicacion/consultas/rentabilidad.ts';
import type {
  FichaDeVendedor,
  SalidaLosVendedores,
} from '../../servidor/aplicacion/consultas/vendedores.ts';
import { elFallo, losDatos } from './despachador.ts';
import { enTodos, montarLasOfertas, type UnMontaje } from './un-montaje-de-ofertas.ts';

/**
 * Lo que nos queda (0245, entrega 4; decisión 0251), con la API entera y el Stripe de mentira: la cuenta del
 * mes, guardarla el día 1, confirmar los gastos, borrar una empresa, el aviso que llega tarde y quién lo ve.
 *
 * Es una historia de tres meses, en orden: cada prueba sigue donde acabó la anterior.
 */
const ANO = new Date(Date.now()).getUTCFullYear() + 1;
const mes = (n: number) => `${String(ANO)}-${String(n).padStart(2, '0')}`;
const dia = (n: number, d: number) => new Date(`${mes(n)}-${String(d).padStart(2, '0')}T10:00:00Z`);
const SECRETO = 'el-reloj-de-la-rentabilidad';

let m: UnMontaje;
let ana: string;
let deAna: { token: string; org: string };
let deLaWeb: { token: string; org: string };

beforeAll(async () => {
  m = await montarLasOfertas(dia(1, 10));
  await m.comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
  // La cuenta empieza en enero, y no en el mes en que se pasa esta prueba.
  await m.base.bd.exec(`
    alter table plataforma.gasto_fijo drop constraint gasto_fijo_mes_fkey;
    alter table plataforma.gasto_fijo disable trigger user;
    update plataforma.gastos_del_mes set mes = '${mes(1)}-01';
    update plataforma.gasto_fijo set mes = '${mes(1)}-01';
    alter table plataforma.gasto_fijo enable trigger user;
    alter table plataforma.gasto_fijo add constraint gasto_fijo_mes_fkey
      foreign key (mes) references plataforma.gastos_del_mes (mes);
  `);
  ana = losDatos<{ vendedorId: string }>(
    await m.api.ejecutar(m.admin, 'admin_crear_vendedor', {
      nombre: 'Ana',
      telefono: null,
      correo: null,
      notas: null,
      comision: { tipo: 'lineal', escalones: [enTodos(null, 20)], inicial: null },
    }),
  ).vendedorId;
  losDatos(
    await m.api.ejecutar(m.admin, 'admin_crear_un_codigo', {
      vendedor_id: ana,
      codigo: 'ANA10',
      tipo: 'fijo',
      escalones: [enTodos(null, 10)],
      dias: null,
      una_vez: false,
      se_usa_meses: null,
    }),
  );
  deAna = await m.cuenta('ANA10');
  await m.pagar(deAna.token);
  await m.pagos.cobrar(deAna.org);
  deLaWeb = await m.cuenta();
  await m.pagar(deLaWeb.token);
  await m.pagos.cobrar(deLaWeb.org);
  await m.pagos.queLleguenLosAvisos();
}, 180_000);
afterAll(async () => {
  await m.base.cerrar();
});

const mirar = async () => {
  const { rentabilidad } = losDatos<{ rentabilidad: LaRentabilidad | null }>(
    await m.api.consultar(m.admin, 'admin_la_rentabilidad'),
  );
  if (rentabilidad === null) throw new Error('No hay rentabilidad.');
  return rentabilidad;
};
const vendedores = async () =>
  losDatos<SalidaLosVendedores>(await m.api.consultar(m.admin, 'admin_los_vendedores'));
const latir = () =>
  m.api.despachador.latir({ tokenDeSesion: null, correlacionId: crypto.randomUUID() }, SECRETO);
const guardar = (que: string, gastos: readonly (readonly [string, number, boolean])[]) =>
  m.api.ejecutar(m.admin, 'admin_guardar_los_gastos', {
    mes: que,
    gastos: gastos.map(([nombre, importe, cada_mes]) => ({ nombre, importe, cada_mes })),
    factura_de_la_ia: null,
  });

// Un Pro con el 10 % menos: 62,10 €. Con IVA, 75,14 €: Stripe se queda 1,65 + 0,25 €.
const STRIPE_DE_ANA = 190;
const STRIPE_DE_LA_WEB = 209;

describe('el mes en curso', () => {
  it('lo pagado, menos las comisiones y lo que cuesta cada uno', async () => {
    const r = await mirar();
    expect(r.mes).toBe(mes(1));
    expect(r.cuenta).toMatchObject({
      pagan: 2,
      aPrecioNormal: 13800,
      descuentos: 690,
      sinCobrar: 0,
      devuelto: 0,
      pagado: 13110,
      comisiones: 1242,
      stripe: STRIPE_DE_ANA + STRIPE_DE_LA_WEB,
      // Sin ningún NIF de verdad, el primero se paga igual.
      verifacti: 1499,
      servidor: 370,
      fijos: 150,
    });
    expect(r.cuenta.queda).toBe(
      13110 - 1242 - STRIPE_DE_ANA - STRIPE_DE_LA_WEB - 1499 - 370 - 150 - r.cuenta.ia,
    );
    expect(r.porVendedor).toEqual([{ nombre: 'Ana', importe: 1242 }]);
    expect(r.topeDeLaIa).toBe(165);
  });

  it('la IA se cuenta sola, y lo mismo sale en Vendedores, en la ficha y en Clientes', async () => {
    // Una pregunta de Fogón que costó 0,03 €.
    await m.comoDuena(
      `insert into estook.llamada_a_fogon
         (local_id, organizacion_id, persona_id, que, modelo, creditos, coste_micro_euros, hecha_en)
       select l.id, l.organizacion_id, mm.persona_id, 'preguntar', 'de-prueba', 1, 30000, $2
         from estook.local l join estook.membresia mm on mm.organizacion_id = l.organizacion_id
        where l.organizacion_id = $1 limit 1`,
      [deAna.org, dia(1, 12).toISOString()],
    );
    const suyo = { pagado: 6210, comision: 1242, cuesta: 3 + STRIPE_DE_ANA + 185 };
    const conQueda = { ...suyo, queda: 6210 - 1242 - suyo.cuesta };

    const lista = await vendedores();
    expect(lista.dejan?.[ana]).toEqual(conQueda);
    expect(lista.dejan?.['web']).toMatchObject({ pagado: 6900, comision: 0 });
    const ficha = losDatos<FichaDeVendedor>(
      await m.api.consultar(m.admin, 'admin_un_vendedor', { vendedor_id: ana }),
    );
    expect(ficha.deja?.clientes).toEqual({ [deAna.org]: conQueda });
    expect(ficha.deja?.meses).toEqual([{ mes: mes(1), ...conQueda }]);
    const clientes = losDatos<SalidaLosClientes>(
      await m.api.consultar(m.admin, 'admin_los_clientes'),
    );
    expect(clientes.dejan?.[deAna.org]).toEqual(conQueda);
    expect((await mirar()).clientes[0]).toMatchObject({
      cliente: { organizacionId: deAna.org },
      porque: '20 %',
      ...conQueda,
    });
  });

  it('los gastos de este mes se escriben y se pueden cambiar: todavía no se confirman', async () => {
    expect((await mirar()).porConfirmar).toMatchObject({ mes: mes(1), toca: false });
    expect(
      losDatos(
        await guardar(mes(1), [
          ['Supabase Pro (la base y la API)', 2250, true],
          ['Un teclado', 4000, false],
        ]),
      ),
    ).toEqual({ confirmado: false });
    const { porConfirmar, cuenta } = await mirar();
    expect(cuenta.fijos).toBe(6250);
    // La pista de lo que cuesta se queda con su gasto.
    expect(porConfirmar.gastos.map((g) => [g.nombre, g.nota])).toEqual([
      ['Supabase Pro (la base y la API)', 'En el plan gratis, 0 €. De pago, 22,50 €.'],
      ['Un teclado', null],
    ]);
  });
});

describe('el día 1', () => {
  let enero: LaRentabilidad['cuenta'];

  it('el reloj guarda el mes, una sola vez, y el que empieza está a cero', async () => {
    enero = (await mirar()).cuenta;
    m.reloj.ahora = dia(2, 1);
    await latir();
    await latir();
    const [guardado] = await m.comoDuena<{ cuantos: number; pagado: number }>(
      `select count(*)::integer as cuantos, max(pagado) as pagado from plataforma.mes_de_la_rentabilidad`,
    );
    expect(guardado).toEqual({ cuantos: 1, pagado: 13110 });
    const r = await mirar();
    expect(r.mes).toBe(mes(2));
    expect(r.cuenta).toMatchObject({ pagado: 0, comisiones: 0 });
    // El teclado era de una sola vez: el mes nuevo solo trae lo de cada mes.
    expect(r.cuenta.fijos).toBe(2250);
    expect(r.meses.map((x) => [x.mes, x.queda])).toEqual([
      [mes(1), enero.queda],
      [mes(2), r.cuenta.queda],
    ]);
  });

  it('toca confirmar enero: se confirma, queda en la Auditoría y ya no cambia', async () => {
    expect((await mirar()).porConfirmar).toMatchObject({
      mes: mes(1),
      toca: true,
      iaContada: enero.ia,
    });
    expect(losDatos(await guardar(mes(1), [['Supabase', 2250, true]]))).toEqual({
      confirmado: true,
    });
    expect(elFallo(await guardar(mes(1), [['Supabase', 0, true]]))).toBe('ya_hecho');
    await expect(
      m.comoDuena(`update plataforma.gastos_del_mes set factura_de_la_ia = 1 where mes = $1`, [
        `${mes(1)}-01`,
      ]),
    ).rejects.toThrow(/confirmado/);
    await expect(
      m.comoDuena(`delete from plataforma.gasto_fijo where mes = $1`, [`${mes(1)}-01`]),
    ).rejects.toThrow(/confirmado/);
    await expect(
      m.comoDuena(`update plataforma.mes_de_la_rentabilidad set pagado = 0`),
    ).rejects.toThrow(/no cambia/);
    const [linea] = await m.comoDuena<{ accion: string; despues: unknown }>(
      `select accion, despues from plataforma.auditoria where entidad = 'gastos' order by ocurrido_en desc, id desc limit 1`,
    );
    expect(linea).toEqual({
      accion: 'confirmar_los_gastos',
      despues: { mes: mes(1), total: 2250 },
    });
    const r = await mirar();
    expect(r.porConfirmar).toMatchObject({ mes: mes(2), toca: false });
    expect(r.meses[0]?.fijos).toBe(2250);
  });

  it('un aviso de enero que llega tarde entra en febrero, y lo ya contado no se repite', async () => {
    await m.comoDuena(
      `insert into plataforma.cobro (id, organizacion_id, modo, cobrado_en, importe, sin_iva, plan, locales, desde, hasta)
       values ('in_tarde', $1, 'prueba', $2, 8349, 6900, 'pro', 1, $2, $3)`,
      [deLaWeb.org, dia(1, 20).toISOString(), dia(2, 20).toISOString()],
    );
    const r = await mirar();
    expect(r.cuenta).toMatchObject({ pagado: 6900, pagan: 1 });
    expect(r.meses[0]?.pagado).toBe(13110);
  });

  it('si se borra una empresa, el total de los meses cerrados no cambia', async () => {
    m.reloj.ahora = dia(3, 1);
    await latir();
    const antes = (await mirar()).meses.slice(0, 2);
    // Una sin nada más: lo demás de una empresa se borra a mano y con cuidado, y aquí no interesa.
    const [otra] = await m.comoDuena<{ id: string }>(
      `insert into estook.organizacion (codigo, nombre) values ('la-que-se-borra', 'Bar que se va')
       returning id::text as id`,
    );
    await m.comoDuena(
      `insert into plataforma.cliente_en_el_mes
         (modo, mes, organizacion_id, vendedor_id, pagado, comision, ia, stripe, verifacti, servidor, locales)
       values ('prueba', $1, $2, $3, 6900, 1380, 0, 209, 0, 185, 1)`,
      [`${mes(2)}-01`, otra?.id, ana],
    );
    const deAna = async () =>
      losDatos<FichaDeVendedor>(
        await m.api.consultar(m.admin, 'admin_un_vendedor', { vendedor_id: ana }),
      ).deja?.meses;
    const suyos = await deAna();
    await m.comoDuena(`alter table plataforma.cambio_de_suscripcion disable trigger user`);
    await m.comoDuena(`delete from estook.suscripcion where organizacion_id = $1`, [otra?.id]);
    await m.comoDuena(`delete from estook.organizacion where id = $1`, [otra?.id]);
    await m.comoDuena(`alter table plataforma.cambio_de_suscripcion enable trigger user`);
    expect((await mirar()).meses.slice(0, 2)).toEqual(antes);
    expect(await deAna()).toEqual(suyos);
    const [sinNombre] = await m.comoDuena<{ n: number }>(
      `select count(*)::integer as n from plataforma.cliente_en_el_mes where organizacion_id is null`,
    );
    expect(sinNombre?.n).toBe(1);
  });

  it('los meses se confirman por orden', async () => {
    m.reloj.ahora = dia(4, 2);
    await latir();
    expect((await mirar()).porConfirmar.mes).toBe(mes(2));
    expect(elFallo(await guardar(mes(3), []))).toBe('faltan_datos');
    expect(losDatos(await guardar(mes(2), []))).toEqual({ confirmado: true });
    expect(losDatos(await guardar(mes(3), []))).toEqual({ confirmado: true });
    expect(elFallo(await guardar(mes(5), []))).toBe('faltan_datos');
  });

  it('a quien le falla la tarjeta le falta su cuota entera: ya va sin IVA (0281)', async () => {
    await m.pagos.fallarElCobro(deLaWeb.org);
    await m.pagos.queLleguenLosAvisos();
    // La base lo apunta con la hora de hoy, y aquí el reloj va por delante.
    await m.comoDuena(
      `update estook.suscripcion set impago_desde = $2 where organizacion_id = $1`,
      [deLaWeb.org, m.reloj.ahora.toISOString()],
    );
    expect((await mirar()).cuenta.sinCobrar).toBe(6900);
  });
});

describe('quién lo ve', () => {
  it('un cliente, ni por la API ni en la base', async () => {
    expect(elFallo(await m.api.consultar(deAna.token, 'admin_la_rentabilidad'))).not.toBe('');
    expect(
      elFallo(
        await m.api.ejecutar(deAna.token, 'admin_guardar_los_gastos', {
          mes: mes(4),
          gastos: [],
          factura_de_la_ia: null,
        }),
      ),
    ).not.toBe('');
    const [persona] = await m.comoDuena<{ id: string }>(
      `select persona_id as id from estook.membresia where organizacion_id = $1`,
      [deAna.org],
    );
    await m.base.comoPersona(persona?.id ?? '', async () => {
      for (const tabla of [
        'gastos_del_mes',
        'gasto_fijo',
        'mes_de_la_rentabilidad',
        'cliente_en_el_mes',
      ]) {
        const { rows } = await m.base.bd.query(`select 1 from plataforma.${tabla}`);
        expect(rows, tabla).toEqual([]);
      }
    });
    await expect(
      m.base.comoPersona(persona?.id ?? '', () =>
        m.base.bd.query(`select * from plataforma.lo_medido_del_mes('${mes(1)}-01')`),
      ),
    ).rejects.toThrow(/administrador/);
  });
});

describe('con la API desplegada antes de la 0210', () => {
  it('todo se lee como hasta hoy, el reloj late y los gastos dicen que falta migrar', async () => {
    await m.base.bd.exec(
      await readFile(
        new URL('../migraciones/0210_la_rentabilidad.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    expect(losDatos(await m.api.consultar(m.admin, 'admin_la_rentabilidad'))).toEqual({
      rentabilidad: null,
    });
    const lista = await vendedores();
    expect(lista.dejan).toBeNull();
    expect(lista.comisiones).not.toBeNull();
    expect(
      losDatos<SalidaLosClientes>(await m.api.consultar(m.admin, 'admin_los_clientes')).dejan,
    ).toBeNull();
    expect(elFallo(await guardar(mes(4), []))).toBe('faltan_datos');
    m.reloj.ahora = dia(5, 1);
    await latir();
  });
});
