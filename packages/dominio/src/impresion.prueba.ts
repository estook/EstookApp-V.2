import { describe, expect, it } from 'vitest';
import {
  abrirElCajonEnPapel,
  elCambioEnPapel,
  elSitioSinMesa,
  esPapelCompuesto,
  importeEnElPapel,
  laComandaEnPapel,
  laCuentaEnPapel,
  laPruebaEnPapel,
  type LaComandaQueSeImprime,
  type LoQueCambio,
  type PapelCompuesto,
  type PiezaDelPapel,
} from './impresion.ts';
import { elNombreDelPase, PASE_DEL_POSTRE } from './sala.ts';

const MESA_4: LaComandaQueSeImprime = {
  sitio: 'cocina',
  que: 'nueva',
  copia: false,
  mesa: 'Mesa 4',
  personas: 4,
  camarero: 'Lucía',
  hora: '13:42',
  alergiasDeLaMesa: ['gluten'],
  notaDeLaMesa: null,
  pases: [
    {
      numero: 1,
      espera: false,
      lineas: [
        {
          cantidad: 2,
          nombre: 'Croquetas',
          opciones: [],
          nota: null,
          pesoGramos: null,
          alergenos: ['gluten', 'lacteos'],
        },
        {
          cantidad: 1,
          nombre: 'Burrata',
          opciones: [],
          nota: null,
          pesoGramos: null,
          alergenos: ['lacteos'],
        },
      ],
    },
    {
      numero: 2,
      espera: true,
      lineas: [
        {
          cantidad: 2,
          nombre: 'Entrecot',
          opciones: ['Patatas'],
          nota: 'uno poco hecho',
          pesoGramos: null,
          alergenos: [],
        },
      ],
    },
  ],
  motivo: null,
  quien: null,
  aparato: 'Comandero · Móvil de Lucía',
};

function textos(piezas: readonly PiezaDelPapel[]): string[] {
  return piezas.flatMap((p) =>
    p.tipo === 'texto'
      ? [p.texto]
      : p.tipo === 'dos_columnas'
        ? [`${p.izquierda}|${p.derecha}`]
        : [],
  );
}

describe('la comanda en papel (T5 · 1, 0119)', () => {
  it('lleva la mesa enorme, el pase que sale ya y el que espera', () => {
    const papel = laComandaEnPapel(MESA_4);
    const mesa = papel.piezas.find((p) => p.tipo === 'texto' && p.texto === 'MESA 4');
    expect(mesa).toMatchObject({ tamano: 'grande', negrita: true });
    expect(textos(papel.piezas)).toEqual(
      expect.arrayContaining([
        'COCINA · 13:42',
        '4 comensales · Lucía',
        'P1 · YA',
        'P2 · EN ESPERA',
      ]),
    );
    expect(papel.piezas.at(-1)).toEqual({ tipo: 'cortar' });
  });

  it('lo de llevar programado sale con su hora, enorme y en negro (0121)', () => {
    const papel = laComandaEnPapel({ ...MESA_4, mesa: 'Para llevar · Laura', paraLas: '21:30' });
    const hora = papel.piezas.find((p) => p.tipo === 'texto' && p.texto === ' PARA LAS 21:30 ');
    expect(hora).toMatchObject({ tamano: 'doble', negrita: true, negativo: true });
    expect(
      laComandaEnPapel(MESA_4).piezas.some(
        (p) => p.tipo === 'texto' && p.texto.includes('PARA LAS'),
      ),
    ).toBe(false);
  });

  it('marca en negro la alergia de la mesa, y en el plato solo lo que la lleva', () => {
    const papel = laComandaEnPapel(MESA_4);
    const negativos = papel.piezas.filter((p) => p.tipo === 'texto' && p.negativo === true);
    expect(textos(negativos)).toEqual([' ALERGIA EN LA MESA: GLUTEN ', ' LLEVA GLUTEN ']);
  });

  it('pone las opciones y la nota de cada plato', () => {
    expect(textos(laComandaEnPapel(MESA_4).piezas)).toEqual(
      expect.arrayContaining(['   + Patatas', '   » uno poco hecho']),
    );
  });

  it('al marchar dice cuál sale, sin «YA» ni «EN ESPERA»', () => {
    const papel = laComandaEnPapel({ ...MESA_4, que: 'marcha', pases: MESA_4.pases.slice(1) });
    const lo = textos(papel.piezas);
    expect(lo).toContain('¡MARCHA P2!');
    expect(lo).toContain('P2');
    expect(lo.join(' ')).not.toContain('EN ESPERA');
  });

  it('lo anulado y lo que vuelve salen arriba, en negro, con su motivo', () => {
    const anulado = laComandaEnPapel({
      ...MESA_4,
      que: 'anulado',
      motivo: 'se equivocó de mesa',
      quien: 'Lo quita Lucía · lo aprueba Richi',
    });
    expect(anulado.piezas).toContainEqual(
      expect.objectContaining({ texto: 'ANULADO', negativo: true }),
    );
    expect(textos(anulado.piezas)).toEqual(
      expect.arrayContaining(['Motivo: se equivocó de mesa', 'Lo quita Lucía · lo aprueba Richi']),
    );
    expect(textos(laComandaEnPapel({ ...MESA_4, que: 'vuelve' }).piezas)).toContain('VUELVE');
  });

  it('la barra no lleva pases, y la copia dice que es copia', () => {
    const barra = laComandaEnPapel({
      ...MESA_4,
      sitio: 'barra',
      copia: true,
      pases: [
        {
          numero: null,
          espera: false,
          lineas: [
            {
              cantidad: 2,
              nombre: 'Caña',
              opciones: [],
              nota: null,
              pesoGramos: null,
              alergenos: [],
            },
          ],
        },
      ],
    });
    const lo = textos(barra.piezas);
    expect(lo[0]).toBe('BARRA · 13:42 · COPIA');
    expect(lo).toContain(' COPIA ');
    expect(lo.join(' ')).not.toContain('1.º');
  });

  it('un pase sin platos no sale', () => {
    const papel = laComandaEnPapel({ ...MESA_4, pases: [{ numero: 3, espera: true, lineas: [] }] });
    expect(textos(papel.piezas).join(' ')).not.toContain('P3');
  });

  it('P1, P2… y el postre se llama postre, como en la sala (0163)', () => {
    expect(elNombreDelPase(2)).toBe('P2');
    expect(elNombreDelPase(PASE_DEL_POSTRE)).toBe('Postre');
  });
});

