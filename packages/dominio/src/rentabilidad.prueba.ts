import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  losApuntesDeLasComisiones,
  type CobroDelCliente,
  type Comision,
  type DevolucionAlCliente,
} from './comisiones.ts';
import { centimos, porFraccion } from './dinero.ts';
import { loMismoEnTodos } from './ofertas.ts';
import {
  LO_QUE_COBRA_STRIPE,
  LO_QUE_COBRA_VERIFACTI,
  LO_QUE_CUESTA_EL_SERVIDOR,
  laCuentaDelMes,
  lasCuotasDeVerifacti,
  loQueDeja,
  loQueNosCuesta,
  loQueNosQueda,
  loQueSeQuedaStripe,
  losApuntesDelMes,
  losQueSiguen,
  type ClienteDeLaCuenta,
  type LoMedidoDeUnaEmpresa,
} from './rentabilidad.ts';

/** Lo que nos queda (0245, apartado 6; 0251). */

const VEINTE: Comision = {
  tipo: 'lineal',
  escalones: [{ meses: null, menos: loMismoEnTodos(20) }],
  inicial: null,
};
const dia = (texto: string) => new Date(`${texto}T10:00:00Z`);

function cobro(que: Partial<CobroDelCliente> & { organizacionId: string }): CobroDelCliente {
  const sinIva = que.sinIva ?? 6900;
  return {
    id: `in_${que.organizacionId}`,
    cobradoEn: dia('2027-01-10'),
    sinIva,
    importe: porFraccion(centimos(sinIva), 1.21),
    plan: 'pro',
    locales: 1,
    desde: dia('2027-01-10'),
    hasta: dia('2027-02-10'),
    ...que,
  };
}
const cliente = (
  organizacionId: string,
  que: Partial<ClienteDeLaCuenta> = {},
): ClienteDeLaCuenta => ({
  organizacionId,
  vendedorId: null,
  plan: 'pro',
  locales: 1,
  sinCobrar: 0,
  escalones: [],
  ...que,
});
const medido = (
  organizacionId: string,
  que: Partial<LoMedidoDeUnaEmpresa> = {},
): LoMedidoDeUnaEmpresa => ({
  organizacionId,
  microEuros: 0,
  nifs: 0,
  registrosDeMas: 0,
  localesConTpv: 0,
  ...que,
});

function enero(d: {
  cobros?: CobroDelCliente[];
  devoluciones?: DevolucionAlCliente[];
  clientes: ClienteDeLaCuenta[];
  medido?: LoMedidoDeUnaEmpresa[];
  deAna?: string[];
  ganaHasta?: Date;
  mes?: string;
}) {
  const cobros = d.cobros ?? [];
  const apuntes = losApuntesDeLasComisiones(
    {
      cobros,
      devoluciones: d.devoluciones ?? [],
      quienLosTrajo: (d.deAna ?? []).map((organizacionId) => ({
        organizacionId,
        vendedorId: 'ana',
        desde: dia('2027-01-01'),
      })),
      comisiones: [{ ...VEINTE, vendedorId: 'ana', desde: dia('2026-12-01') }],
      gananHasta: new Map(d.ganaHasta === undefined ? [] : [['ana', d.ganaHasta]]),
      conLosQueYaNoGanan: true,
    },
    dia('2028-12-31'),
  );
  return laCuentaDelMes({
    apuntes: losApuntesDelMes(apuntes, d.mes ?? '2027-01', {
      empieza: '2027-01',
      ultimoCerrado: null,
      yaContados: new Set(),
    }),
    cobros,
    medido: d.medido ?? [],
    clientes: d.clientes,
  });
}

