import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  anadir,
  cuantasUnidades,
  elCarritoDeAhora,
  elPrecioDe,
  guardarElEnMarcha,
  laCuenta,
  leerElEnMarcha,
  losBilletes,
  olvidarElEnMarcha,
  type ElCarrito,
} from './elCarrito.ts';
import { loQueSeManda, porQueNoEntro } from './elEnvioDelPedido.ts';
import {
  comoVuelveDePagar,
  elEnlaceDeMiPedido,
  laLlaveDelEnlace,
  unaLlaveNueva,
  vaAPagar,
  type LaTienda,
  type PlatoEnLaTienda,
} from './laTienda.ts';
import { SIN_DATOS, laFormaElegida, lasFormasDePagar, loPrimeroQueFalta } from './TuPedido.tsx';

const plato = (id: string, mas: Partial<PlatoEnLaTienda> = {}): PlatoEnLaTienda => ({
  id,
  nombre: id,
  descripcion: null,
  en: null,
  precioCentimos: 1000,
  foto: null,
  miniatura: null,
  alergenos: [],
  distintivos: [],
  picante: 0,
  agotado: false,
  deBeber: false,
  alcohol: false,
  grupos: [],
  ...mas,
});

const tienda = (platos: readonly PlatoEnLaTienda[], mas: Partial<LaTienda> = {}): LaTienda => ({
  direccion: 'casa-lola',
  nombre: 'Casa Lola',
  telefono: null,
  mapa: null,
  web: null,
  logo: null,
  color: '#c0271a',
  diseno: 'desenfadada',
  portada: null,
  frase: null,
  lenguas: ['es'],
  secciones: [{ id: 's', nombre: 'Todo', en: null, platos }],
  recoger: true,
  aDomicilio: true,
  formasEnLaPuerta: ['efectivo'],
  codigosPostales: ['48001'],
  envase: { como: 'pedido', centimos: 50 },
  envioCentimos: 250,
  envioGratisDesde: 4000,
  pedidoMinimoCentimos: 1500,
  vende: { nombre: 'Casa Lola', nif: null, direccion: null, telefono: null },
  ahora: {
    abierta: true,
    porque: null,
    abreALas: null,
    sinDomicilio: false,
    listoEn: 15,
    llegaEn: 35,
    horasDeRecoger: [],
    horasDeLlegar: [],
    agotados: [],
  },
  ...mas,
});

const PUNTO = {
  id: 'g',
  nombre: 'Punto',
  en: null,
  minimo: 1,
  maximo: 1,
  opciones: [{ id: 'o', nombre: 'Al punto', en: null, precioCentimos: 0, alergenos: [] }],
};

describe('el carrito', () => {
  it('junta lo igual, separa lo que lleva otras opciones, y nunca pasa del tope', () => {
    let c: ElCarrito = anadir([], 'a', [], 1);
    c = anadir(c, 'a', [], 2);
    c = anadir(c, 'a', ['x'], 1);
    expect(c.map((l) => l.cantidad)).toEqual([3, 1]);
    expect(cuantasUnidades(c, 'a')).toBe(4);
    expect(anadir(c, 'a', [], -3)).toHaveLength(1);
    expect(cuantasUnidades(anadir([], 'a', [], 9999))).toBeLessThan(100);
  });

  it('lo que se agota, se quita o pide elegir algo nuevo sale del carrito, y dice cuál', () => {
    const t = tienda([plato('a'), plato('b'), plato('c', { grupos: [PUNTO] })]);
    const c = ['a', 'b', 'c', 'ya_no'].reduce<ElCarrito>((s, id) => anadir(s, id, [], 1), []);
    const { lineas, fuera } = elCarritoDeAhora(c, t, ['b']);
    expect(lineas.map((l) => l.platoId)).toEqual(['a']);
    expect(fuera.map((f) => f.nombre)).toEqual(['b', 'c', null]);
  });

  it('una opción que descuenta más que el plato no lo deja en negativo', () => {
    const menos = { id: 'm', nombre: 'Sin nada', en: null, precioCentimos: -5000, alergenos: [] };
    expect(elPrecioDe(plato('a'), [menos])).toBe(0);
  });

  it('la cuenta: el envase siempre, el envío solo a casa, y gratis desde donde diga el local', () => {
    const t = tienda([plato('a')]);
    const lineas = (n: number) => elCarritoDeAhora(anadir([], 'a', [], n), t, []).lineas;
    expect(laCuenta(lineas(2), t, 'recoge').totalCentimos).toBe(2050);
    expect(laCuenta(lineas(2), t, 'domicilio').totalCentimos).toBe(2300);
    expect(laCuenta(lineas(4), t, 'domicilio').totalCentimos).toBe(4050);
    expect(laCuenta(lineas(1), t, 'domicilio').faltaParaElMinimo).toBe(500);
  });

  it('con qué billetes se paga: solo los que cubren la cuenta', () => {
    expect(losBilletes(2150)).toEqual([5000, 10000]);
    expect(losBilletes(12000)).toEqual([]);
  });
});

