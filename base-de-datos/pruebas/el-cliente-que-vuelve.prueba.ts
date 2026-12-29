import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FichaDeCliente } from '../../servidor/aplicacion/consultas/clientes.ts';
import type { FichaDeVendedor } from '../../servidor/aplicacion/consultas/vendedores.ts';
import { elFallo, losDatos } from './despachador.ts';
import { enTodos, montarLasOfertas, type UnMontaje } from './un-montaje-de-ofertas.ts';

/**
 * El cliente que se va del todo y vuelve (0248, apartado 7; decisión 0250), con el Stripe de mentira: su
 * código caduca siempre; su vendedor lo conserva si sigue con Estook, y lo pierde si está de baja. Lo ya
 * ganado y los meses cerrados no se tocan, y la Pausa no es irse.
 */
const ANO = new Date(Date.now()).getUTCFullYear() + 1;
const dia = (mes: number, d: number) =>
  new Date(
    `${String(ANO)}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}T10:00:00Z`,
  );
const SECRETO = 'el-reloj-de-quien-vuelve';

let m: UnMontaje;
let numero = 0;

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

/** Un vendedor que gana el 20 %, con un código que quita la mitad los tres primeros meses. */
async function unVendedor(): Promise<{ id: string; codigo: string }> {
  numero += 1;
  const { vendedorId } = losDatos<{ vendedorId: string }>(
    await m.api.ejecutar(m.admin, 'admin_crear_vendedor', {
      nombre: `Vendedor ${String(numero)}`,
      telefono: null,
      correo: null,
      notas: null,
      comision: { tipo: 'lineal', escalones: [enTodos(null, 20)], inicial: null },
    }),
  );
  const codigo = `VUELVE-${String(numero)}`;
  losDatos(
    await m.api.ejecutar(m.admin, 'admin_crear_un_codigo', {
      vendedor_id: vendedorId,
      codigo,
      tipo: 'fijo',
      escalones: [enTodos(3, 50)],
      dias: null,
      una_vez: false,
      se_usa_meses: null,
    }),
  );
  return { id: vendedorId, codigo };
}
async function unCliente(codigo: string) {
  const cuenta = await m.cuenta(codigo);
  await pagar(cuenta);
  return cuenta;
}
async function pagar(cuenta: { token: string; org: string }) {
  await m.pagar(cuenta.token);
  await m.pagos.cobrar(cuenta.org);
  await m.pagos.queLleguenLosAvisos();
}
async function seVa(org: string) {
  const { otraVez } = await m.pagos.acabar(org);
  await m.pagos.queLleguenLosAvisos();
  return otraVez;
}
const deBaja = async (id: string, meses = 24) =>
  losDatos(
    await m.api.ejecutar(m.admin, 'admin_dar_de_baja_al_vendedor', {
      vendedor_id: id,
      porque: 'se_va',
      meses,
    }),
  );
const pasan = (dias: number) => {
  m.reloj.ahora = new Date(m.reloj.ahora.getTime() + dias * 86_400_000);
};
const suFicha = async (org: string) =>
  losDatos<FichaDeCliente>(
    await m.api.consultar(m.admin, 'admin_un_cliente', { organizacion_id: org }),
  );
const suVendedor = async (id: string) =>
  losDatos<FichaDeVendedor>(
    await m.api.consultar(m.admin, 'admin_un_vendedor', { vendedor_id: id }),
  ).comisiones;
const latir = () =>
  m.api.despachador.latir({ tokenDeSesion: null, correlacionId: crypto.randomUUID() }, SECRETO);
const susApuntes = (org: string) =>
  m.comoDuena<{ vendedor_id: string | null; porque: string | null }>(
    `select vendedor_id, porque from plataforma.quien_lo_trajo where organizacion_id = $1 order by id`,
    [org],
  );

describe('su código caduca', () => {
  it('quien vuelve paga el precio normal, y no puede poner otro código', async () => {
    const v = await unVendedor();
    const c = await unCliente(v.codigo);
    expect(await m.loCobrado(c.org)).toEqual([3450]);
    await seVa(c.org);
    pasan(20);
    // Ni el suyo otra vez, ni el de otro.
    expect(
      elFallo(
        await m.api.ejecutar(c.token, 'poner_mi_codigo', { codigo: (await unVendedor()).codigo }),
      ),
    ).not.toBeNull();
    await pagar(c);
    expect(await m.loCobrado(c.org)).toEqual([3450, 6900]);
    expect(m.pagos.elCuponDe(c.org)).toBeNull();
  });
});

