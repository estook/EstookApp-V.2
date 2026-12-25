import { describe, expect, it } from 'vitest';
import { crearApi, NUESTROS_ORIGENES, RAIZ_DE_LA_API, TOPE_DE_UNA_PETICION } from './index.ts';
import {
  crearDespachador,
  ponerElAvisadorDeFallos,
  type Contexto,
  type Puertos,
} from '../aplicacion/index.ts';
import { CABECERA_IDEMPOTENCIA, tokenDeLaCabecera } from './cabeceras.ts';
import { porQueNoSeAtiende, versionSoportada, VERSION_ACTUAL } from './version.ts';

/**
 * M2 · la API entera, de punta a punta.
 *
 * Se prueba con puertos de mentira, sin base de datos: lo que se comprueba aquí
 * es el transporte, el versionado, la idempotencia y que **ningún error se
 * escapa sin pasar por el catálogo en cristiano**.
 *
 * Lo que toca la base de datos de verdad se prueba aparte, en
 * `base-de-datos/pruebas/`.
 */

/** Puertos falsos que recuerdan lo que pasó, para poder mirarlo después. */
/**
 * Un `sql` que no toca nada y devuelve vacio.
 *
 * Aqui no hay base de datos a proposito: lo que se prueba es el despachador. Con
 * `null` las operaciones que pasan la puerta reventaban con un TypeError y no se
 * podia distinguir «la puerta la dejo pasar» de «la puerta la paro». Con esto,
 * pasar la puerta y no encontrar datos es lo normal.
 */
const SQL_VACIO = (() => Promise.resolve([])) as unknown as Contexto['sql'];

function puertosDeMentira() {
  const claves = new Map<string, { huella: string; respuesta: unknown }>();
  const ejecutados: string[] = [];

  const puertos: Puertos = {
    enTransaccion: (quien, hacer) =>
      hacer({
        sql: SQL_VACIO,
        // Con puertos de mentira no hay a quien resolver el token, asi que se
        // devuelve una sesion si trae token y ninguna si no. Es exactamente lo
        // que hace la de verdad, sin base de datos.
        personaId: quien.tokenDeSesion === null ? null : 'una-persona',
        sesion:
          quien.tokenDeSesion === null
            ? null
            : {
                id: 'una-sesion',
                personaId: 'una-persona',
                organizacionId: 'una-organizacion',
                localId: 'un-local',
                dobleFactorSuperado: true,
                debeCambiarClave: false,
                esDemostracion: false,
                paraAdmin: false,
              },
        // M5. La API es transporte: no toca ficheros, así que aquí no hay almacén.
        almacen: null,
        google: null,
        correo: null,
        identidadDeGoogle: null,
        pagos: null,
        pdf: null,
        movil: null,
        correlacionId: quien.correlacionId,
        desde: null,
        ahora: new Date(Date.UTC(2026, 8, 1, 12, 0, 0)),
      }),

    recordar: (_contexto, clave, comando, entrada) => {
      const guardada = claves.get(clave);
      if (!guardada) return Promise.resolve({ estado: 'nueva' as const });
      const huella = `${comando}:${JSON.stringify(entrada)}`;
      if (guardada.huella !== huella) {
        return Promise.resolve({ estado: 'clave_reutilizada' as const });
      }
      return Promise.resolve({ estado: 'repetida' as const, respuesta: guardada.respuesta });
    },

    anotar: (_contexto, clave, comando, entrada, respuesta) => {
      claves.set(clave, { huella: `${comando}:${JSON.stringify(entrada)}`, respuesta });
      return Promise.resolve();
    },
  };

  return { puertos, claves, ejecutados };
}

function api() {
  const { puertos, claves } = puertosDeMentira();
  return { app: crearApi(crearDespachador(puertos)), claves };
}

async function cuerpoDe(respuesta: Response) {
  return (await respuesta.json()) as { datos?: unknown; error?: { codigo: string } };
}

describe('el versionado, con compatibilidad hacia atras', () => {
  it('la version de ahora se atiende', () => {
    expect(versionSoportada(VERSION_ACTUAL)).toBe(true);
  });

  it('una version del futuro no, y se explica por que', () => {
    expect(versionSoportada(VERSION_ACTUAL + 1)).toBe(false);
    expect(porQueNoSeAtiende(VERSION_ACTUAL + 1)).toMatch(/se haya adelantado/i);
  });

  it('una demasiado antigua tampoco, y se dice que actualice sin perder nada', () => {
    expect(versionSoportada(0)).toBe(false);
    expect(porQueNoSeAtiende(0)).toMatch(/no has perdido nada/i);
  });

  it('la API responde con un error en cristiano, no con un numero pelado', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v99/consultas/mis_locales');
    const cuerpo = await cuerpoDe(respuesta);
    expect(cuerpo.error?.codigo).toBe('faltan_datos');
  });
});

