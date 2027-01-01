import { describe, expect, it } from 'vitest';
import type { LoDeQuienVende } from '@estook/dominio';
import { PERMISOS, type PermisosResueltos } from '@estook/permisos';
import type { LaPuestaEnMarcha } from '../ganchos/usarLaPuestaEnMarcha.ts';
import { AJUSTES, ajustesQueVe, type QuienMira } from '../pantallas/lasSeccionesDeAjustes.ts';
import type { ComoVanLosAjustes } from './contrato.ts';
import {
  comoVa,
  comoVaLaSeccion,
  enQueColor,
  laCuenta,
  loQueQueda,
  type LoQueSeSabe,
} from './comoVanLosAjustes.ts';

/**
 * **Qué está listo, qué falta y qué está en marcha** (0272), sin red: el número de «Ajustes», la Puesta en
 * marcha y cada fila salen de aquí, y no pueden decir cosas distintas.
 */
const TODO = Object.fromEntries(PERMISOS.map((p) => [p, 'ver_y_editar'])) as PermisosResueltos;
const DIRECCION: QuienMira = {
  permisos: TODO,
  tieneLocal: true,
  tieneOrganizacion: true,
  llevaLaSuscripcion: true,
  deTodaLaOrganizacion: true,
  veElCobroConTarjeta: true,
  conEstookTpv: true,
  conUber: true,
  conGlovo: true,
};

const elLocal: NonNullable<ComoVanLosAjustes['local']> = {
  direccion: 'Calle del Puerto 12',
  poblacion: 'Santander',
  telefono: '942 00 00 00',
  google: { nota: 4.6, resenas: 812, conHorario: true },
  conLogo: true,
  conColor: true,
  posicionDe: 'google',
  radioMetros: 100,
  margenDeRetraso: 5,
  pausasEnUso: true,
  pausaCuentaComoTrabajo: false,
  subidaQueAvisa: 5,
  preciosConIva: false,
  sirveMenus: true,
};
const losCanales: NonNullable<ComoVanLosAjustes['canales']> = {
  uber: { abierto: true, tienda: 'La Marina Puerto', soltadaEn: null },
  glovo: { abierto: true, conectada: true, activa: true },
  reservas: true,
};

const LISTO: ComoVanLosAjustes = {
  ejemplo: false,
  paraOtroDia: [],
  conPin: true,
  local: elLocal,
  objetivos: { genero: 30, personal: 33, merma: 3 },
  aparatos: { cajas: 1, otros: 2 },
  carta: { publicada: true, abre: 'estook', lenguas: 3 },
  pedidosOnline: { empezada: true, recoger: true, aDomicilio: true, falta: [] },
  canales: losCanales,
  facturacion: { como: { estado: 'lista' }, firmaPedida: false },
  cobro: { estado: 'activado', internet: 'activado', faltaAlgo: false },
};
const NUEVO: ComoVanLosAjustes = {
  ...LISTO,
  conPin: false,
  local: {
    direccion: null,
    poblacion: null,
    telefono: null,
    google: null,
    conLogo: false,
    conColor: false,
    posicionDe: null,
    radioMetros: 100,
    margenDeRetraso: 5,
    pausasEnUso: true,
    pausaCuentaComoTrabajo: false,
    subidaQueAvisa: 5,
    preciosConIva: null,
    sirveMenus: null,
  },
  aparatos: { cajas: 0, otros: 0 },
  carta: { publicada: false, abre: 'estook', lenguas: 1 },
  pedidosOnline: { empezada: false, recoger: false, aDomicilio: false },
  canales: {
    uber: { abierto: true, tienda: null, soltadaEn: null },
    glovo: { abierto: true, conectada: false, activa: false },
    reservas: false,
  },
  facturacion: {
    como: { estado: 'en_marcha', paso: 1, falta: 'Los datos de tu empresa' },
    firmaPedida: false,
  },
  cobro: { estado: 'sin_empezar', internet: 'no_pedido', faltaAlgo: false },
};