describe('lo que falta por escribir', () => {
  const bien = { ...SIN_DATOS, nombre: 'Laura', telefono: '600111222' };
  const t = tienda([]);
  it('para recoger, nombre y teléfono; a domicilio, también dónde y cómo paga', () => {
    expect(loPrimeroQueFalta(SIN_DATOS, 'recoge', t)).toBe('nombre');
    expect(loPrimeroQueFalta(bien, 'recoge', t)).toBeNull();
    expect(loPrimeroQueFalta({ ...bien, correo: 'laura@' }, 'recoge', t)).toBe('correo');
    expect(loPrimeroQueFalta(bien, 'domicilio', t)).toBe('codigo_postal');
    expect(loPrimeroQueFalta({ ...bien, codigoPostal: '28001' }, 'domicilio', t)).toBe(
      'codigo_postal',
    );
    const aCasa = { ...bien, codigoPostal: '48001', calle: 'Mayor, 1' };
    expect(loPrimeroQueFalta(aCasa, 'domicilio', t)).toBe('como_pagas');
    expect(loPrimeroQueFalta({ ...aCasa, forma: 'efectivo' }, 'domicilio', t)).toBeNull();
  });
});

describe('lo que se manda, y lo que contesta', () => {
  it('para recoger no viaja la dirección, aunque la hubiera escrito', () => {
    const t = tienda([plato('a')]);
    const enviado = loQueSeManda({
      llave: unaLlaveNueva(),
      tienda: t,
      lineas: elCarritoDeAhora(anadir([], 'a', [], 1), t, []).lineas,
      como: 'recoge',
      datos: { ...SIN_DATOS, nombre: ' Laura ', telefono: '600111222', calle: 'Mayor, 1' },
      lengua: 'es',
      puerta: 'web',
    });
    expect(enviado).toMatchObject({ nombre: 'Laura', total_centimos: 1050, puerta: 'web' });
    expect(Object.keys(enviado)).not.toContain('calle');
    expect(Object.keys(enviado)).not.toContain('correo');
  });

  const fallo = (codigo: string, detalle?: Record<string, unknown>) =>
    porQueNoEntro({ codigo, ...(detalle === undefined ? {} : { detalle }) } as ErrorDeLaApi);
  it('sin red no se sabe si entró: se reintenta el mismo pedido; con un «no», otro', () => {
    expect(fallo('sin_conexion')).toMatchObject({ frase: 'sin_conexion', seSabe: false });
    expect(fallo('no_se_puede', { que: 'sin_domicilio' })).toMatchObject({
      frase: 'sin_domicilio',
      leerOtraVez: true,
      seSabe: true,
    });
    expect(fallo('no_se_puede', { que: 'agotado', plato: 'Croquetas' })).toMatchObject({
      datos: { plato: 'Croquetas' },
    });
    expect(fallo('demasiados_intentos').frase).toBe('demasiados');
  });
});

describe('el enlace de su pedido', () => {
  it('va y vuelve, no se repite, y con otra forma no se usa', () => {
    const una = unaLlaveNueva();
    expect(laLlaveDelEnlace(elEnlaceDeMiPedido(una))).toEqual(una);
    expect(new Set(Array.from({ length: 200 }, () => unaLlaveNueva().clave)).size).toBe(200);
    expect(laLlaveDelEnlace('#/mi-pedido?p=1&c=2')).toBeNull();
    expect(laLlaveDelEnlace('#/pedido')).toBeNull();
  });
});

