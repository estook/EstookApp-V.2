import { describe, expect, it } from 'vitest';
import { ERRORES } from '@estook/dominio';
import { tieneQueIrDetras, type CosaPorSubir } from './laCola.ts';
import { subirLaCola, type Mandar, type Respuesta } from './subir.ts';

/**
 * Subir lo guardado sin internet (T5 · 2 · 1): en orden, con su clave y cuánto hace; la
 * entrada sin internet delante de lo suyo; sin red, se para; lo que Estook no acepta se apunta
 * y se sigue.
 */

const LUCIA = { id: 'lucia', nombre: 'Lucía' };
const MARCOS = { id: 'marcos', nombre: 'Marcos' };

function cosa(
  id: string,
  nombre: string,
  con: CosaPorSubir['con'],
  quien = LUCIA,
  extra: Partial<CosaPorSubir> = {},
): CosaPorSubir {
  return { id, nombre, entrada: { id }, hechoEn: 1_000, quien, con, que: id, ...extra };
}

const bien = (datos: unknown = {}): Respuesta => ({ ok: true, datos });
const mal = (codigo: keyof typeof ERRORES): Respuesta => ({ ok: false, error: ERRORES[codigo] });

function apuntes() {
  const subidas: string[] = [];
  const fallos: [string, string][] = [];
  const entradas: [string, string][] = [];
  return {
    subidas,
    fallos,
    entradas,
    al: {
      subida: (id: string) => subidas.push(id),
      fallo: (id: string, porque: string) => fallos.push([id, porque]),
      entro: (id: string, dentro: { turno: string }) => entradas.push([id, dentro.turno]),
    },
  };
}

