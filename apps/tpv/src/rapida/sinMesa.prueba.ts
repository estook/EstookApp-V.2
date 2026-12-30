import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Borrador } from '../logica/comanda.ts';
import {
  conNumerosNuevos,
  esUnaVacia,
  guardarElIntento,
  guardarLasQueSobran,
  leerElIntento,
  leerLasQueSobran,
  loTicadoComoCuenta,
} from './sinMesa.ts';
import { loPagadoDeLaMesa } from '../logica/loPagado.ts';

/** Lo que guarda el aparato, sin navegador. */
function unAparato() {
  const guardado = new Map<string, string>();
  return {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
    removeItem: (k: string) => void guardado.delete(k),
  };
}

describe('la venta rápida que no contesta (0199)', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: unAparato() });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('el número de la cuenta sobrevive a recargar, y cada caja tiene el suyo', () => {
    expect(leerElIntento('caja-1')).toBeNull();
    guardarElIntento('caja-1', { cuentaId: 'a', firma: 'un té' });
    expect(leerElIntento('caja-1')).toEqual({ cuentaId: 'a', firma: 'un té' });
    expect(leerElIntento('caja-2')).toBeNull();
    guardarElIntento('caja-1', null);
    expect(leerElIntento('caja-1')).toBeNull();
  });

  it('lo guardado roto no rompe la pantalla: es como si no hubiera nada', () => {
    window.localStorage.setItem('estook.tpv.venta-rapida-intento-caja-1', '{"cuentaId":3}');
    window.localStorage.setItem('estook.tpv.venta-rapida-sobran-caja-1', 'no es json');
    expect(leerElIntento('caja-1')).toBeNull();
    expect(leerLasQueSobran('caja-1')).toEqual([]);
  });

  it('las cuentas que sobran se apuntan hasta deshacerlas', () => {
    guardarLasQueSobran('caja-1', ['a', 'b']);
    expect(leerLasQueSobran('caja-1')).toEqual(['a', 'b']);
    guardarLasQueSobran('caja-1', []);
    expect(window.localStorage.getItem('estook.tpv.venta-rapida-sobran-caja-1')).toBeNull();
  });

  it('con números nuevos, el refresco sigue siendo de su copa', () => {
    const borrador = [
      { id: 'copa', parteDe: null, cantidad: 1 },
      { id: 'refresco', parteDe: 'copa', cantidad: 1 },
    ] as unknown as Borrador;
    const [copa, refresco] = conNumerosNuevos(borrador);
    expect(copa?.id).not.toBe('copa');
    expect(refresco?.id).not.toBe('refresco');
    expect(refresco?.parteDe).toBe(copa?.id);
    expect(refresco?.cantidad).toBe(1);
  });

  it('vacía es una de barra, a 0 € y sin nada pedido; ni una mesa, ni un encargo, ni una invitada', () => {
    const vacia = { tipo: 'barra', totalCentimos: 0, loSiguiente: { que: 'pedir' } } as const;
    expect(esUnaVacia(vacia)).toBe(true);
    expect(esUnaVacia({ ...vacia, tipo: 'mesa' })).toBe(false);
    expect(esUnaVacia({ ...vacia, tipo: 'para_llevar' })).toBe(false);
    expect(esUnaVacia({ ...vacia, totalCentimos: 250 })).toBe(false);
    // A 0 € pero con platos en la cocina: no se deshace.
    expect(esUnaVacia({ ...vacia, loSiguiente: { que: 'cocina' } } as never)).toBe(false);
  });
});

describe('lo ticado, para cobrarlo mientras se abre su cuenta (0205)', () => {
  it('lo que hay que cobrar es lo ticado, con sus mismos números, y nada está pagado', () => {
    const plato = { parteDe: null, cantidad: 1, platoId: 'p', menuId: null };
    const cuenta = loTicadoComoCuenta('barra', 'c1', 'Rápida', [
      { ...plato, id: 'l1', nombre: 'Caña', cantidad: 2, precioCentimos: 250 },
      { ...plato, id: 'l2', nombre: 'Margarita', precioCentimos: 950 },
    ]);
    expect(cuenta.cuentaId).toBe('c1');
    expect(cuenta.totalCentimos).toBe(1450);
    expect(cuenta.platos.map((p) => p.id)).toEqual(['l1', 'l2']);
    expect(loPagadoDeLaMesa(cuenta)).toMatchObject({
      consumido: 1450,
      pagado: 0,
      pendiente: 1450,
      pagada: false,
      conLaApiNueva: true,
    });
  });
});
