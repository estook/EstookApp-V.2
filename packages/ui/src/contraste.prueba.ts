import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * M3 · accesibilidad (Parte B8 del Plan).
 *
 * «**Contraste minimo 4,5:1 en texto y 3:1 en iconos con significado.**»
 *
 * ── Por que se leen los colores del CSS y no se copian aqui ──────────────────
 *
 * Porque copiarlos seria tener la paleta en dos sitios (regla 6), y el dia que
 * alguien aclarase un gris para que «se vea mejor», la prueba seguiria pasando
 * con el color viejo y no serviria de nada. Se lee `fichas.css`, que es el unico
 * dueno.
 *
 * ── Y por que esta prueba y no una herramienta ───────────────────────────────
 *
 * Una herramienta de accesibilidad mira la pantalla pintada, y para eso hay que
 * tener pantallas. Esto mira **la paleta**, que es de donde vienen los fallos de
 * contraste: si un color no llega, no llega en las cuarenta pantallas que vengan
 * despues. Se caza aqui, una vez, y no cuarenta.
 */
const FICHAS = readFileSync(
  fileURLToPath(new URL('../estilos/fichas.css', import.meta.url)),
  'utf8',
);

/** Los colores tal como estan escritos en B1. */
function color(nombre: string): string {
  const encontrado = new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`).exec(FICHAS);
  if (!encontrado?.[1]) throw new Error(`No esta declarado --color-${nombre} en fichas.css`);
  return encontrado[1];
}

/** Luminancia relativa, tal cual la define WCAG. */
function luminancia(hex: string): number {
  const canal = (desde: number) => {
    const v = Number.parseInt(hex.slice(desde, desde + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

/** La razon de contraste entre dos colores, de 1 a 21. */
export function contraste(uno: string, otro: string): number {
  const a = luminancia(uno);
  const b = luminancia(otro);
  const [claro, oscuro] = a > b ? [a, b] : [b, a];
  return (claro + 0.05) / (oscuro + 0.05);
}

const FONDO = () => color('fondo');
const SUPERFICIE = () => color('superficie');
const BLANCO = '#ffffff';

/** Los dos minimos de B8. */
const TEXTO = 4.5;
const ICONO = 3;

const ACENTOS = [
  'almacen',
  'escandallos',
  'carta',
  'calendario',
  'equipo',
  'servicio',
  'negocio',
  'cuaderno',
] as const;

/*
 * ── El conflicto que esta prueba encontro, y como se resolvio ────────────────
 *
 * B1 fija la paleta y B8 pide 4,5:1 para el texto. Al medirlo, **tres colores no
 * llegaban**, y no era opinable:
 *
 *   --texto-tenue sobre --fondo ........ 2,97:1
 *   --bien sobre --fondo ............... 3,96:1
 *   --atencion sobre --fondo ........... 3,31:1
 *
 * Se resolvio **oscureciendo los tres**, con el mismo tono y la luz justa para
 * llegar a 4,5. Es un cambio de las fichas, decidido con Richi, y esta anotado en
 * `fichas.css` con el valor de B1 del que sale cada uno.
 *
 * ── Y los dos que NO se han tocado ───────────────────────────────────────────
 *
 * El **naranja de marca** se queda exactamente como esta, porque es la marca:
 *
 *   blanco sobre --naranja ............. 2,61:1
 *   --naranja sobre --fondo ............ 2,50:1
 *
 * B8 se cumple igual, cambiando **como se usa**: el texto y los iconos sobre
 * naranja van en charcoal (6,64:1), y el anillo de foco lleva un filo charcoal
 * por fuera que lo hace visible sobre cualquier fondo. Las dos cosas estan
 * comprobadas mas abajo.
 */

describe('B8 · el texto llega a 4,5:1', () => {
  for (const cual of ['texto', 'texto-suave']) {
    it(`--${cual}, sobre el fondo de la app y sobre una tarjeta`, () => {
      expect(contraste(color(cual), FONDO())).toBeGreaterThanOrEqual(TEXTO);
      expect(contraste(color(cual), SUPERFICIE())).toBeGreaterThanOrEqual(TEXTO);
    });
  }

  it('--texto-tenue tambien llega, desde que se oscurecio', () => {
    // Era el que no llegaba: 2,97:1. Ahora da 4,50 y se puede usar para las
    // etiquetas y los origenes del dato, que es para lo que existe.
    expect(contraste(color('texto-tenue'), FONDO())).toBeGreaterThanOrEqual(TEXTO);
    expect(contraste(color('texto-tenue'), SUPERFICIE())).toBeGreaterThanOrEqual(TEXTO);
  });

  it('los cuatro colores de estado se leen sobre los dos fondos', () => {
    // Es lo que permite que un aviso y una etiqueta lleven el color del estado en
    // el texto, en vez de tenerlo que esconder en el icono.
    for (const estado of ['bien', 'atencion', 'mal', 'info']) {
      expect(contraste(color(estado), FONDO()), estado).toBeGreaterThanOrEqual(TEXTO);
      expect(contraste(color(estado), SUPERFICIE()), estado).toBeGreaterThanOrEqual(TEXTO);
      expect(contraste(color(estado), color(`${estado}-suave`)), estado).toBeGreaterThanOrEqual(
        TEXTO,
      );
    }
  });

  it('el texto de un aviso o una etiqueta se lee sobre los cinco fondos suaves', () => {
    // Van en --texto justamente por esto.
    for (const suave of [
      'bien-suave',
      'atencion-suave',
      'mal-suave',
      'info-suave',
      'naranja-suave',
    ]) {
      expect(contraste(color('texto'), color(suave))).toBeGreaterThanOrEqual(TEXTO);
    }
  });

  it('el nombre de la app se lee en el sector senalado de la rueda', () => {
    // El sector senalado se tinta de --naranja-suave y el nombre va en --texto:
    // por eso se lee igual en las ocho, y no depende del acento de cada una.
    expect(contraste(color('texto'), color('naranja-suave'))).toBeGreaterThanOrEqual(TEXTO);
    expect(contraste(color('texto'), SUPERFICIE())).toBeGreaterThanOrEqual(TEXTO);
  });

  it('el contador de pendientes se lee, en los ocho acentos', () => {
    // Va en blanco sobre charcoal, con el acento de aro. Por eso no depende del
    // acento y se lee igual en los ocho.
    expect(contraste(BLANCO, color('charcoal'))).toBeGreaterThanOrEqual(TEXTO);
  });

  it('el texto del boton principal se lee', () => {
    // Charcoal sobre naranja: 6,64:1. En blanco serian 2,61 y no valdria.
    expect(contraste(color('charcoal'), color('naranja'))).toBeGreaterThanOrEqual(TEXTO);
  });

  it('la barra de deshacer se lee: va sobre charcoal', () => {
    expect(contraste(BLANCO, color('charcoal'))).toBeGreaterThanOrEqual(TEXTO);
    expect(contraste(color('naranja'), color('charcoal'))).toBeGreaterThanOrEqual(TEXTO);
  });
});

describe('B8 · los iconos con significado llegan a 3:1', () => {
  for (const app of ACENTOS) {
    it(`el acento de ${app} se distingue de los dos fondos`, () => {
      expect(contraste(color(`app-${app}`), FONDO())).toBeGreaterThanOrEqual(ICONO);
      expect(contraste(color(`app-${app}`), SUPERFICIE())).toBeGreaterThanOrEqual(ICONO);
    });
  }

  it('los iconos de estado se distinguen sobre su fondo suave', () => {
    for (const estado of ['bien', 'atencion', 'mal', 'info']) {
      expect(contraste(color(estado), color(`${estado}-suave`))).toBeGreaterThanOrEqual(ICONO);
      expect(contraste(color(estado), FONDO())).toBeGreaterThanOrEqual(ICONO);
    }
  });

  it('el icono del boton de la rueda se ve sobre el naranja', () => {
    expect(contraste(color('charcoal'), color('naranja'))).toBeGreaterThanOrEqual(ICONO);
  });

  it('el anillo de foco se ve, gracias a su filo charcoal', () => {
    // «Foco visible siempre, con anillo naranja de 2 px» (B8). El naranja solo da
    // 2,5:1 contra el fondo; el filo de fuera es lo que lo hace visible, y el
    // naranja se distingue del filo.
    expect(contraste(color('naranja'), FONDO())).toBeLessThan(ICONO);
    expect(contraste(color('charcoal'), FONDO())).toBeGreaterThanOrEqual(ICONO);
    expect(contraste(color('naranja'), color('charcoal'))).toBeGreaterThanOrEqual(ICONO);
  });
});

describe('B3 · los ocho acentos', () => {
  it('son ocho colores distintos', () => {
    // «Cada app con su icono y **su** acento de color»: dos apps del mismo color
    // dejarian de reconocerse de un vistazo.
    const colores = ACENTOS.map((a) => color(`app-${a}`));
    expect(new Set(colores).size).toBe(colores.length);
  });

  it('el del Panel es el charcoal, como dice la tabla de B3', () => {
    expect(color('app-panel')).toBe(color('charcoal'));
  });

  it('el de Fogon es el naranja, como dice la tabla de B3', () => {
    expect(color('app-fogon')).toBe(color('naranja'));
  });
});

describe('los colores no se han inventado: salen de B1 y de una medida', () => {
  it('la marca es la de B1, sin tocar', () => {
    expect(color('charcoal')).toBe('#111c1f');
    expect(color('naranja')).toBe('#ff7a00');
    expect(color('naranja-suave')).toBe('#fff1e5');
    expect(color('superficie')).toBe('#ffffff');
  });

  it('y el texto y los estados que ya cumplian', () => {
    expect(color('texto')).toBe('#111c1f');
    expect(color('texto-suave')).toBe('#5a6568');
    expect(color('mal')).toBe('#c4372b');
    expect(color('info')).toBe('#2c6e9b');
  });

  /*
   * ── Los que se movieron, y por que ─────────────────────────────────────────
   *
   * Se fijan aqui, uno a uno y con su razon, para que nadie los mueva sin
   * enterarse de por que son asi. Hay dos motivos distintos:
   *
   *   · **Llegar a 4,5:1.** `texto-tenue`, `bien` y `atencion` salen de B1 con la
   *     luz bajada, porque los de B1 daban 2,97, 3,96 y 3,31.
   *   · **Que una tarjeta se vea como una tarjeta.** El fondo de B1 era `#fafaf8`
   *     y contra el blanco de la superficie daba **1,02:1**: sobre el papel es una
   *     paleta limpia, y en un TPV de cocina se lee como una hoja blanca con texto
   *     flotando. Bajarlo a `#f1efea` da 1,15 y arregla la pantalla entera; y
   *     obliga a bajar con el los dos bordes y a oscurecer `bien`, que sobre el
   *     fondo nuevo se quedaba en 4,47.
   */
  it('los que llevan la luz bajada para llegar a 4,5:1', () => {
    expect(color('texto-tenue'), 'sale del #8A9497 de B1').toBe('#666e70');
    expect(color('bien'), 'sale del #1E8E5A de B1').toBe('#187648');
    expect(color('atencion'), 'sale del #C77700 de B1').toBe('#9a5c00');
  });

  it('y los que se movieron para que la tarjeta se separe del fondo', () => {
    expect(color('fondo'), 'era el #fafaf8 de B1, que daba 1,02 con la tarjeta').toBe('#f1efea');
    expect(color('borde')).toBe('#e0dcd4');
    expect(color('borde-fuerte')).toBe('#a49b8c');

    // Y la separacion, medida: es la razon de todo lo de arriba.
    expect(contraste(SUPERFICIE(), FONDO())).toBeGreaterThanOrEqual(1.12);
  });
});

