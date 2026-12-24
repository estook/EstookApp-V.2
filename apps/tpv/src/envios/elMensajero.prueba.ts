import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LineaNueva } from '../logica/comanda.ts';
import { guardarBorrador, leerBorrador } from '../logica/comanda.ts';
import {
  crearElMensajero,
  type ComoAcabo,
  type ElMensajero,
  type LoQueContesta,
  type LoQueNecesita,
} from './elMensajero.ts';
import {
  apuntarEnvio,
  esperarALosEnvios,
  lasMesasQueEsperan,
  losDeLaMesa,
  losEnvios,
  olvidarElFallo,
  vaciarLosEnvios,
  volverALeerLosEnvios,
  type Envio,
} from './losEnvios.ts';

/**
 * **Mandar y marchar, por detrás** (0215): los cortes a medias, la respuesta que no llega, el doble toque,
 * el «no» de Estook y la app recargada, sin pantalla y con el reloj en la mano.
 */

const MESA_4 = '44444444-4444-4444-8444-444444444444';
const MESA_7 = '77777777-7777-4777-8777-777777777777';

const linea = (id: string, nombre = 'Croquetas'): LineaNueva => ({
  id,
  platoId: `plato-${id}`,
  menuId: null,
  parteDe: null,
  nombre,
  cantidad: 1,
  precioCentimos: 800,
  destino: 'cocina',
  pase: 1,
  nota: null,
});

let numero = 0;
function envio(lo: Partial<Envio> & Pick<Envio, 'que' | 'cuentaId'>): Envio {
  numero += 1;
  const lineas = lo.lineas ?? [];
  return {
    id: `envio-${String(numero)}`,
    titulo: lo.cuentaId === MESA_4 ? 'Mesa 4' : 'Mesa 7',
    entrada: { cuenta_id: lo.cuentaId },
    lineas,
    platos: lineas.map((l) => l.id),
    pase: null,
    quien: { id: 'sara', nombre: 'Sara' },
    turno: 'el-turno-de-sara',
    hechoEn: Date.now(),
    ...lo,
  };
}
const mandar = (cuentaId: string, ...lineas: LineaNueva[]) =>
  envio({ que: 'mandar', cuentaId, lineas });
const marchar = (cuentaId: string, pase: number) => envio({ que: 'marchar', cuentaId, pase });

const BIEN: LoQueContesta = { ok: true, datos: { aCocina: 1 } };
const mal = (codigo: string, detalle?: Record<string, unknown>): LoQueContesta => ({
  ok: false,
  error: {
    codigo,
    quePasa: 'No se puede.',
    queSePuedeHacer: 'Míralo.',
    boton: null,
    ...(detalle === undefined ? {} : { detalle }),
  },
});
const SIN_RED = mal('sin_conexion');

/** Una puerta que se abre cuando la prueba quiere. */
function puerta<T>() {
  let abrir: (v: T) => void = () => undefined;
  const espera = new Promise<T>((r) => {
    abrir = r;
  });
  return { espera, abrir };
}

let mensajero: ElMensajero;
let acabados: { id: string; como: ComoAcabo }[];
let salidas: string[];

function conEsto(lo: Partial<LoQueNecesita>): void {
  mensajero = crearElMensajero({
    mandar: (e) => {
      salidas.push(e.id);
      return Promise.resolve(BIEN);
    },
    hayInternet: () => Promise.resolve(true),
    releer: () => Promise.resolve(),
    guardarSinInternet: () => Promise.resolve(false),
    alAcabar: (e, como) => {
      acabados.push({ id: e.id, como });
    },
    esperar: (ms) =>
      new Promise((r) => {
        setTimeout(r, ms);
      }),
    ahora: () => Date.now(),
    ...lo,
  });
  mensajero.empezar();
}