describe('su pedido en marcha (0268)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const conMemoria = () => {
    const cosas = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => cosas.get(k) ?? null,
        setItem: (k: string, v: string) => void cosas.set(k, v),
        removeItem: (k: string) => void cosas.delete(k),
      },
    });
    return cosas;
  };

  it('se recuerda solo su llave, cada local la suya, y a las doce horas ya no', () => {
    const cosas = conMemoria();
    vi.useFakeTimers({ now: new Date('2026-12-31T20:00:00Z') });
    const llave = unaLlaveNueva();
    guardarElEnMarcha('casa-lola', { llave, sinSaber: true });
    expect(leerElEnMarcha('casa-lola')).toEqual({ llave, sinSaber: true });
    expect(leerElEnMarcha('otro-bar')).toBeNull();
    expect(Object.keys(JSON.parse([...cosas.values()][0] ?? '{}') as object).sort()).toEqual([
      'desde',
      'llave',
      'sinSaber',
    ]);
    vi.setSystemTime(new Date('2027-01-01T08:01:00Z'));
    expect(leerElEnMarcha('casa-lola')).toBeNull();
    expect(cosas.size).toBe(0);
  });

  it('mirar uno viejo, ya acabado, no olvida el de ahora', () => {
    conMemoria();
    const llave = unaLlaveNueva();
    guardarElEnMarcha('casa-lola', { llave, sinSaber: false });
    olvidarElEnMarcha('casa-lola', unaLlaveNueva().id);
    expect(leerElEnMarcha('casa-lola')?.llave).toEqual(llave);
    olvidarElEnMarcha('casa-lola', llave.id);
    expect(leerElEnMarcha('casa-lola')).toBeNull();
  });

  it('sin sitio donde guardar, o con algo raro dentro, no se rompe', () => {
    conMemoria().set('estook.pedir.casa-lola.en-marcha', '{"llave":7}');
    expect(leerElEnMarcha('casa-lola')).toBeNull();
    vi.stubGlobal('window', {});
    expect(() => {
      guardarElEnMarcha('casa-lola', null);
    }).not.toThrow();
    expect(leerElEnMarcha('casa-lola')).toBeNull();
  });
});

describe('pagar al pedir', () => {
  const tienda = (mas: Partial<LaTienda>) =>
    ({ formasEnLaPuerta: ['efectivo', 'bizum'], codigosPostales: ['48001'], ...mas }) as LaTienda;
  const conLasDos = tienda({ pagaAqui: true, pagaOnline: true });

  it('con tarjeta va la primera; sin Estook Pay, o con una API de antes, todo como siempre', () => {
    expect(lasFormasDePagar(conLasDos, 'recoge')).toEqual(['ahora', 'aqui']);
    expect(lasFormasDePagar(conLasDos, 'domicilio')).toEqual(['ahora', 'efectivo', 'bizum']);
    expect(lasFormasDePagar(tienda({}), 'recoge')).toEqual(['aqui']);
    expect(lasFormasDePagar(tienda({ pagaAqui: false, pagaOnline: true }), 'domicilio')).toEqual([
      'ahora',
    ]);
  });

  it('lo elegido vale mientras se pueda; si no, vuelve a lo de entrada', () => {
    expect(laFormaElegida({ forma: null }, 'recoge', conLasDos)).toBe('ahora');
    expect(laFormaElegida({ forma: 'aqui' }, 'recoge', conLasDos)).toBe('aqui');
    // Eligió «al recogerlo» y pasó a domicilio: ahí no existe.
    expect(laFormaElegida({ forma: 'aqui' }, 'domicilio', conLasDos)).toBe('ahora');
    // Sin pago online, en la puerta hay que decir cómo.
    expect(laFormaElegida({ forma: null }, 'domicilio', tienda({}))).toBeNull();
  });

  it('de la página de pago se vuelve con el pedido, y sin su llave', () => {
    const { id, clave } = unaLlaveNueva();
    expect(comoVuelveDePagar(`?pago=hecho&p=${id}`)).toEqual({ id, pago: 'hecho' });
    expect(comoVuelveDePagar(`?pago=no&p=${id}`)).toEqual({ id, pago: 'no' });
    expect(comoVuelveDePagar(`?pago=si&p=${id}`)).toBeNull();
    expect(comoVuelveDePagar('?por=google')).toBeNull();
    expect(vaAPagar(elEnlaceDeMiPedido({ id, clave }, true))).toBe(true);
    expect(vaAPagar(elEnlaceDeMiPedido({ id, clave }))).toBe(false);
    expect(laLlaveDelEnlace(elEnlaceDeMiPedido({ id, clave }, true))).toEqual({ id, clave });
  });
});
