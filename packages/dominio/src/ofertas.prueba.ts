import { describe, expect, it } from 'vitest';
import {
  comoEscalones,
  conSuDescuento,
  elCodigoQueSePropone,
  elMesDelCliente,
  elPrecioConOferta,
  laNotaDelPrecio,
  laOfertaEnPalabras,
  loMismoEnTodos,
  loQueDescuentaElCobro,
  loQueDescuentaElMes,
  loQueLeDaSuCodigo,
  loQueLeQueda,
  losEscalonesDelGeneral,
  losTramosDelPlan,
  porQueNoValeLaOferta,
  valeAlAno,
  type EscalonDeOferta,
  type Oferta,
} from './ofertas.ts';

const unos = (meses: number | null, menos: number): EscalonDeOferta => ({
  meses,
  menos: loMismoEnTodos(menos),
});
const BAJANDO = [unos(12, 20), unos(12, 15), unos(12, 10), unos(null, 5)];
const fijo = (menos: number, meses: number | null, dias: number | null = null): Oferta => ({
  tipo: 'fijo',
  escalones: [unos(meses, menos)],
  dias,
});

describe('lo que descuenta cada mes', () => {
  it('un descuento fijo acaba en el precio normal, y uno de siempre no acaba', () => {
    expect([1, 2].map((m) => loQueDescuentaElMes([unos(1, 20)], 'pro', m))).toEqual([20, 0]);
    expect([1, 400].map((m) => loQueDescuentaElMes([unos(null, 5)], 'pro', m))).toEqual([5, 5]);
  });

  it('el escalonado baja el mes que toca, y se queda en el último', () => {
    expect(
      [1, 12, 13, 24, 25, 36, 37, 99].map((m) => loQueDescuentaElMes(BAJANDO, 'pro', m)),
    ).toEqual([20, 20, 15, 15, 10, 10, 5, 5]);
  });

  it('cada plan, el suyo; y la Pausa, ninguno', () => {
    const distinto = [{ meses: null, menos: { gestion: 5, esencial: 10, pro: 20, pay: 25 } }];
    expect(loQueDescuentaElMes(distinto, 'gestion', 3)).toBe(5);
    expect(loQueDescuentaElMes(distinto, 'pay', 3)).toBe(25);
    expect(loQueDescuentaElMes(distinto, 'pausa', 3)).toBe(0);
  });

  it('dos escalones iguales en un plan son uno solo', () => {
    const casi = [
      { meses: 6, menos: { gestion: 0, esencial: 10, pro: 20, pay: 20 } },
      { meses: 6, menos: { gestion: 0, esencial: 10, pro: 10, pay: 10 } },
    ];
    expect(losTramosDelPlan(casi, 'esencial')).toEqual([
      { de: 1, a: 12, menos: 10 },
      { de: 13, a: null, menos: 0 },
    ]);
    expect(losTramosDelPlan(casi, 'gestion')).toEqual([{ de: 1, a: null, menos: 0 }]);
  });
});

describe('pagando al año', () => {
  it('solo valen los descuentos por años enteros y los de siempre', () => {
    expect(valeAlAno([unos(3, 20)], 'pro')).toBe(false);
    expect(valeAlAno([unos(1, 50)], 'pro')).toBe(false);
    expect(valeAlAno([unos(12, 20)], 'pro')).toBe(true);
    expect(valeAlAno([unos(null, 5)], 'pro')).toBe(true);
    expect(valeAlAno(BAJANDO, 'pro')).toBe(true);
    expect(loQueDescuentaElCobro([unos(3, 20)], { plan: 'pro', intervalo: 'ano' }, 1)).toBe(0);
  });

  it('cada año lleva su escalón; y quien pasa a mitad, la media de los meses que paga', () => {
    const al = (mes: number) =>
      loQueDescuentaElCobro(BAJANDO, { plan: 'pro', intervalo: 'ano' }, mes);
    expect([1, 13, 25, 37].map(al)).toEqual([20, 15, 10, 5]);
    // Desde el mes 7: seis meses al 20 % y seis al 15 %.
    expect(al(7)).toBe(17.5);
  });
});

