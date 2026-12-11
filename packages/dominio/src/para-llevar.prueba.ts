import { describe, expect, it } from 'vitest';
import {
  cuandoEmpiezaLaCocina,
  elCambioDelRepartidor,
  elColorDeLlevar,
  esUnTelefonoEntero,
  esperaSuHora,
  laHoraDeSalida,
  lasCifrasDelTelefono,
  losMinutosQueQuedan,
} from './para-llevar.ts';

const MIN = 60_000;
const a = (hora: string) => Date.parse(`2026-12-11T${hora}:00Z`);

describe('para llevar (0181)', () => {
  it('sale a la hora programada, o a la de mandarlo más el tiempo de preparación', () => {
    const base = { abiertoEn: '2026-12-11T21:00:00Z', mandadoEn: '2026-12-11T21:02:00Z' };
    expect(laHoraDeSalida({ ...base, paraLas: '2026-12-11T22:30:00Z' }, 15)).toBe(a('22:30'));
    expect(laHoraDeSalida({ ...base, paraLas: null }, 15)).toBe(a('21:17'));
    // Sin mandar todavía, desde que se abrió.
    expect(laHoraDeSalida({ ...base, mandadoEn: null, paraLas: null }, 20)).toBe(a('21:20'));
  });

  it('la cocina empieza lo programado el tiempo de preparación antes, no veinte minutos fijos', () => {
    expect(cuandoEmpiezaLaCocina('2026-12-11T22:30:00Z', 15)).toBe(a('22:15'));
    expect(cuandoEmpiezaLaCocina(null, 15)).toBeNull();
    expect(esperaSuHora('2026-12-11T22:30:00Z', 15, a('22:00'))).toBe(true);
    expect(esperaSuHora('2026-12-11T22:30:00Z', 15, a('22:15'))).toBe(false);
    expect(esperaSuHora(null, 15, a('22:00'))).toBe(false);
  });

  it('verde, ámbar con los minutos del ámbar y rojo al pasarse', () => {
    const sale = a('21:30');
    expect(elColorDeLlevar(sale, sale - 6 * MIN, 5)).toBe('a_tiempo');
    expect(elColorDeLlevar(sale, sale - 5 * MIN, 5)).toBe('ambar');
    expect(elColorDeLlevar(sale, sale, 5)).toBe('ambar');
    expect(elColorDeLlevar(sale, sale + 1, 5)).toBe('rojo');
    expect(losMinutosQueQuedan(sale, sale - 4.2 * MIN)).toBe(5);
    expect(losMinutosQueQuedan(sale, sale + 2.5 * MIN)).toBe(-3);
  });

  it('el teléfono, por sus nueve últimas cifras', () => {
    expect(lasCifrasDelTelefono('+34 600 111 222')).toBe('600111222');
    expect(esUnTelefonoEntero('600 11 12 22')).toBe(true);
    expect(esUnTelefonoEntero('60011')).toBe(false);
  });

  it('el cambio que lleva el repartidor', () => {
    expect(elCambioDelRepartidor(2000, 1700)).toBe(300);
    expect(elCambioDelRepartidor(null, 1700)).toBe(0);
    expect(elCambioDelRepartidor(1500, 1700)).toBe(0);
  });
});