describe('la precuenta de una mesa con algo pagado (0167)', () => {
  const papel = laCuentaEnPapel({
    local: 'IKATZ',
    mesa: 'Mesa 4',
    personas: 4,
    camarero: 'Lucía',
    cuando: '06/12/2026 22:10',
    lineas: [
      { cantidad: 3, nombre: 'Caña', importeCentimos: 660 },
      { cantidad: 1, nombre: 'Entrecot', importeCentimos: 2200 },
    ],
    totalCentimos: 2860,
    yaPagadoCentimos: 1000,
    copia: false,
  });

  it('dice el total, lo ya pagado y lo pendiente', () => {
    expect(textos(papel.piezas)).toEqual(
      expect.arrayContaining(['Total|28,60', 'Ya pagado|-10,00', 'PENDIENTE|18,60 EUR']),
    );
  });

  it('sin nada pagado, el total de siempre', () => {
    const sin = laCuentaEnPapel({
      local: 'IKATZ',
      mesa: 'Mesa 4',
      personas: 4,
      camarero: 'Lucía',
      cuando: '06/12/2026 22:10',
      lineas: [{ cantidad: 1, nombre: 'Entrecot', importeCentimos: 2200 }],
      totalCentimos: 2200,
      yaPagadoCentimos: 0,
      copia: false,
    });
    expect(textos(sin.piezas)).toContain('TOTAL|22,00 EUR');
    expect(textos(sin.piezas).join(' ')).not.toMatch(/PENDIENTE|Ya pagado/);
  });
});

describe('la cuenta en papel (la precuenta, Anexo 3.5)', () => {
  const papel = laCuentaEnPapel({
    local: 'IKATZ',
    mesa: 'Mesa 4',
    personas: 4,
    camarero: 'Lucía',
    cuando: '27/10/2026 15:10',
    lineas: [
      { cantidad: 2, nombre: 'Caña', importeCentimos: 440 },
      { cantidad: 2, nombre: 'Entrecot', importeCentimos: 4400 },
    ],
    totalCentimos: 4840,
    copia: false,
  });

  it('lleva cada línea con su importe y el total', () => {
    expect(textos(papel.piezas)).toEqual(
      expect.arrayContaining(['2 Caña|4,40', '2 Entrecot|44,00', 'TOTAL|48,40 EUR']),
    );
  });

  it('dice que no es una factura, y no lleva número ni QR', () => {
    const lo = textos(papel.piezas);
    expect(lo).toContain('PRECUENTA');
    expect(lo).toContain('Documento no válido como factura');
    expect(lo.join(' ')).not.toMatch(/VERI\*FACTU|FACTURA SIMPLIFICADA|Serie/i);
  });

  it('los importes, con coma y puntos de miles', () => {
    expect(importeEnElPapel(7890)).toBe('78,90');
    expect(importeEnElPapel(123456)).toBe('1.234,56');
    expect(importeEnElPapel(5)).toBe('0,05');
    expect(importeEnElPapel(-250)).toBe('-2,50');
  });
});