describe('subir lo guardado', () => {
  it('en orden, con su clave, con el turno de quien lo hizo y cuánto hace', async () => {
    const llamadas: unknown[] = [];
    const mandar: Mandar = (turno, nombre, _entrada, clave, haceMs) => {
      llamadas.push([turno, nombre, clave, haceMs]);
      return Promise.resolve(bien());
    };
    const a = apuntes();
    const cola = [
      cosa('abrir', 'abrir_mesa', { turno: 'T-lucia' }),
      cosa('pedir', 'pedir', { turno: 'T-lucia' }),
      cosa('mandar', 'mandar_a_cocina', { turno: 'T-lucia' }),
    ];
    const subido = await subirLaCola(cola, mandar, () => 61_000, a.al);
    expect(subido).toEqual({ subidas: 3, fallidas: 0, sinRed: false });
    expect(llamadas).toEqual([
      ['T-lucia', 'abrir_mesa', 'abrir', 60_000],
      ['T-lucia', 'pedir', 'pedir', 60_000],
      ['T-lucia', 'mandar_a_cocina', 'mandar', 60_000],
    ]);
    expect(a.subidas).toEqual(['abrir', 'pedir', 'mandar']);
  });

  it('lo que ya llegó a la cocina por la caja sube diciéndolo, para que no se imprima otra vez', async () => {
    const porLaCaja: [string, boolean][] = [];
    const mandar: Mandar = (_turno, _nombre, _entrada, clave, _haceMs, porCaja) => {
      porLaCaja.push([clave, porCaja]);
      return Promise.resolve(bien());
    };
    const cola = [
      cosa('pedir', 'pedir', { turno: 'T-lucia' }),
      cosa('mandar', 'mandar_a_cocina', { turno: 'T-lucia' }, LUCIA, { enLaCaja: true }),
      cosa('marchar', 'marchar', { turno: 'T-lucia' }),
    ];
    await subirLaCola(cola, mandar, () => 61_000, apuntes().al);
    expect(porLaCaja).toEqual([
      ['pedir', false],
      ['mandar', true],
      ['marchar', false],
    ]);
  });

  it('la entrada sin internet sube delante, sin turno, y lo de esa persona sube con el suyo', async () => {
    const llamadas: [string | null, string][] = [];
    const mandar: Mandar = (turno, nombre) => {
      llamadas.push([turno, nombre]);
      return Promise.resolve(
        nombre === 'entrar_con_pin' ? bien({ turno: 'T-marcos', persona: MARCOS }) : bien(),
      );
    };
    const a = apuntes();
    const cola = [
      cosa('entra', 'entrar_con_pin', { entrada: 'entra' }, MARCOS),
      cosa('pedir', 'pedir', { entrada: 'entra' }, MARCOS),
      cosa('bloquea', 'bloquear', { entrada: 'entra' }, MARCOS),
    ];
    await subirLaCola(cola, mandar, () => 2_000, a.al);
    expect(llamadas).toEqual([
      [null, 'entrar_con_pin'],
      ['T-marcos', 'pedir'],
      ['T-marcos', 'bloquear'],
    ]);
    expect(a.entradas).toEqual([['entra', 'T-marcos']]);
  });

  it('sin red otra vez, se para ahí: lo que queda espera, en su orden', async () => {
    let veces = 0;
    const mandar: Mandar = () => {
      veces += 1;
      return Promise.resolve(veces === 1 ? bien() : mal('sin_conexion'));
    };
    const a = apuntes();
    const cola = [
      cosa('uno', 'pedir', { turno: 'T' }),
      cosa('dos', 'mandar_a_cocina', { turno: 'T' }),
      cosa('tres', 'marchar', { turno: 'T' }),
    ];
    expect(await subirLaCola(cola, mandar, () => 2_000, a.al)).toEqual({
      subidas: 1,
      fallidas: 0,
      sinRed: true,
    });
    expect(veces).toBe(2);
    expect(a.subidas).toEqual(['uno']);
    expect(a.fallos).toEqual([]);
  });

  it('lo que Estook no acepta se apunta con el porqué, y lo de los demás sube igual', async () => {
    const mandar: Mandar = (_turno, _nombre, _entrada, clave) =>
      Promise.resolve(clave === 'quitar' ? mal('ya_hecho') : bien());
    const a = apuntes();
    const cola = [
      cosa('quitar', 'quitar_plato', { turno: 'T' }),
      cosa('mandar', 'mandar_a_cocina', { turno: 'T' }),
    ];
    expect(await subirLaCola(cola, mandar, () => 2_000, a.al)).toEqual({
      subidas: 1,
      fallidas: 1,
      sinRed: false,
    });
    expect(a.fallos).toEqual([['quitar', ERRORES.ya_hecho.quePasa]]);
  });

  it('si la entrada no sube, lo de esa persona no se firma con otro: se apunta', async () => {
    const llamadas: string[] = [];
    const mandar: Mandar = (_turno, nombre) => {
      llamadas.push(nombre);
      return Promise.resolve(nombre === 'entrar_con_pin' ? mal('pin_desconocido') : bien());
    };
    const a = apuntes();
    const cola = [
      cosa('entra', 'entrar_con_pin', { entrada: 'entra' }, MARCOS),
      cosa('pedir', 'pedir', { entrada: 'entra' }, MARCOS),
      cosa('de-lucia', 'marchar', { turno: 'T-lucia' }),
    ];
    const subido = await subirLaCola(cola, mandar, () => 2_000, a.al);
    expect(subido).toEqual({ subidas: 1, fallidas: 2, sinRed: false });
    expect(llamadas).toEqual(['entrar_con_pin', 'marchar']);
    expect(a.fallos.map(([id]) => id)).toEqual(['entra', 'pedir']);
  });

  it('lo que ya falló no se vuelve a intentar, y bloquear un turno que ya no vale es lo que se quería', async () => {
    const llamadas: string[] = [];
    const mandar: Mandar = (_turno, nombre) => {
      llamadas.push(nombre);
      return Promise.resolve(mal('sin_sesion'));
    };
    const a = apuntes();
    const cola = [
      cosa('viejo', 'pedir', { turno: 'T' }, LUCIA, { fallo: 'Ya estaba cobrada.' }),
      cosa('bloquea', 'bloquear', { turno: 'T' }),
    ];
    expect(await subirLaCola(cola, mandar, () => 2_000, a.al)).toEqual({
      subidas: 1,
      fallidas: 0,
      sinRed: false,
    });
    expect(llamadas).toEqual(['bloquear']);
  });

  it('lo fichado en la caja sin internet sube sin turno de nadie, con su PIN cifrado (0124)', async () => {
    const llamadas: unknown[] = [];
    const mandar: Mandar = (turno, nombre, _entrada, _clave, haceMs) => {
      llamadas.push([turno, nombre, haceMs]);
      return Promise.resolve(bien({ apuntado: true }));
    };
    const a = apuntes();
    const cola = [
      cosa('ficha-ana', 'fichar_en_la_caja', { sinTurno: true }, MARCOS, { hechoEn: 1_000 }),
      cosa('pedir', 'pedir', { turno: 'T-lucia' }),
    ];
    expect(await subirLaCola(cola, mandar, () => 31_000, a.al)).toEqual({
      subidas: 2,
      fallidas: 0,
      sinRed: false,
    });
    expect(llamadas).toEqual([
      [null, 'fichar_en_la_caja', 30_000],
      ['T-lucia', 'pedir', 30_000],
    ]);
  });
});