describe('lo que nos queda de un cliente', () => {
  it('lo pagado, menos la comisión y lo que cuesta', () => {
    const c = enero({
      cobros: [cobro({ organizacionId: 'bar' })],
      clientes: [cliente('bar', { vendedorId: 'ana' })],
      medido: [medido('bar', { microEuros: 461_234, nifs: 1, localesConTpv: 1 })],
      deAna: ['bar'],
    });
    const [bar] = c.porCliente;
    // 83,49 € con IVA: el 2,2 % es 1,84 €, y 0,25 € más.
    expect(bar).toMatchObject({
      vendedorId: 'ana',
      pagado: 6900,
      comision: 1380,
      ia: 47,
      stripe: 209,
      verifacti: 1499,
      servidor: 185,
    });
    expect(bar === undefined ? 0 : loQueDeja(bar)).toBe(6900 - 1380 - 47 - 209 - 1499 - 185);
    // Y con 155,40 € fijos se pierde dinero: se dice en negativo.
    expect(loQueNosQueda(c, 15540)).toBe(6900 - 1380 - 1940 - 15540);
  });

  it('un año pagado de una vez se reparte en doce, y la comisión de Stripe también', () => {
    const cobros = [cobro({ organizacionId: 'bar', sinIva: 75900, hasta: dia('2028-01-10') })];
    const deCada = Array.from({ length: 12 }, (_, i) =>
      enero({
        cobros,
        clientes: [cliente('bar')],
        mes: `2027-${String(i + 1).padStart(2, '0')}`,
      }),
    );
    expect(deCada.map((c) => c.pagado)).toEqual(Array.from({ length: 12 }, () => 6325));
    expect(deCada.reduce((s, c) => s + c.stripe, 0)).toBe(loQueSeQuedaStripe(91839));
    expect(deCada[11]?.servidor).toBe(185);
  });

  it('a quien le falla el cobro no paga, y sigue costando', () => {
    const c = enero({
      clientes: [cliente('bar', { sinCobrar: 6900, locales: 2 })],
      medido: [medido('bar', { microEuros: 10_000 })],
    });
    expect(c.porCliente[0]).toMatchObject({ pagado: 0, ia: 1, stripe: 0, servidor: 370 });
    expect(c).toMatchObject({ pagan: 0, sinCobrar: 6900, aPrecioNormal: 6900, pagado: 0 });
  });

  it('quien está en sus días gratis y no ha gastado nada no sale', () => {
    expect(enero({ clientes: [cliente('bar')] }).porCliente).toEqual([]);
  });

  it('en Gestión y en Pausa, solo el servidor', () => {
    const c = enero({
      cobros: [
        cobro({ organizacionId: 'uno', plan: 'gestion', sinIva: 1499 }),
        cobro({ organizacionId: 'dos', plan: 'pausa', sinIva: 900 }),
      ],
      clientes: [cliente('uno', { plan: 'gestion' }), cliente('dos', { plan: 'pausa' })],
    });
    expect(c.porCliente.map((x) => x.servidor)).toEqual([55, 55]);
    expect(c).toMatchObject({ locales: 2, localesSoloServidor: 2 });
  });
});

describe('la cuenta del mes', () => {
  it('dice por qué no ha entrado todo: los descuentos, lo que no se cobró y lo devuelto', () => {
    const c = enero({
      cobros: [
        cobro({ organizacionId: 'conDescuento', sinIva: 5520 }),
        cobro({ organizacionId: 'entero' }),
        cobro({ organizacionId: 'devuelto' }),
      ],
      devoluciones: [
        {
          id: '1',
          organizacionId: 'devuelto',
          devueltoEn: dia('2027-01-20'),
          importe: 8349,
          cobroId: 'in_devuelto',
        },
      ],
      clientes: [
        cliente('conDescuento', { escalones: [{ meses: 1, menos: loMismoEnTodos(20) }] }),
        cliente('entero'),
        cliente('devuelto'),
        cliente('impago', { sinCobrar: 6900 }),
      ],
    });
    expect(c).toMatchObject({
      aPrecioNormal: 4 * 6900,
      descuentos: 1380,
      sinCobrar: 6900,
      devuelto: 6900,
      pagado: 5520 + 6900,
    });
    expect(c.aPrecioNormal - c.descuentos - c.sinCobrar - c.devuelto).toBe(c.pagado);
    // Stripe no devuelve lo suyo.
    expect(c.porCliente.find((x) => x.organizacionId === 'devuelto')?.stripe).toBe(209);
  });

  it('lo que ya no gana un vendedor que falló se queda en Estook, y sigue contando', () => {
    const c = enero({
      cobros: [cobro({ organizacionId: 'bar' })],
      clientes: [cliente('bar', { vendedorId: 'ana' })],
      deAna: ['bar'],
      ganaHasta: dia('2027-01-05'),
    });
    expect(c).toMatchObject({ pagado: 6900, comisiones: 0 });
    expect(c.porCliente[0]).toMatchObject({ vendedorId: 'ana', comision: 0 });
  });

  it('Verifacti: el primer NIF se paga aunque no lo use nadie, y lo fijo se reparte sin perder nada', () => {
    expect(enero({ clientes: [cliente('bar')] }).verifacti).toBe(1499);
    const c = enero({
      clientes: [cliente('uno'), cliente('dos'), cliente('tres')],
      medido: [
        medido('uno', { nifs: 1, registrosDeMas: 4500 }),
        medido('dos', { nifs: 2 }),
        medido('tres'),
      ],
    });
    // 14,99 + 2 × 1,99 € entre tres NIF, y 9 € por los 4.500 registros de más.
    expect(lasCuotasDeVerifacti(3)).toBe(1897);
    expect(c.verifacti).toBe(1897 + 900);
    expect(c.porCliente.map((x) => [x.organizacionId, x.verifacti])).toEqual([
      ['uno', 633 + 900],
      ['dos', 632 + 632],
    ]);
  });

  it('la IA de las cuentas de la casa también se paga, y se dice aparte', () => {
    const c = enero({
      clientes: [cliente('bar')],
      medido: [medido('bar', { microEuros: 20_000 }), medido('casa', { microEuros: 50_000 })],
    });
    expect(c).toMatchObject({ ia: 7, iaDeLaCasa: 5 });
  });

  it('la suma de los clientes es la del total', () => {
    const c = enero({
      cobros: ['a', 'b', 'c'].map((organizacionId) => cobro({ organizacionId })),
      clientes: [cliente('a', { vendedorId: 'ana' }), cliente('b'), cliente('c')],
      medido: [medido('a', { nifs: 1 }), medido('b', { nifs: 1 })],
      deAna: ['a'],
    });
    const suma = c.porCliente.reduce((s, x) => s + loQueDeja(x), 0);
    expect(suma).toBe(loQueNosQueda(c, 0));
    expect(c.porCliente.reduce((s, x) => s + loQueNosCuesta(x), 0)).toBe(loQueNosCuesta(c));
  });
});