describe('la prueba y el cajón', () => {
  it('la prueba dice qué impresora es y qué va a imprimir', () => {
    const lo = textos(
      laPruebaEnPapel({
        local: 'IKATZ',
        impresora: 'Cocina',
        cuando: '27/10/2026 12:00',
        imprime: ['Cocina'],
      }).piezas,
    );
    expect(lo).toEqual(
      expect.arrayContaining(['Cocina', 'Imprime: Cocina', 'Si lees esto, sale bien.']),
    );
  });

  it('el cajón es solo la orden, sin papel', () => {
    expect(abrirElCajonEnPapel().piezas).toEqual([{ tipo: 'cajon' }]);
  });

  it('reconoce un papel guardado, y no otra cosa', () => {
    expect(esPapelCompuesto(abrirElCajonEnPapel())).toBe(true);
    // La 2 es la del QR (0136); una que todavía no existe, no.
    expect(esPapelCompuesto({ version: 3, piezas: [] })).toBe(false);
    expect(esPapelCompuesto('papel')).toBe(false);
  });
});

describe('el papel de un cambio (0218)', () => {
  const papelDe = (cambio: LoQueCambio, vez = 1) =>
    elCambioEnPapel({
      sitio: 'cocina',
      hora: '14:07',
      mesa: 'Mesa 4',
      cambio,
      vez,
      quien: 'Lucía',
      aparato: 'Comandero 1',
    });
  const seLee = (p: PapelCompuesto) =>
    p.piezas.flatMap((x) => (x.tipo === 'texto' && x.texto !== '' ? [x.texto] : []));
  const seDibuja = (p: PapelCompuesto) =>
    p.piezas.flatMap((x) => (x.tipo === 'texto' && x.siSeDibuja != null ? [x.siSeDibuja] : []));
  const nota: LoQueCambio = {
    que: 'en_el_plato',
    cantidad: 1,
    nombre: 'Entrecot',
    opciones: [],
    nota: { antes: 'poco hecho', ahora: 'muy hecho' },
  };

  it('en letra se lee igual de claro, y va en la versión de siempre: la imprime cualquier caja', () => {
    const p = papelDe(nota);
    expect(p.version).toBe(1);
    expect(seLee(p)).toEqual([
      'COCINA · 14:07',
      'CAMBIO',
      'MESA 4',
      '1 Entrecot',
      'ANTES: poco hecho',
      'AHORA: muy hecho',
      'Lucía · Comandero 1',
    ]);
    expect(p.piezas[p.piezas.length - 1]).toEqual({ tipo: 'cortar' });
  });

  it('dibujado, lo de antes va tachado y lo nuevo no', () => {
    const textos = seDibuja(papelDe(nota)).flatMap((d) => (d.tipo === 'texto' ? [d] : []));
    expect(textos.find((d) => d.texto === 'poco hecho')?.tachado).toBe('entero');
    expect(textos.find((d) => d.texto === '» muy hecho')?.tachado).toBeUndefined();
  });

  it('el pase tacha solo el de antes, y el postre va por su nombre', () => {
    const p = papelDe({
      que: 'en_el_plato',
      cantidad: 1,
      nombre: 'Lubina',
      opciones: [],
      pase: { antes: 2, ahora: 1 },
    });
    expect(seLee(p).slice(4, 6)).toEqual(['ANTES: 2.º', 'AHORA: 1.º']);
    expect(seDibuja(p)).toContainEqual(expect.objectContaining({ texto: '2.º → 1.º', tachado: 3 }));
  });

  it('la mesa: los dos sitios en grande, y en la barra dice BARRA', () => {
    const p = papelDe({ que: 'mesa', antes: 'Mesa 4', ahora: 'Mesa Terraza 12' }, 2);
    expect(seLee(p).slice(1, 4)).toEqual([
      '2.º CAMBIO DE MESA',
      'ANTES: MESA 4',
      'AHORA: MESA TERRAZA 12',
    ]);
    expect(seDibuja(p)).toContainEqual({ tipo: 'cambio_de_mesa', de: '4', a: 'TERRAZA 12' });
    expect(elSitioSinMesa('Mesa Terraza 12')).toBe('Terraza 12');
    expect(elSitioSinMesa('Rápida 4 · Ana')).toBe('Rápida 4 · Ana');
  });

  it('una nota que se quita, y una que no la había', () => {
    expect(seLee(papelDe({ que: 'nota_de_la_mesa', antes: 'sin prisa', ahora: null }))).toContain(
      'AHORA: sin nota',
    );
    expect(
      seLee(papelDe({ que: 'nota_de_la_mesa', antes: null, ahora: 'sin prisa' })).join(' '),
    ).not.toContain('ANTES');
  });
});
