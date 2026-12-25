import { describe, expect, it } from 'vitest';
import { elTicketEnPapel, type ElTicketQueSeImprime, type PapelCompuesto } from './impresion.ts';
import {
  comoSeDiceLoConsumido,
  esLoConsumido,
  laLineaSinPlatos,
  loConsumido,
  loQueSumaLoConsumido,
  noDicePlatos,
  TOPE_DE_LO_CONSUMIDO,
  type LoConsumido,
  type PlatoDeLaCuentaEntera,
} from './lo-consumido.ts';

/** Lo consumido en la mesa (0220): la lista que va debajo de un ticket que no dice platos. */
let n = 0;
const plato = (
  nombre: string,
  precioCentimos: number,
  extra: Partial<PlatoDeLaCuentaEntera> = {},
): PlatoDeLaCuentaEntera => ({
  id: `p${String((n += 1))}`,
  parteDe: null,
  nombre,
  cantidad: 1,
  precioCentimos,
  ...extra,
});
const EN_LA_MESA = { donde: 'mesa', pagadoAparte: false } as const;

describe('la lista de lo consumido', () => {
  it('junta lo igual y separa lo que cuesta distinto: la caña con suplemento, aparte', () => {
    const lo = loConsumido(
      [
        plato('Caña', 250, { cantidad: 2 }),
        plato('Entrecot · con foie', 2600),
        plato('Entrecot', 2200),
        plato('Caña', 250),
        plato('Caña', 0),
      ],
      EN_LA_MESA,
    );
    expect(lo?.platos).toEqual([
      { cantidad: 3, nombre: 'Caña', importeCentimos: 750 },
      { cantidad: 1, nombre: 'Entrecot · con foie', importeCentimos: 2600 },
      { cantidad: 1, nombre: 'Entrecot', importeCentimos: 2200 },
      // **Lo invitado sale**, a cero: se ha tomado.
      { cantidad: 1, nombre: 'Caña', importeCentimos: 0 },
    ]);
    expect(lo === null ? 0 : loQueSumaLoConsumido(lo)).toBe(5550);
  });

  it('dos menús iguales, juntos, con sus platos debajo y el suplemento con su precio', () => {
    const [a, b] = [plato('Menú del día', 1500), plato('Menú del día', 1500)];
    const lo = loConsumido(
      [
        a,
        plato('Ensalada', 0, { parteDe: a.id }),
        plato('Solomillo', 400, { parteDe: a.id }),
        b,
        plato('Ensalada', 0, { parteDe: b.id }),
      ],
      EN_LA_MESA,
    );
    expect(lo?.platos).toEqual([
      { cantidad: 2, nombre: 'Menú del día', importeCentimos: 3000 },
      { cantidad: 2, nombre: 'Ensalada', importeCentimos: 0, deMenu: true },
      { cantidad: 1, nombre: 'Solomillo', importeCentimos: 400, deMenu: true },
    ]);
  });

  it('sin nada que decir, o con una lista imposible, no sale', () => {
    expect(loConsumido([], EN_LA_MESA)).toBeNull();
    expect(loConsumido([plato('Caña', 250, { cantidad: 0 })], EN_LA_MESA)).toBeNull();
    const muchos = Array.from({ length: TOPE_DE_LO_CONSUMIDO + 1 }, (_, i) =>
      plato(`Plato ${String(i)}`, 100),
    );
    expect(loConsumido(muchos, EN_LA_MESA)).toBeNull();
  });

  it('solo si el ticket no dice ni un plato', () => {
    expect(noDicePlatos([{ nombre: laLineaSinPlatos('Mesa 9', 'parte 1 de 2') }])).toBe(true);
    expect(noDicePlatos([{ nombre: 'Croquetas' }])).toBe(false);
    expect(noDicePlatos([])).toBe(false);
  });

  it('en la barra y para llevar se dice de otra forma', () => {
    const de = (donde: LoConsumido['donde']) =>
      comoSeDiceLoConsumido({ donde, platos: [] }, false).titulo;
    expect([de('mesa'), de('barra'), de('para_llevar')]).toEqual([
      'Lo consumido en la mesa',
      'Lo consumido en la cuenta',
      'Lo que lleva el pedido',
    ]);
  });

  it('lo que llega de otro aparato se mira antes', () => {
    const bueno = {
      donde: 'mesa',
      platos: [{ cantidad: 1, nombre: 'Caña', importeCentimos: 250 }],
    };
    expect(esLoConsumido(bueno)).toBe(true);
    for (const malo of [
      null,
      { ...bueno, donde: 'terraza' },
      { ...bueno, platos: [] },
      { ...bueno, platos: [{ cantidad: 0, nombre: 'Caña', importeCentimos: 250 }] },
      { ...bueno, platos: [{ cantidad: 1, nombre: '', importeCentimos: 250 }] },
      { ...bueno, platos: [{ cantidad: 1, nombre: 'Caña', importeCentimos: -1 }] },
    ]) {
      expect(esLoConsumido(malo), JSON.stringify(malo)).toBe(false);
    }
  });
});

const TICKET: ElTicketQueSeImprime = {
  empresa: {
    local: 'IKATZ',
    nombre: 'Ikatz Restauración, S.L.',
    nif: 'B12345678',
    domicilio: 'Calle Mayor 12',
  },
  numero: 'T-0001',
  cuando: '25/12/2026 21:14',
  donde: null,
  lineas: [
    { cantidad: 1, nombre: laLineaSinPlatos('Mesa 9', 'parte 1 de 2'), importeCentimos: 3000 },
  ],
  totalCentimos: 3000,
  impuestos: [{ nombre: 'IVA 10 %', baseCentimos: 2727, cuotaCentimos: 273 }],
  qr: 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345678',
  pruebas: false,
  copia: false,
};

describe('en el papel', () => {
  it('va después del total y del impuesto, y sin él el ticket es exactamente el de siempre', () => {
    const consumido = loConsumido([plato('Lubina', 6000)], EN_LA_MESA) ?? undefined;
    const sin = elTicketEnPapel(TICKET);
    const con = elTicketEnPapel({ ...TICKET, consumido });
    // Lo añadido es un trozo seguido: quitándolo, queda el de siempre, con su QR.
    const de = textoDe(con).indexOf('LO CONSUMIDO EN LA MESA');
    const cuantas = con.piezas.length - sin.piezas.length;
    expect(cuantas).toBeGreaterThan(0);
    expect([...con.piezas.slice(0, de), ...con.piezas.slice(de + cuantas)]).toEqual(sin.piezas);
    const total = textoDe(con).findIndex((t) => t.includes('"TOTAL"'));
    const iva = textoDe(con).findIndex((t) => t.includes('IVA 10 %'));
    expect(total).toBeGreaterThan(0);
    expect(de).toBeGreaterThan(Math.max(total, iva));
    // **Las piezas de siempre**: una caja sin actualizar lo imprime.
    const conocidas = new Set(['texto', 'dos_columnas', 'hueco', 'raya']);
    for (const p of con.piezas.slice(de, de + cuantas)) expect(conocidas).toContain(p.tipo);
  });
});

function textoDe(papel: PapelCompuesto): string[] {
  return papel.piezas.map((p) => (p.tipo === 'texto' ? p.texto : JSON.stringify(p)));
}
