import { describe, expect, it } from 'vitest';
import { DIAS_SIN_CONTAR, queMirarHoy, type LoQueSeSabeParaMirar } from './que-mirar-hoy.ts';

const NADA: LoQueSeSabeParaMirar = { precios: null, plato: null, diasSinContar: null };
const PULPO = {
  cuantos: 3,
  producto: 'Pulpo',
  dePrecioAPrecio: '14,20 → 17,90 €/kg',
  platos: 2,
};
const A_LA_BRASA = { id: 'x', nombre: 'Pulpo a la brasa', deja: 410, antes: 635, iva: 0.1 };

describe('qué mirar hoy, en el plan de gestión (0232)', () => {
  it('sin nada que decir, no dice nada', () => {
    expect(queMirarHoy(NADA)).toEqual([]);
  });

  it('las tres cosas de la maqueta, con sus números', () => {
    const cosas = queMirarHoy({ precios: PULPO, plato: A_LA_BRASA, diasSinContar: 11 });
    expect(cosas.map((c) => c.titulo)).toEqual([
      'Han subido 3 precios',
      'Pulpo a la brasa: ya solo deja 4,10 €',
      'Hace 11 días que no se cuenta el almacén',
    ]);
    expect(cosas[0]?.detalle).toBe('Pulpo, de 14,20 a 17,90 €/kg. Lo llevan 2 platos de tu carta.');
    // 2,25 € que deja de menos, con su IVA: 2,475, y hacia arriba.
    expect(cosas[1]?.detalle).toBe(
      'Antes, 6,35 €. Para dejar lo mismo tendría que costar 2,48 € más.',
    );
  });

  it('un precio que no lleva ningún plato se dice igual, sin inventar platos', () => {
    const [uno] = queMirarHoy({ ...NADA, precios: { ...PULPO, cuantos: 1, platos: 0 } });
    expect(uno?.titulo).toBe('Ha subido 1 precio');
    expect(uno?.detalle).toBe('Pulpo, de 14,20 a 17,90 €/kg.');
  });

  it('unos céntimos menos no son una noticia, ni diez de un plato que deja veinte euros', () => {
    const con = (deja: number, antes: number) =>
      queMirarHoy({ ...NADA, plato: { ...A_LA_BRASA, deja, antes } });
    expect(con(616, 635)).toEqual([]);
    expect(con(1950, 2000)).toEqual([]);
    expect(con(615, 635)).toHaveLength(1);
  });

  it('el plato que ya pierde se dice como lo que es', () => {
    const [uno] = queMirarHoy({ ...NADA, plato: { ...A_LA_BRASA, deja: -35, antes: 120 } });
    expect(uno?.titulo).toBe('Pulpo a la brasa: ahora pierde 0,35 €');
  });

  it('contar se recuerda a los diez días, no antes', () => {
    expect(queMirarHoy({ ...NADA, diasSinContar: DIAS_SIN_CONTAR - 1 })).toEqual([]);
    expect(queMirarHoy({ ...NADA, diasSinContar: DIAS_SIN_CONTAR })).toHaveLength(1);
  });
});