const sabe = (van: ComoVanLosAjustes | undefined, mas: Partial<LoQueSeSabe> = {}): LoQueSeSabe => ({
  van,
  cuenta: { como: 'al_dia', diasQuedan: null, enPausa: false, conEstookTpv: true },
  correoDeRecuperacion: { puesto: 'lucia@ejemplo.es' },
  ...mas,
});
const EN_PAUSA = {
  como: 'solo_lectura' as const,
  diasQuedan: null,
  enPausa: true,
  conEstookTpv: false,
};
const TRABAJO = (hechos: boolean): LaPuestaEnMarcha => ({
  oculta: false,
  pasos: (['logo', 'producto', 'proveedor', 'horario', 'equipo'] as const).map((paso) => ({
    paso,
    hecho: hechos,
  })),
});
const cuenta = (lo: LoQueSeSabe, puesta?: LaPuestaEnMarcha, quien = DIRECCION) =>
  laCuenta(ajustesQueVe(quien), lo, puesta);

describe('la cuenta de la Puesta en marcha', () => {
  it('con todo puesto no queda nada, y el número desaparece', () => {
    const c = cuenta(sabe(LISTO), TRABAJO(true));
    expect(c.toca).toEqual([]);
    expect(c.listos).toHaveLength(c.todos);
    expect(enQueColor(c)).toBe('bien');
    expect(loQueQueda(c)).toBe('Todo listo');
  });

  it('un local nuevo: lo que le toca, en orden, y los pasos del Panel detrás', () => {
    const c = cuenta(sabe(NUEVO, { correoDeRecuperacion: { puesto: null } }), TRABAJO(false));
    expect(c.toca.map((p) => p.id)).toEqual([
      'pin',
      'datos-del-local',
      'google',
      'tu-marca',
      'estook-tpv',
      'carta-online',
      'facturacion',
      'cobro-con-tarjeta',
      'correo-de-recuperacion',
      'producto',
      'proveedor',
      'horario',
      'equipo',
    ]);
    expect(loQueQueda(c)).toBe('Te quedan 13 pasos');
    // El logo no sale dos veces: es un ajuste y también era un paso del Panel.
    expect(c.toca.filter((p) => p.id === 'logo')).toEqual([]);
  });

  it('lo listo, lo que queda y lo que está en marcha suman el total', () => {
    for (const van of [LISTO, NUEVO]) {
      const c = cuenta(sabe(van), TRABAJO(false));
      expect(c.listos.length + c.toca.length + c.marcha.length).toBe(c.todos);
    }
    // De la facturación se cuenta el paso de ahora, y dice por cuál va.
    const nuevo = cuenta(sabe(NUEVO)).toca.find((p) => p.id === 'facturacion');
    expect(nuevo?.debajo).toContain('Paso 1 de 5');
  });

  it('«Ahora no» lo aparta: no cuenta en el número ni en el total', () => {
    const antes = cuenta(sabe(NUEVO));
    const c = cuenta(sabe({ ...NUEVO, paraOtroDia: ['tu-marca', 'google'] }));
    expect(c.toca).toHaveLength(antes.toca.length - 2);
    expect(c.todos).toBe(antes.todos - 2);
    expect(c.otroDia.map((p) => p.id)).toEqual(['google', 'tu-marca']);
    // Y si luego se sube el logo, está listo como los demás.
    const conLogo = cuenta(sabe({ ...LISTO, paraOtroDia: ['tu-marca'] }));
    expect(conLogo.otroDia).toEqual([]);
    expect(conLogo.listos.map((p) => p.id)).toContain('tu-marca');
  });

  it('solo se puede dejar lo que no hace falta para trabajar', () => {
    const c = cuenta(sabe(NUEVO), TRABAJO(false));
    expect(c.toca.filter((p) => p.sePuedeDejar).map((p) => p.id)).toEqual([
      'google',
      'tu-marca',
      'carta-online',
    ]);
  });

  it('lo que va mal sale lo primero, y en rojo', () => {
    const c = cuenta(
      sabe(
        {
          ...NUEVO,
          canales: {
            ...losCanales,
            uber: { abierto: true, tienda: null, soltadaEn: '2027-01-01T20:40:00Z' },
          },
        },
        { uberSeSolto: 'ayer a las 21:40' },
      ),
    );
    expect(c.toca[0]).toMatchObject({
      id: 'uber-eats',
      debajo: 'Desde ayer a las 21:40 no entran sus pedidos',
    });
    expect(enQueColor(c)).toBe('mal');
    expect(loQueQueda(c)).toBe('Hay una cosa que revisar');
  });

  it('lo que tiene otro no es trabajo suyo, y no cuenta en el número', () => {
    const c = cuenta(
      sabe({
        ...LISTO,
        canales: {
          ...losCanales,
          glovo: { abierto: true, conectada: true, activa: false },
        },
        cobro: { estado: 'revisando', internet: 'no_pedido', faltaAlgo: false },
      }),
    );
    expect(c.toca).toEqual([]);
    expect(c.marcha.map((p) => p.id)).toEqual(['glovo', 'cobro-con-tarjeta']);
    expect(loQueQueda(c)).toBe('Por tu parte, todo listo');
  });

  it('a una gerente no se le pide la firma de Hacienda ni la tarjeta', () => {
    const gerente: QuienMira = {
      ...DIRECCION,
      permisos: { ...TODO, 'accion.alta_de_facturacion': 'sin_acceso' },
      llevaLaSuscripcion: false,
      deTodaLaOrganizacion: false,
    };
    const ids = cuenta(
      sabe({ ...NUEVO, facturacion: null, cobro: null }, { correoDeRecuperacion: null }),
      undefined,
      gerente,
    ).toca.map((p) => p.id);
    expect(ids).not.toContain('facturacion');
    expect(ids).not.toContain('cobro-con-tarjeta');
    expect(ids).not.toContain('correo-de-recuperacion');
  });

  it('con «no me lo recuerdes más» en el Panel, sus pasos no cuentan', () => {
    expect(cuenta(sabe(LISTO), { ...TRABAJO(false), oculta: true }).toca).toEqual([]);
  });
});

