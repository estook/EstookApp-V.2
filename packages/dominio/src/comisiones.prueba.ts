import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  LO_QUE_CUESTA_UN_LOCAL,
  comoComision,
  cuandoSeRecupera,
  elMesDe,
  enQueMesEntra,
  laComisionEnCorto,
  loQueSeLePaga,
  losApuntesDeLasComisiones,
  porQueNoValeLaComision,
  siVendeAlMes,
  type ApunteDeComision,
  type CobroDelCliente,
  type Comision,
  type LoQueHayParaLaCuenta,
  type PagoInicial,
} from './comisiones.ts';
import { centimos, desdeEuros, porFraccion } from './dinero.ts';
import { loMismoEnTodos } from './ofertas.ts';

/** La comisión de cada vendedor (0245, apartado 5): todas las filas de su tabla «Qué pasa / Qué se hace». */

const lineal = (parte: number, meses: number | null = null): Comision => ({
  tipo: 'lineal',
  escalones: [{ meses, menos: loMismoEnTodos(parte) }],
  inicial: null,
});
const BAJANDO: Comision = {
  tipo: 'escalonado',
  escalones: [
    ...[20, 15, 10].map((n) => ({ meses: 12, menos: loMismoEnTodos(n) })),
    { meses: null, menos: loMismoEnTodos(5) },
  ],
  inicial: null,
};
const INICIAL: PagoInicial = {
  importes: { gestion: 1000, esencial: 2500, pro: 4500, pay: 5500 },
  mes: 2,
};
const SOLO_INICIAL: Comision = { tipo: 'inicial', escalones: [], inicial: INICIAL };

const dia = (texto: string) => new Date(`${texto}T10:00:00Z`);
let numero = 0;
/** Un cobro de un mes de Pro, si no se dice otra cosa. */
function cobro(desde: string, que: Partial<CobroDelCliente> = {}): CobroDelCliente {
  numero += 1;
  const sinIva = que.sinIva ?? 6900;
  const [anio = 0, mes = 0, d = 0] = desde.split('-').map(Number);
  return {
    id: `in_${String(numero)}`,
    organizacionId: 'bar',
    cobradoEn: dia(desde),
    sinIva,
    importe: porFraccion(centimos(sinIva), 1.21),
    plan: 'pro',
    locales: 1,
    desde: dia(desde),
    hasta: new Date(Date.UTC(anio, mes, d, 10)),
    ...que,
  };
}
const elAno = (desde: string, sinIva = 75900) =>
  cobro(desde, { sinIva, hasta: dia(`${String(Number(desde.slice(0, 4)) + 1)}${desde.slice(4)}`) });
const meses = (cuantos: number, que: Partial<CobroDelCliente> = {}) =>
  Array.from({ length: cuantos }, (_, i) =>
    cobro(`${String(2027 + Math.floor(i / 12))}-${String((i % 12) + 1).padStart(2, '0')}-10`, que),
  );

function cuenta(
  comision: Comision,
  cobros: readonly CobroDelCliente[],
  mas: Partial<LoQueHayParaLaCuenta> = {},
  hasta = '2040-01-01',
): readonly ApunteDeComision[] {
  return losApuntesDeLasComisiones(
    {
      cobros,
      devoluciones: [],
      quienLosTrajo: [{ organizacionId: 'bar', vendedorId: 'marta', desde: dia('2027-01-05') }],
      comisiones: [{ ...comision, vendedorId: 'marta', desde: dia('2027-01-01') }],
      gananHasta: new Map(),
      ...mas,
    },
    dia(hasta),
  );
}
const importes = (l: readonly ApunteDeComision[]) => l.map((a) => a.importe);
const total = (l: readonly ApunteDeComision[]) => l.reduce((s, a) => s + a.importe, 0);