describe('la salud', () => {
  it('dice que esta en pie y con que version', async () => {
    const { app } = api();
    const cuerpo = await cuerpoDe(await api().app.request('/api/salud'));
    expect(cuerpo.datos).toEqual({
      estado: 'en pie',
      version: VERSION_ACTUAL,
      movil: false,
      sentry: false,
    });
    expect(app).toBeDefined();
  });

  /** La base, como contesta el reloj de cada hora; o caída, con lo que dice su librería. */
  function conLaBase(reloj: 'late' | 'parado' | 'caida') {
    const { puertos } = puertosDeMentira();
    const sql = (() =>
      Promise.resolve([{ reciente: reloj === 'late' }])) as unknown as Contexto['sql'];
    return crearApi(
      crearDespachador({
        ...puertos,
        enTransaccion: (quien, hacer) =>
          reloj === 'caida'
            ? Promise.reject(Object.assign(new Error('caída'), { code: 'CONNECT_TIMEOUT' }))
            : puertos.enTransaccion(quien, (contexto) => hacer({ ...contexto, sql })),
      }),
    );
  }

  it('entera: en verde solo si la base contesta y el reloj ha latido (0219)', async () => {
    const mirar = async (como: 'late' | 'parado' | 'caida') => {
      const respuesta = await conLaBase(como).request('/api/salud/entera');
      return { estado: respuesta.status, ...((await cuerpoDe(respuesta)).datos as object) };
    };
    expect(await mirar('late')).toEqual({ estado: 200, api: true, base: true, reloj: true });
    expect(await mirar('parado')).toEqual({ estado: 503, api: true, base: true, reloj: false });
    expect(await mirar('caida')).toEqual({ estado: 503, api: true, base: false, reloj: false });
  });

  it('con la base caída se dice sin conexión, no un fallo nuestro: el TPV sigue solo (0219)', async () => {
    const suelta = await conLaBase('caida').request('/api/v1/consultas/mis_locales', {
      headers: { authorization: 'Bearer uno' },
    });
    expect(suelta.status).toBe(503);
    expect((await cuerpoDe(suelta)).error).toMatchObject({
      codigo: 'sin_conexion',
      quePasa: 'Estook no responde.',
    });
  });

  it('dice si los avisos al móvil están encendidos, sin enseñar ninguna clave (0070)', async () => {
    const { puertos } = puertosDeMentira();
    const app = crearApi(crearDespachador({ ...puertos, movilEncendido: true }));
    const cuerpo = await cuerpoDe(await app.request('/api/salud'));
    expect(cuerpo.datos).toEqual({
      estado: 'en pie',
      version: VERSION_ACTUAL,
      movil: true,
      sentry: false,
    });
  });

  it('dice si sus fallos llegan a Sentry, sin enseñar el DSN (repaso del 10-oct · 0082)', async () => {
    ponerElAvisadorDeFallos({ avisar: () => Promise.resolve() });
    try {
      const cuerpo = await cuerpoDe(await api().app.request('/api/salud'));
      expect(cuerpo.datos).toMatchObject({ sentry: true });
    } finally {
      ponerElAvisadorDeFallos(null);
    }
  });

  it('un fallo no previsto llega a quien avisa, con su hilo, y a quien llama le sale en cristiano', async () => {
    const avisados: { mensaje: string; correlacionId: string | null }[] = [];
    ponerElAvisadorDeFallos({
      avisar: (_fallo, datos) => {
        avisados.push(datos);
        return Promise.resolve();
      },
    });
    try {
      const app = crearApi(crearDespachador(puertosDeMentira().puertos));
      app.get('/romper', () => {
        throw new Error('se ha roto');
      });
      const respuesta = await app.request('/api/romper');
      expect((await cuerpoDe(respuesta)).error?.codigo).toBe('fallo_nuestro');
      expect(avisados).toHaveLength(1);
      expect(avisados[0]?.mensaje).toBe('fallo no previsto en la API');
      expect(avisados[0]?.correlacionId).toEqual(expect.any(String));
    } finally {
      ponerElAvisadorDeFallos(null);
    }
  });
});

