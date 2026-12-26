import { describe, expect, it } from 'vitest';
import { ENTRAR_CON_PIN, pideElCodigoCadaVez } from './entrar-con-pin.ts';

describe('a quién se le pide el código del correo cada vez que entra con su PIN (0228)', () => {
  it('a la plantilla de sala y de cocina, con sus jefes, solo la primera vez en cada aparato', () => {
    for (const puesto of ['camarero', 'cocinero', 'jefe_de_sala', 'jefe_de_cocina']) {
      expect(pideElCodigoCadaVez([puesto]), puesto).toBe(false);
    }
    expect(pideElCodigoCadaVez(['camarero', 'jefe_de_sala'])).toBe(false);
  });

  it('a quien lleva un local o ve los datos de todos, siempre', () => {
    for (const puesto of ['gerente', 'direccion', 'area_manager', 'rrhh', 'gestoria']) {
      expect(pideElCodigoCadaVez([puesto]), puesto).toBe(true);
    }
  });

  it('basta con que lleve un local, aunque en otro sea jefe de sala', () => {
    expect(pideElCodigoCadaVez(['jefe_de_sala', 'gerente'])).toBe(true);
  });

  it('un puesto que no conocemos, o ninguno, siempre', () => {
    expect(pideElCodigoCadaVez(['lo_que_venga'])).toBe(true);
    expect(pideElCodigoCadaVez([])).toBe(true);
  });

  it('diez intentos, los mismos para todos', () => {
    expect(ENTRAR_CON_PIN.intentos).toBe(10);
  });
});
