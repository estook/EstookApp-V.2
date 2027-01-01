import { describe, expect, it } from 'vitest';
import {
  comoEstaLaTienda,
  cuantosEnvases,
  elCodigoParaSuWeb,
  elEnlaceDeLaTienda,
  laLenguaDelCliente,
  laLenguaQueSePropone,
  esUnCodigoPostal,
  laCuentaDelPedidoOnline,
  laPuertaDe,
  laTiendaDeLaDireccion,
  lasHorasParaPedir,
  losCodigosPostalesDe,
  lasLenguasQueSalen,
  seLlegaA,
  yaTraeSuEnvase,
  type LoQueAbreLaTienda,
} from './pedir-online.ts';
import type { HorarioDeLaSemana } from './la-carta-en-las-plataformas.ts';

const ABIERTA: LoQueAbreLaTienda = {
  empezada: true,
  seSabeQuienVende: true,
  recoger: true,
  aDomicilio: false,
  hayCajaAbierta: true,
  laCajaDaSenales: true,
  pausadaHastaMs: null,
  domicilioPausadoHastaMs: null,
  ahoraMs: 1000,
  enHora: null,
};

describe('la tienda, abierta o cerrada (0262, 6)', () => {
  it('abre con la caja, y sin ella no se pide', () => {
    expect(comoEstaLaTienda(ABIERTA).abierta).toBe(true);
    expect(comoEstaLaTienda({ ...ABIERTA, hayCajaAbierta: false }).porque).toBe('sin_caja');
    expect(comoEstaLaTienda({ ...ABIERTA, laCajaDaSenales: false }).porque).toBe('sin_senal');
  });

  it('la pausa se acaba sola a su hora', () => {
    expect(comoEstaLaTienda({ ...ABIERTA, pausadaHastaMs: 1001 }).porque).toBe('pausada');
    expect(comoEstaLaTienda({ ...ABIERTA, pausadaHastaMs: 1000 }).abierta).toBe(true);
  });

  it('en pausa hasta que la abra el local, no se abre nunca sola', () => {
    const sinHora = { ...ABIERTA, pausadaHastaMs: Number.POSITIVE_INFINITY };
    expect(comoEstaLaTienda(sinHora).porque).toBe('pausada');
    expect(comoEstaLaTienda({ ...sinHora, ahoraMs: 9e15 }).porque).toBe('pausada');
  });

  it('con el reparto en pausa se sigue pidiendo para recoger, y si solo reparte, no se pide', () => {
    const sinReparto = { ...ABIERTA, aDomicilio: true, domicilioPausadoHastaMs: 1001 };
    expect(comoEstaLaTienda(sinReparto).abierta).toBe(true);
    expect(comoEstaLaTienda({ ...sinReparto, recoger: false }).porque).toBe('pausada');
  });

  it('fuera de hora dice cuándo abre, aunque la caja esté abierta', () => {
    expect(comoEstaLaTienda({ ...ABIERTA, enHora: { abierto: false, hora: '20:00' } })).toEqual({
      abierta: false,
      porque: 'fuera_de_hora',
      abreALas: '20:00',
    });
  });

  it('sin empezar, o sin ninguna forma de entregar, no se pide', () => {
    expect(comoEstaLaTienda({ ...ABIERTA, empezada: false }).porque).toBe('sin_empezar');
    expect(comoEstaLaTienda({ ...ABIERTA, recoger: false }).porque).toBe('sin_entrega');
  });
});

