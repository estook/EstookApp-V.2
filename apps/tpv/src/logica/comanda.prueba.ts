import { describe, expect, it } from 'vitest';
import type { LaCartaDeLaSala, LaMesa, PlatoDeLaSala } from '../datos/tipos.ts';
import {
  alDiaConLaCarta,
  anadirConLoElegido,
  anadirAlMenu,
  anadirConNota,
  anadirMenus,
  anadirPlato,
  cambiarLinea,
  comoPedido,
  loQueVale,
  quitarLinea,
  type Borrador,
} from './comanda.ts';
import { elPaseDeFabrica, losGruposDeLaCuenta } from './laCuenta.ts';

const croquetas = { id: 'p-croquetas', nombre: 'Croquetas', precioCentimos: 900 };
const cana = { id: 'p-cana', nombre: 'Caña', precioCentimos: 250 };
const menu = { id: 'm-dia', nombre: 'Menú del día', precioCentimos: 1350 };

describe('la comanda que se va tomando', () => {
  it('dos toques en el mismo plato son «2 Croquetas», no dos líneas', () => {
    let b: Borrador = [];
    b = anadirPlato(b, croquetas, { destino: 'cocina', pase: 1 });
    b = anadirPlato(b, croquetas, { destino: 'cocina', pase: 1 });
    expect(b).toHaveLength(1);
    expect(b[0]?.cantidad).toBe(2);
    expect(loQueVale(b)).toBe(1800);
  });

  it('en otro pase, o con nota, es otra línea', () => {
    let b: Borrador = anadirPlato([], croquetas, { destino: 'cocina', pase: 1 });
    b = anadirPlato(b, croquetas, { destino: 'cocina', pase: 2 });
    expect(b).toHaveLength(2);
    b = cambiarLinea(b, b[0]?.id ?? '', { nota: 'sin jamón' });
    b = anadirPlato(b, croquetas, { destino: 'cocina', pase: 1 });
    expect(b).toHaveLength(3);
  });

  it('pedir con una nota (mantener pulsado) es siempre su propia línea', () => {
    let b: Borrador = anadirPlato([], croquetas, { destino: 'cocina', pase: 1 });
    b = anadirConNota(b, croquetas, { destino: 'cocina', pase: 1 }, '  sin cebolla ');
    expect(b).toHaveLength(2);
    expect(b[1]?.nota).toBe('sin cebolla');
    // Sin nada escrito, es un toque normal: suma a la de antes.
    b = anadirConNota(b, croquetas, { destino: 'cocina', pase: 1 }, '   ');
    expect(b).toHaveLength(2);
    expect(b[0]?.cantidad).toBe(2);
  });

  it('lo de la barra no tiene pase', () => {
    const b = anadirPlato([], cana, { destino: 'barra', pase: 2 });
    expect(b[0]?.pase).toBeNull();
    expect(cambiarLinea(b, b[0]?.id ?? '', { pase: 3 })[0]?.pase).toBeNull();
  });

  it('con cero se quita, y la nota vacía es sin nota', () => {
    const b = anadirPlato([], croquetas, { destino: 'cocina', pase: 1 });
    const id = b[0]?.id ?? '';
    expect(cambiarLinea(b, id, { nota: '   ' })[0]?.nota).toBeNull();
    expect(cambiarLinea(b, id, { cantidad: 0 })).toEqual([]);
  });

  it('dos menús: cada uno con su primero y su segundo, y el suplemento en el suyo', () => {
    const b = anadirMenus([], menu, 2, [
      {
        seccion: { pase: 1, esBebida: false },
        platos: [
          { platoId: 'lentejas', nombre: 'Lentejas', suplementoCentimos: 0, cuantos: 1 },
          { platoId: 'ensalada', nombre: 'Ensalada', suplementoCentimos: 0, cuantos: 1 },
        ],
      },
      {
        seccion: { pase: 2, esBebida: false },
        platos: [
          { platoId: 'merluza', nombre: 'Merluza', suplementoCentimos: 0, cuantos: 1 },
          { platoId: 'entrecot', nombre: 'Entrecot', suplementoCentimos: 400, cuantos: 1 },
        ],
      },
      {
        seccion: { pase: null, esBebida: true },
        platos: [{ platoId: 'vino', nombre: 'Copa de vino', suplementoCentimos: 0, cuantos: 2 }],
      },
    ]);
    const menus = b.filter((l) => l.menuId !== null);
    expect(menus).toHaveLength(2);
    const deCadaUno = menus.map((m) => b.filter((l) => l.parteDe === m.id).map((l) => l.nombre));
    expect(deCadaUno).toEqual([
      ['Lentejas', 'Merluza', 'Copa de vino'],
      ['Ensalada', 'Entrecot', 'Copa de vino'],
    ]);
    expect(b.find((l) => l.nombre === 'Copa de vino')).toMatchObject({
      destino: 'barra',
      pase: null,
    });
    expect(loQueVale(b)).toBe(1350 * 2 + 400);
    // Quitar un menú se lleva lo suyo.
    expect(quitarLinea(b, menus[0]?.id ?? '')).toHaveLength(4);
  });

  it('el postre del menú que ya está en la mesa va dentro de su menú', () => {
    const b = anadirAlMenu(
      [],
      'linea-del-menu',
      { platoId: 'flan', nombre: 'Flan', suplementoCentimos: 0 },
      {
        pase: 3,
        esBebida: false,
      },
    );
    expect(b[0]).toMatchObject({ parteDe: 'linea-del-menu', pase: 3, destino: 'cocina' });
  });

  it('se pide sin decir el destino: lo pone la API por la sección', () => {
    const b = anadirPlato([], croquetas, { destino: 'cocina', pase: 2 });
    const [pedido] = comoPedido(cambiarLinea(b, b[0]?.id ?? '', { nota: 'poco hechas' }));
    expect(pedido).toEqual({ id: b[0]?.id, plato_id: 'p-croquetas', pase: 2, nota: 'poco hechas' });
  });
});

