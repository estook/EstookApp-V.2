import { describe, expect, it } from 'vitest';
import {
  COMO_DE_SIEMPRE,
  abrirElCajonEnPapel,
  elCambioEnPapel,
  laPruebaEnPapel,
  type ComoSeLeHabla,
  type PapelCompuesto,
} from '@estook/dominio';
import { aEscPos, IMPRESORA_DE_80_MM } from './escpos.ts';
import { enLaPagina850, enLaPagina1252, enLaTabla } from './letras.ts';
import { aStarLinea, elQrEnStarLinea, laImagenEnStar } from './star.ts';
import {
  aprenderElSensor,
  comoSeManda,
  elCajonSegunElSensor,
  laImagenEnEscPos,
  laPruebaDeLasLetras,
  paraDibujar,
} from './idiomas.ts';

function contiene(bytes: Uint8Array, trozo: readonly number[]): boolean {
  outer: for (let i = 0; i + trozo.length <= bytes.length; i++) {
    for (let j = 0; j < trozo.length; j++) if (bytes[i + j] !== trozo[j]) continue outer;
    return true;
  }
  return false;
}

const ESC = 0x1b;
const GS = 0x1d;
const como = (cambios: Partial<ComoSeLeHabla>): ComoSeLeHabla => ({
  ...COMO_DE_SIEMPRE,
  ...cambios,
});
const PAPEL: PapelCompuesto = {
  version: 2,
  piezas: [
    { tipo: 'texto', texto: 'Total 12,50 €', tamano: 'doble', negrita: true },
    { tipo: 'dos_columnas', izquierda: '1 Caña', derecha: '2,20' },
    { tipo: 'raya' },
    { tipo: 'qr', contenido: 'https://www2.agenciatributaria.gob.es/x?nif=B1', milimetros: 35 },
    { tipo: 'cortar' },
    { tipo: 'cajon' },
  ],
};

describe('las tablas de letras (0179)', () => {
  it('la 850 no tiene €: sale «EUR»; lo demás como en la 858', () => {
    expect(enLaPagina850('ñ 5 €')).toEqual([0xa4, 0x20, 0x35, 0x20, 0x45, 0x55, 0x52]);
  });

  it('la 1252, la de Windows: el € en 0x80 y las tildes como en Unicode', () => {
    expect(enLaPagina1252('€ñÁ·¿')).toEqual([0x80, 0xf1, 0xc1, 0xb7, 0xbf]);
    expect(enLaPagina1252('“hola”…')).toEqual([0x93, 0x68, 0x6f, 0x6c, 0x61, 0x94, 0x85]);
    expect(enLaPagina1252('✓')).toEqual([0x76]);
    expect(enLaPagina1252('漢')).toEqual([0x3f]);
  });

  it('ESC/POS pide su tabla con ESC t: la 858 es la 19 (como siempre), la 850 la 2, la 1252 la 16', () => {
    const papel = laPruebaEnPapel({ local: 'Bar', impresora: 'Caja', cuando: 'hoy', imprime: [] });
    expect([...aEscPos(papel).slice(0, 5)]).toEqual([ESC, 0x40, ESC, 0x74, 19]);
    for (const [tabla, n] of [
      ['850', 2],
      ['1252', 16],
    ] as const) {
      const bytes = aEscPos(papel, { ...IMPRESORA_DE_80_MM, tabla });
      expect([...bytes.slice(0, 5)]).toEqual([ESC, 0x40, ESC, 0x74, n]);
      expect(contiene(bytes, enLaTabla('áéíóú ñ', tabla))).toBe(true);
    }
  });

  it('el cajón por su patilla: la 2 es ESC p 0, la 5 ESC p 1; sin saber, las dos', () => {
    const cajon = abrirElCajonEnPapel();
    const conLa = (patilla: '2' | '5' | 'las_dos') =>
      [...aEscPos(cajon, { ...IMPRESORA_DE_80_MM, patilla })].slice(5);
    expect(conLa('2')).toEqual([ESC, 0x70, 0, 0x19, 0xfa]);
    expect(conLa('5')).toEqual([ESC, 0x70, 1, 0x19, 0xfa]);
    expect(conLa('las_dos')).toHaveLength(10);
  });
});