describe('en qué mes está', () => {
  const el = (dia: string) => new Date(`${dia}T10:00:00Z`);

  it('el mes 1 es el del primer cobro', () => {
    expect(elMesDelCliente(el('2026-01-15'), el('2026-01-15'))).toBe(1);
    expect(elMesDelCliente(el('2026-01-15'), el('2026-02-14'))).toBe(1);
    expect(elMesDelCliente(el('2026-01-15'), el('2026-02-15'))).toBe(2);
    expect(elMesDelCliente(el('2026-01-15'), el('2027-01-15'))).toBe(13);
  });

  it('quien paga el 31 no se salta ningún mes corto', () => {
    expect(
      ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'].map((d) =>
        elMesDelCliente(el('2026-01-31'), el(d)),
      ),
    ).toEqual([1, 2, 3, 4, 5]);
  });

  it('antes del primer cobro, en los días gratis, es el mes 1', () => {
    expect(elMesDelCliente(el('2026-03-10'), el('2026-02-20'))).toBe(1);
  });

  it('lo que queda de una oferta descuenta lo mismo que la entera', () => {
    for (const mes of [1, 5, 12, 13, 20, 36, 37, 50]) {
      const queda = loQueLeQueda(BAJANDO, mes);
      for (const k of [1, 2, 8, 13]) {
        expect(loQueDescuentaElMes(queda, 'pro', k)).toBe(
          loQueDescuentaElMes(BAJANDO, 'pro', mes + k - 1),
        );
      }
    }
    expect(loQueLeQueda([unos(3, 20)], 4)).toEqual([]);
  });
});

describe('el precio', () => {
  it('el primer mes, y después el normal', () => {
    const p = elPrecioConOferta([unos(1, 20)], 'pro', 'mes', 6900);
    expect(p).toEqual({ precio: 5520, antes: 6900, meses: 1, despues: [6900] });
    expect(laNotaDelPrecio(p, 'mes', null)).toBe('El primer mes. Después, 69 €');
  });

  it('el escalonado de la propuesta: 55,20, 58,65, 62,10 y 65,55', () => {
    const p = elPrecioConOferta(BAJANDO, 'pro', 'mes', 6900);
    expect([p.precio, ...p.despues]).toEqual([5520, 5865, 6210, 6555]);
    expect(laNotaDelPrecio(p, 'mes', null)).toBe(
      'Los 12 primeros meses. Después, 58,65 €, y al final 65,55 €',
    );
    const alAno = elPrecioConOferta(BAJANDO, 'pro', 'ano', 75_900);
    expect(laNotaDelPrecio(alAno, 'ano', null)).toBe(
      'El primer año. Después, 645,15 €, y al final 721,05 €',
    );
  });

  it('al año, uno de tres meses no rebaja nada', () => {
    expect(elPrecioConOferta([unos(3, 20)], 'pro', 'ano', 75_900)).toEqual({
      precio: 75_900,
      antes: null,
      meses: null,
      despues: [],
    });
  });

  it('para siempre, y con días gratis antes', () => {
    const siempre = elPrecioConOferta([unos(null, 5)], 'pro', 'mes', 6900);
    expect(siempre.precio).toBe(6555);
    expect(laNotaDelPrecio(siempre, 'mes', null)).toBe('Para siempre, más IVA');
    expect(laNotaDelPrecio(siempre, 'mes', 15)).toBe('15 días gratis antes. Para siempre, más IVA');
    const nada = elPrecioConOferta([], 'pro', 'mes', 6900);
    expect(laNotaDelPrecio(nada, 'mes', 30)).toBe('30 días gratis. Después, este precio');
    expect(laNotaDelPrecio(nada, 'mes', null)).toBe('');
  });

  it('se redondea lo que se quita, y no lo que se paga', () => {
    expect(conSuDescuento(1499, 5)).toBe(1424);
    expect(conSuDescuento(1499, 100)).toBe(0);
    expect(conSuDescuento(1499, 0)).toBe(1499);
  });
});

describe('dicho en palabras', () => {
  it('cada tipo, el suyo', () => {
    expect(laOfertaEnPalabras({ tipo: 'sin', escalones: [], dias: null })).toBe('Sin descuento');
    expect(laOfertaEnPalabras(fijo(20, 1))).toBe('20 % menos el primer mes');
    expect(laOfertaEnPalabras(fijo(100, 1))).toBe('El primer mes, gratis');
    expect(laOfertaEnPalabras(fijo(12.5, 12))).toBe('12,5 % menos los 12 primeros meses');
    expect(laOfertaEnPalabras(fijo(5, null))).toBe('5 % menos para siempre');
    expect(laOfertaEnPalabras({ tipo: 'dias', escalones: [], dias: 30 })).toBe('30 días gratis');
    expect(laOfertaEnPalabras(fijo(20, 1, 15))).toBe(
      '15 días gratis, y después 20 % menos el primer mes',
    );
    expect(laOfertaEnPalabras({ tipo: 'escalonado', escalones: BAJANDO, dias: null })).toBe(
      '20 % menos los 12 primeros meses, y después 15 %, 10 % y 5 %',
    );
  });

  it('el escalonado que acaba en el precio normal lo dice', () => {
    expect(
      laOfertaEnPalabras({
        tipo: 'escalonado',
        escalones: [unos(3, 20), unos(3, 10)],
        dias: null,
      }),
    ).toBe('20 % menos los 3 primeros meses, y después 10 %, hasta el precio normal');
  });

  it('distinto en cada plan, y solo en algunos', () => {
    const segun = [{ meses: 3, menos: { gestion: 5, esencial: 10, pro: 20, pay: 25 } }];
    expect(laOfertaEnPalabras({ tipo: 'fijo', escalones: segun, dias: null })).toBe(
      'Un descuento según el plan, los 3 primeros meses',
    );
    const general = losEscalonesDelGeneral({
      porcentaje: 20,
      meses: 3,
      planes: ['gestion', 'pro'],
      hasta: null,
    });
    expect(laOfertaEnPalabras({ tipo: 'fijo', escalones: general, dias: null })).toBe(
      '20 % menos los 3 primeros meses, en Gestión y Pro',
    );
  });

  it('un código sin descuento no promete nada', () => {
    expect(loQueLeDaSuCodigo({ tipo: 'sin', escalones: [], dias: null })).toBe(
      'Código de vendedor apuntado',
    );
    expect(loQueLeDaSuCodigo(fijo(20, 1))).toBe('20 % menos el primer mes');
  });
});