/*
 * ── Y la paleta oscura, con los mismos mínimos ────────────────────────────────
 *
 * El modo oscuro llegó en M6½ y B1 decía «esquema claro fijo». Lo que **no**
 * cambia es esta prueba: un tema oscuro con grises elegidos a ojo es la forma más
 * rápida que hay de acabar con texto que no se lee, y B8 no tiene una excepción
 * para el modo oscuro.
 *
 * Se lee `temas.css` igual que arriba se lee `fichas.css`: los colores viven en
 * un solo sitio, y la prueba mide lo que de verdad se va a pintar.
 */
const TEMAS = readFileSync(fileURLToPath(new URL('../estilos/temas.css', import.meta.url)), 'utf8');

/** Un color del bloque oscuro. Se corta el fichero para no leer el claro. */
function oscuro(nombre: string): string {
  const bloque = TEMAS.slice(
    TEMAS.indexOf("data-tema='oscuro'"),
    TEMAS.indexOf('@media (prefers-color-scheme: light)'),
  );
  const encontrado = new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`).exec(bloque);
  if (!encontrado?.[1]) throw new Error(`No esta declarado --color-${nombre} en el tema oscuro`);
  return encontrado[1];
}

describe('B8 en el tema oscuro', () => {
  const FONDO_O = () => oscuro('fondo');
  const SUPERFICIE_O = () => oscuro('superficie');

  it('los tres tonos de texto se leen sobre los dos fondos', () => {
    for (const tono of ['texto', 'texto-suave', 'texto-tenue']) {
      expect(contraste(oscuro(tono), FONDO_O()), `${tono} sobre el fondo`).toBeGreaterThanOrEqual(
        TEXTO,
      );
      expect(
        contraste(oscuro(tono), SUPERFICIE_O()),
        `${tono} sobre la superficie`,
      ).toBeGreaterThanOrEqual(TEXTO);
    }
  });

  it('los cuatro estados se leen, y también sobre su propio fondo', () => {
    for (const estado of ['bien', 'atencion', 'mal', 'info']) {
      expect(
        contraste(oscuro(estado), SUPERFICIE_O()),
        `${estado} sobre la superficie`,
      ).toBeGreaterThanOrEqual(TEXTO);
      expect(
        contraste(oscuro(estado), oscuro(`${estado}-suave`)),
        `${estado} sobre su fondo`,
      ).toBeGreaterThanOrEqual(TEXTO);
    }
  });

  it('el naranja de fábrica sigue valiendo de icono sin tocarlo', () => {
    // No se aclara en oscuro a propósito: sobre la superficie oscura ya pasa de
    // 3:1, y cambiarlo sería tener dos naranjas de marca.
    expect(contraste(color('naranja'), SUPERFICIE_O())).toBeGreaterThanOrEqual(ICONO);
    expect(contraste(color('texto'), oscuro('naranja-suave'))).toBeLessThan(TEXTO);
    expect(contraste(oscuro('texto'), oscuro('naranja-suave'))).toBeGreaterThanOrEqual(TEXTO);
  });

  it('la pieza oscura sigue siendo más clara que el fondo, con blanco encima', () => {
    // Si `charcoal` se quedara en #111c1f, la barra de deshacer desaparecería
    // contra la página. Tiene que separarse de ella **y** llevar blanco legible.
    expect(contraste(BLANCO, oscuro('charcoal'))).toBeGreaterThanOrEqual(TEXTO);
    expect(contraste(oscuro('charcoal'), FONDO_O())).toBeGreaterThan(1.2);
  });

  it('los ocho acentos de las apps se ven sobre la superficie oscura', () => {
    // Y el del Panel con ellos: en claro es el charcoal, que sobre una superficie
    // oscura desaparecería. Aquí es el único que cambia de bando.
    for (const app of [...ACENTOS, 'panel']) {
      expect(contraste(oscuro(`app-${app}`), SUPERFICIE_O()), app).toBeGreaterThanOrEqual(ICONO);
    }
  });

  it('y la superficie se separa del fondo, o no habría tarjetas', () => {
    expect(contraste(SUPERFICIE_O(), FONDO_O())).toBeGreaterThan(1.08);
    expect(contraste(oscuro('borde-fuerte'), SUPERFICIE_O())).toBeGreaterThanOrEqual(2.5);
  });
});

/**
 * El admin (0245) lleva sus propios grises y estados, más oscuros en claro y más claros en oscuro.
 * Lo que no dice `admin.css` sale del claro o del oscuro de siempre, así que se mide lo que queda.
 */
const ADMIN = readFileSync(fileURLToPath(new URL('../estilos/admin.css', import.meta.url)), 'utf8');

describe.each(['claro', 'oscuro'] as const)('B8 en el admin, en %s', (tema) => {
  const corte = ADMIN.indexOf("data-tema='oscuro'");
  const bloque = tema === 'claro' ? ADMIN.slice(0, corte) : ADMIN.slice(corte);
  const suyo = (nombre: string): string => {
    const propio = new RegExp(`--${nombre}:\\s*(#[0-9a-fA-F]{6})`).exec(bloque)?.[1];
    if (propio !== undefined) return propio;
    const deSiempre = nombre.replace(/^color-/, '');
    return tema === 'claro' ? color(deSiempre) : oscuro(deSiempre);
  };

  it('los tres tonos de texto se leen sobre el fondo y sobre la tarjeta', () => {
    for (const tono of ['texto', 'texto-suave', 'texto-tenue']) {
      for (const donde of ['fondo', 'superficie']) {
        expect(
          contraste(suyo(`color-${tono}`), suyo(`color-${donde}`)),
          `${tono} sobre ${donde}`,
        ).toBeGreaterThanOrEqual(TEXTO);
      }
    }
  });

  it('los cuatro estados se leen, y también sobre su propio fondo', () => {
    for (const estado of ['bien', 'atencion', 'mal', 'info']) {
      for (const donde of ['superficie', 'fondo', `${estado}-suave`]) {
        expect(
          contraste(suyo(`color-${estado}`), suyo(`color-${donde}`)),
          `${estado} sobre ${donde}`,
        ).toBeGreaterThanOrEqual(TEXTO);
      }
    }
  });

  it('el naranja y el violeta de la Auditoría se leen sobre su fondo', () => {
    expect(contraste(suyo('tinta-naranja'), suyo('color-naranja-suave'))).toBeGreaterThanOrEqual(
      TEXTO,
    );
    expect(contraste(suyo('tinta-violeta'), suyo('tinte-violeta'))).toBeGreaterThanOrEqual(TEXTO);
  });
});

