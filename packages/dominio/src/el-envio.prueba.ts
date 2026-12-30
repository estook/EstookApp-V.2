import { describe, expect, it } from 'vitest';
import { NOMBRE_DEL_ENVIO, esElEnvio, loQueFaltaParaElMinimo } from './el-envio.ts';

describe('el envío a domicilio (0257)', () => {
  it('se reconoce por no ser de la carta y llamarse así', () => {
    expect(esElEnvio({ platoId: null, menuId: null, nombre: NOMBRE_DEL_ENVIO })).toBe(true);
    // Un plato que alguien haya llamado igual sigue siendo un plato.
    expect(esElEnvio({ platoId: 'p1', menuId: null, nombre: NOMBRE_DEL_ENVIO })).toBe(false);
    expect(esElEnvio({ platoId: null, menuId: 'm1', nombre: NOMBRE_DEL_ENVIO })).toBe(false);
    expect(esElEnvio({ platoId: null, menuId: null, nombre: 'Pan' })).toBe(false);
  });
});

describe('el pedido mínimo (0257)', () => {
  it('dice lo que falta, solo a domicilio', () => {
    expect(loQueFaltaParaElMinimo(1050, 1500, 'domicilio')).toBe(450);
    expect(loQueFaltaParaElMinimo(1500, 1500, 'domicilio')).toBe(0);
    expect(loQueFaltaParaElMinimo(1050, 1500, 'recoge')).toBe(0);
  });

  it('sin mínimo, o sin nada pedido todavía, no avisa', () => {
    expect(loQueFaltaParaElMinimo(1050, null, 'domicilio')).toBe(0);
    expect(loQueFaltaParaElMinimo(0, 1500, 'domicilio')).toBe(0);
  });
});
