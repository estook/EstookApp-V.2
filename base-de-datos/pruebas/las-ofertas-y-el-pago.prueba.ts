import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { centimos, conIva, conSuDescuento } from '@estook/dominio';
import { losDatos } from './despachador.ts';
import { enTodos, montarLasOfertas, type UnMontaje } from './un-montaje-de-ofertas.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Lo que se cobra con cada oferta** (0245, 0247), mes a mes y con el Stripe de mentira, que hace lo que se
 * comprobó con el de verdad el 29-dic:
 *
 *   · cada mes lleva el descuento de ese mes, y al acabar, el precio normal
 *   · el escalonado no se pisa con la bajada de plan (0229), ni con subir
 *   · al año no se rebaja el año entero por un descuento de unos meses
 *   · el reloj pone el que un aviso perdido no puso
 */
let m: UnMontaje;
beforeAll(async () => {
  m = await montarLasOfertas();
}, 120_000);
afterAll(async () => {
  await m.base.cerrar();
});

const FACTURA = { nif: '12345678Z', nombre: 'Lucía Prueba', direccion: 'Calle Mayor 1, Madrid' };
const cambiar = async (token: string, plan: string, intervalo = 'mes', factura?: object) => {
  losDatos(
    await m.api.ejecutar(token, 'cambiar_de_plan', {
      plan,
      intervalo,
      ...(factura === undefined ? {} : { factura }),
    }),
  );
  await m.pagos.queLleguenLosAvisos();
};
const loQueCostaria = async (token: string, plan: string, intervalo = 'mes') =>
  losDatos<{ hoy: number; siguiente: { importe: number; dia: string } | null }>(
    await m.api.consultar(token, 'cuanto_se_cobra', { que: 'plan', plan, intervalo }),
  );
const conElIva = (sinIva: number) => conIva(centimos(sinIva), 0.21);