describe('Star Line (0179, «STAR Line Mode» rev. 1.80)', () => {
  const bytes = aStarLinea(PAPEL, { columnas: 48, tabla: '858', patilla: '2' });

  it('empieza de cero con la tabla 858 (ESC GS t 4); la 1252 es la 32', () => {
    expect([...bytes.slice(0, 6)]).toEqual([ESC, 0x40, ESC, GS, 0x74, 4]);
    const w = aStarLinea(PAPEL, { columnas: 48, tabla: '1252' });
    expect([...w.slice(2, 6)]).toEqual([ESC, GS, 0x74, 32]);
  });

  it('negrita ESC E, doble ESC i 1 1, centrar ESC GS a 1, cortar ESC d 3 y el cajón 1 con BEL', () => {
    expect(contiene(bytes, [ESC, 0x69, 1, 1, ESC, 0x45])).toBe(true);
    expect(contiene(bytes, [ESC, 0x64, 3, 0x07])).toBe(true);
    expect(bytes.at(-1)).toBe(0x07);
    // Nada de ESC/POS: ni GS ! ni GS V.
    expect(contiene(bytes, [GS, 0x21])).toBe(false);
    expect(contiene(bytes, [GS, 0x56])).toBe(false);
  });

  it('el QR con ESC GS y: modelo 2, corrección M y un módulo de 1 a 8 puntos que mide 30 a 40 mm', () => {
    const qr = elQrEnStarLinea('https://www2.agenciatributaria.gob.es/x?nif=B1', 35);
    expect(contiene(Uint8Array.from(qr), [ESC, GS, 0x79, 0x53, 0x30, 2])).toBe(true);
    expect(contiene(Uint8Array.from(qr), [ESC, GS, 0x79, 0x53, 0x31, 1])).toBe(true);
    const i = qr.findIndex((_, k) => qr[k] === 0x53 && qr[k + 1] === 0x32);
    const modulo = qr[i + 2] ?? 0;
    expect(modulo).toBeGreaterThanOrEqual(1);
    expect(modulo).toBeLessThanOrEqual(8);
    expect(contiene(Uint8Array.from(qr), [ESC, GS, 0x79, 0x50])).toBe(true);
  });
});

describe('como imagen (0179)', () => {
  const dibujo = { filas: Uint8Array.from({ length: 72 * 300 }, () => 0xff), anchoEnBytes: 72 };

  it('el papel para dibujar: las mismas líneas que en letra, en trozos hasta cada corte', () => {
    const p = paraDibujar(PAPEL, 80);
    expect(p).toMatchObject({ columnas: 48, puntos: 576 });
    expect(p.trozos).toHaveLength(2);
    expect(p.trozos[0]).toMatchObject({ cortar: true, cajon: false });
    expect(p.trozos[1]).toMatchObject({ cortar: false, cajon: true, renglones: [] });
    const [total, linea, raya, qr] = p.trozos[0]?.renglones ?? [];
    expect(total).toMatchObject({ tipo: 'texto', tamano: 'doble', negrita: true });
    expect(linea).toMatchObject({ tipo: 'texto', texto: `1 Caña${' '.repeat(38)}2,20` });
    expect(raya).toEqual({ tipo: 'raya' });
    expect(qr?.tipo).toBe('qr');
    if (qr?.tipo === 'qr') {
      const lado = qr.filas.length * qr.puntosPorModulo;
      expect(lado / 8).toBeGreaterThanOrEqual(30);
      expect(lado / 8).toBeLessThanOrEqual(40);
    }
    expect(paraDibujar(PAPEL, 58).puntos).toBe(384);
  });

  it('en ESC/POS, GS v 0 en tandas de 128 filas, con su corte y su cajón', () => {
    const bytes = laImagenEnEscPos([{ ...dibujo, cortar: true, cajon: true }], '5');
    expect([...bytes.slice(0, 2)]).toEqual([ESC, 0x40]);
    expect(contiene(bytes, [GS, 0x76, 0x30, 0, 72, 0, 128, 0])).toBe(true);
    // 300 filas: 128 + 128 + 44.
    expect(contiene(bytes, [GS, 0x76, 0x30, 0, 72, 0, 44, 0])).toBe(true);
    expect(contiene(bytes, [GS, 0x56, 0x42, 0, ESC, 0x70, 1, 0x19, 0xfa])).toBe(true);
  });

  it('en Star (TSP100), b n1 n2 por fila, ESC FF EOT para acabar y el cajón después, con el papel acabado', () => {
    const bytes = laImagenEnStar([{ ...dibujo, cortar: true, cajon: true }], 'las_dos');
    expect([...bytes.slice(0, 4)]).toEqual([ESC, 0x2a, 0x72, 0x41]);
    // Página continua («0») y cortar con lengüeta al acabar («13»).
    expect(contiene(bytes, [ESC, 0x2a, 0x72, 0x50, 0x30, 0])).toBe(true);
    expect(contiene(bytes, [ESC, 0x2a, 0x72, 0x45, 0x31, 0x33, 0])).toBe(true);
    expect(contiene(bytes, [0x62, 72, 0, 0xff])).toBe(true);
    expect(contiene(bytes, [ESC, 0x0c, 0x04, ESC, 0x2a, 0x72, 0x44, 0x33, 0])).toBe(true);
    expect([...bytes.slice(-4)]).toEqual([ESC, 0x2a, 0x72, 0x42]);
  });
});