/** M20C · 2 · Cobrar sin internet (0157): lo de la caja nunca se queda sin subir. */
describe('subir lo cobrado sin internet', () => {
  it('si el turno de quien cobró ya no vale, lo sube quien está dentro, a su nombre', async () => {
    const llamadas: unknown[] = [];
    const mandar: Mandar = (turno, nombre, entrada) => {
      llamadas.push([turno, nombre, entrada]);
      return Promise.resolve(turno === 'T-lucia' ? mal('sin_sesion') : bien());
    };
    const a = apuntes();
    const subido = await subirLaCola(
      [cosa('cobro', 'cobrar', { turno: 'T-lucia' })],
      mandar,
      () => 61_000,
      a.al,
      () => 'T-marcos',
    );
    expect(subido).toEqual({ subidas: 1, fallidas: 0, sinRed: false });
    expect(llamadas).toEqual([
      ['T-lucia', 'cobrar', { id: 'cobro' }],
      ['T-marcos', 'cobrar', { id: 'cobro', hecho_por: 'lucia' }],
    ]);
    expect(a.subidas).toEqual(['cobro']);
  });

  it('el dinero de la caja sube con lo que demuestra quién fue: su turno, o el PIN con que entró (0210)', async () => {
    const llamadas: unknown[] = [];
    const mandar: Mandar = (turno, nombre, entrada) => {
      if (nombre !== 'entrar_con_pin') llamadas.push([turno, nombre, entrada]);
      return Promise.resolve(turno === 'T-marcos' ? bien() : mal('sin_sesion'));
    };
    const a = apuntes();
    await subirLaCola(
      [
        cosa('cierre', 'cerrar_caja', { turno: 'T-lucia' }),
        cosa('entra', 'entrar_con_pin', { entrada: 'entra' }, LUCIA, {
          entrada: { pin_cifrado: 'cifrado-de-lucia' },
        }),
        cosa('sacar', 'mover_dinero', { entrada: 'entra' }),
      ],
      mandar,
      () => 61_000,
      a.al,
      () => 'T-marcos',
    );
    expect(llamadas).toEqual([
      ['T-lucia', 'cerrar_caja', { id: 'cierre' }],
      ['T-marcos', 'cerrar_caja', { id: 'cierre', hecho_por: 'lucia', su_turno: 'T-lucia' }],
      [
        'T-marcos',
        'mover_dinero',
        { id: 'sacar', hecho_por: 'lucia', su_pin_cifrado: 'cifrado-de-lucia' },
      ],
    ]);
  });

  it('si ese PIN ya no vale, sube sin él y espera a un encargado: no se pierde (0210)', async () => {
    const entradas: unknown[] = [];
    const mandar: Mandar = (_turno, _nombre, entrada) => {
      entradas.push(entrada);
      return Promise.resolve(
        'su_pin_cifrado' in (entrada as object) ? mal('pin_desconocido') : mal('todavia_no'),
      );
    };
    const a = apuntes();
    const conElPin = { hecho_por: 'lucia', su_pin_cifrado: 'viejo' };
    const subido = await subirLaCola(
      [cosa('sacar', 'mover_dinero', { turno: 'T-marcos' }, LUCIA, { entrada: conElPin })],
      mandar,
      () => 61_000,
      a.al,
      () => 'T-marcos',
    );
    expect(subido).toMatchObject({ subidas: 0, fallidas: 0, espera: true });
    expect(entradas).toEqual([conElPin, { hecho_por: 'lucia' }]);
    expect(a.fallos).toEqual([]);
  });

  it('sin nadie dentro, espera; y lo de después, también', async () => {
    const mandar: Mandar = () => Promise.resolve(mal('sin_sesion'));
    const a = apuntes();
    const esperas: [string, string][] = [];
    const subido = await subirLaCola(
      [cosa('cobro', 'cobrar', { turno: 'T-lucia' }), cosa('pedir', 'pedir', { turno: 'T-lucia' })],
      mandar,
      () => 61_000,
      { ...a.al, espera: (id, porque) => esperas.push([id, porque]) },
      () => null,
    );
    expect(subido).toMatchObject({ subidas: 0, fallidas: 0, espera: true });
    expect(esperas.map(([id]) => id)).toEqual(['cobro']);
    expect(a.fallos).toEqual([]);
  });

  it('lo que espera a otro aparato se queda en su sitio, sin fallar', async () => {
    const llamadas: string[] = [];
    const mandar: Mandar = (_turno, nombre) => {
      llamadas.push(nombre);
      return Promise.resolve(nombre === 'cerrar_caja' ? mal('todavia_no') : bien());
    };
    const a = apuntes();
    const esperas: string[] = [];
    const subido = await subirLaCola(
      [
        cosa('cobro', 'cobrar', { turno: 'T-lucia' }),
        cosa('cerrar', 'cerrar_caja', { turno: 'T-lucia' }),
        cosa('abrir', 'abrir_caja', { turno: 'T-lucia' }),
      ],
      mandar,
      () => 61_000,
      { ...a.al, espera: (id) => esperas.push(id) },
    );
    expect(subido).toMatchObject({ subidas: 1, espera: true });
    expect(llamadas).toEqual(['cobrar', 'cerrar_caja']);
    expect(esperas).toEqual(['cerrar']);
    expect(a.fallos).toEqual([]);
  });

  it('lo que espera no para a la cocina: lo de otras mesas sube, y el dinero y su mesa van detrás (0216)', async () => {
    const llamadas: string[] = [];
    const mandar: Mandar = (_turno, _nombre, _entrada, clave) => {
      llamadas.push(clave);
      return Promise.resolve(clave === 'cobro-4' ? mal('todavia_no') : bien());
    };
    const T = { turno: 'T-lucia' };
    const de = (cuentaId: string) => ({ cuentaId, entrada: { cuenta_id: cuentaId } });
    const cola = [
      cosa('cobro-4', 'cobrar', T, LUCIA, { ...de('m4'), espera: 'Espera al comandero.' }),
      cosa('pedir-4', 'pedir', T, LUCIA, de('m4')),
      cosa('abrir-7', 'abrir_mesa', T, LUCIA, de('m7')),
      cosa('mandar-7', 'mandar_a_cocina', T, LUCIA, de('m7')),
      cosa('cobro-9', 'cobrar', T, LUCIA, de('m9')),
    ];
    const a = apuntes();
    const subido = await subirLaCola(cola, mandar, () => 61_000, a.al);
    expect(llamadas).toEqual(['cobro-4', 'abrir-7', 'mandar-7']);
    expect(subido).toMatchObject({ subidas: 2, fallidas: 0, espera: true });

    // Y lo que se hace ahora va directo, menos el dinero y lo de esa mesa.
    const quedan = cola.filter((c) => !a.subidas.includes(c.id));
    const detras = (nombre: string, cuentaId: string) =>
      tieneQueIrDetras(quedan, { nombre, ...de(cuentaId) });
    expect(detras('mandar_a_cocina', 'm8')).toBe(false);
    expect(detras('mandar_a_cocina', 'm4')).toBe(true);
    expect(detras('cobrar', 'm8')).toBe(true);
    // Con algo que aún no ha ido, todo detrás, como siempre: en su orden.
    expect(tieneQueIrDetras(cola, { nombre: 'pedir', ...de('m8') })).toBe(true);
    expect(tieneQueIrDetras([], { nombre: 'cobrar', ...de('m8') })).toBe(false);
  });

  it('lo que no es de la caja no sube a nombre de otro: sin su turno, falla como siempre', async () => {
    const mandar: Mandar = () => Promise.resolve(mal('sin_sesion'));
    const a = apuntes();
    await subirLaCola(
      [cosa('pedir', 'pedir', { turno: 'T-lucia' })],
      mandar,
      () => 61_000,
      a.al,
      () => 'T-marcos',
    );
    expect(a.fallos.map(([id]) => id)).toEqual(['pedir']);
  });
});