/**
 * ── Esto no es una prueba de adorno ──────────────────────────────────────────
 *
 * El primer despliegue que llego a completarse contestaba `404` a todo. La
 * funcion estaba viva y Hono respondiendo; lo que pasaba es que Supabase sirve
 * las funciones en `/functions/v1/<nombre>/...` y **le pasa a la funcion la ruta
 * con su propio nombre delante**, asi que llegaba `/api/salud` a una API que
 * solo conocia `/salud`.
 *
 * Es de los errores mas desconcertantes que hay: parece que no esta desplegada
 * cuando lo esta y funciona. Asi que queda fijado en una prueba, en los dos
 * sentidos: que la raiz es la que Supabase manda, y que sin ella no hay nada.
 */
describe('la raiz que impone Supabase', () => {
  it('todo cuelga de /api, que es lo que llega desplegado', async () => {
    const { app } = api();
    expect((await app.request('/api/salud')).status).toBe(200);
  });

  it('y sin ella no responde nadie, que es como se descubrio', async () => {
    const { app } = api();
    expect((await app.request('/salud')).status).toBe(404);
  });
});

describe('lo que no existe', () => {
  it('una consulta que no esta en el catalogo', async () => {
    const { app } = api();
    const cuerpo = await cuerpoDe(await app.request('/api/v1/consultas/inventada'));
    expect(cuerpo.error?.codigo).toBe('no_existe');
  });

  it('un comando que no esta en el catalogo', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/comandos/inventado', {
      method: 'POST',
      headers: { [CABECERA_IDEMPOTENCIA]: 'una-clave' },
      body: '{}',
    });
    expect((await cuerpoDe(respuesta)).error?.codigo).toBe('no_existe');
  });
});

describe('varias consultas en una petición (0085)', () => {
  function enLote(cuerpo: unknown, conToken = true) {
    const { app } = api();
    return app.request('/api/v1/consultas/varias', {
      method: 'POST',
      headers: conToken ? { authorization: 'Bearer un-token' } : {},
      body: JSON.stringify(cuerpo),
    });
  }

  it('contesta una lista, cada una con sus datos o su error en cristiano', async () => {
    const respuesta = await enLote({
      consultas: [{ nombre: 'inventada' }, { nombre: 'un_local', parametros: { id: 'no' } }],
    });
    expect(respuesta.status).toBe(200);
    const cuerpo = (await respuesta.json()) as {
      datos: { error?: { codigo: string; quePasa: string } }[];
    };
    expect(cuerpo.datos.map((d) => d.error?.codigo)).toEqual(['no_existe', 'faltan_datos']);
    expect(cuerpo.datos[0]?.error?.quePasa).not.toBe('');
  });

  it('sin decir quién pregunta, ninguna dice nada', async () => {
    const respuesta = await enLote({ consultas: [{ nombre: 'mis_locales' }] }, false);
    const cuerpo = (await respuesta.json()) as { datos: { error?: { codigo: string } }[] };
    expect(cuerpo.datos[0]?.error?.codigo).toBe('sin_sesion');
  });

  it('es POST /consultas/varias, y no tapa las consultas sueltas ni los comandos', async () => {
    const { app } = api();
    const otra = await app.request('/api/v1/consultas/otra', { method: 'POST', body: '{}' });
    expect((await cuerpoDe(otra)).error?.codigo).toBe('no_existe');
    const suelta = await app.request('/api/v1/consultas/inventada');
    expect((await cuerpoDe(suelta)).error?.codigo).toBe('no_existe');
  });

  it('lo que no es una lista de consultas no pasa', async () => {
    for (const malo of [
      null,
      {},
      { consultas: [] },
      { consultas: [{ nombre: '' }] },
      { consultas: [{ nombre: 'mis_locales', parametros: { dias: 7 } }] },
      { consultas: Array.from({ length: 25 }, () => ({ nombre: 'mis_locales' })) },
    ]) {
      const respuesta = await enLote(malo);
      expect((await cuerpoDe(respuesta)).error?.codigo, JSON.stringify(malo)).toBe('faltan_datos');
    }
  });
});

describe('todo comando necesita su clave', () => {
  it('sin la cabecera de idempotencia no se ejecuta nada', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/comandos/cambiar_mi_idioma', {
      method: 'POST',
      body: JSON.stringify({ idioma: 'ca', version: 1 }),
    });
    const cuerpo = await cuerpoDe(respuesta);
    expect(cuerpo.error?.codigo).toBe('faltan_datos');
  });
});

