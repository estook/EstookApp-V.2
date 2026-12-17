import { describe, expect, it } from 'vitest';
import {
  CAFES_DE_SERIE,
  elNombreDeLaRacion,
  elProductoDelCafe,
  laCategoriaQueSeProponeParaLaBebida,
  laPaginaDeLaBebida,
  lasRacionesQueSeProponen,
  loQueCuestaMasOMenos,
  loQueLlevaElCafe,
  queEsLaBebida,
  sirveParaLasCopas,
  type ProductoQueSeMira,
} from './bebidas.ts';

const producto = (
  nombre: string,
  unidad: ProductoQueSeMira['unidad'],
  categoria = 'Bebidas con alcohol',
  contenido: ProductoQueSeMira['contenido'] = null,
): ProductoQueSeMira => ({ nombre, unidad, categoria, contenido });

/** El café de serie con esa clave: si no está, la prueba falla aquí. */
function elCafe(clave: string) {
  const cafe = CAFES_DE_SERIE.find((c) => c.clave === clave);
  if (cafe === undefined) throw new Error(`No hay un café de serie «${clave}»`);
  return cafe;
}

describe('«Monta tus bebidas» (T3 · 2 · 2)', () => {
  it('sabe qué es cada producto del almacén', () => {
    expect(queEsLaBebida(producto('Ron', 'ml'))).toBe('botella_para_copas');
    expect(queEsLaBebida(producto('Ginebra Beefeater', 'ml'))).toBe('botella_para_copas');
    expect(queEsLaBebida(producto('Licor de hierbas', 'ml'))).toBe('botella_para_copas');
    expect(queEsLaBebida(producto('Cerveza de barril', 'ml'))).toBe('bebida');
    expect(queEsLaBebida(producto('Vino tinto crianza', 'ud'))).toBe('bebida');
    expect(queEsLaBebida(producto('Vino blanco de cocinar', 'ml'))).toBe('no_es_bebida');
    expect(queEsLaBebida(producto('Café en grano', 'g', 'Café e infusiones'))).toBe('cafe');
    expect(queEsLaBebida(producto('Tomate', 'g', 'Verduras'))).toBe('no_es_bebida');
  });

  it('propone las raciones: la caña, la doble y la jarra; la copa de vino y la botella', () => {
    expect(
      lasRacionesQueSeProponen(producto('Cerveza de barril', 'ml')).map((r) => [
        r.nombre,
        r.cantidad,
        r.puesta,
      ]),
    ).toEqual([
      ['Caña', 200, true],
      ['Doble', 330, true],
      ['Jarra', 500, false],
    ]);
    // La botella de vino que dice lo que trae, por copas; la que no, entera (no se adivina).
    expect(
      lasRacionesQueSeProponen(
        producto('Rioja crianza', 'ud', 'Bebidas con alcohol', { cantidad: 750, unidad: 'ml' }),
      ).map((r) => [r.nombre, r.cantidad, r.unidad]),
    ).toEqual([
      ['Copa', 150, 'ml'],
      ['Botella', 1, 'ud'],
    ]);
    expect(
      lasRacionesQueSeProponen(producto('Vino tinto joven', 'ud')).map((r) => r.nombre),
    ).toEqual(['Botella']);
    expect(
      lasRacionesQueSeProponen(producto('Refresco de cola', 'ud', 'Bebidas sin alcohol')).map(
        (r) => r.nombre,
      ),
    ).toEqual(['Entera']);
    expect(lasRacionesQueSeProponen(producto('Vermut', 'ml'))[0]?.cantidad).toBe(100);
    // La copa de vino de la casa, si el local la cambió.
    expect(
      lasRacionesQueSeProponen(
        producto('Verdejo', 'ud', 'Bebidas con alcohol', { cantidad: 750, unidad: 'ml' }),
        120,
      )[0]?.cantidad,
    ).toBe(120);
  });

  it('nombra cada botón y elige su página', () => {
    const [cana] = lasRacionesQueSeProponen(producto('Cerveza de barril', 'ml'));
    if (cana === undefined) throw new Error('sin caña');
    expect(elNombreDeLaRacion('Cerveza de barril', cana, 3)).toBe('Caña');
    expect(
      elNombreDeLaRacion(
        'Rioja crianza',
        { nombre: 'Copa', cantidad: 150, unidad: 'ml', puesta: true },
        2,
      ),
    ).toBe('Rioja crianza · copa');
    expect(
      elNombreDeLaRacion(
        'Coca-Cola',
        { nombre: 'Entera', cantidad: 1, unidad: 'ud', puesta: true },
        1,
      ),
    ).toBe('Coca-Cola');
    expect(laPaginaDeLaBebida(producto('Agua mineral 50 cl', 'ud', 'Bebidas sin alcohol'))).toBe(
      'Pan y agua',
    );
    expect(laPaginaDeLaBebida(producto('Cerveza en botellín', 'ud'))).toBe('Cervezas');
    expect(laPaginaDeLaBebida(producto('Vino rosado', 'ud'))).toBe('Vinos');
    expect(laPaginaDeLaBebida(producto('Tónica', 'ud', 'Bebidas sin alcohol'))).toBe('Refrescos');
  });

  // **La Mahou Roja iba a «Bebidas»** (Richi, 16-dic; 0190, apartado 2): se adivinaba por el
  // nombre. Manda la categoría del almacén; sin ella, la marca; y solo después, el nombre.
  it('la Mahou Roja va a Cervezas: manda la categoría del almacén, y después la marca', () => {
    // Con su categoría de la 1 · 3, aunque el nombre no diga nada.
    expect(laPaginaDeLaBebida(producto('Mahou Roja', 'ud', 'Cervezas'))).toBe('Cervezas');
    expect(laPaginaDeLaBebida(producto('La Virgen Jamonera', 'ud', 'Cervezas'))).toBe('Cervezas');
    expect(laPaginaDeLaBebida(producto('Viña Ardanza', 'ud', 'Vinos y cava'))).toBe('Vinos');
    expect(laPaginaDeLaBebida(producto('Kas', 'ud', 'Refrescos'))).toBe('Refrescos');
    expect(laPaginaDeLaBebida(producto('Zumo de piña', 'ud', 'Zumos'))).toBe('Refrescos');
    expect(laPaginaDeLaBebida(producto('Lanjarón 50 cl', 'ud', 'Aguas'))).toBe('Pan y agua');
    // Con las categorías de antes de la 1 · 3, la marca.
    expect(laPaginaDeLaBebida(producto('Mahou Roja', 'ud'))).toBe('Cervezas');
    expect(laPaginaDeLaBebida(producto('Estrella Galicia', 'ud'))).toBe('Cervezas');
    expect(laPaginaDeLaBebida(producto('Alhambra Reserva 1925', 'ud'))).toBe('Cervezas');
    expect(laPaginaDeLaBebida(producto('Heineken', 'ud'))).toBe('Cervezas');
    expect(laPaginaDeLaBebida(producto('Coca-Cola Zero', 'ud', 'Bebidas sin alcohol'))).toBe(
      'Refrescos',
    );
    expect(laPaginaDeLaBebida(producto('Fanta naranja', 'ud', 'Bebidas sin alcohol'))).toBe(
      'Refrescos',
    );
    expect(laPaginaDeLaBebida(producto('Font Vella', 'ud', 'Bebidas sin alcohol'))).toBe(
      'Pan y agua',
    );
    // La categoría manda sobre el nombre: un vino que se llama «Cerveza» no existe, pero
    // un «Tinto de verano» en Refrescos va a Refrescos.
    expect(laPaginaDeLaBebida(producto('Tinto de verano', 'ud', 'Refrescos'))).toBe('Refrescos');
  });

  it('el barril de Mahou se vende en caña, doble y jarra; y las copas salen de su categoría', () => {
    expect(
      lasRacionesQueSeProponen(producto('Mahou barril 30 l', 'ml', 'Cervezas')).map(
        (r) => r.nombre,
      ),
    ).toEqual(['Caña', 'Doble', 'Jarra']);
    expect(lasRacionesQueSeProponen(producto('Mahou Clásica', 'ml')).map((r) => r.nombre)).toEqual([
      'Caña',
      'Doble',
      'Jarra',
    ]);
    expect(
      lasRacionesQueSeProponen(producto('Viña Ardanza', 'ml', 'Vinos y cava'))[0]?.nombre,
    ).toBe('Copa');
    // Una botella de Licores y destilados es para copas, aunque su nombre no lo diga.
    expect(queEsLaBebida(producto('Tanqueray', 'ml', 'Licores y destilados'))).toBe(
      'botella_para_copas',
    );
    expect(queEsLaBebida(producto('Mahou Roja', 'ud', 'Cervezas'))).toBe('bebida');
    // Un refresco de su categoría sirve para el «¿Con qué?», aunque sea por su marca.
    expect(sirveParaLasCopas(producto('Schweppes', 'ud', 'Refrescos'))).toBe(true);
    expect(sirveParaLasCopas(producto('Lanjarón', 'ud', 'Aguas'))).toBe(false);
  });

  it('al dar de alta una bebida a mano, propone su categoría por su marca', () => {
    expect(laCategoriaQueSeProponeParaLaBebida('Mahou Roja')).toBe('Cervezas');
    expect(laCategoriaQueSeProponeParaLaBebida('Tanqueray')).toBe('Licores y destilados');
    expect(laCategoriaQueSeProponeParaLaBebida('Schweppes tónica')).toBe('Refrescos');
    expect(laCategoriaQueSeProponeParaLaBebida('Viña Ardanza')).toBe('Vinos y cava');
    expect(laCategoriaQueSeProponeParaLaBebida('Lanjarón')).toBe('Aguas');
    // Lo que el nombre no dice no se adivina: se elige.
    expect(laCategoriaQueSeProponeParaLaBebida('La Virgen Jamonera')).toBeNull();
  });

  it('el «¿Con qué?» de las copas: los refrescos por unidades, sin el agua', () => {
    expect(sirveParaLasCopas(producto('Refresco de cola', 'ud', 'Bebidas sin alcohol'))).toBe(true);
    expect(sirveParaLasCopas(producto('Tónica', 'ud', 'Bebidas sin alcohol'))).toBe(true);
    expect(sirveParaLasCopas(producto('Agua con gas', 'ud', 'Bebidas sin alcohol'))).toBe(false);
    expect(sirveParaLasCopas(producto('Zumo de naranja', 'ml', 'Bebidas sin alcohol'))).toBe(false);
  });

  it('los cafés de serie buscan su café y su leche en el almacén', () => {
    const almacen = [
      { nombre: 'Café descafeinado' },
      { nombre: 'Café en grano natural' },
      { nombre: 'Leche entera' },
      { nombre: 'Leche condensada' },
    ];
    expect(elProductoDelCafe('cafe', almacen)?.nombre).toBe('Café en grano natural');
    expect(elProductoDelCafe('descafeinado', almacen)?.nombre).toBe('Café descafeinado');
    expect(elProductoDelCafe('leche', almacen)?.nombre).toBe('Leche entera');
    expect(elProductoDelCafe('te', almacen)).toBeNull();
    expect(elProductoDelCafe('leche_condensada', almacen)?.nombre).toBe('Leche condensada');
    expect(elProductoDelCafe('leche', [{ nombre: 'Leche condensada' }])).toBeNull();
  });

  it('la dosis de la casa cambia el café de cada taza, y no la leche (0190, parte 3)', () => {
    const conLeche = elCafe('con_leche');
    const lleva = loQueLlevaElCafe(conLeche, 9);
    expect(lleva.find((l) => l.que === 'cafe')?.cantidad).toBe(9);
    expect(lleva.find((l) => l.que === 'leche')?.cantidad).toBe(120);
    // De fábrica, 7 g por café (0185, 9.4).
    expect(conLeche.lleva.find((l) => l.que === 'cafe')?.cantidad).toBe(7);
  });

  it('lo que aún no está en el almacén cuesta más o menos lo de siempre', () => {
    // 7 g a 18 € el kilo y 120 ml a 1 € el litro: 12,6 + 12 céntimos.
    const conLeche = elCafe('con_leche');
    const total = conLeche.lleva.reduce((suma, l) => suma + loQueCuestaMasOMenos(l), 0);
    expect(total).toBeCloseTo(24.6);
    // El carajillo lleva su brandy y el bombón su leche condensada.
    const carajillo = elCafe('carajillo');
    expect(carajillo.lleva.map((l) => l.que)).toEqual(['cafe', 'brandy']);
    const bombon = elCafe('bombon');
    expect(bombon.lleva.map((l) => l.que)).toEqual(['cafe', 'leche_condensada']);
  });
});

