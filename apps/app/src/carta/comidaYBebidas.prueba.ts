import { describe, expect, it } from 'vitest';
import type { MiCarta, UnaSeccion, UnPlato } from './contrato.ts';
import { esUnaBebida, laParteDeLaCarta, lasSeccionesDeBebidas } from './comidaYBebidas.ts';

const seccion = (id: string, nombre: string, icono?: UnaSeccion['icono']): UnaSeccion => ({
  id,
  nombre,
  orden: 0,
  ...(icono === undefined ? {} : { icono }),
});
const plato = (id: string, seccionId: string | null, categoria?: string): UnPlato =>
  ({
    id,
    seccionId,
    activo: true,
    ...(categoria === undefined
      ? {}
      : { paraHacienda: { categoria, elegida: true, dudaCon: null, porque: null } }),
  }) as unknown as UnPlato;

const carta = (secciones: UnaSeccion[], platos: UnPlato[]): MiCarta => ({
  puedeEditar: true,
  canales: [],
  secciones,
  platos,
});

describe('la Carta en cuatro: Comida y Bebidas (0190)', () => {
  it('una bebida lo es por lo que es para Hacienda; sin saberlo, es comida', () => {
    expect(esUnaBebida(plato('a', null, 'bebida_alcoholica'))).toBe(true);
    expect(esUnaBebida(plato('b', null, 'bebida_refrescante_azucarada'))).toBe(true);
    expect(esUnaBebida(plato('c', null, 'alimento'))).toBe(false);
    expect(esUnaBebida(plato('d', null))).toBe(false);
  });

  it('una sección no se parte: va entera a donde va la mayoría de sus platos', () => {
    const datos = carta(
      [seccion('cervezas', 'Cervezas'), seccion('tapas', 'Tapas'), seccion('postres', 'Postres')],
      [
        plato('mahou', 'cervezas', 'bebida_alcoholica'),
        plato('clara', 'cervezas', 'bebida_alcoholica'),
        // Unas patatas en Cervezas siguen con las cervezas.
        plato('patatas', 'cervezas', 'alimento'),
        plato('bravas', 'tapas', 'alimento'),
        // Un licor en Postres sigue en Postres.
        plato('orujo', 'postres', 'bebida_alcoholica'),
        plato('flan', 'postres', 'alimento'),
        plato('tarta', 'postres', 'alimento'),
      ],
    );
    expect([...lasSeccionesDeBebidas(datos)]).toEqual(['cervezas']);
    const bebidas = laParteDeLaCarta(datos, 'bebidas');
    expect(bebidas.secciones.map((s) => s.id)).toEqual(['cervezas']);
    expect(bebidas.platos.map((p) => p.id)).toEqual(['mahou', 'clara', 'patatas']);
    const comida = laParteDeLaCarta(datos, 'comida');
    expect(comida.secciones.map((s) => s.id)).toEqual(['tapas', 'postres']);
    expect(comida.platos.map((p) => p.id)).toEqual(['bravas', 'orujo', 'flan', 'tarta']);
  });

  it('una sección vacía va por su icono, y un plato sin sección por lo que es él', () => {
    const datos = carta(
      [seccion('vinos', 'Vinos', 'wine'), seccion('arroces', 'Arroces', 'cooking-pot')],
      [plato('agua', null, 'bebida_refrescante'), plato('pan', null, 'alimento_basico')],
    );
    expect(laParteDeLaCarta(datos, 'bebidas').secciones.map((s) => s.id)).toEqual(['vinos']);
    expect(laParteDeLaCarta(datos, 'bebidas').platos.map((p) => p.id)).toEqual(['agua']);
    expect(laParteDeLaCarta(datos, 'comida').secciones.map((s) => s.id)).toEqual(['arroces']);
    expect(laParteDeLaCarta(datos, 'comida').platos.map((p) => p.id)).toEqual(['pan']);
  });
});
