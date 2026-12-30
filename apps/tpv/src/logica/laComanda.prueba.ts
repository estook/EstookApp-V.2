import { describe, expect, it } from 'vitest';
import { PASE_DEL_POSTRE } from '@estook/dominio';
import type { LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';
import type { LineaNueva } from './comanda.ts';
import { losGruposDeLaCuenta } from './laCuenta.ts';
import { lasUnidades, laNotaDelPase, losPasesDeLaComanda } from './laComanda.ts';

/** La comanda de la maqueta de cristal (0162, entrega 2 · 2): por pases, con lo nuevo dentro. */
function unaMesa(platos: Partial<PlatoDeLaCuenta>[], pases: LaMesa['pases'] = []): LaMesa {
  return {
    cuentaId: 'c',
    titulo: 'Mesa 2',
    tipo: 'mesa',
    mesaId: 'm',
    personas: 2,
    camarero: 'Ana',
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    abierta: true,
    minutos: 24,
    totalCentimos: 0,
    platos: platos.map((p, i) => ({
      id: `l${String(i)}`,
      platoId: 'p',
      menuId: null,
      parteDe: null,
      nombre: 'Plato',
      cantidad: 1,
      precioCentimos: 1000,
      destino: 'cocina',
      pase: 1,
      nota: null,
      estado: 'en_marcha',
      salioEn: null,
      motivoDeQuitar: null,
      vuelve: null,
      ...p,
    })),
    pases,
    loSiguiente: { que: 'pedir' },
  };
}

function nueva(l: Partial<LineaNueva>): LineaNueva {
  return {
    id: 'n',
    platoId: 'b',
    menuId: null,
    parteDe: null,
    nombre: 'Patatas bravas',
    cantidad: 1,
    precioCentimos: 650,
    destino: 'cocina',
    pase: 2,
    nota: null,
    ...l,
  };
}

/** La mesa 2 de la maqueta: bebidas servidas, el P1 en marcha y el P2 esperando. */
const LA_MESA_2 = unaMesa(
  [
    { nombre: 'Fuze Tea', destino: 'barra', pase: null, estado: 'salio', precioCentimos: 390 },
    { nombre: 'Mahou', destino: 'barra', pase: null, estado: 'salio', precioCentimos: 290 },
    { nombre: 'Croquetas', pase: 1, precioCentimos: 950 },
    { nombre: 'Ensalada', pase: 1, precioCentimos: 890 },
    { nombre: 'Chuletón', pase: 2, estado: 'en_espera', nota: 'Al punto', precioCentimos: 3200 },
    { nombre: 'Pollo', pase: 2, estado: 'en_espera', precioCentimos: 1990 },
  ],
  [
    { numero: 1, marchadoEn: 'ya', haSalido: false },
    { numero: 2, marchadoEn: null, haSalido: false },
  ],
);

describe('la comanda, por pases y en el orden de sus pestañas', () => {
  it('Bebidas servido, P1 en marcha y P2 en espera con su «Marchar»; lo nuevo, dentro del P2', () => {
    const grupos = losPasesDeLaComanda(LA_MESA_2, [nueva({})]);
    expect(grupos.map((g) => [g.nombre, g.como, g.marchar])).toEqual([
      ['Bebidas', 'servido', null],
      ['P1', 'marcha', null],
      ['P2', 'espera', 2],
    ]);
    const p2 = grupos[2];
    expect(p2?.lineas.map((l) => [l.nombre, l.nueva])).toEqual([
      ['Chuletón', false],
      ['Pollo', false],
      ['Patatas bravas', true],
    ]);
    expect(p2?.sumaCentimos).toBe(3200 + 1990 + 650);
    expect(lasUnidades(grupos)).toBe(7);
  });

  it('un pase solo con lo nuevo dice «Nuevo»; el postre, detrás del P2 y antes del P3', () => {
    const grupos = losPasesDeLaComanda(unaMesa([]), [
      nueva({ id: 'a', pase: 3 }),
      nueva({ id: 'b', pase: PASE_DEL_POSTRE, nombre: 'Flan' }),
      nueva({ id: 'c', pase: 1, nombre: 'Croquetas' }),
    ]);
    expect(grupos.map((g) => [g.nombre, g.como])).toEqual([
      ['P1', 'nuevo'],
      ['Postre', 'nuevo'],
      ['P3', 'nuevo'],
    ]);
  });

  it('el pan y lo «tal cual» salen en Bebidas, que es a donde van al tocarlos', () => {
    const grupos = losPasesDeLaComanda(
      unaMesa([{ nombre: 'Pan', destino: 'ninguno', pase: null, estado: 'salio' }]),
      [],
    );
    expect(grupos.map((g) => [g.nombre, g.lineas.length])).toEqual([['Bebidas', 1]]);
  });

  it('los cafés y las copas, en su grupo y siempre los últimos, detrás del postre y del P3 (0185, 5.4)', () => {
    const alFinal = new Set(['cafe', 'copa']);
    const deBarra = { destino: 'barra', pase: null } as const;
    const grupos = losPasesDeLaComanda(
      unaMesa([
        { ...deBarra, platoId: 'cafe', nombre: 'Cortado', precioCentimos: 160, estado: 'salio' },
        { ...deBarra, platoId: 'cana', nombre: 'Caña', precioCentimos: 250, estado: 'salio' },
        { pase: PASE_DEL_POSTRE, nombre: 'Flan' },
        { pase: 3, nombre: 'Croquetas' },
      ]),
      [nueva({ ...deBarra, platoId: 'copa', nombre: 'Gin-tonic', precioCentimos: 900 })],
      alFinal,
    );
    expect(grupos.map((g) => g.nombre)).toEqual(['Bebidas', 'Postre', 'P3', 'Cafés y copas']);
    const ultimo = grupos.at(-1);
    expect(ultimo?.lineas.map((l) => [l.nombre, l.nueva])).toEqual([
      ['Cortado', false],
      ['Gin-tonic', true],
    ]);
    expect(ultimo?.sumaCentimos).toBe(1060);
    // No es un pase: no se marcha ni espera, y lo que se toca sigue yendo a Bebidas.
    expect(ultimo?.marchar).toBeNull();
    expect(ultimo?.pestana).toBe('bebidas');
  });

  it('un café que prepara la cocina va en su pase, y con una API de antes todo sigue en Bebidas', () => {
    const cafe = { platoId: 'cafe', nombre: 'Café irlandés' };
    expect(
      losPasesDeLaComanda(unaMesa([{ ...cafe, pase: 2 }]), [], new Set(['cafe'])).map(
        (g) => g.nombre,
      ),
    ).toEqual(['P2']);
    expect(
      losPasesDeLaComanda(unaMesa([{ ...cafe, destino: 'barra', pase: null }]), []).map(
        (g) => g.nombre,
      ),
    ).toEqual(['Bebidas']);
  });

  it('salido entero de cocina es «Listo»; marcado servido en la sala, «Servido»', () => {
    const salio = { numero: 1, marchadoEn: 'ya', haSalido: true };
    expect(losPasesDeLaComanda(unaMesa([{ estado: 'salio' }], [salio]), [])[0]?.como).toBe('listo');
    expect(
      losPasesDeLaComanda(unaMesa([{ estado: 'salio', servidoEnSala: true }], [salio]), [])[0]
        ?.como,
    ).toBe('servido');
  });

  it('lo quitado se ve tachado en su pase pero no suma', () => {
    const grupos = losPasesDeLaComanda(
      unaMesa(
        [{ precioCentimos: 900 }, { estado: 'quitado', precioCentimos: 500 }],
        [{ numero: 1, marchadoEn: 'ya', haSalido: false }],
      ),
      [],
    );
    expect(grupos[0]?.lineas).toHaveLength(2);
    expect(grupos[0]?.sumaCentimos).toBe(900);
    expect(lasUnidades(grupos)).toBe(1);
  });

  it('marcha y pasa: la comida en un solo grupo, «Cocina», sin «Marchar»', () => {
    const mesa = { ...unaMesa([{ estado: 'en_espera' }]), porPases: false };
    const grupos = losPasesDeLaComanda(mesa, []);
    expect(grupos.map((g) => [g.nombre, g.marchar])).toEqual([['Cocina', null]]);
  });
});

describe('lo que dice debajo de los pases', () => {
  it('como en la maqueta', () => {
    expect(laNotaDelPase(LA_MESA_2, 'bebidas')).toBe('Lo de beber va a la barra');
    expect(laNotaDelPase(LA_MESA_2, 2)).toBe('Se suma al P2, que espera a que lo marches');
    expect(laNotaDelPase(LA_MESA_2, 3)).toBe('Lo que toques va al P3');
    expect(laNotaDelPase(LA_MESA_2, PASE_DEL_POSTRE)).toBe('El postre espera hasta que lo marches');
  });
});

describe('el envío a domicilio (0257)', () => {
  const mesa = {
    ...unaMesa([
      { nombre: 'Margarita', precioCentimos: 1050 },
      {
        nombre: 'Envío a domicilio',
        platoId: null,
        destino: 'ninguno',
        pase: null,
        estado: 'salio',
        precioCentimos: 200,
      },
    ]),
    tipo: 'para_llevar' as const,
    porPases: false,
  };

  it('va aparte y el último, sin decir cómo va, y no cuenta como una unidad', () => {
    const grupos = losPasesDeLaComanda(mesa, [nueva({ destino: 'barra', pase: null })]);
    expect(grupos.map((g) => g.nombre)).toEqual(['Bebidas', 'Cocina', 'Envío']);
    expect(grupos.at(-1)).toMatchObject({ como: null, marchar: null, sumaCentimos: 200 });
    expect(lasUnidades(grupos)).toBe(2);
  });

  it('en la cuenta también sale, y se quita sin pedir permiso', () => {
    const envio = losGruposDeLaCuenta(mesa, []).find((g) => g.clave === 'envio');
    expect(envio?.lineas).toMatchObject([{ nombre: 'Envío a domicilio', guardada: true }]);
  });
});