describe('lo que no vale', () => {
  it('lo dice', () => {
    expect(porQueNoValeLaOferta(fijo(20, 1))).toBeNull();
    expect(porQueNoValeLaOferta({ tipo: 'escalonado', escalones: BAJANDO, dias: 15 })).toBeNull();
    expect(porQueNoValeLaOferta({ tipo: 'sin', escalones: [], dias: null })).toBeNull();
    expect(porQueNoValeLaOferta({ tipo: 'dias', escalones: [], dias: 30 })).toBeNull();
    expect(porQueNoValeLaOferta({ tipo: 'dias', escalones: [], dias: null })).toMatch(/cuántos/);
    expect(porQueNoValeLaOferta(fijo(0, 1))).toMatch(/Sin descuento/);
    expect(porQueNoValeLaOferta(fijo(12.3, 1))).toMatch(/medio punto/);
    expect(porQueNoValeLaOferta(fijo(101, 1))).toMatch(/de 0 a 100/);
    expect(porQueNoValeLaOferta(fijo(20, 121))).toMatch(/meses/);
    expect(porQueNoValeLaOferta(fijo(20, 1, 91))).toMatch(/días/);
    expect(
      porQueNoValeLaOferta({
        tipo: 'escalonado',
        escalones: Array.from({ length: 11 }, () => unos(1, 10)),
        dias: null,
      }),
    ).toMatch(/10 escalones/);
    expect(
      porQueNoValeLaOferta({
        tipo: 'escalonado',
        escalones: [unos(null, 5), unos(1, 10)],
        dias: null,
      }),
    ).toMatch(/último/);
  });

  it('un dato raro guardado no descuenta nada', () => {
    expect(comoEscalones(null)).toEqual([]);
    expect(comoEscalones([{ meses: 0, menos: {} }])).toEqual([]);
    expect(comoEscalones([{ meses: 1, menos: { pro: 900 } }])).toEqual([unos(1, 0)]);
    expect(comoEscalones(BAJANDO)).toEqual(BAJANDO);
  });
});

describe('el nombre que se propone', () => {
  const libre = () => false;

  it('sale del nombre y de lo que da', () => {
    const sin: Oferta = { tipo: 'sin', escalones: [], dias: null };
    expect(elCodigoQueSePropone('Marta Soler', sin, libre)).toBe('MARTA');
    expect(elCodigoQueSePropone('Íñigo', sin, libre)).toBe('INIGO');
    expect(elCodigoQueSePropone('Jo', sin, libre)).toBe('JO-1');
    expect(elCodigoQueSePropone('Marta', fijo(20, 1), libre)).toBe('MARTA20-1M');
    expect(elCodigoQueSePropone('Marta', fijo(5, null), libre)).toBe('MARTA5-SIEMPRE');
    expect(elCodigoQueSePropone('Marta', fijo(20, 1, 15), libre)).toBe('MARTA20-15DIAS');
    expect(elCodigoQueSePropone('Marta', { tipo: 'dias', escalones: [], dias: 30 }, libre)).toBe(
      'MARTA-30DIAS',
    );
  });

  it('nunca repite uno que existe o existió, ni pasa de veinte letras', () => {
    const hay = new Set(['MARTA', 'MARTA-2']);
    const sin: Oferta = { tipo: 'sin', escalones: [], dias: null };
    expect(elCodigoQueSePropone('Marta', sin, (c) => hay.has(c))).toBe('MARTA-3');
    const largo = elCodigoQueSePropone(
      'Maximilianoalejandro',
      { tipo: 'escalonado', escalones: BAJANDO, dias: null },
      libre,
    );
    expect(largo).toBe('MAXIMILIA-ESCALONADO');
    expect(largo.length).toBeLessThanOrEqual(20);
  });
});
