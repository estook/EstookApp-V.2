import { describe, expect, it } from 'vitest';
import {
  comoAcabaElProceso,
  comoReloj,
  cuandoCaduca,
  cuandoSeHace,
  cuantoTiempo,
  elAceiteEstaBien,
  elCodigoDeLoElaborado,
  elProblemaDelAceite,
  elProblemaDelProceso,
  laEtiquetaEscrita,
  loQueHaCambiadoEnElPlato,
  pareceConHuevoCrudo,
  valeEseTamano,
  type ProcesoDelAppcc,
} from './appcc-cocina.ts';
import { pareceDePegatinas } from './como-se-imprime.ts';
import { fechaOperativa } from './tiempo.ts';

/** El APPCC de la cocina (0238): los límites son los de la ley, y lo que no dice la ley no se inventa. */
const ZONA = 'Europe/Madrid';
const alas = (hora: string) => new Date(`2026-12-27T${hora}:00+01:00`);
const acaba = (que: ProcesoDelAppcc, limite: number | null, grados: number | null, hora: string) =>
  comoAcabaElProceso({ que, limite, hasta: alas('14:00') }, grados, alas(hora));

describe('lo que lleva su tiempo', () => {
  it('enfriar: a 10 °C dentro de las dos horas; a 11 sigue, y pasado el tiempo ya no vale', () => {
    expect(acaba('enfriar', 10, 10, '13:59')).toBe('bien');
    expect(acaba('enfriar', 10, 11, '13:59')).toBe('sigue');
    expect(acaba('enfriar', 10, 11, '14:01')).toBe('mal');
    // Llega, pero tarde: tampoco.
    expect(acaba('enfriar', 10, 8, '14:01')).toBe('mal');
  });

  it('recalentar: a 74 °C, y no a 73', () => {
    expect(acaba('recalentar', 74, 74, '13:00')).toBe('bien');
    expect(acaba('recalentar', 74, 73, '13:00')).toBe('sigue');
    expect(acaba('recalentar', 74, 73, '14:10')).toBe('mal');
  });

  it('contra el anisakis no se saca antes de tiempo', () => {
    expect(acaba('anisakis', -20, null, '13:59')).toBe('sigue');
    expect(acaba('anisakis', -20, null, '14:00')).toBe('bien');
  });

  it('el tiempo, como se dice y como un reloj', () => {
    expect([47, 60, 81, -3].map(cuantoTiempo)).toEqual(['47 min', '1 h', '1 h 21 min', '0 min']);
    expect([47, 120].map(comoReloj)).toEqual(['0:47', '2:00']);
  });

  it('lo que sale mal se dice con su número', () => {
    expect(elProblemaDelProceso('enfriar', 'Fondo', 14)).toBe(
      'Fondo: no se enfrió a tiempo (14 °C)',
    );
    expect(elProblemaDelAceite('Freidora', 27.5)).toBe('Freidora: aceite al 27,5 %');
  });
});

it('el aceite: hasta el 25 % vale', () => {
  expect([24.9, 25, 25.1].map(elAceiteEstaBien)).toEqual([true, true, false]);
});