describe('su vendedor', () => {
  it('si sigue con Estook, sigue siendo suyo, y por el mes que le toca', async () => {
    const v = await unVendedor();
    const c = await unCliente(v.codigo);
    await seVa(c.org);
    pasan(70);
    await pagar(c);
    expect((await suFicha(c.org)).cliente.vendedor).toMatchObject({ id: v.id });
    expect((await suFicha(c.org)).llegada?.volvioSinVendedor).toBeNull();
    expect((await suVendedor(v.id))?.clientes[c.org]).toMatchObject({
      pagado: 6900,
      gana: 1380,
      mes: 3,
    });
    expect(await susApuntes(c.org)).toHaveLength(1);
  });

  it('si está de baja, vuelve sin vendedor aunque le quedaran meses, y lo ya ganado no cambia', async () => {
    const v = await unVendedor();
    const c = await unCliente(v.codigo);
    const seQueda = await unCliente(v.codigo);
    await deBaja(v.id);
    await seVa(c.org);
    pasan(35);
    await latir();
    const cerrados = await m.comoDuena<{ id: number }>(
      `select * from plataforma.comision_ganada where vendedor_id = $1 order by id`,
      [v.id],
    );
    expect(cerrados.length).toBeGreaterThan(0);

    await pagar(c);
    const ficha = await suFicha(c.org);
    expect(ficha.cliente.vendedor).toBeNull();
    expect(ficha.llegada?.volvioSinVendedor).toEqual({
      en: expect.any(String) as string,
      loTrajo: `Vendedor ${String(numero)}`,
    });
    // Ni un céntimo desde el primer cobro de la vuelta, tampoco los siguientes.
    const suyo = await suVendedor(v.id);
    expect(suyo?.baja).toMatchObject({ aunGana: true });
    expect(suyo?.clientes[c.org]).toBeUndefined();
    const [ganado] = await m.comoDuena<{ n: number }>(
      `select count(*)::integer as n from plataforma.comision_ganada
        where organizacion_id = $1 and tipo = 'cuota'`,
      [c.org],
    );
    await m.pasaElPeriodo(c.org);
    await m.pasaElPeriodo(c.org);
    await latir();
    expect(
      await m.comoDuena(
        `select * from plataforma.comision_ganada
          where vendedor_id = $1 and id <= $2 order by id`,
        [v.id, Math.max(...cerrados.map((x) => x.id))],
      ),
    ).toEqual(cerrados);
    expect(
      await m.comoDuena(
        `select count(*)::integer as n from plataforma.comision_ganada
          where organizacion_id = $1 and tipo = 'cuota'`,
        [c.org],
      ),
    ).toEqual([ganado]);
    // Y el que no se fue sigue siendo suyo.
    expect((await suFicha(seQueda.org)).cliente.vendedor).toMatchObject({ id: v.id });
  }, 60_000);

  it('un aviso repetido no hace nada más, y si después se le pone otro, ya es de ese', async () => {
    const v = await unVendedor();
    const otro = await unVendedor();
    const c = await unCliente(v.codigo);
    await deBaja(v.id);
    const otraVez = await seVa(c.org);
    pasan(5);
    await pagar(c);
    await otraVez();
    await m.pagos.cobrar(c.org);
    await m.pagos.queLleguenLosAvisos();
    expect(await susApuntes(c.org)).toEqual([
      { vendedor_id: v.id, porque: null },
      { vendedor_id: null, porque: 'vuelve' },
    ]);
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_poner_el_vendedor', {
        organizacion_id: c.org,
        codigo: otro.codigo,
        motivo: 'Lo ha convencido otro',
      }),
    );
    expect((await suFicha(c.org)).llegada?.volvioSinVendedor).toBeNull();
  });
});

describe('la Pausa no es irse', () => {
  it('sigue siendo de su vendedor, que gana su parte de los 9 €, también de baja', async () => {
    const v = await unVendedor();
    const c = await unCliente(v.codigo);
    await deBaja(v.id);
    losDatos(await m.api.ejecutar(c.token, 'cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' }));
    await m.pagos.queLleguenLosAvisos();
    await m.pasaElPeriodo(c.org);
    expect((await suFicha(c.org)).cliente.vendedor).toMatchObject({ id: v.id });
    const suyo = (await suVendedor(v.id))?.clientes[c.org];
    expect((suyo?.gana ?? 0) * 5).toBe(suyo?.pagado);
    expect(suyo?.pagado).toBeGreaterThan(0);
    expect(suyo?.pagado).toBeLessThanOrEqual(900);
    expect(await susApuntes(c.org)).toHaveLength(1);
  });
});

describe('quién puede', () => {
  it('solo el sistema le quita el vendedor a nadie', async () => {
    const v = await unVendedor();
    const c = await unCliente(v.codigo);
    await expect(
      m.comoDuena(`select plataforma.vuelve_sin_vendedor($1, now())`, [c.org]),
    ).rejects.toThrow('lo mira el sistema');
  });
});

describe('con la API desplegada antes de la 0209', () => {
  it('se vuelve y se paga como hasta hoy', async () => {
    const v = await unVendedor();
    const c = await unCliente(v.codigo);
    await deBaja(v.id);
    await m.base.bd.exec(
      await readFile(
        new URL('../migraciones/0209_el_cliente_que_vuelve.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    await seVa(c.org);
    pasan(5);
    await pagar(c);
    const ficha = await suFicha(c.org);
    expect(ficha.cliente.vendedor).toMatchObject({ id: v.id });
    expect(ficha.llegada?.volvioSinVendedor).toBeNull();
  });
});
