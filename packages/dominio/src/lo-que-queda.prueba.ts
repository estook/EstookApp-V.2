import { describe, expect, it } from 'vitest';
import {
  aEsteRitmo,
  elDiaQueSeCubre,
  elPrecioQueHaceFalta,
  lasHorasFuertes,
  loQueCambiaEnLosGastos,
  loQueHayQueVender,
  loQueQueda,
  losDiasQueCuentan,
  losGastosFijosDe,
  type ElDineroDeUnPeriodo,
  type UnGastoGuardado,
} from './lo-que-queda.ts';
import { jornadasEntre } from './desviacion.ts';
import { fechaOperativa } from './tiempo.ts';

const diasEntre = (desde: string, cuantos: number) =>
  Array.from({ length: cuantos }, (_, i) =>
    new Date(Date.parse(`${desde}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10),
  );

const DICIEMBRE = diasEntre('2026-12-01', 31);
const alquiler = (x: Partial<UnGastoGuardado> = {}): UnGastoGuardado => ({
  id: 'a1',
  gastoId: 'alquiler',
  nombre: 'Alquiler',
  centimos: 310_000,
  desde: null,
  hasta: null,
  puestoEl: '2026-10-05',
  ...x,
});

describe('los gastos fijos', () => {
  it('un mes entero suma lo que se puso, tenga los días que tenga', () => {
    expect(losGastosFijosDe([alquiler()], DICIEMBRE)).toBe(310_000);
    expect(losGastosFijosDe([alquiler()], diasEntre('2026-02-01', 28))).toBe(310_000);
    expect(losGastosFijosDe([alquiler()], DICIEMBRE.slice(0, 10))).toBe(100_000);
    expect(losGastosFijosDe([], DICIEMBRE)).toBe(0);
  });

  it('cada cifra cuenta en sus fechas', () => {
    const subio = [
      alquiler({ hasta: '2026-11-30', centimos: 300_000 }),
      alquiler({ id: 'a2', desde: '2026-12-01', centimos: 310_000 }),
    ];
    expect(losGastosFijosDe(subio, diasEntre('2026-11-01', 30))).toBe(300_000);
    expect(losGastosFijosDe(subio, DICIEMBRE)).toBe(310_000);
  });

  it('subir el alquiler no cambia los meses pasados', () => {
    const c = loQueCambiaEnLosGastos(
      [alquiler()],
      [
        { gastoId: 'alquiler', nombre: 'Alquiler', centimos: 330_000 },
        { gastoId: null, nombre: 'Luz', centimos: 42_000 },
      ],
      '2026-12-28',
    );
    expect(c.cambiar).toEqual([
      { id: 'a1', gastoId: 'alquiler', nombre: 'Alquiler', centimos: 330_000 },
    ]);
    expect(c.hasta).toBe('2026-11-30');
    expect(c.desde).toBe('2026-12-01');
    expect(c.poner).toEqual([{ nombre: 'Luz', centimos: 42_000 }]);
    expect(c.corregir).toEqual([]);
  });

  it('lo puesto este mes se corrige entero, y cambiar solo el nombre no es otro gasto', () => {
    const reciente = alquiler({ puestoEl: '2026-12-03' });
    expect(
      loQueCambiaEnLosGastos(
        [reciente],
        [{ gastoId: 'alquiler', nombre: 'Alquiler', centimos: 1000 }],
        '2026-12-28',
      ).corregir,
    ).toEqual([{ id: 'a1', nombre: 'Alquiler', centimos: 1000 }]);
    const nombre = loQueCambiaEnLosGastos(
      [alquiler()],
      [{ gastoId: 'alquiler', nombre: 'Alquiler del local', centimos: 310_000 }],
      '2026-12-28',
    );
    expect(nombre.cambiar).toEqual([]);
    expect(nombre.corregir).toHaveLength(1);
  });

  it('quitar uno lo cierra, y si se puso este mes lo borra', () => {
    expect(loQueCambiaEnLosGastos([alquiler()], [], '2026-12-28').cerrar).toEqual(['a1']);
    const reciente = alquiler({ puestoEl: '2026-12-03' });
    const c = loQueCambiaEnLosGastos([reciente], [], '2026-12-28');
    expect(c.borrar).toEqual(['a1']);
    expect(c.cerrar).toEqual([]);
  });
});

describe('qué días cuentan', () => {
  const dias = (desde: string, cuantos: number, abre: (dia: string) => boolean, conTpv: boolean) =>
    diasEntre(desde, cuantos).map((dia) => ({
      dia,
      seSabe: abre(dia),
      conTpv: conTpv && abre(dia),
    }));
  const noEsMartes = (dia: string) => new Date(`${dia}T00:00:00Z`).getUTCDay() !== 2;

  it('con Estook TPV, el día cerrado también paga el alquiler', () => {
    const r = losDiasQueCuentan(
      dias('2026-11-02', 35, noEsMartes, true),
      '2026-12-06',
      '2026-11-02',
    );
    expect(r.cuentan.size).toBe(35);
    expect(r.faltan).toEqual([]);
  });

  it('sin él, el día que se suele abrir y no tiene su caja se dice y no cuenta', () => {
    const sinCaja = (dia: string) => noEsMartes(dia) && dia !== '2026-12-04';
    const r = losDiasQueCuentan(dias('2026-11-02', 35, sinCaja, false), '2026-12-06', '2026-11-02');
    expect(r.faltan).toEqual(['2026-12-04']);
    expect(r.cuentan.has('2026-12-01')).toBe(true);
    expect(r.cuentan.has('2026-12-04')).toBe(false);
  });

  it('antes de la primera venta no se cuenta nada, ni lo que no ha llegado', () => {
    const r = losDiasQueCuentan(
      dias('2026-11-02', 35, noEsMartes, true),
      '2026-11-20',
      '2026-11-16',
    );
    expect([...r.cuentan][0]).toBe('2026-11-16');
    expect([...r.cuentan].at(-1)).toBe('2026-11-20');
    expect(losDiasQueCuentan([], '2026-11-20', null).cuentan.size).toBe(0);
  });
});

const MES: ElDineroDeUnPeriodo = {
  vendido: 5_000_000,
  caja: 4_200_000,
  uber: 500_000,
  glovo: 300_000,
  genero: 1_400_000,
  merma: 100_000,
  personal: 1_500_000,
  plataformas: 250_000,
  fijos: 620_000,
};

describe('lo que queda', () => {
  it('es lo vendido menos cada parte; sin gastos fijos sale igual', () => {
    expect(loQueQueda(MES)).toBe(1_130_000);
    expect(loQueQueda({ ...MES, fijos: null })).toBe(1_750_000);
    // Quien no ve los sueldos no ve lo que queda: restando los sabría.
    expect(loQueQueda({ ...MES, personal: null })).toBeNull();
    // Vendido y sin un solo coste apuntado: no se dice que queda todo.
    const sinCostes = { ...MES, genero: 0, personal: 0, fijos: null };
    expect(loQueQueda(sinCostes)).toBeNull();
    expect(loQueQueda({ ...sinCostes, personal: 100_000 })).not.toBeNull();
  });

  it('lo que hay que vender paga justo los costes', () => {
    const punto = loQueHayQueVender(MES, 1_500_000 + 620_000);
    // Se van 35 de cada 100 € con la venta: quedan 65 para pagar 21.200 €.
    expect(punto).toBe(3_261_538);
    expect(loQueHayQueVender({ ...MES, vendido: 0 }, 100)).toBeNull();
    expect(loQueHayQueVender({ ...MES, genero: 5_100_000 }, 100)).toBeNull();
  });

  it('y dice el día en que se cubre', () => {
    const dias = DICIEMBRE.map((dia) => ({ dia, ventas: 200_000 }));
    expect(elDiaQueSeCubre(dias, 3_261_538)).toBe('2026-12-17');
    expect(elDiaQueSeCubre(dias, 9_000_000)).toBeNull();
  });
});

describe('a este ritmo', () => {
  const dias = (hasta: number, ventas: number) =>
    DICIEMBRE.map((dia, i) => ({
      dia,
      ventas: i < hasta ? ventas : null,
      normal: new Date(`${dia}T00:00:00Z`).getUTCDay() === 2 ? null : 1000,
    }));

  it('suma lo normal de lo que queda, con lo que va el mes', () => {
    // Quedan del 11 al 31: 21 días, 3 martes cerrados. Va un 20 % por encima.
    expect(aEsteRitmo(dias(10, 1200), '2026-12-11')).toBe(10 * 1200 + 18 * 1200);
  });

  it('con pocos días no se dice', () => {
    expect(aEsteRitmo(dias(3, 1200), '2026-12-04')).toBeNull();
  });
});

describe('las horas fuertes', () => {
  const cuartos = (lo: Readonly<Record<number, number>>) =>
    Array.from({ length: 96 }, (_, i) => lo[i] ?? 0);

  it('de media entre las veces que se abrió, y en el orden del día', () => {
    // Corte a las 5: el cuarto 36 es a las 14:00 y el 84, a las 2:00 de la madrugada.
    const r = lasHorasFuertes('05:00', [
      { dia: '2026-12-07', cuartos: cuartos({ 36: 1000, 37: 1000, 84: 400 }) },
      { dia: '2026-12-14', cuartos: cuartos({ 36: 3000 }) },
      { dia: '2026-12-15', cuartos: cuartos({}) },
      { dia: '2026-12-16', cuartos: cuartos({ 36: 500 }) },
    ]);
    expect(r.horas).toEqual([14, 2]);
    expect(r.dias).toEqual([
      { dia: 1, ventas: [2500, 200] },
      { dia: 3, ventas: [500, 0] },
    ]);
  });

  it('una hora con casi nada no hace columna', () => {
    const r = lasHorasFuertes('05:00', [
      { dia: '2026-12-07', cuartos: cuartos({ 0: 100, 36: 100_000 }) },
    ]);
    expect(r.horas).toEqual([14]);
    expect(lasHorasFuertes('05:00', []).horas).toEqual([]);
  });
});

describe('a cuánto habría que venderlo', () => {
  it('con IVA y al medio euro de arriba', () => {
    // 8,60 € de género al 40 %: 21,50 € sin IVA, 23,65 con él.
    expect(elPrecioQueHaceFalta(860, 'food_cost', 0.1)).toBe(2400);
    expect(elPrecioQueHaceFalta(860, { deje: 1180 }, 0.1)).toBe(2250);
    // Justo en el medio euro se queda ahí.
    expect(elPrecioQueHaceFalta(500, { deje: 500 }, 0.1)).toBe(1100);
  });
});

describe('un año entero frente al anterior', () => {
  it('las jornadas de dos años salen todas: antes se cortaban en 400 y el año perdía sus ventas', () => {
    const dias = jornadasEntre(fechaOperativa('2024-01-01'), fechaOperativa('2026-01-01'));
    expect(dias).toHaveLength(731);
    expect(dias.at(-1)).toBe('2025-12-31');
  });
});