describe('la misma mesa, abierta también en otro aparato (0216)', () => {
  const T = { turno: 'T-lucia' };
  const mia = (id: string, nombre: string, entrada: object, extra: Partial<CosaPorSubir> = {}) =>
    cosa(id, nombre, T, LUCIA, {
      entrada: { cuenta_id: 'mia', ...entrada },
      cuentaId: 'mia',
      ...extra,
    });
  const plato = (id: string, parteDe: string | null = null) => ({
    id,
    parteDe,
    nombre: id,
    cantidad: 1,
    precioCentimos: 900,
  });
  const elCobro = (que: 'toda' | 'platos' | 'parte', lineas: string[] = []) => ({
    justificante: 'J',
    importe: 900,
    que,
    lineas,
    parte: null,
    liberada: true,
    pagos: [],
    propina: 0,
    propinaAlBote: false,
    turnoId: null,
  });
  const yaAbierta: Respuesta = {
    ok: false,
    error: { ...ERRORES.ya_hecho, detalle: { porque: 'Ya está abierta.', cuentaId: 'la-otra' } },
  };
  async function subidoCon(cola: CosaPorSubir[]) {
    const llego: [string, Record<string, unknown>][] = [];
    const mandar: Mandar = (_t, nombre, entrada) => {
      llego.push([nombre, entrada as Record<string, unknown>]);
      return Promise.resolve(nombre === 'abrir_mesa' ? yaAbierta : bien());
    };
    const a = apuntes();
    const mudadas: [string, string][] = [];
    const subido = await subirLaCola(cola, mandar, () => 61_000, {
      ...a.al,
      mudar: (de, aCual) => mudadas.push([de, aCual]),
    });
    return { llego, mudadas, subido, fallos: a.fallos };
  }

  it('lo pedido y lo mandado suben a la que está abierta, y nada falla', async () => {
    const { llego, mudadas, subido, fallos } = await subidoCon([
      mia('abrir', 'abrir_mesa', { mesa_id: 'm4' }),
      mia('pedir', 'pedir', { platos: [] }, { platos: [plato('p1')] }),
      cosa('otra', 'pedir', T, LUCIA, { entrada: { cuenta_id: 'barra' }, cuentaId: 'barra' }),
      mia('mandar', 'mandar_a_cocina', {}),
    ]);
    expect(fallos).toEqual([]);
    expect(subido).toEqual({ subidas: 4, fallidas: 0, sinRed: false });
    expect(mudadas).toEqual([['mia', 'la-otra']]);
    expect(llego.map(([nombre, e]) => [nombre, e['cuenta_id']])).toEqual([
      ['abrir_mesa', 'mia'],
      ['pedir', 'la-otra'],
      ['pedir', 'barra'],
      ['mandar_a_cocina', 'la-otra'],
    ]);
  });

  it('lo cobrado sube como el cobro de sus platos, sin liberar la mesa', async () => {
    const { llego } = await subidoCon([
      mia('abrir', 'abrir_mesa', { mesa_id: 'm4' }),
      mia('pedir', 'pedir', {}, { platos: [plato('p1'), plato('menu'), plato('sopa', 'menu')] }),
      mia(
        'cobro1',
        'cobrar',
        { que: 'platos', lineas: ['p1'], importe: 900, liberar: true },
        { cobro: elCobro('platos', ['p1']) },
      ),
      mia('pedir2', 'pedir', {}, { platos: [plato('p2')] }),
      mia(
        'cobro2',
        'cobrar',
        { que: 'toda', importe: 1800, liberar: true },
        { cobro: elCobro('toda') },
      ),
      mia('pedir3', 'pedir', {}, { platos: [plato('p3')] }),
      mia('cobro3', 'cobrar', { que: 'toda', importe: 900 }, { cobro: elCobro('toda') }),
    ]);
    expect(llego.filter(([nombre]) => nombre === 'cobrar').map(([, e]) => e)).toEqual([
      { cuenta_id: 'la-otra', que: 'platos', lineas: ['p1'], importe: 900, liberar: false },
      {
        cuenta_id: 'la-otra',
        que: 'platos',
        lineas: ['menu', 'p2'],
        importe: 1800,
        liberar: false,
      },
      { cuenta_id: 'la-otra', que: 'platos', lineas: ['p3'], importe: 900, liberar: false },
    ]);
  });
});

describe('lo que no entra al subir', () => {
  it('dice su motivo, no «algo no ha ido bien»', async () => {
    const a = apuntes();
    await subirLaCola(
      [cosa('pedir', 'pedir', { turno: 'T-lucia' })],
      () =>
        Promise.resolve({
          ok: false,
          error: { ...ERRORES.ya_hecho, detalle: { porque: 'Las croquetas están agotadas.' } },
        }),
      () => 61_000,
      a.al,
    );
    expect(a.fallos).toEqual([['pedir', 'Las croquetas están agotadas.']]);
  });

  it('marchar lo que ya marchó otro no es un fallo', async () => {
    const a = apuntes();
    await subirLaCola(
      [cosa('marchar', 'marchar', { turno: 'T-lucia' })],
      () =>
        Promise.resolve({
          ok: false,
          error: { ...ERRORES.ya_hecho, detalle: { yaMarchado: true } },
        }),
      () => 61_000,
      a.al,
    );
    expect([a.subidas, a.fallos]).toEqual([['marchar'], []]);
  });
});