function unaMesa(parte: Partial<LaMesa>): LaMesa {
  return {
    cuentaId: 'c',
    titulo: 'Mesa 6',
    tipo: 'mesa',
    mesaId: 'm',
    personas: 4,
    camarero: 'Sara',
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    abierta: true,
    minutos: 30,
    totalCentimos: 0,
    platos: [],
    pases: [],
    loSiguiente: { que: 'cobrar' },
    ...parte,
  };
}

const plato = (parte: Partial<LaMesa['platos'][number]>): LaMesa['platos'][number] => ({
  id: crypto.randomUUID(),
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
  ...parte,
});

describe('cómo se lee la cuenta', () => {
  it('una venta rápida no habla de pases: «Cocina · en marcha» (0260)', () => {
    const deCocina = {
      platos: [plato({ nombre: 'Pizza', pase: 1, estado: 'en_marcha' })],
      pases: [{ numero: 1, marchadoEn: '2026-10-20T12:00:00Z', haSalido: false }],
    };
    const titulos = (cambios: Partial<LaMesa>) =>
      losGruposDeLaCuenta(unaMesa({ ...deCocina, ...cambios }), []).map((g) => g.titulo);
    expect(titulos({ tipo: 'barra', porPases: false })).toEqual(['Cocina · en marcha']);
    // Si alguien la pone por pases, como en una mesa.
    expect(titulos({ tipo: 'barra', porPases: true })).toEqual(['P1 · en marcha']);
    expect(titulos({ tipo: 'mesa', porPases: false })).toEqual(['P1 · en marcha']);
  });

  it('bebidas, menús, P1 y P2 con cómo van, y lo nuevo abajo', () => {
    const mesa = unaMesa({
      platos: [
        plato({ nombre: 'Caña', destino: 'barra', pase: null, estado: 'en_la_barra' }),
        plato({ nombre: 'Croquetas', pase: 1, estado: 'salio' }),
        plato({ nombre: 'Entrecot', pase: 2, estado: 'en_espera' }),
        plato({ nombre: 'Pollo', pase: 2, estado: 'quitado', motivoDeQuitar: 'no lo pidieron' }),
      ],
      pases: [
        { numero: 1, marchadoEn: '2026-10-20T12:00:00Z', haSalido: true },
        { numero: 2, marchadoEn: null, haSalido: false },
      ],
    });
    const borrador = anadirPlato(
      [],
      { id: 't', nombre: 'Tarta', precioCentimos: 600 },
      {
        destino: 'cocina',
        pase: 3,
      },
    );
    const grupos = losGruposDeLaCuenta(mesa, borrador);
    expect(grupos.map((g) => g.titulo)).toEqual([
      'Bebidas',
      'P1 · ha salido todo',
      'P2 · en espera',
      'Nuevo · sin mandar',
    ]);
    expect(grupos[2]?.lineas.find((l) => l.nombre === 'Pollo')?.quitada).toBe('no lo pidieron');
    expect(grupos[3]?.lineas[0]).toMatchObject({ nombre: 'Tarta', nueva: true, pase: 3 });
  });

  it('los cafés y las copas, detrás de los pases, también el del menú (0185, 5.4)', () => {
    const mesa = unaMesa({
      platos: [
        plato({ platoId: 'cafe', nombre: 'Cortado', destino: 'barra', pase: null }),
        plato({
          platoId: 'cafe',
          nombre: 'Café del menú',
          destino: 'barra',
          pase: null,
          parteDe: 'm',
        }),
        plato({ platoId: 'cana', nombre: 'Caña', destino: 'barra', pase: null }),
        plato({ nombre: 'Croquetas', pase: 1 }),
      ],
    });
    const grupos = losGruposDeLaCuenta(mesa, [], new Set(['cafe']));
    expect(grupos.map((g) => [g.clave, g.lineas.map((l) => l.nombre)])).toEqual([
      ['bebidas', ['Caña']],
      ['pase-1', ['Croquetas']],
      ['al_final', ['Cortado', 'Café del menú']],
    ]);
  });

  it('el pase de fábrica: P1 en una mesa sin nada, y si no, el último abierto con algo', () => {
    expect(elPaseDeFabrica(unaMesa({}), [])).toBe(1);
    const mesa = unaMesa({ platos: [plato({ pase: 1 }), plato({ pase: 2 })] });
    expect(elPaseDeFabrica(mesa, [])).toBe(2);
  });
});