describe('la validacion de lo que llega', () => {
  it('un idioma que no existe se rechaza antes de tocar nada', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/comandos/cambiar_mi_idioma', {
      method: 'POST',
      headers: { [CABECERA_IDEMPOTENCIA]: 'clave-1', authorization: 'Bearer un-token' },
      body: JSON.stringify({ idioma: 'klingon', version: 1 }),
    });
    const cuerpo = await cuerpoDe(respuesta);
    expect(cuerpo.error?.codigo).toBe('faltan_datos');
  });

  it('y dice que campo es', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/comandos/cambiar_mi_idioma', {
      method: 'POST',
      headers: { [CABECERA_IDEMPOTENCIA]: 'clave-2', authorization: 'Bearer un-token' },
      body: JSON.stringify({ idioma: 'ca' }),
    });
    const cuerpo = (await respuesta.json()) as {
      error: { detalle: { campos: string[] } };
    };
    expect(cuerpo.error.detalle.campos).toContain('version');
  });

  it('un cuerpo que no es JSON tampoco pasa', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/comandos/cambiar_mi_idioma', {
      method: 'POST',
      headers: { [CABECERA_IDEMPOTENCIA]: 'clave-3' },
      body: 'esto no es json',
    });
    expect((await cuerpoDe(respuesta)).error?.codigo).toBe('faltan_datos');
  });
});

describe('sin decir quien pregunta no se ve nada', () => {
  it('una consulta sin persona devuelve «la sesion ha caducado»', async () => {
    const { app } = api();
    const cuerpo = await cuerpoDe(await app.request('/api/v1/consultas/mis_locales'));
    expect(cuerpo.error?.codigo).toBe('sin_sesion');
  });
});

describe('cada respuesta lleva su hilo', () => {
  it('devuelve la correlacion que se le mando', async () => {
    const { app } = api();
    const mia = '3f0c2e6a-1b4d-4a71-9c2e-8a6f5b0d1e77';
    const respuesta = await app.request('/api/v1/consultas/mis_locales', {
      headers: { 'x-correlacion-id': mia },
    });
    expect(respuesta.headers.get('x-correlacion-id')).toBe(mia);
  });

  it('y si no se manda ninguna, se crea una', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/consultas/mis_locales');
    expect(respuesta.headers.get('x-correlacion-id')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('una correlacion con formato raro se sustituye, no se propaga', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/consultas/mis_locales', {
      headers: { 'x-correlacion-id': 'esto-no-es-un-uuid' },
    });
    expect(respuesta.headers.get('x-correlacion-id')).not.toBe('esto-no-es-un-uuid');
  });
});

// ── M4 · la identidad se demuestra, no se declara ────────────────────────────

describe('el token de sesion', () => {
  it('se saca de `Authorization: Bearer`', () => {
    expect(tokenDeLaCabecera('Bearer abc123')).toBe('abc123');
    // Los navegadores y los agrupadores no respetan las mayusculas.
    expect(tokenDeLaCabecera('bearer abc123')).toBe('abc123');
    expect(tokenDeLaCabecera('BEARER abc123')).toBe('abc123');
  });

  it('y cualquier otra cosa es «no hay token», no un token a medias', () => {
    for (const raro of [
      undefined,
      '',
      'abc123',
      'Basic abc123',
      'Bearer',
      'Bearer ',
      'Bearer a b',
    ]) {
      expect(tokenDeLaCabecera(raro)).toBeNull();
    }
  });

  it('sin token, no se ve nada', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/consultas/mis_locales');
    expect(respuesta.status).toBe(401);
    expect((await cuerpoDe(respuesta)).error?.codigo).toBe('sin_sesion');
  });

  it('con token, se pasa', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/v1/consultas/mis_locales', {
      headers: { authorization: 'Bearer un-token' },
    });
    // Con puertos de mentira la consulta se rompe al llegar al SQL, pero la
    // puerta la pasa, que es lo que se comprueba.
    expect(respuesta.status).not.toBe(401);
  });

  it('**la cabecera `x-persona-id` ya no vale para nada**', async () => {
    // Es media M4: mientras estuvo puesta, cualquiera podia escribir aqui el
    // identificador de otra persona y ver sus datos llamando a la API a pelo
    // (regla 4). Si esta prueba deja de pasar, se ha vuelto a abrir esa puerta.
    const { app } = api();
    const respuesta = await app.request('/api/v1/consultas/mis_locales', {
      headers: { 'x-persona-id': '11111111-1111-1111-1111-111111111111' },
    });

    expect(respuesta.status).toBe(401);
    expect((await cuerpoDe(respuesta)).error?.codigo).toBe('sin_sesion');
  });
});

