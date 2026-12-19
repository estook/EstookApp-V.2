import { describe, expect, it } from 'vitest';
import { entraConPin } from './entrar-con-pin.ts';

describe('quién entra en Estook con su PIN', () => {
  it('la plantilla de sala y de cocina, con sus jefes', () => {
    for (const puesto of ['camarero', 'cocinero', 'jefe_de_sala', 'jefe_de_cocina']) {
      expect(entraConPin([puesto]), puesto).toBe(true);
    }
  });

  it('quien lleva un local o ve los datos de todos, no', () => {
    for (const puesto of ['gerente', 'direccion', 'area_manager', 'rrhh', 'gestoria']) {
      expect(entraConPin([puesto]), puesto).toBe(false);
    }
  });

  it('basta con que lleve un local para no entrar con PIN en ninguno', () => {
    expect(entraConPin(['camarero', 'gerente'])).toBe(false);
  });

  it('un puesto que no conocemos, o ninguno, no entra', () => {
    expect(entraConPin(['lo_que_venga'])).toBe(false);
    expect(entraConPin([])).toBe(false);
  });
});
