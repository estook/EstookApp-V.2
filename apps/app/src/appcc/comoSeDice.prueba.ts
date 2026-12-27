import { describe, expect, it } from 'vitest';
import { losPasosDelCierre } from '../servicio/losPasos.ts';
import {
  cadaCuantoSeLimpia,
  comoVaElDia,
  conSusMotivos,
  cuantasTocan,
  elSaludo,
  enMinutos,
  losEquiposSeLlaman,
  loQueSeManda,
  tocaCerrar,
} from './comoSeDice.ts';
import { losGrados } from './losGrados.ts';
import { hoyConDosNeveras, unProblema } from './hoyDePrueba.ts';

/** Lo que se dice en «Hoy» del APPCC (0236). Una frase mal contada aquí la lee toda la cocina. */
describe('lo que se dice de cada control', () => {
  it('cuenta en letra y con su verbo', () => {
    expect(cuantasTocan(1)).toBe('Te toca una cosa');
    expect(cuantasTocan(3)).toBe('Te tocan tres cosas');
    expect(cuantasTocan(12)).toBe('Te tocan 12 cosas');
  });

  it('nombra los equipos según los que hay', () => {
    const nevera = { guarda: ['carne'], limite: 4 } as const;
    const congelador = { guarda: ['congelado'], limite: -18 } as const;
    expect(losEquiposSeLlaman([nevera])).toBe('Nevera');
    expect(losEquiposSeLlaman([nevera, nevera, congelador])).toBe('Neveras y congelador');
    expect(losEquiposSeLlaman([congelador, congelador])).toBe('Congeladores');
  });

  it('dice cada cuánto se limpia con su día, también sábado y domingo', () => {
    const cada = (dia: number) =>
      cadaCuantoSeLimpia({ cada: 'semana', diaDeLaSemana: dia, diaDelMes: null });
    expect(cada(1)).toBe('Los lunes');
    expect(cada(6)).toBe('Los sábados');
    expect(cada(7)).toBe('Los domingos');
    expect(cadaCuantoSeLimpia({ cada: 'mes', diaDeLaSemana: null, diaDelMes: 15 })).toBe(
      'Cada mes, el día 15',
    );
  });

  it('saluda según la hora del local', () => {
    expect(elSaludo('08:40')).toBe('Buenos días');
    expect(elSaludo('13:00')).toBe('Buenas tardes');
    expect(elSaludo('23:30')).toBe('Buenas noches');
    expect(elSaludo('01:10')).toBe('Buenas noches');
  });

  it('dice cuánto ha durado un problema', () => {
    expect(enMinutos(0)).toBe('menos de un minuto');
    expect(enMinutos(1)).toBe('1 minuto');
    expect(enMinutos(59)).toBe('59 minutos');
    expect(enMinutos(60)).toBe('1 hora');
    expect(enMinutos(60 * 49)).toBe('2 días');
  });

  it('lee lo que marca el visor, bajo cero y con coma', () => {
    expect(losGrados('3,5')).toBe(3.5);
    expect(losGrados('–18')).toBe(-18);
    expect(losGrados('–')).toBeNull();
    expect(losGrados('')).toBeNull();
  });
});

describe('cuándo toca cerrar la cocina', () => {
  it('desde una hora antes de la de cierre, y no antes', () => {
    expect(tocaCerrar('22:29', '23:30', '05:00')).toBe(false);
    expect(tocaCerrar('22:30', '23:30', '05:00')).toBe(true);
  });

  it('si se cierra pasada la medianoche, la tarde anterior no cuenta', () => {
    expect(tocaCerrar('13:00', '01:00', '05:00')).toBe(false);
    expect(tocaCerrar('00:10', '01:00', '05:00')).toBe(true);
    expect(tocaCerrar('09:00', '01:00', '05:00')).toBe(false);
  });

  it('sin hora de cierre puesta, no se dice', () => {
    expect(tocaCerrar('23:00', null, '05:00')).toBe(false);
  });
});

describe('cerrar el día', () => {
  it('cada problema abierto pide por qué se deja, y un espacio no vale', () => {
    const datos = { ...hoyConDosNeveras, problemas: [unProblema] };
    expect(conSusMotivos(datos, {})).toBe(false);
    expect(conSusMotivos(datos, { [unProblema.id]: '  ' })).toBe(false);
    expect(conSusMotivos(datos, { [unProblema.id]: 'Viene el técnico ' })).toBe(true);
    expect(loQueSeManda(datos, { [unProblema.id]: 'Viene el técnico ' })).toEqual({
      problemas: [{ problema_id: unProblema.id, motivo: 'Viene el técnico' }],
    });
  });

  it('un pedido que no hace falta mirar o que no ha llegado no cuenta', () => {
    const pedido = {
      clave: 'a',
      albaranId: 'a',
      proveedor: 'Lonja',
      hora: null,
      bien: true,
      grados: null,
      hizo: null,
    };
    expect(
      comoVaElDia({
        ...hoyConDosNeveras,
        pedidos: [
          { ...pedido, estado: 'por_llegar' },
          { ...pedido, estado: 'no_hace_falta' },
          { ...pedido, estado: 'por_revisar' },
          { ...pedido, estado: 'revisado' },
        ],
      }),
    ).toEqual({ hechos: 1, de: 5 });
  });

  it('con el APPCC, cuatro pasos; sin él, los tres de siempre', () => {
    expect(losPasosDelCierre(true)).toEqual(['ventas', 'mermas', 'appcc', 'repaso']);
    expect(losPasosDelCierre(false)).toEqual(['ventas', 'mermas', 'repaso']);
  });
});