/**
 * ── El dominio propio, fijado en una prueba ──────────────────────────────────
 *
 * Estrenar `estook.com` dejo la aplicacion caida: la API solo aceptaba llamadas
 * de `estook.github.io`, porque la lista vivia en un secreto de Supabase y nadie
 * la habia cambiado. Ahora los nuestros los sabe el codigo (0036), y esta prueba
 * es lo que impide que se vuelvan a perder de vista.
 */
describe('desde donde se puede llamar', () => {
  async function preguntaDesde(origen: string) {
    const { app } = api();
    return app.request('/api/v1/consultas/mis_locales', {
      method: 'OPTIONS',
      headers: { origin: origen, 'access-control-request-method': 'GET' },
    });
  }

  it('estook.com y su www, siempre', async () => {
    for (const nuestro of NUESTROS_ORIGENES) {
      const respuesta = await preguntaDesde(nuestro);
      expect(respuesta.headers.get('access-control-allow-origin'), nuestro).toBe(nuestro);
    }
  });

  it('y cualquier otra pagina, no', async () => {
    const respuesta = await preguntaDesde('https://la-que-sea.example');
    expect(respuesta.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('las dos puertas que no traen persona (0048)', () => {
  it('un aviso que no firma Stripe se rechaza, y no se toca nada', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/stripe/aviso', {
      method: 'POST',
      body: '{"id":"evt_1","type":"invoice.paid"}',
    });
    expect(respuesta.status).toBe(403);
  });

  it('ni un aviso que no firma Verifacti (0136)', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/avisos/verifacti', {
      method: 'POST',
      headers: { 'x-webhook-signature': 'me la invento', 'x-webhook-id': 'aviso-1' },
      body: '[{"uuid":"u","estado":"Correcto"}]',
    });
    expect(respuesta.status).toBe(403);
  });

  it('un latido sin el secreto del reloj tampoco pasa', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/tareas/latir', {
      method: 'POST',
      headers: { 'x-reloj': 'me lo invento' },
    });
    expect(respuesta.status).toBe(403);
  });

  it('ni el reloj de los documentos, que existe y está cerrado (0138)', async () => {
    const { app } = api();
    const respuesta = await app.request('/api/tareas/documentos', {
      method: 'POST',
      headers: { 'x-reloj': 'me lo invento' },
    });
    expect(respuesta.status).toBe(403);
  });

  it('ni un aviso que no firma Uber, ni su reloj sin el secreto (0183)', async () => {
    const { app } = api();
    const aviso = await app.request('/api/uber/aviso', {
      method: 'POST',
      headers: { 'x-uber-signature': '0'.repeat(64) },
      body: '{"event_id":"e1","event_type":"orders.notification","meta":{"resource_id":"p1"}}',
    });
    expect(aviso.status).toBe(403);
    const reloj = await app.request('/api/tareas/uber', {
      method: 'POST',
      headers: { 'x-reloj': 'me lo invento' },
    });
    expect(reloj.status).toBe(403);
  });

  it('y la vuelta de Uber con un estado inventado no lleva a ninguna parte (0183)', async () => {
    const { app } = api();
    const vuelta = await app.request('/api/uber/vuelta?code=c&state=' + 'f'.repeat(64));
    expect(vuelta.status).toBe(400);
    expect(vuelta.headers.get('location')).toBeNull();
  });

  it('y las dos viven fuera de `/v1`, sin tapar las rutas de siempre', async () => {
    // Una ruta más que empezaba por `/v…` dejaba al enrutador sin encontrar ninguna.
    const { app } = api();
    const consulta = await app.request('/api/v1/consultas/no_existe_esta');
    expect((await cuerpoDe(consulta)).error?.codigo).toBe('no_existe');
  });
});

describe('lo que pesa una petición (la Auditoría 3, M4)', () => {
  it('más de 16 MB no entra, y se dice con su código', async () => {
    const { app } = api();
    const respuesta = await app.request(`${RAIZ_DE_LA_API}/v1/comandos/salir`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ relleno: 'x'.repeat(TOPE_DE_UNA_PETICION + 1) }),
    });
    expect(respuesta.status).toBe(413);
    expect((await cuerpoDe(respuesta)).error?.codigo).toBe('demasiado_grande');
  });

  it('lo normal sí entra', async () => {
    const { app } = api();
    const respuesta = await app.request(`${RAIZ_DE_LA_API}/salud`);
    expect(respuesta.status).toBe(200);
  });
});