describe('cómo se manda cada papel', () => {
  it('lo de siempre (ESC/POS, en letra, la 858) sale igual que antes de la 1.10.0', () => {
    const r = comoSeManda(PAPEL, COMO_DE_SIEMPRE, 80);
    expect(r.como).toBe('bytes');
    if (r.como === 'bytes') expect([...r.bytes]).toEqual([...aEscPos(PAPEL)]);
  });

  it('una Star de siempre en Star Line; una TSP100 y una china sin tabla, como imagen; una de oficina, como página', () => {
    expect(comoSeManda(PAPEL, como({ idioma: 'star_linea' }), 80).como).toBe('bytes');
    expect(comoSeManda(PAPEL, como({ idioma: 'star_grafico' }), 80).como).toBe('imagen');
    expect(comoSeManda(PAPEL, como({ letras: 'imagen' }), 58).como).toBe('imagen');
    expect(comoSeManda(PAPEL, como({ idioma: 'controlador' }), 80).como).toBe('pagina');
  });

  it('abrir el cajón no se dibuja: es la orden de cada idioma; una de oficina no tiene', () => {
    const cajon = abrirElCajonEnPapel();
    const en = (c: Partial<ComoSeLeHabla>) => {
      const r = comoSeManda(cajon, como(c), 80);
      return r.como === 'bytes' ? [...r.bytes] : r.como;
    };
    expect(en({ cajon: { patilla: '2', sensor: 'sin_saber' } })).toEqual([
      ESC,
      0x40,
      ESC,
      0x70,
      0,
      0x19,
      0xfa,
    ]);
    expect(en({ idioma: 'star_linea' })).toEqual([0x07, 0x1a]);
    expect(en({ idioma: 'star_grafico', cajon: { patilla: '2', sensor: 'sin_saber' } })).toEqual([
      ...[ESC, 0x2a, 0x72, 0x41],
      ...[ESC, 0x2a, 0x72, 0x44, 0x31, 0],
      ...[ESC, 0x2a, 0x72, 0x42],
    ]);
    expect(en({ idioma: 'controlador' })).toBe('nada');
  });

  it('la prueba de las letras: la línea 1 en letra con su tabla y la 2 como imagen', () => {
    const linea2 = { filas: new Uint8Array(72 * 24).fill(0x0f), anchoEnBytes: 72 };
    const escpos = laPruebaDeLasLetras('escpos', '850', linea2);
    expect([...escpos.slice(0, 5)]).toEqual([ESC, 0x40, ESC, 0x74, 2]);
    expect(contiene(escpos, enLaPagina850('12,50 €'))).toBe(true);
    expect(contiene(escpos, [GS, 0x76, 0x30, 0, 72, 0, 24, 0])).toBe(true);
    const star = laPruebaDeLasLetras('star_linea', '858', linea2);
    expect([...star.slice(0, 6)]).toEqual([ESC, 0x40, ESC, GS, 0x74, 4]);
    expect(contiene(star, [ESC, 0x2a, 0x72, 0x41])).toBe(true);
  });
});