describe('las etiquetas', () => {
  it('por días vale el último día entero; con huevo crudo, 24 horas justas', () => {
    expect(cuandoCaduca(alas('12:20'), { dias: 3 }, ZONA).toISOString()).toBe(
      '2026-12-30T22:59:59.000Z',
    );
    expect(cuandoCaduca(alas('12:20'), { horas: 24 }, ZONA).toISOString()).toBe(
      '2026-12-28T11:20:00.000Z',
    );
  });

  it('el código se lee a mano, y no lo llevan dos cosas distintas el mismo día', () => {
    const dia = fechaOperativa('2026-12-27');
    const deHoy = [{ codigo: 'CR-2712', nombre: 'Croquetas' }];
    expect(elCodigoDeLoElaborado('Croquetas', dia)).toBe('CR-2712');
    expect(elCodigoDeLoElaborado('Croquetas', dia, deHoy)).toBe('CR-2712');
    expect(elCodigoDeLoElaborado('Crema de calabaza', dia, deHoy)).toBe('CR-2712-2');
    expect(elCodigoDeLoElaborado('Ñ', dia)).toBe('NX-2712');
  });

  it('lleva lo mismo en la pantalla y en la pegatina', () => {
    const escrita = laEtiquetaEscrita(
      {
        tipo: 'elaborado',
        nombre: 'Alioli',
        local: 'Bar Norte',
        hechoEn: alas('12:20'),
        caducaEn: cuandoCaduca(alas('12:20'), { horas: 24 }, ZONA),
        conHora: true,
        llegoEl: null,
        quien: 'Marcos',
        alergenos: ['huevos'],
        codigo: 'AL-2712',
        limite: 8,
      },
      ZONA,
    );
    expect(escrita.filas.map((f) => [f.que, f.valor])).toEqual([
      ['Hecho', 'dom 27 dic · 12:20'],
      ['Caduca', 'lun 28 dic · 12:20'],
      ['Lo hizo', 'Marcos'],
    ]);
    expect(escrita.pie).toEqual(['Huevo', '8 °C o menos', 'Lote AL-2712']);
  });

  it('el huevo crudo se propone por el nombre, y nada más', () => {
    expect(['Alioli', 'Mayonesa casera', 'Tiramisú'].every(pareceConHuevoCrudo)).toBe(true);
    expect(['Croquetas', 'Fondo de pescado'].some(pareceConHuevoCrudo)).toBe(false);
  });

  it('el tamaño del rollo tiene su mínimo y su máximo', () => {
    expect(valeEseTamano({ anchoMm: 62, altoMm: 40 })).toBe(true);
    expect(valeEseTamano({ anchoMm: 30, altoMm: 40 })).toBe(false);
    expect(valeEseTamano({ anchoMm: 62.5, altoMm: 40 })).toBe(false);
  });

  it('una impresora de pegatinas no se confunde con la de los tickets', () => {
    expect(['Brother QL-820NWB', 'TSC TE200'].every(pareceDePegatinas)).toBe(true);
    expect(['Epson TM-T20III', 'Star TSP143', null].some(pareceDePegatinas)).toBe(false);
  });
});

describe('los alérgenos revisados', () => {
  const harina = { id: 'h', nombre: 'Harina', alergenos: ['gluten'] };
  const leche = { id: 'l', nombre: 'Leche', alergenos: ['lacteos'] };
  const revisado = { alergenos: ['gluten'], lleva: [harina] };

  it('sin cambios, sigue valiendo', () => {
    expect(loQueHaCambiadoEnElPlato(revisado, revisado)).toEqual([]);
  });

  it('un producto nuevo pide mirarlo, y se dice cuál', () => {
    expect(
      loQueHaCambiadoEnElPlato(revisado, {
        alergenos: ['gluten', 'lacteos'],
        lleva: [harina, leche],
      }),
    ).toEqual(['Ahora lleva Leche']);
    expect(
      loQueHaCambiadoEnElPlato(revisado, {
        alergenos: ['gluten', 'soja'],
        lleva: [{ ...harina, alergenos: ['gluten', 'soja'] }],
      }),
    ).toEqual(['Han cambiado los alérgenos de Harina']);
  });

  it('y si solo cambia su ficha, también', () => {
    expect(
      loQueHaCambiadoEnElPlato(revisado, { alergenos: ['gluten', 'huevos'], lleva: [harina] }),
    ).toEqual(['Han cambiado los alérgenos de su ficha']);
  });
});

it('lo de cada domingo se propone el domingo', () => {
  const hoy = fechaOperativa('2026-12-27');
  const veces = (...dias: string[]) => dias.map((d) => ({ dia: fechaOperativa(d), hora: '12:20' }));
  expect(cuandoSeHace([], hoy)).toBeNull();
  expect(cuandoSeHace(veces('2026-12-20', '2026-12-13'), hoy)).toEqual({
    texto: 'Se hace los domingos',
    toca: true,
  });
  expect(cuandoSeHace(veces('2026-12-26'), hoy)).toEqual({
    texto: 'Ayer, a las 12:20',
    toca: false,
  });
  expect(cuandoSeHace(veces('2026-12-24'), hoy)?.texto).toBe('El jueves');
  expect(cuandoSeHace(veces('2026-12-12'), hoy)?.texto).toBe('El 12 de dic');
});
