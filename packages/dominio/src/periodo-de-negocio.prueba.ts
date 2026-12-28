import { describe, expect, it } from 'vitest';
import {
  elPeriodoDeNegocio,
  elRitmoDelDia,
  enMediasHoras,
  loNormalEseDia,
  losDiasComoEse,
} from './periodo-de-negocio.ts';

describe('el periodo, con qué se compara (0240)', () => {
  // El lunes 28 de diciembre de 2026.
  const HOY = '2026-12-28';

  it('el día, con el mismo de la semana pasada o el del año pasado, que también es lunes', () => {
    expect(elPeriodoDeNegocio('dia', null, HOY)).toMatchObject({
      desde: HOY,
      hasta: HOY,
      enCurso: true,
      antesDesde: '2026-12-21',
      antesHasta: '2026-12-21',
      anteriorDel: '2026-12-27',
      siguienteDel: null,
    });
    const anio = elPeriodoDeNegocio('dia', null, HOY, 'anio');
    expect(anio.antesDesde).toBe('2025-12-29');
    expect(new Date(`${anio.antesDesde}T12:00:00Z`).getUTCDay()).toBe(1);
  });

  it('la semana a medias se compara hasta el mismo día, y la acabada, entera', () => {
    expect(elPeriodoDeNegocio('semana', null, '2026-12-23')).toMatchObject({
      desde: '2026-12-21',
      hasta: '2026-12-27',
      hastaHoy: '2026-12-23',
      antesDesde: '2026-12-14',
      antesHasta: '2026-12-16',
    });
    expect(elPeriodoDeNegocio('semana', '2026-12-16', HOY)).toMatchObject({
      desde: '2026-12-14',
      hastaHoy: '2026-12-20',
      enCurso: false,
      antesHasta: '2026-12-13',
      siguienteDel: '2026-12-21',
    });
  });

  it('el mes no se pasa del final del anterior: del 31 de marzo, al 28 de febrero', () => {
    expect(elPeriodoDeNegocio('mes', null, '2027-03-31')).toMatchObject({
      antesDesde: '2027-02-01',
      antesHasta: '2027-02-28',
    });
    expect(elPeriodoDeNegocio('mes', null, HOY, 'anio')).toMatchObject({
      antesDesde: '2025-12-01',
      antesHasta: '2025-12-28',
    });
  });

  it('el año, con el anterior hasta el mismo día; y el 29 de febrero, hasta el 28', () => {
    expect(elPeriodoDeNegocio('anio', null, HOY)).toMatchObject({
      desde: '2026-01-01',
      hasta: '2026-12-31',
      hastaHoy: HOY,
      antesDesde: '2025-01-01',
      antesHasta: '2025-12-28',
      siguienteDel: null,
    });
    expect(elPeriodoDeNegocio('anio', null, '2028-02-29').antesHasta).toBe('2027-02-28');
    expect(elPeriodoDeNegocio('anio', '2025-06-01', HOY).antesHasta).toBe('2024-12-31');
  });

  it('un día que no ha llegado no se puede mirar: se queda en hoy', () => {
    expect(elPeriodoDeNegocio('dia', '2027-01-05', HOY).desde).toBe(HOY);
  });
});

describe('lo normal ese día', () => {
  it('son los mismos días de la semana, y vale el quinto si uno cerró', () => {
    expect(losDiasComoEse('2026-12-28')).toEqual([
      '2026-12-21',
      '2026-12-14',
      '2026-12-07',
      '2026-11-30',
      '2026-11-23',
    ]);
    expect(loNormalEseDia([1000, null, 2000, 0, 3000])).toBe(2000);
    // Con los cuatro primeros abiertos, el quinto no cuenta.
    expect(loNormalEseDia([1000, 1000, 1000, 1000, 90_000])).toBe(1000);
    expect(loNormalEseDia([null, 0])).toBeNull();
  });
});

describe('el ritmo del día', () => {
  /** Un día con lo vendido en cada media hora, contada desde el corte de las 5. */
  const dia = (medias: Readonly<Record<number, number>>) =>
    Array.from({ length: 48 }, (_, i) => medias[i] ?? 0);

  it('de cuartos a medias horas, y una devolución no deja una media hora en menos', () => {
    const cuartos = Array.from({ length: 96 }, () => 0);
    cuartos[30] = 500;
    cuartos[31] = 250;
    cuartos[33] = -900;
    const medias = enMediasHoras(cuartos);
    expect(medias).toHaveLength(48);
    expect(medias[15]).toBe(750);
    expect(medias[16]).toBe(0);
  });

  it('solo las horas de servicio, y la pausa entre la comida y la cena se dice', () => {
    // La media 15 es la de las 12:30; la 30, la de las 20:00.
    const tramos = elRitmoDelDia('05:00', dia({ 15: 100, 16: 200, 30: 300 }), [], null);
    expect(tramos.map((t) => [t.desde, t.vendido, t.trasUnaPausa])).toEqual([
      ['12:30', 100, false],
      ['13:00', 200, false],
      ['20:00', 300, true],
    ]);
    expect(tramos[0]?.normal).toBeNull();
    expect(tramos[2]?.hasta).toBe('20:30');
  });

  it('hoy, lo que no ha llegado no es cero: no se sabe', () => {
    const normal = [dia({ 15: 100, 30: 400 }), dia({ 15: 300, 30: 200 })];
    // Son las 15:20: diez horas y veinte minutos desde el corte.
    const tramos = elRitmoDelDia('05:00', dia({ 15: 150 }), normal, 620);
    expect(tramos).toEqual([
      { desde: '12:30', hasta: '13:00', vendido: 150, normal: 200, trasUnaPausa: false },
      { desde: '20:00', hasta: '20:30', vendido: null, normal: 300, trasUnaPausa: true },
    ]);
  });

  it('pasada la medianoche sigue siendo el mismo día', () => {
    const tramos = elRitmoDelDia('05:00', dia({ 39: 700 }), [], null);
    expect(tramos[0]?.desde).toBe('00:30');
  });
});