describe('el sensor del cajón (0179)', () => {
  it('se aprende con el cajón cerrado y abierto; si no cambia, no tiene sensor', () => {
    expect(aprenderElSensor(0x12, 0x16)).toBe('abierto_alto');
    expect(aprenderElSensor(0x16, 0x12)).toBe('abierto_bajo');
    expect(aprenderElSensor(0x12, 0x12)).toBe('no_tiene');
  });

  it('lo aprendido dice si está abierto; sin sensor, no se sabe', () => {
    expect(elCajonSegunElSensor(0x16, 'abierto_alto')).toBe('abierto');
    expect(elCajonSegunElSensor(0x12, 'abierto_alto')).toBe('cerrado');
    expect(elCajonSegunElSensor(0x12, 'abierto_bajo')).toBe('abierto');
    expect(elCajonSegunElSensor(0x16, 'no_tiene')).toBeNull();
    expect(elCajonSegunElSensor(0x16, 'sin_saber')).toBeNull();
  });
});

describe('lo tachado (0218)', () => {
  const cambio = (nota: { antes: string | null; ahora: string | null }) =>
    elCambioEnPapel({
      sitio: 'cocina',
      hora: '14:07',
      mesa: 'Mesa 4',
      cambio: { que: 'en_el_plato', cantidad: 1, nombre: 'Entrecot', opciones: [], nota },
      vez: 1,
      quien: 'Lucía',
      aparato: 'Comandero 1',
    });
  const papel = cambio({ antes: 'poco hecho', ahora: 'muy hecho' });
  const sabeDibujar = como({ imagenes: true });
  const enLetra = (b: Uint8Array) => Buffer.from(b).toString('latin1');

  it('se dibuja solo donde se sabe que sale: con su prueba hecha, ni de impacto ni por el puerto serie', () => {
    const manda = comoSeManda(papel, sabeDibujar, 80, 'red');
    expect(manda.como).toBe('imagen');
    // Y por si no se pudiera dibujar, lo mismo en letra.
    expect(manda.como === 'imagen' && enLetra(manda.siNoSeDibuja ?? new Uint8Array())).toContain(
      'ANTES: poco hecho',
    );
    for (const [c, ancho, camino] of [
      [COMO_DE_SIEMPRE, 80, 'red'],
      [sabeDibujar, 76, 'red'],
      [sabeDibujar, 80, 'serie'],
    ] as const) {
      const letra = comoSeManda(papel, c, ancho, camino);
      expect(letra.como).toBe('bytes');
      expect(letra.como === 'bytes' && enLetra(letra.bytes)).toContain('AHORA: muy hecho');
    }
  });

  it('una comanda de siempre sigue yendo en letra, aunque sepa dibujar', () => {
    expect(comoSeManda(PAPEL, sabeDibujar, 80, 'red').como).toBe('bytes');
  });

  it('dibujado no dice «ANTES»: lo tacha, también si ocupa varias líneas', () => {
    const largo = cambio({
      antes: 'uno poco hecho y el otro al punto, sin sal los dos',
      ahora: null,
    });
    const renglones = paraDibujar(largo, 58).trozos.flatMap((t) => t.renglones);
    const textos = renglones.flatMap((r) => (r.tipo === 'texto' ? [r] : []));
    expect(textos.map((t) => t.texto).join(' ')).not.toMatch(/ANTES|AHORA/);
    const tachados = textos.filter((t) => t.tachado !== undefined);
    expect(tachados.length).toBeGreaterThan(1);
    for (const t of tachados) {
      // De la primera letra a la última, sin el margen.
      expect(t.tachado).toEqual({ desde: 1, hasta: t.texto.length });
    }
    expect(renglones).toContainEqual({ tipo: 'raya', discontinua: true });
  });
});