describe('los tres tipos', () => {
  it('la cuota lineal: siempre, o durante unos meses', () => {
    expect(importes(cuenta(lineal(20), meses(3)))).toEqual([1380, 1380, 1380]);
    expect(importes(cuenta(lineal(20, 2), meses(4)))).toEqual([1380, 1380, 0, 0]);
  });

  it('el escalonado baja en su mes', () => {
    const l = importes(cuenta(BAJANDO, meses(37)));
    expect([l[0], l[11], l[12], l[23], l[24], l[35], l[36]]).toEqual([
      1380, 1380, 1035, 1035, 690, 690, 345,
    ]);
  });

  it('el pago inicial: una sola vez, al pagar su mes 2', () => {
    const l = cuenta(SOLO_INICIAL, meses(4)).filter((a) => a.importe > 0);
    expect(l.map((a) => [a.tipo, a.mesDelCliente, a.importe])).toEqual([['inicial', 2, 4500]]);
    expect(total(cuenta(SOLO_INICIAL, meses(1)))).toBe(0);
  });

  it('se suma a los otros dos, y es por cada local', () => {
    expect(total(cuenta({ ...lineal(20), inicial: INICIAL }, meses(2)))).toBe(1380 * 2 + 4500);
    const tres = meses(2, { sinIva: 6900 * 3, locales: 3 });
    expect(total(cuenta(SOLO_INICIAL, tres))).toBe(4500 * 3);
  });

  it('distinta en cada plan', () => {
    const c: Comision = {
      tipo: 'lineal',
      escalones: [{ meses: null, menos: { gestion: 10, esencial: 15, pro: 20, pay: 25 } }],
      inicial: null,
    };
    expect(
      importes(
        cuenta(c, [
          cobro('2027-01-10', { plan: 'gestion', sinIva: 1499 }),
          cobro('2027-02-10', { plan: 'pay', sinIva: 7900 }),
        ]),
      ),
    ).toEqual([150, 1975]);
  });
});