describe('sin que nadie lo note', () => {
  it('si un aviso de Stripe se pierde, el reloj pone el descuento al día siguiente', async () => {
    await m.unCodigo('PRONTO', {
      tipo: 'escalonado',
      escalones: [enTodos(1, 30), enTodos(2, 15)],
    });
    const { token, org } = await m.cuenta('PRONTO');
    await m.pagar(token);
    await m.pagos.cobrar(org);
    expect(m.pagos.elCuponDe(org)).toBe('estook-rebaja-15-siempre');
    // Se le pone el de antes, como si el aviso no hubiera llegado.
    const [s] = await m.comoDuena<{ id: string }>(
      `select stripe_suscripcion as id from estook.suscripcion where organizacion_id = $1`,
      [org],
    );
    const id = s?.id ?? '';
    m.losAvisosSePierden(true);
    const { linea } = await m.pagos.leerSuscripcion(id);
    await m.pagos.cambiarSuscripcion(id, { linea, cupon: 'estook-rebaja-30-siempre' });
    await m.pagos.queLleguenLosAvisos();
    m.losAvisosSePierden(false);

    const secreto = 'el-reloj-de-las-ofertas';
    await m.comoDuena(
      `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
      [secreto],
    );
    m.reloj.ahora = new Date(m.reloj.ahora.getTime() + 86_400_000);
    await m.api.despachador.latir(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      secreto,
    );
    expect(m.pagos.elCuponDe(org)).toBe('estook-rebaja-15-siempre');
  });
});

describe('mes a mes', () => {
  it('un descuento fijo dura sus meses, los que se escriban, y después el precio normal', async () => {
    await m.unCodigo('FIJO3', { escalones: [enTodos(3, 20)] });
    const { token, org } = await m.cuenta('FIJO3');
    const sesion = await m.pagar(token);
    // La página de Stripe lo sabe contar: tres meses.
    expect(m.pagos.elCuponDelPago(sesion)).toBe('estook-rebaja-20-3');
    await m.pagos.cobrar(org);
    for (let k = 0; k < 4; k += 1) await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([5520, 5520, 5520, 6900, 6900]);
  });

  it('el escalonado cambia solo en cada escalón, y es distinto en cada plan', async () => {
    await m.unCodigo('ESCALA', {
      tipo: 'escalonado',
      escalones: [
        { meses: 2, menos: { gestion: 50, esencial: 40, pro: 30, pay: 20 } },
        { meses: 1, menos: { gestion: 25, esencial: 20, pro: 15, pay: 10 } },
        { meses: null, menos: { gestion: 0, esencial: 0, pro: 5, pay: 0 } },
      ],
    });
    const { token, org } = await m.cuenta('ESCALA');
    await m.pagar(token);
    await m.pagos.cobrar(org);
    for (let k = 0; k < 4; k += 1) await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([4830, 4830, 5865, 6555, 6555]);
  });

  it('con días gratis, los meses cuentan desde el primer cobro', async () => {
    await m.unCodigo('FIJO2', { escalones: [enTodos(2, 50)] });
    const { token, org } = await m.cuenta('FIJO2');
    await m.comoDuena(
      `update estook.suscripcion set dias_de_prueba = 15 where organizacion_id = $1`,
      [org],
    );
    await m.pagar(token);
    for (let k = 0; k < 3; k += 1) await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([3450, 3450, 6900]);
  });

  it('el código de días gratis los da, en lugar de los que haya para todos, y no rebaja nada', async () => {
    await m.unCodigo('GRATIS40', { tipo: 'dias', dias: 40 });
    const { token, org } = await m.cuenta('GRATIS40');
    expect(losDatos(await m.api.consultar(token, 'mi_suscripcion'))).toMatchObject({
      diasDePrueba: 40,
    });
    const antes = m.reloj.ahora.getTime();
    await m.pagar(token);
    const [s] = await m.comoDuena<{ hasta: string; estado: string }>(
      `select periodo_hasta::text as hasta, estado from estook.suscripcion where organizacion_id = $1`,
      [org],
    );
    expect(s?.estado).toBe('prueba');
    expect((new Date(s?.hasta ?? '').getTime() - antes) / 86_400_000).toBeCloseTo(40, 1);
    await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([6900]);
  });
});

describe('el escalonado y los cambios de plan', () => {
  const ESCALONES = [
    { meses: 2, menos: { gestion: 50, esencial: 40, pro: 30, pay: 20 } },
    { meses: 2, menos: { gestion: 20, esencial: 20, pro: 10, pay: 10 } },
  ];

  it('una bajada pedida no se pisa con el escalón: ese día entra el plan con su descuento', async () => {
    await m.unCodigo('BAJA', { tipo: 'escalonado', escalones: ESCALONES });
    const { token, org } = await m.cuenta('BAJA');
    await m.pagar(token);
    await m.pagos.cobrar(org);
    await m.pasaElPeriodo(org);
    // Está en su segundo mes. Baja a Gestión, que entra en el tercero, con otro escalón.
    const visto = await loQueCostaria(token, 'gestion');
    await cambiar(token, 'gestion');
    for (let k = 0; k < 3; k += 1) await m.pasaElPeriodo(org);
    const cobrado = await m.loCobrado(org);
    const [normal] = cobrado.slice(-1);
    expect(cobrado.slice(0, 2)).toEqual([4830, 4830]);
    expect(cobrado[2]).toBe(conSuDescuento(normal ?? 0, 20));
    expect(cobrado[3]).toBe(cobrado[2]);
    expect(normal).toBeGreaterThan(cobrado[2] ?? 0);
    // Y lo que se enseñó antes de confirmar es lo que se cobró.
    expect(visto.hoy).toBe(0);
    expect(visto.siguiente?.importe).toBe(conElIva(cobrado[2] ?? 0));
  });

  it('echarse atrás de la bajada deja el descuento de su plan', async () => {
    const { token, org } = await m.cuenta('BAJA');
    await m.pagar(token);
    await m.pagos.cobrar(org);
    await cambiar(token, 'gestion');
    losDatos(await m.api.ejecutar(token, 'quitar_el_cambio_pedido', {}));
    await m.pagos.queLleguenLosAvisos();
    for (let k = 0; k < 2; k += 1) await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([4830, 4830, 6210]);
  });

  it('subir se cobra hoy con el descuento de este mes, no con el del que viene', async () => {
    const { token, org } = await m.cuenta('BAJA');
    await m.pagar(token, { plan: 'gestion' });
    await m.pagos.cobrar(org);
    await m.pasaElPeriodo(org);
    // Segundo mes, recién cobrado: el que lleva puesto ya es el del tercero.
    expect(m.pagos.elCuponDe(org)).toBe('estook-rebaja-20-siempre');
    const [, pagado = 0] = await m.loCobrado(org);
    const visto = await loQueCostaria(token, 'pro');
    // Pro con su 30 % menos lo que queda de Gestión, que es todo.
    expect(visto.hoy).toBe(conElIva(4830 - pagado));
    // Y el mes que viene, Pro con el 10 %.
    expect(visto.siguiente?.importe).toBe(conElIva(6210));
    await cambiar(token, 'pro', 'mes', FACTURA);
    expect(m.pagos.elCuponDe(org)).toBe('estook-rebaja-10-siempre');
    for (let k = 0; k < 3; k += 1) await m.pasaElPeriodo(org);
    expect((await m.loCobrado(org)).slice(-3)).toEqual([6210, 6210, 6900]);
  });

  it('en Pausa no se rebaja, y al volver sigue por el mes que le toca', async () => {
    await m.unCodigo('CINCO', { escalones: [enTodos(5, 20)] });
    const { token, org } = await m.cuenta('CINCO');
    await m.pagar(token);
    await m.pagos.cobrar(org);
    await cambiar(token, 'pausa');
    await m.pasaElPeriodo(org);
    const [, enPausa] = await m.loCobrado(org);
    const [cuota] = await m.comoDuena<{ importe: number }>(
      `select importe from plataforma.cuota_de_stripe where organizacion_id = $1`,
      [org],
    );
    expect(enPausa).toBe(cuota?.importe);
    expect(m.pagos.elCuponDe(org)).toBeNull();
    await cambiar(token, 'pro');
    expect(m.pagos.elCuponDe(org)).toBe('estook-rebaja-20-siempre');
  });
});

describe('pagando al año', () => {
  it('uno de unos meses no rebaja el año entero', async () => {
    await m.unCodigo('TRESMESES', { escalones: [enTodos(3, 20)] });
    const { token, org } = await m.cuenta('TRESMESES');
    expect(m.pagos.elCuponDelPago(await m.abrirElPago(token, { intervalo: 'ano' }))).toBeNull();
    await m.pagar(token, { intervalo: 'ano' });
    await m.pagos.cobrar(org);
    expect(await m.loCobrado(org)).toEqual([75900]);
  });

  it('uno de un año rebaja el primero, y uno de siempre, todos', async () => {
    await m.unCodigo('UNANO', { escalones: [enTodos(12, 20)] });
    await m.unCodigo('SIEMPRE', { escalones: [enTodos(null, 10)] });
    const uno = await m.cuenta('UNANO');
    const otro = await m.cuenta('SIEMPRE');
    const suSesion = await m.pagar(uno.token, { intervalo: 'ano' });
    expect(m.pagos.elCuponDelPago(suSesion)).toBe('estook-rebaja-20-1');
    await m.pagos.cobrar(uno.org);
    await m.pagar(otro.token, { intervalo: 'ano' });
    await m.pagos.cobrar(otro.org);
    await m.pasaElPeriodo(uno.org);
    await m.pasaElPeriodo(otro.org);
    expect(await m.loCobrado(uno.org)).toEqual([60720, 75900]);
    expect(await m.loCobrado(otro.org)).toEqual([68310, 68310]);
  });
});
