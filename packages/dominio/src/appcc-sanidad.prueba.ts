import { describe, expect, it } from 'vitest';
import { loQueSeVeEnLaCarta, type LoQueHaceElLocal } from './appcc.ts';
import {
  comoEstaElPapel,
  comoVaElMes,
  elAvisoParaSanidad,
  elPlanEscrito,
  elPorCientoDelAppcc,
  lasIniciales,
  LOS_SIETE_PASOS,
  loQueHaCambiadoEnElPlan,
  loQuePasaAHacer,
  loQueSigue,
  loQueSigueEnFrase,
  losPeligros,
  type LoQueSabeElPlan,
} from './appcc-sanidad.ts';
import { fechaOperativa } from './tiempo.ts';

/**
 * El APPCC para Sanidad (0239): lo que se le dice a un local que le falta, lo que trae cada plato y lo que se
 * escribe en su plan. Aquí se vigila sobre todo lo que **no** puede decir: ni un falta que nadie ha
 * comprobado, ni un peligro que ese plato no tiene.
 */

const dia = (d: string) => fechaOperativa(d);
const HOY = dia('2026-12-27');
const puesto = (fecha: string, caducaEl: string | null = null) => ({
  fecha: dia(fecha),
  caducaEl: caducaEl === null ? null : dia(caducaEl),
});

describe('los papeles', () => {
  it('sin poner, solo «falta» lo que la ley pide y se sabe que hace falta', () => {
    for (const que of ['registro_sanitario', 'aceite_usado', 'anisakis', 'formacion'] as const) {
      expect(comoEstaElPapel(que, null, HOY), que).toEqual({ como: 'falta' });
    }
    for (const que of ['plagas', 'limpieza', 'agua', 'termometro', 'formacion_appcc'] as const) {
      expect(comoEstaElPapel(que, null, HOY), que).toEqual({ como: 'sin_poner' });
    }
  });

  it('la formación no caduca: ninguna norma le pone fecha', () => {
    expect(comoEstaElPapel('formacion', puesto('2009-01-10'), HOY)).toEqual({ como: 'al_dia' });
    expect(comoEstaElPapel('registro_sanitario', puesto('2009-01-10'), HOY)).toEqual({
      como: 'al_dia',
    });
  });

  it('lo que trae fecha avisa un mes antes, el último día todavía vale, y después está caducado', () => {
    const conFecha = (caduca: string) =>
      comoEstaElPapel('plagas', puesto('2026-01-10', caduca), HOY);
    expect(conFecha('2027-01-27')).toEqual({ como: 'al_dia' });
    expect(conFecha('2027-01-26')).toEqual({ como: 'caduca', dias: 30 });
    expect(conFecha('2026-12-27')).toEqual({ como: 'caduca', dias: 0 });
    expect(conFecha('2026-12-26')).toEqual({ como: 'caducado', dias: 1 });
  });

  it('el termómetro se comprueba una vez al año', () => {
    expect(comoEstaElPapel('termometro', puesto('2026-01-08'), HOY)).toEqual({
      como: 'caduca',
      dias: 12,
    });
  });
});

describe('lo que trae un plato por su nombre', () => {
  const crudo = (plato: string) => loQueSeVeEnLaCarta([plato]).includes('pescado_crudo');

  it('el pescado crudo, sí', () => {
    for (const plato of [
      'Tartar de atún',
      'Ceviche',
      'Ceviche de corvina con mango',
      'Boquerones en vinagre',
      'Sashimi variado',
      'Tataki de salmón',
      'Carpaccio de pulpo',
    ]) {
      expect(crudo(plato), plato).toBe(true);
    }
  });

  it('la carne, la verdura y la salsa tártara, no', () => {
    for (const plato of [
      'Steak tartar',
      'Tartar de tomate',
      'Tataki de ternera',
      'Carpaccio de buey',
      'Calamares con salsa tártara',
      'Atún a la plancha',
      'Boquerones fritos',
      'Bacalao al pil pil',
    ]) {
      expect(crudo(plato), plato).toBe(false);
    }
  });
});

const PLAN = (platos: readonly string[], mas: Partial<LoQueSabeElPlan> = {}): LoQueSabeElPlan => ({
  hace: [],
  apuntaTemperaturas: true,
  equipos: [],
  zonas: [],
  freidoras: [],
  platos,
  elaboraciones: [],
  noLlevan: [],
  ...mas,
});