describe('si la carta cambia con el pedido a medias (0197)', () => {
  const plato = (
    id: string,
    nombre: string,
    precioCentimos: number,
    extra = {},
  ): PlatoDeLaSala => ({
    id,
    nombre,
    precioCentimos,
    miniatura: null,
    agotado: false,
    alergenos: [],
    quienLoPrepara: 'cocina',
    pase: '1',
    color: null,
    ...extra,
  });
  const carta = (platos: PlatoDeLaSala[], precioDelMenu = 1350): LaCartaDeLaSala => ({
    hoy: '2026-12-18',
    montada: true,
    paginas: [{ id: 'g', nombre: 'Hamburguesa', color: null, pase: '1', platos }],
    recomendados: [],
    menus: [
      {
        id: 'm-dia',
        nombre: 'Menú del día',
        precioCentimos: precioDelMenu,
        entraPan: true,
        entraCafe: false,
        secciones: [
          {
            id: 's',
            nombre: 'Segundos',
            esPostre: false,
            esBebida: false,
            pase: 2,
            platos: [
              {
                platoId: 'p-entrecot',
                nombre: 'Entrecot',
                suplementoCentimos: 400,
                agotado: false,
              },
            ],
          },
        ],
      },
    ],
  });
  const enCocina = { destino: 'cocina', pase: 1 } as const;

  it('lo ticado va al precio y al nombre de hoy: el total es lo que se va a cobrar', () => {
    const b = anadirPlato(anadirPlato([], croquetas, enCocina), croquetas, enCocina);
    const hoy = alDiaConLaCarta(b, carta([plato('p-croquetas', 'Croquetas caseras', 1000)]));
    expect(hoy[0]).toMatchObject({ id: b[0]?.id, nombre: 'Croquetas caseras', cantidad: 2 });
    expect(loQueVale(hoy)).toBe(2000);
  });

  it('sin cambios devuelve el mismo, y lo que ya no está se deja como estaba', () => {
    const b = anadirPlato(anadirPlato([], croquetas, enCocina), cana, enCocina);
    expect(alDiaConLaCarta(b, undefined)).toBe(b);
    expect(alDiaConLaCarta(b, carta([plato('p-croquetas', 'Croquetas', 900)]))).toBe(b);
  });

  it('las opciones, por su nombre si el grupo se volvió a guardar, con lo que suman hoy', () => {
    const smash = { id: 'p-smash', nombre: 'Smash', precioCentimos: 1000 };
    const b = anadirConLoElegido([], smash, enCocina, {
      opciones: [{ id: 'o-vieja', nombre: 'Bacon' }],
      pesoGramos: null,
      precioCentimos: 1100,
    });
    const grupos = [
      {
        id: 'g-1',
        nombre: 'Extras',
        minimo: 0,
        maximo: 2,
        opciones: [{ id: 'o-nueva', nombre: 'Bacon', precioCentimos: 150 }],
      },
    ];
    expect(
      alDiaConLaCarta(b, carta([plato('p-smash', 'Smash', 1200, { grupos })]))[0],
    ).toMatchObject({
      precioCentimos: 1350,
      opciones: [{ id: 'o-nueva', nombre: 'Bacon' }],
    });
    // Si la opción ya no existe, no se adivina: se queda, y al mandarlo Estook dice qué falta.
    expect(alDiaConLaCarta(b, carta([plato('p-smash', 'Smash', 1200)]))).toBe(b);
  });

  it('a peso, el kilo de hoy por lo que pesa', () => {
    const jamon = { id: 'p-jamon', nombre: 'Jamón', precioCentimos: 12_000 };
    const b = anadirConLoElegido([], jamon, enCocina, {
      opciones: [],
      pesoGramos: 120,
      precioCentimos: 1440,
    });
    const hoy = alDiaConLaCarta(b, carta([plato('p-jamon', 'Jamón', 10_000, { aPeso: true })]));
    expect(hoy[0]?.precioCentimos).toBe(1200);
  });

  it('el menú y el suplemento de lo que lleva', () => {
    const b = anadirMenus([], menu, 1, [
      {
        seccion: { pase: 2, esBebida: false },
        platos: [
          { platoId: 'p-entrecot', nombre: 'Entrecot', suplementoCentimos: 300, cuantos: 1 },
        ],
      },
    ]);
    expect(loQueVale(alDiaConLaCarta(b, carta([], 1500)))).toBe(1500 + 400);
  });

  it('a la API le dice a cuánto se vendió solo si lo entiende', () => {
    const b = anadirPlato([], croquetas, enCocina);
    expect(comoPedido(b)[0]).not.toHaveProperty('vendido');
    expect(comoPedido(b, true)[0]).toMatchObject({ vendido: { precio_centimos: 900 } });
  });
});
