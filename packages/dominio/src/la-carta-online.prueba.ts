import { describe, expect, it } from 'vitest';
import {
  claveDelTexto,
  comoEstaAbierto,
  cuantoFiltra,
  NOMBRE_DEL_ALERGENO_EN,
  enLaLengua,
  lasLenguasDe,
  esUnaBodega,
  laBodega,
  laFormaDelLogo,
  laQueSeEnsena,
  loQueFaltaPorTraducir,
  losAjustesDeSerie,
  losAlergenosJuntos,
  pasaElFiltro,
  tieneAlgoQueEnsenar,
  traducido,
  type LaCartaOnlineEntera,
  type PlatoDeLaCartaOnline,
  type TextoParaTraducir,
} from './la-carta-online.ts';
import type { HorarioDeLaSemana } from './la-carta-en-las-plataformas.ts';

/** La carta online (M12, 0185 apartado 6): los números y los platos de la maqueta aprobada. */

function plato(id: string, mas: Partial<PlatoDeLaCartaOnline> = {}): PlatoDeLaCartaOnline {
  return {
    id,
    nombre: id,
    descripcion: null,
    precioCentimos: 950,
    foto: null,
    miniatura: null,
    alergenos: [],
    distintivos: [],
    picante: 0,
    recomendado: false,
    masPedido: false,
    agotado: false,
    producto: null,
    en: null,
    ...mas,
  };
}

const LOCAL = {
  nombre: 'IKATZ',
  poblacion: 'Torrelodones',
  direccion: null,
  telefono: '918 59 00 00',
  web: null,
  mapa: null,
  valoracion: 3,
  resenas: 12,
  horario: [],
  abierto: null,
  colorDeMarca: null,
  logo: null,
  reservar: 'https://estook.com/reservar/ikatz',
  pedir: null,
};

const CARTA: LaCartaOnlineEntera = {
  local: LOCAL,
  paginas: [],
  secciones: [
    {
      id: 'entrantes',
      nombre: 'Entrantes',
      en: 'Starters',
      esBebida: false,
      icono: 'salad',
      color: 'verde',
      platos: [
        plato('croquetas', {
          alergenos: ['gluten', 'lacteos'],
          en: { nombre: 'Ham croquettes', descripcion: null },
        }),
        plato('arroz', { agotado: true }),
      ],
    },
    {
      id: 'panes',
      nombre: 'Panes',
      en: null,
      esBebida: false,
      icono: 'wheat',
      color: null,
      platos: [plato('pan')],
    },
  ],
  menus: [
    {
      id: 'menu',
      nombre: 'Menú del día',
      en: 'Set menu',
      precioCentimos: 1450,
      entraPan: true,
      entraCafe: false,
      partes: [
        {
          nombre: 'Primeros',
          en: 'Starters',
          platos: [{ nombre: 'Lentejas', en: 'Lentils', suplementoCentimos: 0, agotado: false }],
        },
      ],
    },
  ],
};