/**
 * El modo cocina · AAA, y por qué el listón sube.
 *
 * B8 pide 4,5:1 en texto, que es el AA de WCAG y es lo que cumple la aplicación
 * entera. **En una cocina eso no basta**, y no es una opinión: hay vapor, hay
 * grasa en el cristal, la tablet está en alto y se mira de lejos y de lado. El
 * modo cocina de la entrega V sube el mínimo a **7:1, el AAA**.
 *
 * Esta prueba existe porque los colores de `cocina.css` **no los mira nadie más**:
 * el bloque de arriba lee `fichas.css` y el de en medio `temas.css`. Sin esto,
 * alguien podría aclarar un gris «para que se vea mejor» y romper justo el modo
 * que existe para ver mejor.
 */
const COCINA = readFileSync(
  fileURLToPath(new URL('../estilos/cocina.css', import.meta.url)),
  'utf8',
);

/** Un color del modo cocina, del bloque claro o del oscuro. */
function cocina(nombre: string, tema: 'claro' | 'oscuro'): string {
  const desde = COCINA.indexOf(
    tema === 'claro' ? ":not([data-tema='oscuro'])" : "[data-cocina='si'][data-tema='oscuro']",
  );
  const bloque = COCINA.slice(desde, COCINA.indexOf('}', desde));
  const encontrado = new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`).exec(bloque);
  if (!encontrado?.[1]) throw new Error(`No esta declarado --color-${nombre} en cocina ${tema}`);
  return encontrado[1];
}

describe('el modo cocina cumple AAA', () => {
  const AAA = 7;

  it('en claro, los dos grises pasan de 7:1 sobre la superficie y sobre el fondo', () => {
    for (const tono of ['texto-suave', 'texto-tenue']) {
      expect(
        contraste(cocina(tono, 'claro'), SUPERFICIE()),
        `${tono} sobre la superficie`,
      ).toBeGreaterThanOrEqual(AAA);
      expect(
        contraste(cocina(tono, 'claro'), FONDO()),
        `${tono} sobre el fondo`,
      ).toBeGreaterThanOrEqual(AAA);
    }
  });

  it('en oscuro, igual', () => {
    const fondoO = oscuro('fondo');
    const superficieO = oscuro('superficie');
    for (const tono of ['texto-suave', 'texto-tenue']) {
      expect(
        contraste(cocina(tono, 'oscuro'), superficieO),
        `${tono} sobre la superficie`,
      ).toBeGreaterThanOrEqual(AAA);
      expect(
        contraste(cocina(tono, 'oscuro'), fondoO),
        `${tono} sobre el fondo`,
      ).toBeGreaterThanOrEqual(AAA);
    }
  });

  it('y el texto normal ya cumplia AAA, asi que no se toca', () => {
    // Si algun dia dejara de cumplirlo, esta prueba obliga a anadirlo al modo
    // cocina en vez de dejarlo pasar porque «el texto principal siempre se ve».
    expect(contraste(color('texto'), SUPERFICIE())).toBeGreaterThanOrEqual(AAA);
    expect(contraste(oscuro('texto'), oscuro('superficie'))).toBeGreaterThanOrEqual(AAA);
  });

  it('la jerarquia no se pierde: suave sigue separandose de tenue', () => {
    // Subir los dos al mismo valor cumpliria AAA y dejaria la pantalla plana, que
    // es otra forma de no verse.
    expect(cocina('texto-suave', 'claro')).not.toBe(cocina('texto-tenue', 'claro'));
    expect(cocina('texto-suave', 'oscuro')).not.toBe(cocina('texto-tenue', 'oscuro'));
  });

  it('el toque sube a 64, el de cocina a 72, y se separan 12', () => {
    // «Ningun boton mide menos de 64 px» es el liston que pone la entrega V.
    expect(/--spacing-toque:\s*64px/.test(COCINA)).toBe(true);
    expect(/--spacing-toque-cocina:\s*72px/.test(COCINA)).toBe(true);
    expect(/--spacing-entre-toques:\s*12px/.test(COCINA)).toBe(true);
  });

  it('la letra sube sobre la del aparato, no la sustituye', () => {
    // Fijarla aqui borraria la eleccion de quien ya puso la letra grande en el
    // pase. Se multiplica, y por eso `base.css` tiene dos fichas y no una.
    expect(/--escala:\s*calc\(var\(--escala-del-aparato\)\s*\*\s*1\.15\)/.test(COCINA)).toBe(true);
  });
});

/**
 * El modo cocina · también los colores con significado.
 *
 * La primera versión solo subía los grises, y la prueba que recorre las pantallas
 * con el modo puesto midió el resto: el botón principal a 6,6:1, un botón rojo a
 * 5,3 y la pestaña activa, en el color de su app, a 3,4. Aquí se vigila que
 * **todo lo que se lee** en modo cocina llegue a 7:1 en los dos temas, y que las
 * copias de «el del sistema» digan lo mismo que el original.
 */
describe('el modo cocina: estados, acentos y el botón principal a 7:1', () => {
  const AAA = 7;
  const ESTADOS = ['bien', 'atencion', 'mal', 'info'] as const;
  const APPS = [
    'almacen',
    'escandallos',
    'carta',
    'calendario',
    'equipo',
    'servicio',
    'negocio',
    'cuaderno',
  ] as const;

  /** Lo que vale un color en modo cocina: el suyo si lo cambia, y si no, el del tema. */
  function enCocina(nombre: string, tema: 'claro' | 'oscuro'): string {
    try {
      return cocina(nombre, tema);
    } catch {
      return tema === 'claro' ? color(nombre) : oscuro(nombre);
    }
  }

  for (const tema of ['claro', 'oscuro'] as const) {
    const superficie = () => (tema === 'claro' ? SUPERFICIE() : oscuro('superficie'));
    const fondo = () => (tema === 'claro' ? FONDO() : oscuro('fondo'));
    const suave = (estado: string) =>
      tema === 'claro' ? color(`${estado}-suave`) : oscuro(`${estado}-suave`);

    it(`en ${tema}, los cuatro estados se leen a 7:1 sobre la superficie, el fondo y su tinte`, () => {
      for (const estado of ESTADOS) {
        const tinta = enCocina(estado, tema);
        for (const [donde, debajo] of [
          ['la superficie', superficie()],
          ['el fondo', fondo()],
          ['su tinte', suave(estado)],
        ] as const) {
          expect(contraste(tinta, debajo), `${estado} sobre ${donde}`).toBeGreaterThanOrEqual(AAA);
        }
      }
    });

    it(`en ${tema}, el acento de cada app se lee a 7:1, que es como va la pestaña activa`, () => {
      for (const app of APPS) {
        const tinta = enCocina(`app-${app}`, tema);
        expect(contraste(tinta, superficie()), `${app} sobre la superficie`).toBeGreaterThanOrEqual(
          AAA,
        );
        expect(contraste(tinta, fondo()), `${app} sobre el fondo`).toBeGreaterThanOrEqual(AAA);
      }
    });

    it(`en ${tema}, el texto del botón principal llega a 7:1 sobre el naranja`, () => {
      const naranja = tema === 'claro' ? color('naranja') : color('naranja');
      expect(contraste(cocina('sobre-naranja', tema), naranja)).toBeGreaterThanOrEqual(AAA);
    });
  }

  /** Las declaraciones de color de un trozo de `cocina.css`, en orden. */
  function colores(desde: string, hasta: string): Record<string, string> {
    const inicio = COCINA.indexOf(desde);
    const bloque = COCINA.slice(inicio, COCINA.indexOf(hasta, inicio + desde.length));
    const encontrados: Record<string, string> = {};
    for (const [, nombre, valor] of bloque.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
      if (nombre !== undefined && valor !== undefined) encontrados[nombre] = valor;
    }
    return encontrados;
  }

  it('«el del sistema» dice lo mismo que el claro y que el oscuro, según el sistema', () => {
    // Van escritos dos veces porque un selector no se combina con una media
    // query. Dos copias que nadie compara acaban diciendo cosas distintas.
    const claro = colores(":not([data-tema='oscuro']):not([data-tema='sistema'])", '}');
    const oscuroEnCocina = colores("[data-cocina='si'][data-tema='oscuro'] {", '}');
    const sistemaClaro = colores('@media (prefers-color-scheme: light)', '}');
    const sistemaOscuro = colores('@media (prefers-color-scheme: dark)', '}');

    expect(Object.keys(claro).length).toBeGreaterThan(10);
    expect(sistemaClaro).toEqual(claro);
    expect(sistemaOscuro).toEqual(oscuroEnCocina);
  });

  it('y el bloque claro no se aplica a «el del sistema»: con el sistema en oscuro, taparía el oscuro', () => {
    expect(COCINA).toContain(
      ":root[data-cocina='si']:not([data-tema='oscuro']):not([data-tema='sistema'])",
    );
    expect(
      /:root\[data-cocina='si'\]\[data-tema='oscuro'\],\s*:root\[data-cocina='si'\]\[data-tema='sistema'\]/.test(
        COCINA,
      ),
    ).toBe(false);
  });

  it('nada que se toque baja de 64 px, en ninguna pantalla, escrito una vez aquí', () => {
    // La prueba de pantalla (`modo-cocina.spec.ts`) lo mide; esto vigila que la
    // regla que lo consigue sigue en su sitio y no se ha pasado a cada pantalla.
    expect(COCINA).toMatch(
      /min-height:\s*var\(--spacing-toque\);\s*min-width:\s*var\(--spacing-toque\)/,
    );
  });
});

/**
 * La entrega V · lo que el repaso del tema oscuro encontró (0045).
 *
 * Dos fallos que ninguna prueba miraba, y que ahora sí:
 *
 *   · **«El del sistema» con el móvil en claro no era el tema claro.** Llevaba el
 *     fondo `#fafaf8` de B1, que se abandonó en M6½ porque la tarjeta no se
 *     separaba de él, y cuatro colores más de antes. Elegir «el del sistema» daba
 *     otra aplicación, más lavada.
 *   · **Lo elegido no se leía en oscuro.** «7 días», «Listo» o el tamaño de un
 *     widget iban en `bg-charcoal text-superficie`: en claro, blanco sobre casi
 *     negro; en oscuro, la superficie oscura sobre el charcoal oscuro, a 1,4:1.
 */
describe('la entrega V · «el del sistema» y lo elegido', () => {
  it('«el del sistema» en claro dice exactamente lo mismo que el tema claro', () => {
    const bloque = TEMAS.slice(TEMAS.indexOf('@media (prefers-color-scheme: light)'));
    for (const [, nombre, valor] of bloque.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
      if (nombre === undefined || valor === undefined) continue;
      expect(valor.toLowerCase(), `--color-${nombre}`).toBe(color(nombre).toLowerCase());
    }
  });

  it('ninguna pieza pinta la superficie encima del charcoal', () => {
    const raices = ['..', '../../../apps/app/src', '../../../apps/admin/src'].map((r) =>
      fileURLToPath(new URL(r, import.meta.url)),
    );
    const malos: string[] = [];
    const mirar = (carpeta: string) => {
      for (const entrada of readdirSync(carpeta, { withFileTypes: true })) {
        const ruta = join(carpeta, entrada.name);
        if (entrada.isDirectory()) {
          if (entrada.name !== 'node_modules') mirar(ruta);
        } else if (entrada.name.endsWith('.tsx')) {
          if (
            /bg-charcoal[^'"`]*text-superficie|text-superficie[^'"`]*bg-charcoal/.test(
              readFileSync(ruta, 'utf8'),
            )
          )
            malos.push(ruta);
        }
      }
    };
    raices.forEach(mirar);
    expect(malos, 'lo elegido va en bg-texto text-superficie, que se lee en los dos temas').toEqual(
      [],
    );
  });
});

/*
 * ── Y la de Estook TPV, con los mismos mínimos (T1 · 0107, Anexo 11.12) ───────
 *
 * Solo oscuro, y con sol de terraza encima: si algo tiene que pasar B8 con holgura es
 * esto. Se lee el bloque `data-tema='tpv'` de `temas.css`, igual que el oscuro.
 */
function delTpv(nombre: string): string {
  const bloque = TEMAS.slice(TEMAS.indexOf("data-tema='tpv'"));
  const encontrado = new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`).exec(bloque);
  if (!encontrado?.[1]) throw new Error(`No esta declarado --color-${nombre} en Estook TPV`);
  return encontrado[1];
}

describe('B8 en Estook TPV', () => {
  it('los tres tonos de texto se leen sobre el fondo, la tarjeta y lo marcado', () => {
    for (const tono of ['texto', 'texto-suave', 'texto-tenue']) {
      for (const sobre of ['fondo', 'superficie', 'charcoal']) {
        expect(
          contraste(delTpv(tono), delTpv(sobre)),
          `${tono} sobre ${sobre}`,
        ).toBeGreaterThanOrEqual(TEXTO);
      }
    }
  });

  it('los cuatro estados se leen, y también sobre su propio fondo', () => {
    for (const estado of ['bien', 'atencion', 'mal', 'info']) {
      expect(contraste(delTpv(estado), delTpv('superficie')), estado).toBeGreaterThanOrEqual(TEXTO);
      expect(
        contraste(delTpv(estado), delTpv(`${estado}-suave`)),
        `${estado} sobre su fondo`,
      ).toBeGreaterThanOrEqual(TEXTO);
    }
  });

  it('el naranja de la acción principal se ve sobre la tarjeta, con el texto oscuro encima', () => {
    expect(contraste(color('naranja'), delTpv('superficie'))).toBeGreaterThanOrEqual(ICONO);
    expect(contraste(color('sobre-naranja'), color('naranja'))).toBeGreaterThanOrEqual(TEXTO);
  });

  it('la pieza marcada se separa del fondo y lleva blanco legible', () => {
    expect(contraste(BLANCO, delTpv('charcoal'))).toBeGreaterThanOrEqual(TEXTO);
    expect(contraste(delTpv('charcoal'), delTpv('fondo'))).toBeGreaterThan(1.2);
  });
});

/*
 * ── Estook TPV en claro (el repaso del 8-nov, 0143) ──────────────────────────
 *
 * Los mismos mínimos. Aquí «lo marcado» es un escalón claro con texto oscuro encima, y lo
 * elegido va en `bg-texto text-superficie`.
 */
function delTpvClaro(nombre: string): string {
  const bloque = TEMAS.slice(TEMAS.indexOf(":root[data-tema='tpv-claro']"));
  const encontrado = new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`).exec(bloque);
  if (!encontrado?.[1]) throw new Error(`No esta declarado --color-${nombre} en el TPV claro`);
  return encontrado[1];
}