describe('las horas que se ofrecen', () => {
  const dia = [
    { abre: '13:00', cierra: '16:00' },
    { abre: '20:00', cierra: '00:30' },
  ];
  const horario: HorarioDeLaSemana = [dia, dia, dia, dia, dia, dia, []];

  it('de cuarto en cuarto, desde lo que se tarda, y salta la tarde cerrada', () => {
    const horas = lasHorasParaPedir({ horario, diaIso: 1, minuto: 15 * 60 + 20, tarda: 20 });
    expect(horas.map((h) => h.hora).slice(0, 4)).toEqual(['15:45', '16:00', '20:30', '20:45']);
    expect(horas.at(-1)).toEqual({ hora: '00:30', dentroDe: 24 * 60 + 30 - (15 * 60 + 20) });
  });

  it('pasada la medianoche sigue el turno de ayer, también el del sábado en domingo', () => {
    const horas = lasHorasParaPedir({ horario, diaIso: 7, minuto: 5, tarda: 15 });
    expect(horas).toEqual([{ hora: '00:30', dentroDe: 25 }]);
  });

  it('cerrado todo el día, ninguna; sin horario, las cuatro horas siguientes', () => {
    expect(lasHorasParaPedir({ horario, diaIso: 7, minuto: 800, tarda: 15 })).toEqual([]);
    const sin = lasHorasParaPedir({ horario: null, diaIso: 7, minuto: 600, tarda: 15 });
    expect(sin[0]).toEqual({ hora: '10:15', dentroDe: 15 });
    expect(sin.at(-1)?.hora).toBe('14:00');
  });
});

describe('el envase', () => {
  const platos = [
    { cantidad: 2, deBeber: false },
    { cantidad: 3, deBeber: true },
  ];

  it('por pedido, uno; por plato, los de comida; si no se cobra, ninguno', () => {
    expect(cuantosEnvases({ como: 'pedido', centimos: 50 }, platos)).toBe(1);
    expect(cuantosEnvases({ como: 'plato', centimos: 20 }, platos)).toBe(2);
    expect(cuantosEnvases({ como: 'no', centimos: 50 }, platos)).toBe(0);
    expect(cuantosEnvases({ como: 'pedido', centimos: 0 }, platos)).toBe(0);
    expect(cuantosEnvases({ como: 'pedido', centimos: 50 }, [])).toBe(0);
  });

  it('un refresco ya trae el suyo, y un café no', () => {
    expect(yaTraeSuEnvase('bebida_refrescante')).toBe(true);
    expect(yaTraeSuEnvase('bebida_alcoholica')).toBe(true);
    expect(yaTraeSuEnvase('comida')).toBe(false);
    expect(yaTraeSuEnvase(null)).toBe(false);
  });
});

describe('la cuenta del pedido', () => {
  const base = {
    platos: [
      { cantidad: 1, precioCentimos: 950, deBeber: false },
      { cantidad: 2, precioCentimos: 550, deBeber: false },
    ],
    envase: { como: 'pedido', centimos: 50 } as const,
    envioCentimos: 250,
    envioGratisDesde: 4000,
    pedidoMinimoCentimos: 1500,
  };

  it('para recoger, ni envío ni mínimo (la de la maqueta: 21,00 €)', () => {
    expect(laCuentaDelPedidoOnline({ ...base, como: 'recoge' })).toEqual({
      platosCentimos: 2050,
      envases: 1,
      envaseCentimos: 50,
      envioCentimos: 0,
      totalCentimos: 2100,
      faltaParaElMinimo: 0,
      faltaParaElEnvioGratis: null,
    });
  });

  it('a domicilio, con su envío y lo que falta para que sea gratis', () => {
    const cuenta = laCuentaDelPedidoOnline({ ...base, como: 'domicilio' });
    expect(cuenta.totalCentimos).toBe(2350);
    expect(cuenta.faltaParaElEnvioGratis).toBe(1950);
  });

  it('el envío gratis y el mínimo se miran sobre los platos, sin el envase', () => {
    const justo = [{ cantidad: 1, precioCentimos: 4000, deBeber: false }];
    expect(
      laCuentaDelPedidoOnline({ ...base, platos: justo, como: 'domicilio' }).envioCentimos,
    ).toBe(0);
    const casi = [{ cantidad: 1, precioCentimos: 1460, deBeber: false }];
    expect(
      laCuentaDelPedidoOnline({ ...base, platos: casi, como: 'domicilio' }).faltaParaElMinimo,
    ).toBe(40);
  });
});

describe('hasta dónde se llega', () => {
  it('solo a los códigos puestos: sin ninguno, a ningún sitio', () => {
    expect(seLlegaA(['48001'], '48001')).toBe(true);
    expect(seLlegaA(['48001'], '48002')).toBe(false);
    expect(seLlegaA([], '48001')).toBe(false);
  });

  it('lee lo que se pega, y descarta lo que no es un código de España', () => {
    expect(losCodigosPostalesDe('48003, 48001 48001; 99999 123')).toEqual(['48001', '48003']);
    expect(esUnCodigoPostal('00123')).toBe(false);
    expect(esUnCodigoPostal('52001')).toBe(true);
  });
});