describe('la facturación, por pasos', () => {
  const PASOS = ['facturacion', 'donde-tributa', 'series', 'verifacti', 'autorizacion'];
  const estados = (facturacion: ComoVanLosAjustes['facturacion']) =>
    PASOS.map((id) => comoVa(id, sabe({ ...LISTO, facturacion })).estado);

  it('los de antes, hechos; el de ahora, falta; los demás, después', () => {
    expect(
      estados({ como: { estado: 'en_marcha', paso: 3, falta: '' }, firmaPedida: false }),
    ).toEqual(['bien', 'bien', 'falta', 'espera', 'espera']);
    expect(estados({ como: { estado: 'lista' }, firmaPedida: false })).toEqual(
      PASOS.map(() => 'bien'),
    );
  });

  it('con la firma pedida, está en marcha; y parada por la ley, no se le cuenta', () => {
    expect(
      estados({ como: { estado: 'en_marcha', paso: 5, falta: '' }, firmaPedida: true }).at(-1),
    ).toBe('marcha');
    const parada = {
      como: {
        estado: 'parada' as const,
        paso: 2 as const,
        parada: { titulo: '', porque: '', todaviaNo: true },
      },
      firmaPedida: false,
    };
    expect(estados(parada as unknown as ComoVanLosAjustes['facturacion'])).not.toContain('falta');
  });
});

