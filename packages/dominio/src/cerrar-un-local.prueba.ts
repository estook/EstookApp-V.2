import { describe, expect, it } from 'vitest';
import {
  loQueQuedaEnLetra,
  losLocalesAlCerrarUno,
  quedaAlgoAbierto,
  sePuedeCerrarYa,
} from './cerrar-un-local.ts';

const nada = { mesas: 0, cuentas: 0, cajas: [], fichados: 0 };

describe('cerrar un local: lo que queda abierto', () => {
  it('se dice como en la maqueta', () => {
    expect(loQueQuedaEnLetra({ ...nada, mesas: 2, cajas: ['Caja 1'] })).toBe(
      'Quedan 2 mesas y la Caja 1 sin cerrar',
    );
    expect(loQueQuedaEnLetra({ ...nada, mesas: 1 })).toBe('Queda 1 mesa sin cerrar');
    expect(loQueQuedaEnLetra({ ...nada, cajas: ['Barra'] })).toBe(
      'Queda la caja «Barra» sin cerrar',
    );
    expect(loQueQuedaEnLetra({ ...nada, mesas: 1, cuentas: 1, cajas: ['Caja 1'] })).toBe(
      'Quedan 1 mesa, 1 cuenta y la Caja 1 sin cerrar',
    );
    expect(loQueQuedaEnLetra({ ...nada, fichados: 1 })).toBe(
      'Queda 1 persona sin fichar la salida',
    );
    expect(loQueQuedaEnLetra({ ...nada, mesas: 2, fichados: 3 })).toBe(
      'Quedan 2 mesas sin cerrar, y 3 personas sin fichar la salida',
    );
    expect(loQueQuedaEnLetra(nada)).toBe('');
  });

  it('no se corta un servicio, y una caja olvidada no lo deja abierto para siempre', () => {
    const elDia = new Date('2027-01-15T14:23:00Z');
    const conCaja = { ...nada, cajas: ['Caja 1'] };
    expect(quedaAlgoAbierto(nada)).toBe(false);
    expect(sePuedeCerrarYa(nada, elDia, elDia)).toBe(true);
    expect(sePuedeCerrarYa(conCaja, elDia, new Date('2027-01-16T03:00:00Z'))).toBe(false);
    expect(sePuedeCerrarYa(conCaja, elDia, new Date('2027-01-22T15:00:00Z'))).toBe(true);
  });
});

describe('cerrar un local: por cuántos se pagará', () => {
  it('uno menos de los que se pagan', () => {
    expect(losLocalesAlCerrarUno({ pagados: 5, pedidos: null, siguen: 5 })).toBe(4);
  });
  it('dos a la vez: el segundo cuenta con el primero', () => {
    expect(losLocalesAlCerrarUno({ pagados: 5, pedidos: 4, siguen: 4 })).toBe(3);
  });
  it('quien paga uno de más, que aún no ha creado, lo conserva', () => {
    expect(losLocalesAlCerrarUno({ pagados: 6, pedidos: null, siguen: 5 })).toBe(5);
  });
  it('nunca menos de los que siguen abiertos', () => {
    expect(losLocalesAlCerrarUno({ pagados: 4, pedidos: null, siguen: 5 })).toBe(4);
    expect(losLocalesAlCerrarUno({ pagados: 1, pedidos: null, siguen: 1 })).toBe(1);
  });
});
