import { describe, expect, it } from 'vitest';
import {
  elEstadoDeLaTienda,
  hastaCuandoSePausa,
  laCuentaAtras,
  losSegundosParaQueLlame,
} from './uber-eats.ts';

const a = (hora: string) => Date.parse(`2026-12-12T${hora}Z`);

describe('Uber Eats (0183)', () => {
  it('la cuenta atrás de los 90 segundos, sin bajar de cero', () => {
    expect(losSegundosParaQueLlame(a('21:33:00'), a('21:33:42'))).toBe(48);
    expect(losSegundosParaQueLlame(a('21:33:00'), a('21:35:00'))).toBe(0);
    // Con el reloj por detrás de cuando llegó, no pasa de 90 («1:37» no puede ser).
    expect(losSegundosParaQueLlame(a('21:33:07'), a('21:33:00'))).toBe(90);
    expect(laCuentaAtras(48)).toBe('0:48');
    expect(laCuentaAtras(82)).toBe('1:22');
    expect(laCuentaAtras(-3)).toBe('0:00');
  });

  it('pausar unos minutos, o hasta que empiece la jornada siguiente', () => {
    expect(hastaCuandoSePausa('30', a('21:00:00'), a('05:00:00'))).toBe(a('21:30:00'));
    expect(hastaCuandoSePausa('60', a('21:00:00'), a('05:00:00'))).toBe(a('22:00:00'));
    expect(hastaCuandoSePausa('manana', a('21:00:00'), a('05:00:00'))).toBe(a('05:00:00'));
  });

  it('la tienda: pausada manda sobre el retraso, y lo pasado ya no cuenta', () => {
    const ahora = a('21:00:00');
    const sinNada = { pausadaHasta: null, retrasoMinutos: null, retrasoHasta: null };
    expect(elEstadoDeLaTienda(sinNada, ahora)).toEqual({ es: 'abierta' });
    expect(
      elEstadoDeLaTienda(
        {
          pausadaHasta: '2026-12-12T21:30:00Z',
          retrasoMinutos: 10,
          retrasoHasta: '2026-12-12T22:00:00Z',
        },
        ahora,
      ),
    ).toEqual({ es: 'pausada', hastaMs: a('21:30:00') });
    expect(
      elEstadoDeLaTienda(
        {
          pausadaHasta: '2026-12-12T20:30:00Z',
          retrasoMinutos: 20,
          retrasoHasta: '2026-12-12T21:40:00Z',
        },
        ahora,
      ),
    ).toEqual({ es: 'con_retraso', minutos: 20, hastaMs: a('21:40:00') });
    expect(
      elEstadoDeLaTienda(
        { ...sinNada, retrasoMinutos: 20, retrasoHasta: '2026-12-12T20:40:00Z' },
        ahora,
      ),
    ).toEqual({ es: 'abierta' });
  });
});