describe('en qué mes cuenta', () => {
  const apuntes = losApuntesDeLasComisiones(
    {
      cobros: [
        cobro({
          organizacionId: 'viejo',
          cobradoEn: dia('2026-12-10'),
          desde: dia('2026-12-10'),
          hasta: dia('2027-01-10'),
        }),
        cobro({ organizacionId: 'contado' }),
        cobro({ organizacionId: 'tarde' }),
      ],
      devoluciones: [],
      quienLosTrajo: [],
      comisiones: [],
      gananHasta: new Map(),
    },
    dia('2027-03-01'),
  );
  const los = (mes: string) =>
    losApuntesDelMes(apuntes, mes, {
      empieza: '2027-01',
      ultimoCerrado: '2027-01',
      yaContados: new Set(['in_contado:0']),
    }).map((a) => a.organizacionId);

  it('un mes cerrado no cambia: lo que llega tarde entra en el siguiente, y lo contado no se repite', () => {
    expect(los('2027-01')).toEqual([]);
    expect(los('2027-02')).toEqual(['tarde']);
  });
});

it('de los gastos, solo vienen escritos los de cada mes', () => {
  const g = (nombre: string, cadaMes: boolean) => ({ nombre, importe: 100, cadaMes, nota: null });
  expect(losQueSiguen([g('Supabase', true), g('Un aparato', false)])).toHaveLength(1);
});

it('las tarifas son las del documento de costes', () => {
  const doc = readFileSync(
    fileURLToPath(new URL('../../../herramientas/coste-por-local.mjs', import.meta.url)),
    'utf8',
  );
  const numero = (de: RegExp) => Number(de.exec(doc)?.[1]);
  const stripe = numero(/normal: ([\d.]+), premium/) + numero(/suscripciones: ([\d.]+)/);
  expect(stripe).toBeCloseTo(LO_QUE_COBRA_STRIPE.parte, 6);
  expect(numero(/fijo: ([\d.]+), suscripciones/) * 100).toBe(LO_QUE_COBRA_STRIPE.fijo);
  expect(numero(/primerNif: ([\d.]+)/) * 100).toBeCloseTo(LO_QUE_COBRA_VERIFACTI.primerNif, 6);
  expect(numero(/cadaNifMas: ([\d.]+)/) * 100).toBeCloseTo(LO_QUE_COBRA_VERIFACTI.cadaNifMas, 6);
  expect(numero(/incluidas: (\d+)/)).toBe(LO_QUE_COBRA_VERIFACTI.incluidos);
  expect(numero(/extra: ([\d.]+)/) * 100).toBeCloseTo(LO_QUE_COBRA_VERIFACTI.cadaRegistroMas, 6);
  const servidor = numero(/INFRAESTRUCTURA = ([\d.]+)/) * 100;
  expect(servidor).toBeCloseTo(LO_QUE_CUESTA_EL_SERVIDOR.soloServidor, 6);
  expect(
    servidor + (numero(/GOOGLE_PLACES = ([\d.]+)/) + numero(/CONECTOR = ([\d.]+)/)) * 100,
  ).toBeCloseTo(LO_QUE_CUESTA_EL_SERVIDOR.normal, 6);
});