describe('lo que dice cada fila', () => {
  const dice = (id: string, van = LISTO, mas: Partial<LoQueSeSabe> = {}) =>
    comoVa(id, sabe(van, mas)).pone;

  it('lo que hay puesto, con sus números', () => {
    expect(dice('datos-del-local')).toBe('Calle del Puerto 12, Santander');
    expect(dice('google')).toBe('4,6 con 812 reseñas · con su horario');
    expect(dice('objetivos')).toBe('Género 30 % · personal 33 % · merma 3 %');
    expect(dice('estook-tpv')).toBe('Una caja y 2 aparatos más');
    expect(dice('carta-online')).toBe('Publicada, en tres idiomas');
    expect(dice('uber-eats')).toBe('Conectado · La Marina Puerto');
    expect(dice('llegar-tarde')).toBe('Más de 5 min');
    expect(dice('donde-esta-el-local')).toBe('La ubicación de Google, hasta 100 m');
    expect(dice('pausas')).toBe('Se fichan y no cuentan como trabajo');
  });

  it('lo que falta se dice entero, y solo lo que falta', () => {
    expect(dice('datos-del-local', NUEVO)).toBe('Faltan la dirección y el teléfono');
    expect(dice('datos-del-local', { ...LISTO, local: { ...elLocal, telefono: null } })).toBe(
      'Falta el teléfono',
    );
  });

  it('un cobro que falla dice cuántos días quedan; la Pausa no es un fallo', () => {
    const impago = { como: 'impago' as const, diasQuedan: 6, enPausa: false, conEstookTpv: true };
    expect(comoVa('suscripcion', sabe(LISTO, { cuenta: impago })).paso?.debajo).toBe(
      'Te quedan 6 días para pagarla',
    );
    expect(comoVa('suscripcion', sabe(LISTO, { cuenta: EN_PAUSA })).estado).toBe('bien');
  });

  it('en Pausa o en solo lectura no se pide lo que la API no deja hacer: solo pagar', () => {
    const lo = sabe(NUEVO, { cuenta: EN_PAUSA });
    expect(cuenta(lo, TRABAJO(false)).toca).toEqual([]);
    const sinPagar = { ...EN_PAUSA, enPausa: false };
    expect(cuenta(sabe(NUEVO, { cuenta: sinPagar }), TRABAJO(false)).toca.map((p) => p.id)).toEqual(
      ['suscripcion'],
    );
    // Lo que hay puesto se sigue leyendo, sin decir que falta.
    expect(comoVa('datos-del-local', lo)).toEqual({ pone: 'Faltan la dirección y el teléfono' });
    expect(cuenta(sabe(LISTO, { cuenta: EN_PAUSA })).toca).toEqual([]);
  });

  it('sin Estook TPV no se habla de tickets', () => {
    const sinTpv = {
      como: 'al_dia' as const,
      diasQuedan: null,
      enPausa: false,
      conEstookTpv: false,
    };
    for (const van of [NUEVO, LISTO]) {
      for (const id of ['datos-del-local', 'tu-marca']) {
        const va = comoVa(id, sabe(van, { cuenta: sinTpv }));
        expect(va.estado).toBeDefined();
        expect(JSON.stringify(va)).not.toMatch(/ticket/i);
      }
    }
    expect(comoVa('datos-del-local', sabe(NUEVO)).paso?.debajo).toBe('Salen en cada ticket');
    expect(comoVa('datos-del-local', sabe(NUEVO, { cuenta: sinTpv })).paso?.debajo).toBe(
      'Salen en tu carta online',
    );
  });

  it('una tienda online que no puede abrir dice qué falta; sin empezar, no se pide nada (0275)', () => {
    const con = (falta: readonly LoDeQuienVende[], empezada = true) =>
      comoVa(
        'pedidos-online',
        sabe({ ...LISTO, pedidosOnline: { empezada, recoger: true, aDomicilio: false, falta } }),
      );
    expect(con([])).toEqual({ estado: 'bien', pone: 'Para recoger' });
    expect(con(['correo']).paso?.debajo).toBe('Falta un correo para tus clientes.');
    expect(con(['empresa', 'telefono', 'correo'])).toMatchObject({
      estado: 'falta',
      paso: {
        debajo: 'Faltan los datos de tu empresa, el teléfono y un correo para tus clientes.',
      },
    });
    expect(con(['correo'], false).estado).toBeUndefined();
  });

  it('mientras no se sabe, no se dice nada: ni listo ni falta', () => {
    for (const a of AJUSTES.filter(
      (x) => x.id !== 'suscripcion' && x.id !== 'correo-de-recuperacion',
    )) {
      expect(comoVa(a.id, sabe(undefined))).toEqual({});
    }
  });
});

describe('la ficha de cada sección', () => {
  const deLa = (seccion: string) => AJUSTES.filter((a) => a.seccion === seccion);

  it('lo peor que tenga dentro, y cuántas', () => {
    expect(comoVaLaSeccion(deLa('local'), sabe(NUEVO))).toEqual({ estado: 'falta', cuantos: 3 });
    expect(comoVaLaSeccion(deLa('local'), sabe(LISTO))).toEqual({ estado: 'bien', cuantos: 3 });
    expect(comoVaLaSeccion(deLa('aparato'), sabe(LISTO))).toBeNull();
  });

  it('lo dejado para otro día no pinta la sección de ámbar', () => {
    const van = { ...LISTO, paraOtroDia: ['tu-marca' as const] };
    const sinLogo = { ...van, local: { ...elLocal, conLogo: false } };
    expect(comoVaLaSeccion(deLa('local'), sabe(sinLogo))).toEqual({ estado: 'bien', cuantos: 2 });
  });
});