describe('las puertas y el código para su web', () => {
  it('cada enlace lleva su marca, y lo que no la lleva es el enlace', () => {
    expect(elEnlaceDeLaTienda('casa-lola')).toBe('https://estook.com/pedir/casa-lola');
    expect(elEnlaceDeLaTienda('casa-lola', 'google')).toBe(
      'https://estook.com/pedir/casa-lola?por=google',
    );
    expect(laPuertaDe('google')).toBe('google');
    expect(laPuertaDe('<script>')).toBe('enlace');
    expect(laPuertaDe(null)).toBe('enlace');
  });

  it('la dirección de la tienda, y nada más', () => {
    expect(laTiendaDeLaDireccion('/pedir/Casa-Lola/')).toEqual({ direccion: 'casa-lola' });
    expect(laTiendaDeLaDireccion('/pedir/a/b')).toBeNull();
    expect(laTiendaDeLaDireccion('/carta/casa-lola')).toBeNull();
    expect(laTiendaDeLaDireccion('/pedir/%E0%A4%A')).toEqual({ direccion: '%e0%a4%a' });
  });

  it('un texto con comillas no se sale de su atributo', () => {
    const codigo = elCodigoParaSuWeb({
      local: 'casa-lola',
      forma: 'boton',
      texto: 'Pide "ya" <b>',
      color: '#c0271a',
    });
    expect(codigo).toContain('data-texto="Pide &quot;ya&quot; &lt;b&gt;"');
    expect(codigo.split('\n')).toHaveLength(2);
    expect(
      elCodigoParaSuWeb({ local: 'casa-lola', forma: 'dentro', texto: 'x', color: 'y' }),
    ).toContain('<div data-estook-pedir="casa-lola" data-forma="dentro"></div>');
  });
});

describe('los idiomas de la carta', () => {
  const TODOS = ['es', 'ca', 'gl', 'eu', 'en'] as const;

  it('el castellano siempre, y las que elija el local', () => {
    expect(lasLenguasQueSalen(['en', 'ca'], false)).toEqual(['es', 'ca', 'en']);
    expect(lasLenguasQueSalen(['gl', 'eu'], true)).toEqual(['es', 'gl', 'eu']);
    expect(lasLenguasQueSalen([], true)).toEqual(['es']);
  });

  it('quien no ha tocado nada sigue como estaba', () => {
    expect(lasLenguasQueSalen(null, true)).toEqual(['es', 'en']);
    expect(lasLenguasQueSalen(null, false)).toEqual(['es']);
  });

  it('a un móvil en catalán le sale el catalán, y a uno en alemán el inglés', () => {
    expect(laLenguaDelCliente(['ca-ES', 'es-ES'], TODOS)).toBe('ca');
    expect(laLenguaDelCliente(['de-DE'], TODOS)).toBe('en');
    expect(laLenguaDelCliente(['ca-ES', 'es-ES'], ['es', 'en'])).toBe('es');
    expect(laLenguaDelCliente(['de-DE'], ['es'])).toBe('es');
    expect(laLenguaDelCliente([], TODOS)).toBe('es');
  });

  it('a un móvil en catalán, en una carta sin catalán, le sale el castellano y no el inglés', () => {
    expect(laLenguaDelCliente(['ca'], ['es', 'en'])).toBe('es');
    expect(laLenguaDelCliente(['eu', 'en'], ['es', 'en'])).toBe('es');
    expect(laLenguaDelCliente(['fr-FR'], ['es', 'ca', 'en'])).toBe('en');
  });

  it('propone el de su comunidad', () => {
    expect(laLenguaQueSePropone('08001')).toBe('ca');
    expect(laLenguaQueSePropone('36201')).toBe('gl');
    expect(laLenguaQueSePropone('48001')).toBe('eu');
    expect(laLenguaQueSePropone('28001')).toBeNull();
    expect(laLenguaQueSePropone(null)).toBeNull();
  });
});
