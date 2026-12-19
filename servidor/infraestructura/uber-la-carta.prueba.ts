import { describe, expect, it } from 'vitest';
import { cuerpoDelAgotado, laCartaQueHayEnUber, SIN_FECHA_EN_UBER_S } from './uber.ts';
import {
  laCartaConOtroHorario,
  laCartaParaUber,
  lasFotosDeLaCarta,
  MENU_DE_ESTOOK,
  type PlatoParaSubir,
} from './uber-la-carta.ts';

const AHORA = new Date('2026-12-17T12:00:00Z');

const plato = (cambios: Partial<PlatoParaSubir> = {}): PlatoParaSubir => ({
  id: 'p1',
  nombre: 'Croquetas de jamón',
  descripcion: 'Ocho, caseras',
  precio: 1090,
  iva: 0.1,
  foto: 'https://fotos/croquetas.webp',
  alergenos: ['Cereales con gluten', 'Leche'],
  vegano: false,
  vegetariano: false,
  alcohol: false,
  grupos: [],
  agotadoHasta: null,
  ...cambios,
});

const SEMANA = [[{ abre: '13:00', cierra: '16:00' }], [], [], [], [], [], []] as const;

/** La carta que se sube a Uber (M29 · 2, 0190): la forma de «Upload Menu». */
describe('la carta para Uber', () => {
  it('un menú con el horario, una sección y el plato con su precio, su IVA y sus alérgenos', () => {
    const carta = laCartaParaUber({
      titulo: 'IKATZ',
      horario: SEMANA,
      secciones: [{ id: 's1', nombre: 'Entrantes', platos: [plato()] }],
      grupos: [],
      ahora: AHORA,
    });
    expect(carta.menus).toEqual([
      {
        id: MENU_DE_ESTOOK,
        title: { translations: { es_es: 'IKATZ' } },
        service_availability: [
          { day_of_week: 'monday', time_periods: [{ start_time: '13:00', end_time: '16:00' }] },
        ],
        category_ids: ['s1'],
      },
    ]);
    expect(carta.categories).toEqual([
      {
        id: 's1',
        title: { translations: { es_es: 'Entrantes' } },
        entities: [{ id: 'p1', type: 'ITEM' }],
      },
    ]);
    expect(carta.items[0]).toEqual({
      id: 'p1',
      external_data: 'p1',
      title: { translations: { es_es: 'Croquetas de jamón' } },
      description: { translations: { es_es: 'Ocho, caseras' } },
      image_url: 'https://fotos/croquetas.webp',
      price_info: { price: 1090 },
      tax_info: { vat_rate_percentage: 10 },
      nutritional_info: { allergens: ['Cereales con gluten', 'Leche'] },
    });
    // Nunca el precio de sala.
    expect(JSON.stringify(carta)).not.toContain('in_store_price');
  });

  it('el alcohol, lo vegano y lo agotado van en el plato', () => {
    const hasta = new Date('2026-12-18T05:00:00Z');
    const carta = laCartaParaUber({
      titulo: 'IKATZ',
      horario: SEMANA,
      secciones: [
        {
          id: 's1',
          nombre: 'Bebidas',
          platos: [
            plato({ id: 'cerveza', alcohol: true, iva: 0.21, alergenos: [] }),
            plato({ id: 'ensalada', vegano: true, vegetariano: true, agotadoHasta: hasta }),
          ],
        },
      ],
      grupos: [],
      ahora: AHORA,
    });
    expect(carta.items[0]).toMatchObject({
      tax_info: { vat_rate_percentage: 21 },
      dish_info: { classifications: { alcoholic_items: 1 } },
    });
    expect(carta.items[1]).toMatchObject({
      dish_info: { classifications: { dietary_label_info: { labels: ['VEGAN'] } } },
      suspension_info: {
        suspension: { suspend_until: hasta.getTime() / 1000, reason: 'Agotado' },
      },
    });
  });

  it('las opciones que restan no van, y un grupo vacío tampoco', () => {
    const carta = laCartaParaUber({
      titulo: 'IKATZ',
      horario: SEMANA,
      secciones: [{ id: 's1', nombre: 'Principales', platos: [plato({ grupos: ['g1', 'g2'] })] }],
      grupos: [
        {
          id: 'g1',
          nombre: 'Punto',
          minimo: 1,
          maximo: 1,
          opciones: [
            { id: 'o1', nombre: 'Al punto', precio: 0, iva: 0.1 },
            { id: 'o2', nombre: 'Muy hecha', precio: 0, iva: 0.1 },
          ],
        },
        {
          id: 'g2',
          nombre: 'Pan',
          minimo: 0,
          maximo: 1,
          opciones: [{ id: 'o3', nombre: 'Sin pan', precio: -50, iva: 0.1 }],
        },
        { id: 'g3', nombre: 'De otro', minimo: 0, maximo: 1, opciones: [] },
      ],
      ahora: AHORA,
    });
    expect(carta.modifier_groups).toEqual([
      {
        id: 'g1',
        external_data: 'g1',
        title: { translations: { es_es: 'Punto' } },
        quantity_info: { quantity: { min_permitted: 1, max_permitted: 1 } },
        modifier_options: [
          { id: 'o1', type: 'ITEM' },
          { id: 'o2', type: 'ITEM' },
        ],
      },
    ]);
    expect(carta.items[0]).toMatchObject({ modifier_group_ids: { ids: ['g1'] } });
    expect(carta.items.map((i) => i.id)).toEqual(['p1', 'o1', 'o2']);
  });

  it('una sección sin platos no se sube, y sin tipos de IVA no se inventa', () => {
    const carta = laCartaParaUber({
      titulo: 'IKATZ',
      horario: SEMANA,
      secciones: [
        { id: 'vacia', nombre: 'Postres', platos: [] },
        { id: 's1', nombre: 'Entrantes', platos: [plato({ iva: null })] },
      ],
      grupos: [],
      ahora: AHORA,
    });
    expect(carta.categories.map((c) => c.id)).toEqual(['s1']);
    expect(carta.items[0]?.tax_info).toEqual({});
  });
});