describe('los ajustes de serie', () => {
  it('el QR sigue abriendo la carta subida si la hay: a nadie se le cambia sin elegirlo', () => {
    expect(losAjustesDeSerie(true).abre).toBe('subida');
    expect(losAjustesDeSerie(false).abre).toBe('estook');
  });

  it('todo a la vista, «Con fotos» y Para llevar apagado', () => {
    const serie = losAjustesDeSerie(false);
    expect(serie.diseno).toBe('con_fotos');
    expect(serie.paraLlevar).toBe(false);
    expect([serie.alergenos, serie.agotados, serie.idiomas, serie.botonLlamar]).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});

describe('lo que se enseña', () => {
  it('lo oculto no sale, y una sección sin platos tampoco', () => {
    const carta = laQueSeEnsena(CARTA, { ...losAjustesDeSerie(false), ocultas: ['panes'] });
    expect(carta.secciones.map((s) => s.id)).toEqual(['entrantes']);
  });

  it('lo agotado sale apagado; con «Agotados en vivo» apagado, no sale', () => {
    const con = laQueSeEnsena(CARTA, losAjustesDeSerie(false));
    expect(con.secciones[0]?.platos.find((p) => p.id === 'arroz')?.agotado).toBe(true);
    const sin = laQueSeEnsena(CARTA, { ...losAjustesDeSerie(false), agotados: false });
    expect(sin.secciones[0]?.platos.map((p) => p.id)).toEqual(['croquetas']);
  });

  it('sin alérgenos, ni los iconos ni el filtro', () => {
    const carta = laQueSeEnsena(CARTA, { ...losAjustesDeSerie(false), alergenos: false });
    expect(carta.secciones[0]?.platos[0]?.alergenos).toEqual([]);
    expect(carta.botones.filtro).toBe(false);
  });

  it('sin otros idiomas, sin inglés', () => {
    const carta = laQueSeEnsena(CARTA, { ...losAjustesDeSerie(false), idiomas: false });
    expect(carta.secciones[0]?.en).toBeNull();
    expect(carta.secciones[0]?.platos[0]?.en).toBeNull();
    expect(carta.menus[0]?.partes[0]?.platos[0]?.en).toBeNull();
  });

  it('cada botón, con su interruptor y solo si tiene a dónde llevar', () => {
    const todos = laQueSeEnsena(CARTA, losAjustesDeSerie(false)).botones;
    expect(todos).toEqual({
      reservar: 'https://estook.com/reservar/ikatz',
      llamar: '918 59 00 00',
      web: null,
      filtro: true,
      pedir: null,
    });
    const sinReservar = laQueSeEnsena(CARTA, {
      ...losAjustesDeSerie(false),
      botonReservar: false,
    }).botones;
    expect(sinReservar.reservar).toBeNull();
    const sinReservas = laQueSeEnsena(
      { ...CARTA, local: { ...LOCAL, reservar: null } },
      losAjustesDeSerie(false),
    ).botones;
    expect(sinReservas.reservar).toBeNull();
  });

  it('el filtro de alérgenos no va con la carta subida: son fotos', () => {
    const carta = laQueSeEnsena(CARTA, losAjustesDeSerie(true));
    expect(carta.botones.filtro).toBe(false);
  });

  it('Para llevar, solo encendido, con el envío y el pedido mínimo (Richi, 18-dic)', () => {
    expect(laQueSeEnsena(CARTA, losAjustesDeSerie(false)).paraLlevar).toBeNull();
    const carta = laQueSeEnsena(CARTA, {
      ...losAjustesDeSerie(false),
      paraLlevar: true,
      envioCentimos: 200,
      pedidoMinimoCentimos: 2000,
    });
    expect(carta.paraLlevar).toEqual({ envioCentimos: 200, pedidoMinimoCentimos: 2000 });
  });

  it('con «Menú del día» apagado, no sale', () => {
    const carta = laQueSeEnsena(CARTA, { ...losAjustesDeSerie(false), menuDelDia: false });
    expect(carta.menus).toEqual([]);
  });

  it('sin platos ni menús, no hay nada que enseñar y el QR enseña lo de antes', () => {
    const vacia = laQueSeEnsena({ ...CARTA, secciones: [], menus: [] }, losAjustesDeSerie(false));
    expect(tieneAlgoQueEnsenar(vacia)).toBe(false);
    expect(tieneAlgoQueEnsenar(laQueSeEnsena(CARTA, losAjustesDeSerie(false)))).toBe(true);
  });
});

describe('abierto ahora', () => {
  // Lunes cerrado; de martes a domingo, de 13:00 a 16:00 y de 20:00 a 00:30.
  const turnos = [
    { abre: '13:00', cierra: '16:00' },
    { abre: '20:00', cierra: '00:30' },
  ];
  const HORARIO: HorarioDeLaSemana = [[], turnos, turnos, turnos, turnos, turnos, turnos];
  const h = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

  it('abierto, hasta las 00:30, como en la maqueta', () => {
    expect(comoEstaAbierto(HORARIO, 5, h('21:15'))).toEqual({ abierto: true, hora: '00:30' });
    expect(comoEstaAbierto(HORARIO, 5, h('14:00'))).toEqual({ abierto: true, hora: '16:00' });
  });

  it('lo que pasa de medianoche cuenta en el día que abrió', () => {
    expect(comoEstaAbierto(HORARIO, 6, h('00:15'))).toEqual({ abierto: true, hora: '00:30' });
    // El lunes cierra, pero a las 00:15 del lunes sigue el turno del domingo.
    expect(comoEstaAbierto(HORARIO, 1, h('00:15'))).toEqual({ abierto: true, hora: '00:30' });
    expect(comoEstaAbierto(HORARIO, 1, h('00:45'))).toEqual({ abierto: false, hora: null });
  });

  it('cerrado entre turnos dice a qué hora abre', () => {
    expect(comoEstaAbierto(HORARIO, 3, h('17:00'))).toEqual({ abierto: false, hora: '20:00' });
    expect(comoEstaAbierto(HORARIO, 3, h('10:00'))).toEqual({ abierto: false, hora: '13:00' });
  });
});

describe('el filtro de alérgenos y dietas', () => {
  const croquetas = plato('croquetas', { alergenos: ['gluten', 'lacteos'] });
  const ensalada = plato('ensalada', { distintivos: ['vegano'] });
  const tortilla = plato('tortilla', { alergenos: ['huevos'], distintivos: ['vegetariano'] });

  it('«sin gluten» esconde lo que lo lleva', () => {
    const filtro = { sin: ['gluten' as const], dieta: null };
    expect(pasaElFiltro(croquetas, filtro)).toBe(false);
    expect(pasaElFiltro(ensalada, filtro)).toBe(true);
  });

  it('lo vegano vale para quien pide vegetariano; al revés, no', () => {
    expect(pasaElFiltro(ensalada, { sin: [], dieta: 'vegetariano' })).toBe(true);
    expect(pasaElFiltro(tortilla, { sin: [], dieta: 'vegetariano' })).toBe(true);
    expect(pasaElFiltro(tortilla, { sin: [], dieta: 'vegano' })).toBe(false);
    expect(pasaElFiltro(croquetas, { sin: [], dieta: 'vegetariano' })).toBe(false);
  });

  it('el botón cuenta lo que filtra', () => {
    expect(cuantoFiltra({ sin: ['gluten', 'huevos'], dieta: 'vegano' })).toBe(3);
  });

  it('los alérgenos, juntos y en el orden del reglamento', () => {
    expect(losAlergenosJuntos(['lacteos', 'gluten'], ['gluten', 'huevos', 'otra'])).toEqual([
      'gluten',
      'huevos',
      'lacteos',
    ]);
  });
});

describe('la bodega, por copa y por botella', () => {
  const crianza = { id: 'rb', nombre: 'Ramón Bilbao Crianza', entero: true };
  const botella = plato('botella', {
    nombre: 'Ramón Bilbao Crianza',
    descripcion: 'D.O.Ca. Rioja · tempranillo',
    precioCentimos: 1900,
    producto: crianza,
  });
  const copa = plato('copa', {
    nombre: 'Copa de Ramón Bilbao',
    precioCentimos: 380,
    producto: { ...crianza, entero: false },
  });
  const cava = plato('cava', {
    nombre: 'Juvé & Camps Brut',
    precioCentimos: 3200,
    producto: { id: 'jc', nombre: 'Juvé & Camps Brut', entero: true },
  });

  it('la copa y la botella del mismo vino, en una fila, con el nombre de la botella', () => {
    const filas = laBodega([copa, botella, cava]);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({
      nombre: 'Ramón Bilbao Crianza',
      descripcion: 'D.O.Ca. Rioja · tempranillo',
    });
    expect(filas[0]?.copa?.precioCentimos).toBe(380);
    expect(filas[0]?.botella?.precioCentimos).toBe(1900);
    // El cava, solo por botella: «—» en la copa, como en la maqueta.
    expect(filas[1]?.copa).toBeNull();
    expect(filas[1]?.botella?.precioCentimos).toBe(3200);
    expect(esUnaBodega([copa, botella, cava])).toBe(true);
  });

  it('una sección sin parejas no es una bodega', () => {
    expect(esUnaBodega([cava, plato('caña')])).toBe(false);
    expect(laBodega([plato('caña')])[0]).toMatchObject({ nombre: 'caña', botella: null });
  });
});

describe('las lenguas de la carta (0266)', () => {
  const croquetas = plato('croquetas', {
    en: { nombre: 'Ham croquettes', descripcion: null },
    otras: { ca: { nombre: 'Croquetes de pernil', descripcion: null } },
  });

  it('cada lengua con lo suyo; en castellano, o sin traducir, nada', () => {
    expect(enLaLengua(croquetas, 'ca')?.nombre).toBe('Croquetes de pernil');
    expect(enLaLengua(croquetas, 'en')?.nombre).toBe('Ham croquettes');
    expect(enLaLengua(croquetas, 'es')).toBeNull();
    expect(enLaLengua(croquetas, 'eu')).toBeNull();
    // Una API de antes no manda `otras`.
    expect(enLaLengua({ en: 'Starters' }, 'ca')).toBeNull();
  });

  it('lo traducido se reparte: el inglés donde siempre, para una app de antes', () => {
    expect(traducido({ en: 'Starters', gl: 'Entrantes' })).toEqual({
      en: 'Starters',
      otras: { gl: 'Entrantes' },
    });
    expect(traducido({})).toEqual({ en: null });
  });

  it('las que el local no quiere no salen', () => {
    const carta = laQueSeEnsena(
      {
        ...CARTA,
        secciones: CARTA.secciones.slice(0, 1).map((s) => ({ ...s, platos: [croquetas] })),
      },
      { ...losAjustesDeSerie(false), idiomas: false, lenguas: ['es', 'ca'] },
    );
    expect(carta.lenguas).toEqual(['es', 'ca']);
    const suyo = carta.secciones[0]?.platos[0];
    expect(suyo?.en).toBeNull();
    expect(suyo?.otras?.ca?.nombre).toBe('Croquetes de pernil');
  });

  it('con una API de antes, el castellano y el inglés si está puesto', () => {
    expect(lasLenguasDe({ idiomas: true })).toEqual(['es', 'en']);
    expect(lasLenguasDe({ idiomas: false })).toEqual(['es']);
  });

  it('en cada lengua, los catorce alérgenos con su nombre y ninguno repetido', () => {
    for (const nombres of Object.values(NOMBRE_DEL_ALERGENO_EN)) {
      expect(Object.keys(nombres)).toHaveLength(14);
      expect(new Set(Object.values(nombres)).size).toBe(14);
    }
  });
});

describe('lo que le falta por traducir a Fogón', () => {
  const nombre: TextoParaTraducir = {
    entidad: 'plato',
    entidadId: 'p1',
    campo: 'nombre',
    texto: 'Croquetas de jamón',
  };

  it('lo que no tiene traducción, sí', () => {
    expect(loQueFaltaPorTraducir([nombre], new Map())).toEqual([nombre]);
  });

  it('lo traducido del mismo castellano, no; si cambia el castellano, otra vez', () => {
    const igual = new Map([
      [claveDelTexto(nombre), { delTexto: 'Croquetas de jamón', corregida: false }],
    ]);
    expect(loQueFaltaPorTraducir([nombre], igual)).toEqual([]);
    const otro = new Map([[claveDelTexto(nombre), { delTexto: 'Croquetas', corregida: false }]]);
    expect(loQueFaltaPorTraducir([nombre], otro)).toEqual([nombre]);
  });

  it('lo corregido a mano, Fogón ya no lo toca (Richi, 18-dic)', () => {
    const corregida = new Map([
      [claveDelTexto(nombre), { delTexto: 'Croquetas', corregida: true }],
    ]);
    expect(loQueFaltaPorTraducir([nombre], corregida)).toEqual([]);
  });

  it('un texto vacío no se traduce', () => {
    expect(loQueFaltaPorTraducir([{ ...nombre, texto: '  ' }], new Map())).toEqual([]);
  });
});

describe('la forma del logo en la carta online (0195)', () => {
  it('un logo apaisado, como el de IKATZ, sale entero: no se mete en un círculo', () => {
    expect(laFormaDelLogo(600, 180)).toBe('libre');
  });

  it('uno alto, también entero', () => {
    expect(laFormaDelLogo(200, 400)).toBe('libre');
  });

  it('uno cuadrado, o casi, va en el marco de su diseño', () => {
    expect(laFormaDelLogo(512, 512)).toBe('cuadrado');
    expect(laFormaDelLogo(500, 420)).toBe('cuadrado');
    expect(laFormaDelLogo(420, 500)).toBe('cuadrado');
  });

  it('sin medidas (no cargó del todo), el marco de siempre', () => {
    expect(laFormaDelLogo(0, 0)).toBe('cuadrado');
  });

  it('con tienda online, «Pedir para llevar» la abre y sobran las cifras; apagado, no sale nada (0265)', () => {
    const pedir = { direccion: 'casa-lola', color: '#c0271a' };
    const conTienda = { ...CARTA, local: { ...LOCAL, pedir } };
    const serie = losAjustesDeSerie(false);
    const encendido = laQueSeEnsena(conTienda, { ...serie, paraLlevar: true });
    expect(encendido.botones.pedir).toEqual(pedir);
    expect(encendido.paraLlevar).toBeNull();
    const apagado = laQueSeEnsena(conTienda, { ...serie, paraLlevar: false });
    expect(apagado.botones.pedir).toBeNull();
    const sinTienda = laQueSeEnsena(CARTA, { ...serie, paraLlevar: true });
    expect(sinTienda.botones.pedir).toBeNull();
    expect(sinTienda.paraLlevar).not.toBeNull();
  });
});