describe('B8 en Estook TPV claro', () => {
  it('los tres tonos de texto se leen sobre el fondo, la tarjeta y lo marcado', () => {
    for (const tono of ['texto', 'texto-suave', 'texto-tenue']) {
      for (const sobre of ['fondo', 'superficie', 'charcoal']) {
        expect(
          contraste(delTpvClaro(tono), delTpvClaro(sobre)),
          `${tono} sobre ${sobre}`,
        ).toBeGreaterThanOrEqual(TEXTO);
      }
    }
  });

  it('los cuatro estados se leen, y también sobre su propio fondo', () => {
    for (const estado of ['bien', 'atencion', 'mal', 'info']) {
      expect(
        contraste(delTpvClaro(estado), delTpvClaro('superficie')),
        estado,
      ).toBeGreaterThanOrEqual(TEXTO);
      expect(
        contraste(delTpvClaro(estado), delTpvClaro(`${estado}-suave`)),
        `${estado} sobre su fondo`,
      ).toBeGreaterThanOrEqual(TEXTO);
    }
  });

  it('lo elegido (bg-texto text-superficie) se lee, y lo marcado se separa del fondo', () => {
    expect(contraste(delTpvClaro('superficie'), delTpvClaro('texto'))).toBeGreaterThanOrEqual(
      TEXTO,
    );
    expect(contraste(delTpvClaro('charcoal'), delTpvClaro('superficie'))).toBeGreaterThan(1.15);
  });

  it('las baldosas de sección llevan el texto del fondo legible encima', () => {
    for (const fondo of [
      'bien',
      'atencion',
      'mal',
      'info',
      'app-carta',
      'app-equipo',
      'app-servicio',
      'app-cuaderno',
      'seccion-amarillo',
      'seccion-marron',
    ]) {
      expect(
        contraste(delTpvClaro('fondo'), delTpvClaro(fondo)),
        `fondo sobre ${fondo}`,
      ).toBeGreaterThanOrEqual(ICONO);
    }
  });
});