describe('lo agotado en Uber', () => {
  it('hasta una hora, sin fecha, o vuelve a venderse con un momento pasado', () => {
    const hasta = new Date('2026-12-18T05:00:00Z');
    expect(cuerpoDelAgotado(hasta, AHORA).suspension_info.suspension.suspend_until).toBe(
      hasta.getTime() / 1000,
    );
    expect(
      cuerpoDelAgotado(new Date(Number.POSITIVE_INFINITY), AHORA).suspension_info.suspension
        .suspend_until,
    ).toBe(SIN_FECHA_EN_UBER_S);
    const otraVez = cuerpoDelAgotado(null, AHORA).suspension_info.suspension;
    expect(otraVez.suspend_until).toBeLessThan(AHORA.getTime() / 1000);
    expect(otraVez).not.toHaveProperty('reason');
  });
});

describe('la carta que hay en Uber', () => {
  it('lee los platos de cada sección, con su precio; las opciones no son platos', () => {
    expect(
      laCartaQueHayEnUber({
        categories: [
          {
            id: 'c1',
            title: { translations: { es_es: 'Entrantes' } },
            entities: [{ id: 'i1', type: 'ITEM' }],
          },
        ],
        items: [
          {
            id: 'i1',
            title: { translations: { en_us: 'Croquetas caseras' } },
            price_info: { price: 1090 },
          },
          {
            id: 'opcion',
            title: { translations: { es_es: 'Sin cebolla' } },
            price_info: { price: 0 },
          },
        ],
      }),
    ).toEqual([
      {
        id: 'i1',
        nombre: 'Croquetas caseras',
        descripcion: null,
        precio: 1090,
        seccion: 'Entrantes',
      },
    ]);
    expect(laCartaQueHayEnUber(null)).toEqual([]);
  });
});

