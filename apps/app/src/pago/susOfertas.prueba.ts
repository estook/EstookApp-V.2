import { describe, expect, it } from 'vitest';
import { loMismoEnTodos } from '@estook/dominio';
import type { MiSuscripcion, UnaOferta } from './contrato.ts';
import { conSuOferta, loQueLeQuedaDeSuOferta, loQueSeLleva } from './susOfertas.ts';

/** Con qué precio se enseñan los planes: lo mismo que después cobra el servidor (0247). */
const con = (de: Partial<MiSuscripcion>) =>
  ({ diasDePrueba: null, descuento: null, ofertas: null, ...de }) as MiSuscripcion;
const suya: UnaOferta = {
  codigo: 'MARTA20-5M',
  tipo: 'fijo',
  escalones: [{ meses: 5, menos: loMismoEnTodos(20) }],
  dias: 15,
};
const general: UnaOferta = {
  codigo: null,
  tipo: 'fijo',
  escalones: [{ meses: 3, menos: loMismoEnTodos(30) }],
  dias: null,
};

describe('la oferta con la que se paga', () => {
  it('con las dos se elige, y cada una con sus días', () => {
    const s = con({ ofertas: { codigo: suya, general }, diasDePrueba: 15 });
    expect(loQueSeLleva(s, 'codigo')).toMatchObject({
      eligiendo: 'codigo',
      oferta: suya,
      dias: 15,
    });
    expect(loQueSeLleva(s, 'general')).toMatchObject({
      eligiendo: 'general',
      oferta: general,
      dias: null,
    });
  });

  it('un código sin descuento no hace elegir: vale la de todos, y sigue apuntado', () => {
    const sin: UnaOferta = { codigo: 'MARTA', tipo: 'sin', escalones: [], dias: null };
    expect(loQueSeLleva(con({ ofertas: { codigo: sin, general } }), 'codigo')).toMatchObject({
      codigo: sin,
      eligiendo: null,
      oferta: general,
    });
    const sola = loQueSeLleva(con({ ofertas: { codigo: sin, general: null } }), 'codigo');
    expect(sola.escalones).toEqual([]);
  });

  it('sin ofertas, el precio normal y los días que haya para todos', () => {
    const s = con({ ofertas: { codigo: null, general: null }, diasDePrueba: 14 });
    expect(loQueSeLleva(s, 'codigo')).toMatchObject({ oferta: null, escalones: [], dias: 14 });
    expect(loQueSeLleva(undefined, 'codigo')).toMatchObject({ oferta: null, dias: null });
  });

  it('con la API de antes, el descuento del primer mes de siempre', () => {
    const deAntes = {
      diasDePrueba: null,
      descuento: { codigo: 'JUAN26', porcentaje: 50 },
    } as MiSuscripcion;
    expect(loQueSeLleva(deAntes, 'codigo')).toMatchObject({
      codigo: { codigo: 'JUAN26' },
      escalones: [{ meses: 1, menos: loMismoEnTodos(50) }],
    });
  });
});

describe('la oferta que ya lleva', () => {
  const s = con({
    plan: 'pro',
    intervalo: 'mes',
    cuota: 6900,
    suOferta: {
      codigo: 'MARTA20-5M',
      escalones: [{ meses: 3, menos: loMismoEnTodos(20) }],
      cuota: 5520,
    },
  });

  it('dice lo que le queda y lo que viene después', () => {
    expect(loQueLeQuedaDeSuOferta(s)).toBe('Con MARTA20-5M, 3 meses más. Después, 69,00 € + IVA.');
    expect(loQueLeQuedaDeSuOferta({ ...s, suOferta: null })).toBeNull();
  });

  it('un cambio pedido se enseña con su descuento, y al año no: es de unos meses', () => {
    expect(conSuOferta(s, { plan: 'gestion', intervalo: 'mes' }, 1499)).toBe(1199);
    expect(conSuOferta(s, { plan: 'gestion', intervalo: 'ano' }, 16489)).toBe(16489);
    expect(conSuOferta({ ...s, suOferta: null }, { plan: 'pro', intervalo: 'mes' }, 6900)).toBe(
      6900,
    );
  });
});