describe('el plan', () => {
  it('un plato nuevo con pescado crudo pide revisarlo; quitar uno, no pide nada', () => {
    const antes = losPeligros(PLAN(['Merluza al horno', 'Ceviche']));
    const conOtro = losPeligros(PLAN(['Merluza al horno', 'Ceviche', 'Tartar de atún']));
    expect(loQueHaCambiadoEnElPlan(antes, conOtro)).toEqual([
      { plato: 'Tartar de atún', peligros: ['anisakis'] },
    ]);
    expect(loQueHaCambiadoEnElPlan(conOtro, antes)).toEqual([]);
    expect(loQueHaCambiadoEnElPlan(conOtro, conOtro)).toEqual([]);
  });

  it('freír ya se controlaba: otra croqueta no obliga a revisar el plan', () => {
    const antes = losPeligros(PLAN(['Croquetas de jamón']));
    const conOtra = losPeligros(PLAN(['Croquetas de jamón', 'Croquetas de setas']));
    expect(loQueHaCambiadoEnElPlan(antes, conOtra)).toEqual([]);
  });

  it('aprobado antes de tener los peligros escritos, no se inventa ningún cambio', () => {
    expect(loQueHaCambiadoEnElPlan(null, losPeligros(PLAN(['Ceviche'])))).toEqual([]);
  });

  it('decir que un plato no lo lleva lo quita del plan', () => {
    const plan = PLAN(['Ceviche'], { noLlevan: [{ plato: 'Ceviche', peligro: 'anisakis' }] });
    expect(losPeligros(plan).map((p) => p.peligro)).not.toContain('anisakis');
  });

  it('al aprobarlo, el local pasa a controlar lo suyo, sin perder lo de antes', () => {
    const hace: readonly LoQueHaceElLocal[] = ['freir'];
    expect(loQuePasaAHacer(hace, [{ plato: 'Tartar de atún', peligros: ['anisakis'] }])).toEqual([
      'freir',
      'pescado_crudo',
    ]);
  });

  it('los siete pasos llevan algo, y cada línea dice de dónde sale', () => {
    const escrito = elPlanEscrito(PLAN(['Ceviche', 'Croquetas']));
    for (const paso of LOS_SIETE_PASOS) {
      expect(escrito[paso].length, paso).toBeGreaterThan(0);
      for (const l of escrito[paso]) {
        expect(['ley', 'guia', 'consejo', 'local'], l.clave).toContain(l.sale);
        expect(l.norma.trim(), l.clave).not.toBe('');
      }
    }
  });
});

describe('el repaso del mes', () => {
  it('99,9 % no es 100, y si no tocaba nada no hay porcentaje', () => {
    expect(elPorCientoDelAppcc({ hechas: 999, tocaban: 1000 })).toBe(99);
    expect(elPorCientoDelAppcc({ hechas: 0, tocaban: 0 })).toBeNull();
  });

  it('dice si va bien y cuántas cosas hay que mirar', () => {
    expect(comoVaElMes([98, 90, null], 2)).toEqual({
      bien: true,
      frase: 'Va bien, con dos cosas que mirar',
    });
    expect(comoVaElMes([98, 40], 1).bien).toBe(false);
    expect(comoVaElMes([null, null], 0).frase).toBe('Todavía no hay nada que repasar');
  });
});

describe('lo que lee Sanidad', () => {
  it('las iniciales, nunca el nombre', () => {
    expect(lasIniciales('Nuria Pérez Gil')).toBe('N. P.');
    expect(lasIniciales('  ángel ')).toBe('Á.');
    expect(lasIniciales(null)).toBe('–');
  });

  it('en el aviso, lo que no se sabe se dice que no se sabe', () => {
    const texto = elAvisoParaSanidad({
      local: 'La Marina',
      direccion: null,
      producto: 'Merluza',
      lote: null,
      proveedor: null,
      albaran: null,
      llego: null,
      aviso: 'nuestro',
      queda: null,
      servidos: null,
      quien: 'Nuria',
    });
    expect(texto).toContain('sin código de lote');
    expect(texto).toContain('Proveedor: no consta');
    expect(texto).toContain('puede haberse servido; no consta cuántos platos');
    expect(texto).not.toMatch(/null|undefined/);
  });
});

describe('lo que sigue en el día', () => {
  const con = (mas: Partial<Parameters<typeof loQueSigue>[0]>) =>
    loQueSigue({ tareas: [], pedidos: [], hora: '12:31', abreA: '09:00', corte: '05:00', ...mas });

  it('abrir, revisar lo que ha llegado, el próximo pedido y cerrar, en ese orden', () => {
    const limpiar = { tipo: 'limpieza', hecha: false };
    const llega = { estado: 'por_llegar', hora: '13:15' };
    expect(con({ tareas: [{ tipo: 'temperaturas', hecha: false }, limpiar] })).toMatchObject({
      toca: 'abrir',
      tarde: true,
    });
    expect(
      con({ tareas: [limpiar], pedidos: [llega, { estado: 'por_revisar', hora: null }] }).toca,
    ).toBe('revisar');
    expect(loQueSigueEnFrase(con({ tareas: [limpiar], pedidos: [llega] }))).toBe(
      'Lo siguiente, a las 13:15',
    );
    expect(con({ tareas: [limpiar] }).toca).toBe('cerrar');
    expect(con({}).toca).toBe('nada');
  });

  it('sin hora de abrir, nunca se llega tarde', () => {
    expect(con({ tareas: [{ tipo: 'temperaturas', hecha: false }], abreA: null }).tarde).toBe(
      false,
    );
  });
});