/** «Guardar» el horario (0199, parte 2): la carta de Uber, con otro horario y nada más. */
describe('la carta de Uber con otro horario', () => {
  const LOCAL = '11111111-1111-4111-8111-111111111111';
  const CLAVE = `fotos-de-producto/${LOCAL}/platos/p1/foto-1.webp`;
  const firmada = (clave: string, firma: string) =>
    `https://base.ejemplo/storage/v1/object/sign/${clave}?token=${firma}`;
  const laSuya = {
    menus: [
      {
        id: MENU_DE_ESTOOK,
        title: { translations: { es_es: 'IKATZ' } },
        subtitle: null,
        service_availablity: [{ day_of_week: 'sunday', time_periods: [] }],
        category_ids: ['s1'],
      },
      { id: 'de-fuera', service_availability: [{ day_of_week: 'friday', time_periods: [] }] },
    ],
    categories: [{ id: 's1', entities: [{ id: 'p1', type: 'ITEM' }] }],
    items: [
      { id: 'p1', price_info: { price: 1090, overrides: [] }, image_url: firmada(CLAVE, 'vieja') },
      { id: 'p2', price_info: { price: 500 }, image_url: 'https://fotos-de-uber.ejemplo/p2.jpg' },
      { id: 'p3', price_info: { price: 0 }, suspension_info: { suspension: { suspend_until: 9 } } },
    ],
    modifier_groups: [],
    display_options: { disable_item_instructions: true },
  };
  const cambiar = (carta: unknown, agotados = new Map<string, Date>()) =>
    laCartaConOtroHorario({
      carta,
      horario: SEMANA,
      localId: LOCAL,
      fotos: new Map([[CLAVE, firmada(CLAVE, 'nueva')]]),
      agotados,
      ahora: AHORA,
    });

  it('cambia el horario del menú de Estook y vuelve a firmar nuestras fotos; lo demás, igual', () => {
    expect(lasFotosDeLaCarta(laSuya, LOCAL)).toEqual([CLAVE]);
    expect(cambiar(laSuya)).toEqual({
      ...laSuya,
      menus: [
        {
          id: MENU_DE_ESTOOK,
          title: { translations: { es_es: 'IKATZ' } },
          service_availability: [
            { day_of_week: 'monday', time_periods: [{ start_time: '13:00', end_time: '16:00' }] },
          ],
          category_ids: ['s1'],
        },
        laSuya.menus[1],
      ],
      items: [{ ...laSuya.items[0], image_url: firmada(CLAVE, 'nueva') }, ...laSuya.items.slice(1)],
    });
  });

  it('la foto de otro local no se firma', () => {
    const ajena = { items: [{ id: 'x', image_url: firmada(CLAVE.replace(LOCAL, 'otro'), 'a') }] };
    expect(lasFotosDeLaCarta(ajena, LOCAL)).toEqual([]);
  });

  it('lo agotado sigue agotado aunque Uber no lo cuente al leer la carta', () => {
    const hecha = cambiar(laSuya, new Map([['p1', new Date(Number.POSITIVE_INFINITY)]])) as {
      items: Record<string, unknown>[];
    };
    expect(hecha.items[0]?.['suspension_info']).toEqual({
      suspension: { suspend_until: SIN_FECHA_EN_UBER_S, reason: 'Agotado' },
    });
    expect(hecha.items[2]).toEqual(laSuya.items[2]);
  });

  it('sin el menú de Estook, o con una carta vacía, no devuelve nada que subir', () => {
    expect(cambiar({ ...laSuya, menus: [laSuya.menus[1]] })).toBeNull();
    expect(cambiar({ ...laSuya, items: [] })).toBeNull();
    expect(cambiar(null)).toBeNull();
  });
});
