import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  COLOR_DE_ESTOOK,
  MONTSERRAT_WOFF2_BASE64,
  cartelDeEnvases,
  colorSeguro,
  documentoDeLaFactura,
  documentoDeLaFicha,
  documentoDelHorario,
  documentoDelMenu,
  documentoDelPedido,
  documentoDelInforme,
  documentoDelRegistro,
  documentoParaSanidad,
  escapar,
  hojaDeUnLote,
  pieDelDocumento,
} from './index.ts';

const MARCA = { nombreDelLocal: 'Bar Centro', color: '#1E6B52', logo: null };

describe('la base de los documentos', () => {
  it('lo que viene de fuera no puede meter nada en la página', () => {
    expect(escapar('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(escapar(`Pepe's "Bar" & Co`)).toBe('Pepe&#39;s &quot;Bar&quot; &amp; Co');
    expect(escapar(null)).toBe('');
  });

  it('solo un color de verdad llega a la hoja de estilo', () => {
    expect(colorSeguro('#1E6B52')).toBe('#1E6B52');
    // Un «color» que cerrara la regla y abriera otra se queda en el de Estook.
    expect(colorSeguro('red; } body { display: none')).toBe(COLOR_DE_ESTOOK);
    expect(colorSeguro(null)).toBe(COLOR_DE_ESTOOK);
  });

  it('la letra es la misma que sirve la app', () => {
    // Si un día cambia la de la app, esto se pone en rojo hasta pasar
    // `pnpm documentos:letra`: un documento no puede ir con otra letra.
    const deLaApp = readFileSync(
      fileURLToPath(new URL('../../ui/fuentes/montserrat-latin.woff2', import.meta.url)),
    ).toString('base64');
    expect(MONTSERRAT_WOFF2_BASE64).toBe(deLaApp);
  });

  it('el pie dice la página, y lo escrito va a salvo', () => {
    const pie = pieDelDocumento('Registro de <jornada>');
    expect(pie).toContain('class="pageNumber"');
    expect(pie).toContain('Registro de &lt;jornada&gt;');
  });
});

describe('el informe en PDF', () => {
  const pagina = documentoDelInforme({
    marca: { ...MARCA, logo: 'javascript:alert(1)' },
    titulo: 'Tu semana',
    periodo: 'del 21 al 27 de septiembre',
    comparado: 'frente a la semana anterior',
    hechoEl: 'Hecho el 30 de septiembre, 19:40',
    cifras: [{ nombre: 'Ventas', valor: '4.230,00 €', cambio: '+12 %', bueno: true }],
    frases: ['Lo mejor: las ventas, un 12 % más que la semana anterior.'],
    semaforo: [
      {
        nombre: 'Food cost',
        valor: '34 %',
        objetivo: 'objetivo 30 %',
        semaforo: 'rojo',
        porque: 'La merluza ha subido un 18 %.',
      },
    ],
  });

  it('lleva el nombre del local, el periodo, las cifras y el semáforo', () => {
    expect(pagina).toContain('Bar Centro · del 21 al 27 de septiembre');
    expect(pagina).toContain('4.230,00 €');
    expect(pagina).toContain('+12 %');
    expect(pagina).toContain('Fuera');
    expect(pagina).toContain('La merluza ha subido un 18 %.');
  });

  it('un logo que no es una imagen de verdad no entra: va la inicial', () => {
    expect(pagina).not.toContain('javascript:');
    expect(pagina).toContain('class="inicial"');
  });
});

describe('el registro de jornada', () => {
  const pagina = documentoDelRegistro({
    marca: MARCA,
    periodo: 'septiembre de 2026',
    hechoEl: 'Hecho el 1 de octubre, 10:00',
    filas: [
      {
        persona: 'Omar S.',
        fecha: 'vie 25 sep',
        entrada: '20:00',
        salida: '00:30',
        pausas: '—',
        trabajado: '4 h 30 min',
        desde: 'Aparato del local',
        aMano: null,
        correccion: {
          veces: 1,
          original: '20:00 – sin salida',
          motivo: 'Se fue sin fichar la salida',
          quienYCuando: 'Carla Soto, el 26 de septiembre',
        },
      },
      {
        persona: 'Sara P.',
        fecha: 'sáb 26 sep',
        entrada: '12:00',
        salida: '16:00',
        pausas: '—',
        trabajado: '4 h',
        desde: 'Apuntado a mano',
        aMano: { quien: 'Rosa <Gil>', motivo: 'Se dejó el móvil en casa' },
        correccion: null,
      },
    ],
    totales: [{ persona: 'Omar S.', dias: 1, trabajado: '4 h 30 min' }],
    huella: 'a'.repeat(64),
    pausaCuenta: false,
  });

  it('cada corrección se ve con cómo era antes, por qué y quién', () => {
    expect(pagina).toContain('Corregido');
    expect(pagina).toContain('Antes: 20:00 – sin salida');
    expect(pagina).toContain('Carla Soto, el 26 de septiembre');
  });

  it('lo que apuntó otro por ella dice quién y por qué, sin colar código (0219)', () => {
    expect(pagina).toContain('Apuntado a mano');
    expect(pagina).toContain('Lo apuntó Rosa &lt;Gil&gt; · Se dejó el móvil en casa');
  });

  it('lleva la huella de la hoja de cálculo, y va apaisado', () => {
    expect(pagina).toContain('a'.repeat(64));
    expect(pagina).toContain('A4 landscape');
    expect(pagina).toContain('no cuentan');
  });
});

describe('el horario de la pared (repaso del 10-oct)', () => {
  const dia = (horas: string, descanso: string | null = null) => ({
    tramos: [{ horas, descanso }],
    ausencia: null,
  });
  const libre = { tramos: [], ausencia: 'Libre' };
  const datos = {
    marca: MARCA,
    semana: 'del 5 al 11 de octubre',
    hechoEl: 'Hecho el 10 de octubre',
    dias: ['Lun 5', 'Mar 6', 'Mié 7', 'Jue 8', 'Vie 9', 'Sáb 10', 'Dom 11'],
    grupos: [
      {
        nombre: 'Cocina',
        filas: [
          {
            persona: 'Antonio P.',
            puesto: 'Jefe de cocina',
            horas: '19 h',
            dias: [dia('12:00–18:30', 'Descanso 30 min'), libre, libre, libre, libre, libre, libre],
          },
        ],
      },
      {
        nombre: 'El resto del equipo',
        filas: [
          {
            persona: 'Alejandro S.',
            puesto: 'Gerente',
            horas: '5 h',
            dias: [libre, libre, libre, dia('12:30–17:30'), libre, libre, libre],
          },
        ],
      },
    ],
    publicado: 'Publicado el 10 de octubre por Ricardo',
  };

  it('es una sola tabla para todos los grupos, con las columnas fijas: los días caen unos debajo de otros', () => {
    const html = documentoDelHorario(datos);
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).toContain('<colgroup>');
    expect(html).toContain('<tr class="grupo"><th colspan="9" class="color">Cocina</th></tr>');
    expect(html).toContain(
      '<tr class="grupo"><th colspan="9" class="color">El resto del equipo</th></tr>',
    );
  });

  it('el descanso va en pequeño debajo de las horas, no en la misma línea', () => {
    const html = documentoDelHorario(datos);
    expect(html).toContain('<span class="entero">12:00–18:30</span><small>Descanso 30 min</small>');
    expect(html).not.toContain('(30 min de descanso)');
  });

  it('lo de la medianoche solo se dice si algún tramo la cruza', () => {
    expect(documentoDelHorario(datos)).not.toContain('termina al día siguiente');
    expect(documentoDelHorario({ ...datos, cruzaLaMedianoche: true })).toContain(
      'Un tramo que acaba antes de empezar termina al día siguiente.',
    );
  });
});

describe('la ficha técnica en PDF (0087)', () => {
  const pagina = documentoDeLaFicha({
    marca: MARCA,
    hechoEl: 'Hecho el 16 de octubre de 2026, 10:00',
    nombre: 'Hamburguesa <de la casa>',
    queEs: 'Plato · Principales',
    foto: null,
    minutos: 12,
    racion: null,
    alergenos: ['Cereales con gluten', 'Huevos'],
    picante: 2,
    ingredientes: [
      { nombre: 'Carne picada', cantidad: '180 g', nota: 'en bola', esElaboracion: false },
      { nombre: 'Salsa de la casa', cantidad: '30 ml', nota: null, esElaboracion: true },
    ],
    pasos: ['Marcar la carne', 'Montar en el pan'],
    notas: null,
  });

  it('lleva los gramos, los pasos y los alérgenos', () => {
    expect(pagina).toContain('180 g');
    expect(pagina).toContain('Marcar la carne');
    expect(pagina).toContain('Cereales con gluten');
    expect(pagina).toContain('Pica · 2 de 3');
    expect(pagina).toContain('Hamburguesa &lt;de la casa&gt;');
  });

  it('y ni un euro', () => {
    expect(pagina).not.toMatch(/€|EUR/);
  });
});

describe('la factura rectificativa en A4 (0140)', () => {
  const desglose = {
    lineas: [{ regimen: 'iva' as const, tipo: 0.1, base: -6364, cuota: -636, total: -7000 }],
    base: -6364,
    cuota: -636,
    total: -7000,
  };
  it('«Lo consumido en la mesa», en su recuadro y después del total (0220)', () => {
    const como = {
      tipo: 'F2' as const,
      numero: 'T-IKA-2026-000009',
      empresa: { nombre: 'Ikatz, S.L.', nif: 'B12345678', domicilio: 'Calle Mayor 12, Bilbao' },
      destinatario: null,
      fecha: '25/12/2026',
      fechaOperacion: null,
      vence: null,
      sustituye: [],
      lineas: [
        {
          nombre: 'Servicio de restauración · Mesa 9 · parte 1 de 2',
          cantidad: 1,
          importe: 3000,
          regimen: 'iva' as const,
          tipo: 0.1,
        },
      ],
      desglose,
      qrEnBase64: 'iVBOR',
      pruebas: false,
    };
    const sin = documentoDeLaFactura(como, MARCA, '25/12/2026');
    const con = documentoDeLaFactura(
      {
        ...como,
        consumido: {
          donde: 'mesa',
          platos: [
            { cantidad: 2, nombre: 'Pan <casero>', importeCentimos: 6000 },
            { cantidad: 2, nombre: 'Ensalada', importeCentimos: 0, deMenu: true },
          ],
        },
      },
      MARCA,
      '25/12/2026',
    );
    expect(sin).not.toContain('Lo consumido');
    const bloque = /<div class="consumido">.*?<\/table><\/div>/s.exec(con)?.[0] ?? '';
    // Quitado el recuadro, el PDF es el de siempre: ni el total ni el impuesto cambian.
    expect(con.replace(bloque, '')).toBe(sin);
    expect(con.indexOf(bloque)).toBeGreaterThan(con.indexOf('class="total"'));
    expect(bloque).toContain('Lo consumido en la mesa');
    expect(bloque).toContain('Es lo de toda la mesa, solo como información');
    expect(bloque).toContain('Pan &lt;casero&gt;');
    expect(bloque).toContain('60,00 €');
  });

  const laRectificativa = documentoDeLaFactura(
    {
      tipo: 'R1',
      numero: 'R-IKA-2026-000004',
      empresa: { nombre: 'Ikatz, S.L.', nif: 'B12345678', domicilio: 'Calle Mayor 12, Bilbao' },
      destinatario: {
        clase: 'empresa',
        nombre: 'Construcciones Ejemplo',
        identificador: 'B87654321',
        id_tipo: null,
        codigo_pais: null,
        domicilio: 'Pol. Ugaldeguren 4, Zamudio',
      },
      fecha: '14/11/2026',
      fechaOperacion: null,
      vence: null,
      sustituye: [],
      rectifica: 'F-IKA-2026-000007, del 14/11/2026',
      motivo: 'Se cobró de más',
      lineas: [{ nombre: 'Menú de grupo', cantidad: 2, importe: -7000, regimen: 'iva', tipo: 0.1 }],
      desglose,
      qrEnBase64: 'iVBOR',
      pruebas: true,
    },
    MARCA,
    '14/11/2026',
  );

  it('dice que es rectificativa, qué rectifica y por qué', () => {
    expect(laRectificativa).toContain('Factura rectificativa');
    expect(laRectificativa).toContain('Rectifica: F-IKA-2026-000007, del 14/11/2026');
    expect(laRectificativa).toContain('Motivo: Se cobró de más');
  });

  it('lo devuelto, en negativo, y el total también', () => {
    expect(laRectificativa).toContain('−70,00 €');
    expect(laRectificativa).toContain('−63,64 €');
  });

  it('una factura final dice qué señal descuenta', () => {
    const final = documentoDeLaFactura(
      {
        tipo: 'F1',
        numero: 'F-IKA-2026-000007',
        empresa: { nombre: 'Ikatz, S.L.', nif: 'B12345678', domicilio: 'Calle Mayor 12, Bilbao' },
        destinatario: null,
        fecha: '14/11/2026',
        fechaOperacion: null,
        vence: null,
        sustituye: [],
        descuenta: ['F-IKA-2026-000005'],
        lineas: [{ nombre: 'Comida', cantidad: 1, importe: 7000, regimen: 'iva', tipo: 0.1 }],
        desglose: {
          lineas: [{ regimen: 'iva', tipo: 0.1, base: 6364, cuota: 636, total: 7000 }],
          base: 6364,
          cuota: 636,
          total: 7000,
        },
        qrEnBase64: null,
        pruebas: false,
      },
      MARCA,
      '14/11/2026',
    );
    expect(final).toContain('Descuenta la señal F-IKA-2026-000005');
  });
});

describe('el pedido a un proveedor (0199, 25)', () => {
  const datos = {
    marca: MARCA,
    hechoEl: 'Hecho el 22 de diciembre de 2026, 10:00',
    numero: 14,
    proveedor: 'Frutas Antonio',
    llega: null,
    entregarEn: ['Calle <Mayor> 12', '28013 Madrid'],
    notas: null,
    lineas: [{ producto: 'Tomate', cantidad: '3 × Caja de 5 kg', nota: null }],
  };

  it('dice dónde se entrega, con el nombre del local, antes de lo que se pide', () => {
    const pagina = documentoDelPedido(datos);
    expect(pagina).toContain(
      'Entregar en</div><div class="local">Bar Centro</div><div>Calle &lt;Mayor&gt; 12</div><div>28013 Madrid</div>',
    );
    expect(pagina.indexOf('Entregar en<')).toBeLessThan(pagina.indexOf('Tomate'));
  });

  it('sin dirección no deja un recuadro vacío', () => {
    const pagina = documentoDelPedido({ ...datos, entregarEn: [] });
    expect(pagina).not.toContain('Entregar en');
    expect(pagina).not.toContain('<section class="entrega"');
  });
});

describe('el menú del día en papel (0104)', () => {
  const datos = {
    marca: MARCA,
    hechoEl: 'Hecho el 21 de octubre de 2026, 10:00',
    nombre: 'Menú del día',
    dia: 'Martes 20 de octubre',
    precio: '13,50 €',
    secciones: [
      { nombre: 'Primeros', platos: [{ nombre: 'Lentejas <estofadas>', suplemento: null }] },
      { nombre: 'Segundos', platos: [{ nombre: 'Entrecot', suplemento: '+4,00 €' }] },
    ],
    incluye: 'Pan incluido',
    nota: 'IVA incluido',
  };

  it('el cartel va en A3, y la hoja en A4', () => {
    expect(documentoDelMenu(datos, 'cartel')).toContain('@page { size: A3;');
    expect(documentoDelMenu(datos, 'hoja')).toContain('@page { size: A4;');
  });

  it('lleva el día, cada plato con su suplemento, lo que entra y el precio con IVA', () => {
    const pagina = documentoDelMenu(datos, 'cartel');
    expect(pagina).toContain('Martes 20 de octubre');
    expect(pagina).toContain('Lentejas &lt;estofadas&gt;');
    expect(pagina).toContain('+4,00 €');
    expect(pagina).toContain('Pan incluido');
    expect(pagina).toContain('13,50 €');
    expect(pagina).toContain('IVA incluido');
  });

  it('un menú que no es de un día no dice día', () => {
    expect(documentoDelMenu({ ...datos, dia: null }, 'hoja')).not.toContain('class="dia"');
  });
});

describe('los papeles del APPCC para Sanidad (0239)', () => {
  const FILA = {
    cuando: '27 dic',
    hora: '10:06',
    titulo: 'Mesa fría a 9 °C',
    debajo: null,
    dato: '9 °C',
    como: 'mal' as const,
    estado: 'Resuelto a las 11:02',
    quien: 'N. P.',
    partes: [{ que: 'Causa', texto: '<b>Puerta abierta</b>' }],
  };
  const APARTADO = (titulo: string) => ({
    titulo,
    bloques: [
      {
        titulo: 'Bloque',
        debajo: null,
        grafica: null,
        filas: [FILA],
        vacio: 'Nada en estas fechas',
      },
      { titulo: 'Otro', debajo: null, grafica: null, filas: [], vacio: 'Nada en estas fechas' },
    ],
  });

  it('el índice enlaza cada apartado, lo vacío se dice, y lo escrito va a salvo', () => {
    const html = documentoParaSanidad({
      marca: MARCA,
      hechoEl: '27 de diciembre de 2026 a las 12:31',
      periodo: 'Del 27 de septiembre al 27 de diciembre de 2026',
      apartados: [APARTADO('El plan'), APARTADO('Los problemas')],
    });
    for (const [enlace] of html.matchAll(/href="#[^"]+"/g)) {
      expect(html).toContain(`id="${enlace.slice(7, -1)}"`);
    }
    expect(html.match(/href="#/g)).toHaveLength(2);
    expect(html).toContain('Nada en estas fechas');
    expect(html).toContain('&lt;b&gt;Puerta abierta');
  });

  it('la hoja de un lote sin servidos no pone un cero: dice que no se sabe', () => {
    const html = hojaDeUnLote({
      marca: MARCA,
      hechoEl: '27 de diciembre de 2026',
      titulo: 'Merluza · lote PL-88121',
      datos: [['Proveedor', 'Pescados Lonja']],
      hecho: [],
      platos: [{ nombre: 'Merluza al horno', servidos: null }],
      retirada: null,
    });
    expect(html).toContain('Merluza al horno');
    expect(html).not.toMatch(/null|>0 servidos/);
  });
});

describe('el cartel de los envases (0278)', () => {
  const cartel = (mas: Partial<Parameters<typeof cartelDeEnvases>[0]> = {}) =>
    cartelDeEnvases({ marca: MARCA, hechoEl: '', cobraElEnvase: true, papel: 'A4', ...mas });

  it('lleva el nombre del local, la ley y su papel', () => {
    expect(cartel()).toContain('Bar Centro');
    expect(cartel()).toContain('Reglamento (UE) 2025/40, artículo 32');
    expect(cartel()).toContain('size: A4');
    expect(cartel({ papel: 'A5' })).toContain('size: A5');
  });

  it('solo dice que no se paga el envase si el local lo cobra', () => {
    expect(cartel()).toContain('Al mismo precio, y no pagas el envase.');
    expect(cartel({ cobraElEnvase: false })).toContain('Al mismo precio.');
    expect(cartel({ cobraElEnvase: false })).not.toContain('no pagas el envase');
  });

  it('el nombre del local va escapado', () => {
    expect(cartel({ marca: { ...MARCA, nombreDelLocal: '<b>Bar</b>' } })).toContain(
      '&lt;b&gt;Bar&lt;/b&gt;',
    );
  });
});