describe('qué pasa y qué se hace (0245, apartado 5)', () => {
  it('sale de lo pagado con su descuento: 55,20 € al 20 % son 11,04 €', () => {
    expect(importes(cuenta(lineal(20), [cobro('2027-01-10', { sinIva: 5520 })]))).toEqual([1104]);
  });

  it('se renegocia: vale para los que traiga desde ese día, y los de antes conservan la suya', () => {
    const dos = [cobro('2027-03-10'), cobro('2027-03-10', { organizacionId: 'otro' })];
    const l = cuenta(lineal(20), dos, {
      comisiones: [
        { ...lineal(20), vendedorId: 'marta', desde: dia('2027-01-01') },
        { ...lineal(10), vendedorId: 'marta', desde: new Date('2027-02-20T18:00:00Z') },
      ],
      quienLosTrajo: [
        { organizacionId: 'bar', vendedorId: 'marta', desde: dia('2027-02-19') },
        // El mismo día, unas horas antes: «desde ese día» es el día entero.
        { organizacionId: 'otro', vendedorId: 'marta', desde: dia('2027-02-20') },
      ],
    });
    expect(l.map((a) => [a.organizacionId, a.importe])).toEqual([
      ['bar', 1380],
      ['otro', 690],
    ]);
  });

  it('sin comisión pactada cuando lo trajo, no gana nada, y se sabe lo que pagó', () => {
    const [a] = cuenta(lineal(20), [cobro('2027-01-10')], { comisiones: [] });
    expect(a).toMatchObject({ vendedorId: 'marta', pagado: 6900, importe: 0 });
  });

  it('paga otra vez: vuelve a contar desde ese cobro, por el mes que le toca', () => {
    // Pagó dos meses, estuvo tres sin pagar y volvió.
    const l = cuenta(BAJANDO, [cobro('2027-01-10'), cobro('2027-02-10'), cobro('2028-01-10')]);
    expect(l.map((a) => [a.mesDelCliente, a.importe])).toEqual([
      [1, 1380],
      [2, 1380],
      [13, 1035],
    ]);
  });

  it('un cobro que entra tarde es de su mes de cliente, y del mes en que se cobró', () => {
    const [, tarde] = cuenta(BAJANDO, [
      cobro('2027-01-28'),
      cobro('2027-02-28', { cobradoEn: dia('2027-03-06') }),
    ]);
    expect(tarde).toMatchObject({ mesDelCliente: 2 });
    expect(elMesDe(tarde?.cuando ?? new Date(0))).toBe('2027-03');
  });

  it('los finales de mes no adelantan ni atrasan ningún mes', () => {
    const l = cuenta(lineal(20), [
      cobro('2027-01-31', { hasta: dia('2027-02-28') }),
      cobro('2027-02-28', { hasta: dia('2027-03-31') }),
      cobro('2027-03-31', { hasta: dia('2027-04-30') }),
    ]);
    expect(l.map((a) => a.mesDelCliente)).toEqual([1, 2, 3]);
  });

  it('en Pausa, lo mismo sobre los 9 €, y los meses siguen contando', () => {
    const c: Comision = {
      tipo: 'lineal',
      escalones: [{ meses: null, menos: { gestion: 0, esencial: 0, pro: 0, pay: 30 } }],
      inicial: null,
    };
    const l = cuenta(c, [
      cobro('2027-01-10', { plan: 'pay', sinIva: 7900 }),
      cobro('2027-02-10', { plan: 'pausa', sinIva: 900 }),
      cobro('2027-03-10', { plan: 'pay', sinIva: 7900 }),
    ]);
    expect(l.map((a) => [a.mesDelCliente, a.importe])).toEqual([
      [1, 2370],
      [2, 270],
      [3, 2370],
    ]);
  });

  it('se le devuelve un cobro: 69 € al 20 % son 13,80 € menos, en el mes de la devolución', () => {
    const [uno, dos] = meses(2);
    if (uno === undefined || dos === undefined) throw new Error('faltan cobros');
    const l = cuenta(lineal(20), [uno, dos], {
      devoluciones: [
        {
          id: '1',
          organizacionId: 'bar',
          devueltoEn: dia('2027-02-12'),
          importe: uno.importe,
          cobroId: uno.id,
        },
      ],
    });
    expect(l.map((a) => [a.tipo, elMesDe(a.cuando), a.pagado, a.importe])).toEqual([
      ['cuota', '2027-01', 6900, 1380],
      ['cuota', '2027-02', 6900, 1380],
      ['devolucion', '2027-02', -6900, -1380],
    ]);
  });

  it('devuelto en dos veces, nunca se quita más de lo que se ganó', () => {
    const c = cobro('2027-01-10');
    const mitad = (id: string, cuando: string, importe: number) => ({
      id,
      organizacionId: 'bar',
      devueltoEn: dia(cuando),
      importe,
      cobroId: c.id,
    });
    const l = cuenta(lineal(20), [c], {
      devoluciones: [mitad('1', '2027-01-20', 2783), mitad('2', '2027-01-25', c.importe - 2783)],
    });
    expect(importes(l)).toEqual([1380, -460, -920]);
    expect(l.reduce((s, a) => s + a.pagado, 0)).toBe(0);
  });

  it('el pago inicial se quita si se devuelve entero el cobro que lo dio, y el siguiente lo gana', () => {
    const [uno, dos, tres] = meses(3);
    if (uno === undefined || dos === undefined || tres === undefined) throw new Error('faltan');
    const devolver = (importe: number) =>
      cuenta(SOLO_INICIAL, [uno, dos, tres], {
        devoluciones: [
          {
            id: '1',
            organizacionId: 'bar',
            devueltoEn: dia('2027-02-20'),
            importe,
            cobroId: dos.id,
          },
        ],
      });
    expect(importes(devolver(dos.importe)).filter((n) => n !== 0)).toEqual([4500, -4500, 4500]);
    expect(importes(devolver(2000)).filter((n) => n !== 0)).toEqual([4500]);
  });

  it('paga el año entero: 759 € son 63,25 € al mes, y cada mes con su porcentaje', () => {
    const l = cuenta(
      {
        ...BAJANDO,
        escalones: [
          { meses: 6, menos: loMismoEnTodos(20) },
          { meses: null, menos: loMismoEnTodos(10) },
        ],
      },
      [elAno('2027-01-10')],
    );
    expect(l).toHaveLength(12);
    expect(new Set(l.map((a) => a.pagado))).toEqual(new Set([6325]));
    expect([l[0]?.importe, l[5]?.importe, l[6]?.importe]).toEqual([1265, 1265, 633]);
    expect(l.map((a) => elMesDe(a.cuando))).toEqual(
      Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`),
    );
    // Hasta hoy, solo los meses que han pasado.
    expect(cuenta(lineal(20), [elAno('2027-01-10')], {}, '2027-03-15')).toHaveLength(3);
  });

  it('un año devuelto a los tres meses quita lo ganado y no da más', () => {
    const c = elAno('2027-01-10');
    const l = cuenta(lineal(20), [c], {
      devoluciones: [
        {
          id: '1',
          organizacionId: 'bar',
          devueltoEn: dia('2027-03-20'),
          importe: c.importe,
          cobroId: null,
        },
      ],
    });
    expect(total(l)).toBe(0);
    expect(l.find((a) => a.tipo === 'devolucion')?.importe).toBe(-1265 * 3);
  });

  it('sube de plan a mitad de año: lo pagado de más se reparte en lo que queda', () => {
    const l = cuenta(lineal(20), [
      elAno('2027-01-10', 42900),
      cobro('2027-07-10', { sinIva: 16500, hasta: dia('2028-01-10') }),
    ]);
    expect(l.reduce((s, a) => s + a.pagado, 0)).toBe(42900 + 16500);
    expect(l.filter((a) => elMesDe(a.cuando) === '2027-08').map((a) => a.pagado)).toEqual([
      3575, 2750,
    ]);
  });

  it('un admin cambia quién lo trajo: el nuevo gana desde el siguiente cobro', () => {
    const l = cuenta({ ...lineal(20), inicial: INICIAL }, meses(4), {
      quienLosTrajo: [
        { organizacionId: 'bar', vendedorId: 'marta', desde: dia('2027-01-05') },
        { organizacionId: 'bar', vendedorId: 'iker', desde: dia('2027-02-20') },
      ],
      comisiones: [
        { ...lineal(20), inicial: INICIAL, vendedorId: 'marta', desde: dia('2027-01-01') },
        { ...lineal(10), inicial: INICIAL, vendedorId: 'iker', desde: dia('2027-01-01') },
      ],
    });
    // Y el pago inicial, que ya se había dado, no se da otra vez.
    expect(l.map((a) => [a.vendedorId, a.tipo, a.importe])).toEqual([
      ['marta', 'cuota', 1380],
      ['marta', 'cuota', 1380],
      ['marta', 'inicial', 4500],
      ['iker', 'cuota', 690],
      ['iker', 'cuota', 690],
    ]);
  });

  it('a quien llega con el mes 2 ya pagado no se le da el pago inicial', () => {
    const l = cuenta(SOLO_INICIAL, meses(4), {
      quienLosTrajo: [{ organizacionId: 'bar', vendedorId: 'marta', desde: dia('2027-02-20') }],
    });
    expect(total(l)).toBe(0);
    expect(l.map((a) => a.vendedorId)).toEqual([null, null, 'marta', 'marta']);
  });

  it('se va: gana hasta el día que se diga, también en un año ya pagado', () => {
    const gananHasta = new Map([['marta', dia('2027-03-01')]]);
    expect(importes(cuenta(lineal(20), meses(5), { gananHasta }))).toEqual([1380, 1380]);
    expect(cuenta(lineal(20), [elAno('2027-01-10')], { gananHasta })).toHaveLength(2);
  });
});

describe('una factura con dos planes (0286)', () => {
  const dos = (desde: string, que: Partial<CobroDelCliente> = {}) =>
    cobro(desde, {
      sinIva: 8399,
      plan: 'pro',
      locales: 2,
      partes: [
        { plan: 'pro', locales: 1, sinIva: 6900 },
        { plan: 'gestion', locales: 1, sinIva: 1499 },
      ],
      ...que,
    });
  const segunElPlan: Comision = {
    tipo: 'lineal',
    escalones: [{ meses: null, menos: { gestion: 10, esencial: 0, pro: 20, pay: 0 } }],
    inicial: null,
  };

  it('cada parte lleva el tanto por ciento de su plan, y suman lo que se pagó', () => {
    const apuntes = cuenta(segunElPlan, [dos('2027-01-10')]);
    expect(apuntes.map((a) => [a.plan, a.pagado, a.importe])).toEqual([
      ['pro', 6900, 1380],
      ['gestion', 1499, 150],
    ]);
    expect(new Set(apuntes.map((a) => a.clave)).size).toBe(2);
    // La del primero se llama como siempre: lo ya apuntado no cambia de nombre.
    expect(apuntes[0]?.clave).toMatch(/:0$/);
  });

  it('el pago inicial cuenta cada local con su plan, una sola vez', () => {
    const suyos = cuenta(SOLO_INICIAL, [dos('2027-01-10'), dos('2027-02-10'), dos('2027-03-10')]);
    expect(suyos.filter((a) => a.tipo === 'inicial').map((a) => a.importe)).toEqual([4500 + 1000]);
  });

  it('con uno en Pausa, ese sigue con el tanto por ciento del plan que tenía', () => {
    const enPausa = dos('2027-02-10', {
      plan: 'gestion',
      sinIva: 2399,
      partes: [
        { plan: 'gestion', locales: 1, sinIva: 1499 },
        { plan: 'pausa', locales: 1, sinIva: 900 },
      ],
    });
    const apuntes = cuenta(segunElPlan, [dos('2027-01-10'), enPausa]).slice(2);
    expect(apuntes.map((a) => [a.pagado, a.parte])).toEqual([
      [1499, 10],
      [900, 20],
    ]);
  });

  it('lo devuelto entero quita lo que ganó con los dos', () => {
    const uno = dos('2027-01-10');
    const apuntes = cuenta(segunElPlan, [uno], {
      devoluciones: [
        {
          id: 'd1',
          organizacionId: 'bar',
          devueltoEn: dia('2027-01-20'),
          importe: uno.importe,
          cobroId: uno.id,
        },
      ],
    });
    expect(apuntes.reduce((suma, a) => suma + a.importe, 0)).toBe(0);
  });
});

describe('los meses que se cierran', () => {
  it('lo que llega tarde entra en el siguiente que siga abierto', () => {
    expect(enQueMesEntra(dia('2027-01-31'), null)).toBe('2027-01');
    expect(enQueMesEntra(dia('2027-01-31'), '2026-12')).toBe('2027-01');
    expect(enQueMesEntra(dia('2027-01-31'), '2027-01')).toBe('2027-02');
    expect(enQueMesEntra(dia('2027-01-31'), '2027-12')).toBe('2028-01');
    // El mes es el de Madrid: las 23:30 del 31 en hora universal ya es día 1.
    expect(elMesDe(new Date('2027-01-31T23:30:00Z'))).toBe('2027-02');
  });

  it('lo que se le paga: su IVA y su retención', () => {
    expect(loQueSeLePaga(10000, 15)).toEqual({
      comision: 10000,
      iva: 2100,
      retencion: 1500,
      total: 10600,
    });
    expect(loQueSeLePaga(10000, 0).total).toBe(12100);
  });
});

describe('lo que se escribe', () => {
  it('se dice en una línea', () => {
    expect(laComisionEnCorto(lineal(20))).toBe('Cuota lineal · 20 % siempre');
    expect(laComisionEnCorto({ ...lineal(12.5, 6), inicial: INICIAL })).toBe(
      'Cuota lineal · 12,5 % los 6 primeros meses, y 45 € al empezar con un Pro',
    );
    expect(laComisionEnCorto(BAJANDO)).toBe('Pago escalonado · 20 → 15 → 10 → 5 %');
    expect(laComisionEnCorto({ ...BAJANDO, escalones: BAJANDO.escalones.slice(0, 2) })).toBe(
      'Pago escalonado · 20 → 15 → 0 %',
    );
    expect(laComisionEnCorto(SOLO_INICIAL)).toBe('Pago inicial · 45 € con un Pro, una vez');
  });

  it('lo que no vale se dice, y no se guarda', () => {
    expect(porQueNoValeLaComision(lineal(20))).toBeNull();
    expect(porQueNoValeLaComision(lineal(0))).toMatch(/qué parte/);
    expect(porQueNoValeLaComision(lineal(20.3))).toMatch(/medio en medio/);
    expect(porQueNoValeLaComision({ ...SOLO_INICIAL, inicial: null })).toMatch(/pago inicial/);
    expect(porQueNoValeLaComision({ ...SOLO_INICIAL, inicial: { ...INICIAL, mes: 13 } })).toMatch(
      /mes 1/,
    );
    expect(comoComision({ tipo: 'lineal', escalones: 'nada', inicial: null })).toBeNull();
    expect(comoComision(JSON.parse(JSON.stringify(SOLO_INICIAL)) as Comision)).toEqual(
      SOLO_INICIAL,
    );
  });

  it('lo que saldría en tres años', () => {
    const [uno, dos, tres] = siVendeAlMes(lineal(20), 'pro', 1);
    // El primer año hay 78 mesadas pagadas: 1 + 2 + … + 12.
    expect(uno).toEqual({ ano: 1, lePagamos: 78 * 1380, nosQueda: 78 * (6900 - 769 - 1380) });
    expect((dos?.lePagamos ?? 0) + (tres?.lePagamos ?? 0)).toBe((666 - 78) * 1380);
    expect(siVendeAlMes(lineal(20), 'gestion', 1)[0]?.nosQueda).toBe(78 * (1499 - 124 - 300));
    expect(cuandoSeRecupera(SOLO_INICIAL, 'pro')).toBe(2);
    expect(cuandoSeRecupera(lineal(20), 'pro')).toBeNull();
  });

  it('lo que cuesta un local es lo que dice el documento de costes', () => {
    const doc = readFileSync(
      fileURLToPath(new URL('../../../docs/coste-por-local.md', import.meta.url)),
      'utf8',
    );
    const cuesta = (caso: string) => {
      const fila = doc.split('\n').find((l) => l.startsWith(`| ${caso}`));
      return desdeEuros(
        Number(
          fila
            ?.split('|')[7]
            ?.replace(/[^0-9,]/g, '')
            .replace(',', '.'),
        ),
      );
    };
    expect(LO_QUE_CUESTA_UN_LOCAL).toEqual({
      gestion: cuesta('Gestión · uso normal'),
      esencial: cuesta('Esencial · uso normal'),
      pro: cuesta('Pro con TPV · restaurante de carta'),
      pay: cuesta('Pay con TPV · bar de tapas'),
    });
  });
});