describe('las bebidas en sus categorías nuevas (0185, 1 · 3)', () => {
  // Con la 0165, lo de «Bebidas con alcohol» y «Bebidas sin alcohol» pasa a siete categorías. Si
  // «Monta tus bebidas» solo mirase las dos de antes, dejaría de ver la cerveza y el ron.
  it('ve la cerveza, el vino, el ron y el refresco en sus categorías nuevas', () => {
    expect(queEsLaBebida(producto('Cerveza de barril', 'ml', 'Cervezas'))).toBe('bebida');
    expect(queEsLaBebida(producto('Rioja crianza', 'ud', 'Vinos y cava'))).toBe('bebida');
    expect(queEsLaBebida(producto('Ron', 'ml', 'Licores y destilados'))).toBe('botella_para_copas');
    expect(sirveParaLasCopas(producto('Tónica', 'ud', 'Refrescos'))).toBe(true);
    expect(sirveParaLasCopas(producto('Agua con gas', 'ud', 'Aguas'))).toBe(false);
  });

  it('la que el local creó en Bebida cuenta, aunque su nombre no lo diga', () => {
    const delGrupo = { ...producto('Sirope de fresa', 'ml', 'Siropes'), grupo: 'bebida' };
    expect(queEsLaBebida(delGrupo)).toBe('bebida');
    expect(queEsLaBebida(producto('Sirope de fresa', 'ml', 'Siropes'))).toBe('no_es_bebida');
    // Y una en Comida no, aunque se llame como una bebida.
    expect(queEsLaBebida({ ...producto('Vino de guisar', 'ml', 'Vinos'), grupo: 'comida' })).toBe(
      'no_es_bebida',
    );
  });
});