/*
 * ── Las mesas de Estook TPV (el rediseño, 0148) ───────────────────────────────
 *
 * Seis colores sólidos con su texto encima: el número, la palabra y los minutos se leen con
 * holgura en los dos temas. Y la mesa libre, que no tiene color, se separa del plano por su borde.
 */
/** Los siete estados de la mesa y el rojo del retraso (el sistema de estados, 0163). */
const LAS_MESAS = [
  'libre',
  'sin-pedir',
  'bebidas',
  'cocina',
  'listo',
  'marchar',
  'cuenta',
  'retraso',
] as const;

describe('las mesas de Estook TPV (0148, 0163)', () => {
  for (const [tema, de] of [
    ['oscuro', delTpv],
    ['claro', delTpvClaro],
  ] as const) {
    it(`en ${tema}, el texto de cada mesa se lee sobre su color`, () => {
      for (const mesa of LAS_MESAS) {
        expect(
          contraste(de(`sobre-mesa-${mesa}`), de(`mesa-${mesa}`)),
          mesa,
        ).toBeGreaterThanOrEqual(TEXTO);
      }
    });

    it(`en ${tema}, la mesa libre se ve sobre el plano`, () => {
      expect(contraste(de('mesa-libre-borde'), de('fondo'))).toBeGreaterThanOrEqual(ICONO);
    });
  }

  it('son ocho colores distintos', () => {
    expect(new Set(LAS_MESAS.map((m) => delTpv(`mesa-${m}`))).size).toBe(8);
  });
});