beforeEach(() => {
  const almacen = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => almacen.get(k) ?? null,
      setItem: (k: string, v: string) => {
        almacen.set(k, v);
      },
      removeItem: (k: string) => {
        almacen.delete(k);
      },
    },
  });
  vi.useFakeTimers();
  volverALeerLosEnvios();
  vaciarLosEnvios();
  acabados = [];
  salidas = [];
});
afterEach(() => {
  mensajero.parar();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pasa = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('en su orden', () => {
  it('lo de una mesa va de uno en uno; otra mesa no espera', async () => {
    const lenta = puerta<LoQueContesta>();
    const primero = mandar(MESA_4, linea('a'));
    conEsto({
      mandar: (e) => {
        salidas.push(e.id);
        return e.id === primero.id ? lenta.espera : Promise.resolve(BIEN);
      },
    });
    const segundo = marchar(MESA_4, 2);
    const otra = mandar(MESA_7, linea('b'));
    apuntarEnvio(primero);
    apuntarEnvio(segundo);
    apuntarEnvio(otra);
    await pasa(3_000);
    expect(salidas).toEqual([primero.id, otra.id]);
    expect(acabados.map((a) => a.id)).toEqual([otra.id]);
    expect(losDeLaMesa(MESA_4)).toHaveLength(2);
    lenta.abrir(BIEN);
    await pasa(10);
    expect(salidas).toEqual([primero.id, otra.id, segundo.id]);
    expect(losEnvios().pendientes).toEqual([]);
  });

  it('cobrar o liberar esperan a lo de su mesa, y solo a lo de su mesa', async () => {
    const lenta = puerta<LoQueContesta>();
    conEsto({ mandar: () => lenta.espera });
    apuntarEnvio(mandar(MESA_4, linea('a')));
    expect(lasMesasQueEsperan('cobrar', { cuenta_id: MESA_4 })).toEqual([MESA_4]);
    expect(lasMesasQueEsperan('juntar_mesas', { cuenta_id: MESA_7, con: MESA_4 })).toEqual([
      MESA_4,
    ]);
    expect(lasMesasQueEsperan('cobrar', { cuenta_id: MESA_7 })).toEqual([]);
    expect(lasMesasQueEsperan('ya_voy', { cuenta_id: MESA_4 })).toEqual([]);
    let como = '';
    void esperarALosEnvios((e) => e.cuentaId === MESA_4, 20_000).then((c) => {
      como = c;
    });
    await pasa(5_000);
    expect(como).toBe('');
    lenta.abrir(BIEN);
    await pasa(10);
    expect(como).toBe('llego');
  });

  it('y no se quedan pilladas: pasado el tope, lo dice', async () => {
    conEsto({ mandar: () => new Promise(() => undefined) });
    apuntarEnvio(mandar(MESA_4, linea('a')));
    const como = esperarALosEnvios(() => true, 20_000);
    await pasa(20_001);
    expect(await como).toBe('tarda');
  });
});

describe('nada dos veces', () => {
  it('el doble toque es uno: los mismos platos, o el mismo pase', async () => {
    const lenta = puerta<LoQueContesta>();
    conEsto({
      mandar: (e) => {
        salidas.push(e.id);
        return lenta.espera;
      },
    });
    expect(apuntarEnvio(mandar(MESA_4, linea('a')))).toBe(true);
    expect(apuntarEnvio(mandar(MESA_4, linea('a')))).toBe(false);
    expect(apuntarEnvio(marchar(MESA_4, 2))).toBe(true);
    expect(apuntarEnvio(marchar(MESA_4, 2))).toBe(false);
    expect(apuntarEnvio(marchar(MESA_4, 3))).toBe(true);
    lenta.abrir(BIEN);
    await pasa(10);
    expect(salidas).toHaveLength(3);
  });

  it('la respuesta que no llega se repite con la misma clave', async () => {
    const claves: string[] = [];
    conEsto({
      mandar: (e) => {
        claves.push(e.id);
        return Promise.resolve(claves.length < 3 ? SIN_RED : BIEN);
      },
    });
    const uno = mandar(MESA_4, linea('a'));
    apuntarEnvio(uno);
    await pasa(10_000);
    expect(claves).toEqual([uno.id, uno.id, uno.id]);
    expect(acabados).toEqual([{ id: uno.id, como: { como: 'llego', datos: { aCocina: 1 } } }]);
    expect(leerBorrador(MESA_4)).toEqual([]);
  });

  it('marchar lo que ya está marchado es lo que se quería', async () => {
    conEsto({ mandar: () => Promise.resolve(mal('ya_hecho', { yaMarchado: true })) });
    apuntarEnvio(marchar(MESA_4, 2));
    await pasa(10);
    expect(acabados[0]?.como.como).toBe('llego');
    expect(losEnvios().fallidos).toEqual([]);
  });
});

describe('sin internet de verdad', () => {
  it('un parpadeo no lo es; si tampoco contesta otra pregunta, pasa a la cola en su orden', async () => {
    const guardados: string[][] = [];
    const uno = mandar(MESA_4, linea('a'));
    const dos = marchar(MESA_4, 2);
    let preguntas = 0;
    conEsto({
      mandar: (e) => {
        salidas.push(e.id);
        return Promise.resolve(SIN_RED);
      },
      hayInternet: () => {
        preguntas += 1;
        return Promise.resolve(false);
      },
      guardarSinInternet: (envios) => {
        // Siguen apuntados hasta estar guardados: un corte aquí no los pierde.
        expect(losDeLaMesa(MESA_4)).toHaveLength(2);
        guardados.push(envios.map((e) => e.id));
        return Promise.resolve(true);
      },
    });
    apuntarEnvio(uno);
    apuntarEnvio(dos);
    await pasa(500);
    expect(preguntas).toBe(0);
    await pasa(2_000);
    expect(salidas).toEqual([uno.id, uno.id]);
    expect(guardados).toEqual([[uno.id, dos.id]]);
    expect(acabados.map((a) => a.como)).toEqual([
      { como: 'guardado', porLaCaja: true },
      { como: 'guardado', porLaCaja: true },
    ]);
    expect(losEnvios()).toEqual({ pendientes: [], fallidos: [] });
  });

  it('con internet y sin que llegue, lo dice a los ocho segundos y sigue', async () => {
    let bien = false;
    conEsto({ mandar: () => Promise.resolve(bien ? BIEN : SIN_RED) });
    apuntarEnvio(mandar(MESA_4, linea('a')));
    await pasa(7_000);
    expect(losEnvios().pendientes[0]?.tarda).toBeUndefined();
    await pasa(2_000);
    expect(losEnvios().pendientes[0]?.tarda).toBe(true);
    bien = true;
    await pasa(10_000);
    expect(losEnvios().pendientes).toEqual([]);
  });
});

describe('un «no» de Estook', () => {
  it('los platos vuelven a la mesa, delante de lo nuevo, y queda dicho con su mesa', async () => {
    conEsto({
      mandar: (e) => {
        salidas.push(e.id);
        // Lo que se ha apuntado mientras iba de camino.
        guardarBorrador(MESA_4, [linea('c', 'Tarta')]);
        return Promise.resolve(mal('ya_hecho', { porque: 'Las croquetas se han agotado.' }));
      },
    });
    apuntarEnvio(mandar(MESA_4, linea('a'), linea('b', 'Ensalada')));
    await pasa(10);
    expect(salidas).toHaveLength(1);
    expect(leerBorrador(MESA_4).map((l) => l.id)).toEqual(['a', 'b', 'c']);
    expect(losEnvios().fallidos).toMatchObject([
      {
        titulo: 'Mesa 4',
        platos: '1 Croquetas, 1 Ensalada',
        porque: 'Las croquetas se han agotado.',
      },
    ]);
    olvidarElFallo(losEnvios().fallidos[0]?.id ?? '');
    expect(losEnvios().fallidos).toEqual([]);
  });

  it('marchar detrás de lo que no llegó no se hace, y se dice', async () => {
    const lenta = puerta<LoQueContesta>();
    conEsto({
      mandar: (e) => {
        salidas.push(e.id);
        return lenta.espera;
      },
    });
    apuntarEnvio(mandar(MESA_4, linea('a')));
    apuntarEnvio(marchar(MESA_4, 2));
    const cobrar = esperarALosEnvios((e) => e.cuentaId === MESA_4, 20_000);
    lenta.abrir(mal('no_existe'));
    await pasa(10);
    expect(salidas).toHaveLength(1);
    expect(losEnvios().fallidos.map((f) => f.que)).toEqual(['mandar', 'marchar']);
    expect(await cobrar).toBe('no_llego');
  });

  it('un fallo nuestro se repite dos veces más, y no para siempre', async () => {
    conEsto({
      mandar: (e) => {
        salidas.push(e.id);
        return Promise.resolve(mal('fallo_nuestro'));
      },
    });
    apuntarEnvio(mandar(MESA_4, linea('a')));
    await pasa(20_000);
    expect(salidas).toHaveLength(3);
    expect(losEnvios().fallidos).toHaveLength(1);
  });

  it('volver a mandar en esa mesa quita su aviso', async () => {
    let bien = false;
    conEsto({ mandar: () => Promise.resolve(bien ? BIEN : mal('no_existe')) });
    apuntarEnvio(mandar(MESA_4, linea('a')));
    await pasa(10);
    expect(losEnvios().fallidos).toHaveLength(1);
    bien = true;
    apuntarEnvio(mandar(MESA_4, linea('a')));
    await pasa(10);
    expect(losEnvios()).toEqual({ pendientes: [], fallidos: [] });
  });
});

describe('la app se cierra o se recarga a medias', () => {
  it('al volver sigue, con la misma clave y a nombre de quien lo mandó', async () => {
    conEsto({ mandar: () => new Promise(() => undefined) });
    const uno = mandar(MESA_4, linea('a'));
    apuntarEnvio(uno);
    await pasa(100);
    mensajero.parar();
    volverALeerLosEnvios();
    const vistos: Envio[] = [];
    conEsto({
      mandar: (e) => {
        vistos.push(e);
        return Promise.resolve(BIEN);
      },
    });
    await pasa(10);
    expect(vistos).toHaveLength(1);
    expect(vistos[0]).toMatchObject({ id: uno.id, turno: 'el-turno-de-sara' });
    expect(losEnvios().pendientes).toEqual([]);
  });

  it('horas después no se manda solo a la cocina: vuelve a la mesa y se dice', async () => {
    mensajero.parar();
    apuntarEnvio({ ...mandar(MESA_4, linea('a')), hechoEn: Date.now() - 3 * 60 * 60 * 1000 });
    conEsto({});
    await pasa(10);
    expect(salidas).toEqual([]);
    expect(leerBorrador(MESA_4)).toHaveLength(1);
    expect(losEnvios().fallidos).toHaveLength(1);
  });
});
