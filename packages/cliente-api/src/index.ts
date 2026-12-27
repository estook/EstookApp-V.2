import { ERRORES, ESTOOK_NO_RESPONDE } from '@estook/dominio';
import {
  CABECERA_CORRELACION,
  CONSULTAS_POR_LOTE,
  nuevaCorrelacionId,
  type Registro,
} from '@estook/utiles';

/**
 * @estook/cliente-api · la unica salida a red del navegador (M2).
 *
 * Ninguna aplicacion hace `fetch` por su cuenta. Todo pasa por aqui, que es donde
 * viven las tres cosas que se olvidan siempre:
 *
 *   · **La correlacion.** Cada accion nace con su hilo, y ese hilo viaja hasta la
 *     base de datos y hasta el registro. Sirve para responder a «que paso
 *     exactamente cuando Sara toco ese boton».
 *   · **La idempotencia.** Todo comando lleva su clave. Si se pulsa dos veces, o
 *     si el movil reintenta al recuperar cobertura, el efecto es uno solo.
 *   · **Los errores en cristiano.** Lo que devuelve la API ya viene con que ha
 *     pasado, que se puede hacer y con que boton. Aqui no se traduce nada, se
 *     pasa tal cual a la pantalla.
 */

export {
  comoSeLlamaEsteAparato,
  elAparato,
  marcaDelAparato,
  queClaseDeAparatoEs,
} from './aparato.ts';

export const VERSION_DE_LA_API = 1;

/** Las ocho primeras cifras del hilo: se dicen por teléfono y se buscan en Sentry. */
export function laReferencia(correlacionId: string): string {
  return correlacionId.replace(/-/g, '').slice(0, 8);
}

export interface ErrorDeLaApi {
  readonly codigo: string;
  readonly quePasa: string;
  readonly queSePuedeHacer: string;
  readonly boton: { readonly texto: string; readonly accion: string } | null;
  readonly detalle?: Record<string, unknown>;
}

/**
 * Lo que devuelve una llamada. Nunca lanza por un error de negocio: los errores
 * previstos son un resultado mas, y hay que atenderlos, no cazarlos.
 */
/**
 * Un error de la API, envuelto para poder lanzarlo (M5, en este paquete desde la 0041: el admin lo necesita igual).
 *
 * ── Por qué hace falta ───────────────────────────────────────────────────────
 *
 * `@estook/cliente-api` **no lanza** por un error de negocio, y eso es
 * deliberado: «los errores previstos son un resultado más, y hay que atenderlos,
 * no cazarlos». Una respuesta trae `ok: false` con su frase en cristiano, su qué
 * se puede hacer y su botón.
 *
 * Pero TanStack Query necesita que una mutación **falle lanzando** para llamar a
 * `onError` y poner `isPending` en falso. Lanzar el error tal cual sería lanzar
 * un objeto que no es un `Error`, que es lo que prohíbe `only-throw-error`, y lo
 * prohíbe con razón: un `catch` genérico no sabría qué hacer con él y se perdería
 * la traza.
 *
 * Así que se envuelve. Un `Error` de verdad, con el mensaje puesto para que salga
 * en el registro, y el error de la API entero dentro para que la pantalla pueda
 * sacar su frase y su botón sin adivinar nada.
 */
export class FalloDeLaApi extends Error {
  readonly error: ErrorDeLaApi;

  constructor(error: ErrorDeLaApi) {
    super(error.codigo);
    this.name = 'FalloDeLaApi';
    this.error = error;
  }
}

export type Respuesta<T> =
  | { readonly ok: true; readonly datos: T; readonly correlacionId: string }
  | { readonly ok: false; readonly error: ErrorDeLaApi; readonly correlacionId: string };

export interface OpcionesDelCliente {
  readonly base: string;
  /**
   * El token de sesion, o una funcion que lo devuelva (M4).
   *
   * Se admite una funcion a proposito. El cliente se crea una vez y vive toda la
   * sesion; si el token fuera un valor fijo, al entrar habria que crear otro
   * cliente, y toda consulta que se hubiera quedado con el viejo seguiria yendo
   * sin token. Con una funcion, el cliente pregunta en cada llamada.
   */
  readonly token?: string | null | (() => string | null);
  readonly registro?: Registro;
  /** Para poder probar sin red. */
  readonly pedir?: typeof fetch;
  /**
   * Que hacer cuando el servidor dice que la sesion ha caducado.
   *
   * Vive aqui y no en cada pantalla porque puede pasar en cualquiera: la sesion
   * se puede haber cerrado desde otro aparato, o le pueden haber retirado el
   * acceso a alguien mientras tenia la aplicacion abierta. Con esto, la
   * aplicacion entera se entera de una vez.
   */
  readonly alCaducarLaSesion?: () => void;
  /**
   * **Juntar las consultas que salen a la vez** (0085). Las que se piden en el mismo
   * instante —el Panel entero al abrirse, con la campana y el chat— viajan en una
   * sola petición (`POST /consultas/varias`) y cada una recibe lo suyo, como si
   * hubiera ido sola. Una suelta sigue yendo sola.
   */
  readonly juntar?: boolean;
  /**
   * **Cuánto se espera a que conteste** (0199), en milisegundos, según el camino
   * («/comandos/cobrar»). El navegador no pone ninguno: con una raya de cobertura una
   * petición se queda colgada minutos, y la pantalla, en «Cargando». Al pasarse, es
   * como no tener conexión: quien llama ya sabe guardarlo o repetirlo con la misma
   * clave. Sin decirlo, o con nulo, se espera lo que haga falta.
   */
  readonly topeMs?: (camino: string) => number | null;
}

/** Cuánto se espera a que salgan las demás antes de mandar el lote. */
export const ESPERA_PARA_JUNTAR_MS = 8;

export interface OpcionesDeUnComando {
  /** La misma en cada reintento: es lo que hace que no se haga dos veces. */
  readonly claveDeIdempotencia?: string;
  /**
   * **Lo hecho sin conexión** (0070): cuántos milisegundos hace que se hizo, medido
   * con el reloj de este aparato entre que se hizo y que se manda. La hora la pone el
   * servidor con el suyo; de este solo cuenta la diferencia.
   */
  readonly hechoHaceMs?: number;
  /**
   * **Ya llegó a la cocina por la caja de centro** (T5 · 2 · 2, 0123): Estook no lo vuelve a
   * mandar al papel. Solo con `hechoHaceMs`.
   */
  readonly porLaCaja?: boolean;
}

export interface ClienteApi {
  consultar<T>(nombre: string, parametros?: Record<string, string>): Promise<Respuesta<T>>;
  ejecutar<T>(
    nombre: string,
    entrada: unknown,
    opciones?: OpcionesDeUnComando,
  ): Promise<Respuesta<T>>;
}

/** La cabecera de lo hecho sin conexión: la lee `servidor/api/cabeceras.ts`. */
export const CABECERA_HECHO_HACE = 'x-hecho-hace';

/** La cabecera de lo que ya llegó a la cocina por la caja: la lee `servidor/api/cabeceras.ts`. */
export const CABECERA_POR_LA_CAJA = 'x-por-la-caja';

const REGION_EN_LA_DIRECCION = 'forceFunctionRegion';
const ES_UNA_REGION = /^[a-z]{2}-[a-z]+-\d$/;

/** Dónde se recuerda la región, en el aparato (0205): con la dirección de la API a la que vale. */
const DONDE_VIVE_LA_REGION = 'estook.region';

function leerLaRegion(raiz: string): string | null {
  try {
    const [deQuien, region] = (globalThis.localStorage.getItem(DONDE_VIVE_LA_REGION) ?? '').split(
      ' ',
    );
    return deQuien === raiz && region !== undefined && ES_UNA_REGION.test(region) ? region : null;
  } catch {
    // Sin dónde guardarla (navegación privada, el programa de la caja): se aprende cada vez.
    return null;
  }
}

function guardarLaRegion(raiz: string, region: string | null): void {
  try {
    if (region === null) globalThis.localStorage.removeItem(DONDE_VIVE_LA_REGION);
    else globalThis.localStorage.setItem(DONDE_VIVE_LA_REGION, `${raiz} ${region}`);
  } catch {
    // Igual que al leerla.
  }
}

/** Donde la API dice en qué región está su base (0090). La misma en `servidor/api`. */
export const CABECERA_REGION_DE_LA_BASE = 'x-estook-region';

/**
 * Cuando la peticion no llega ni a salir.
 *
 * **Se coge del catalogo, no se escribe aqui.** Estaba copiado a mano, con su
 * propio texto, y las dos copias se separaron: la del catalogo decia una cosa y
 * esta otra, y la que veia la gente era esta. Un texto con dos duenos acaba
 * diciendo dos cosas (regla 6), y el catalogo de errores es cerrado a proposito:
 * «un error que no este aqui no existe».
 */
const ERROR_SIN_RED: ErrorDeLaApi = ERRORES.sin_conexion;

/** Si contestó algo que no es Estook, o Estook dice que su base no va (0220): hay internet, y no es el local. */
export function esEstookQuienNoResponde(error: ErrorDeLaApi): boolean {
  return error.quePasa === ESTOOK_NO_RESPONDE.quePasa;
}

/**
 * **Lo que contesta lo que hay delante de Estook cuando Estook está caído** (0219). Hay internet, pero
 * nadie nuestro ha contestado: se hace lo mismo que sin conexión, y el TPV sigue solo.
 */
const CAIDO_POR_DELANTE = new Set([502, 503, 504]);

export function crearCliente(opciones: OpcionesDelCliente): ClienteApi {
  const pedir = opciones.pedir ?? fetch;
  const raiz = opciones.base.replace(/\/+$/, '');

  /**
   * **La región de la base, en cuanto la API la dice** (repaso del 16-oct, 0090).
   *
   * La función de Supabase corre donde está quien llama (París, desde España) y la
   * base está en Irlanda: cada viaje a la base cruzaba Europa. La API dice en cada
   * respuesta dónde está su base y, desde ahí, se le pide que corra a su lado con
   * `x-region` (Supabase, «Regional invocation»). Una API de antes no lo dice y no se
   * pide nada. Si algún día la cabecera no la dejara pasar, la petición fallaría por
   * red: entonces se olvida y se repite sin ella.
   *
   * **Y se recuerda en el aparato** (0205): cada vez que se abría la app, la primera petición —la de
   * saber quién eres, la que espera toda la pantalla— volvía a ir a París, y allí la función estaba casi
   * siempre dormida: despertarla cuesta cerca de un segundo.
   */
  let region: string | null = leerLaRegion(raiz);
  const recordarLaRegion = (nueva: string | null) => {
    if (nueva === region) return;
    region = nueva;
    guardarLaRegion(raiz, nueva);
  };

  const elTokenDeAhora = () =>
    typeof opciones.token === 'function' ? opciones.token() : opciones.token;

  /**
   * El servidor ha dicho que la sesión con la que se preguntó no vale. **Solo cuenta si es la de
   * ahora** (0228): lo que se pidió antes de salir contesta después, y no puede sacar a quien ya ha
   * vuelto a entrar, ni vaciar otra vez lo que la pantalla de entrar acaba de pedir.
   */
  const laSesionYaNoVale = (conElToken: string | null | undefined) => {
    if (conElToken === elTokenDeAhora()) opciones.alCaducarLaSesion?.();
  };

  async function llamar<T>(
    metodo: 'GET' | 'POST',
    camino: string,
    cuerpo: unknown,
    cabecerasExtra: Record<string, string>,
    // El código HTTP, para quien lo necesite: el lote, para saber si la API lo conoce.
    alResponder?: (estado: number) => void,
  ): Promise<Respuesta<T>> {
    // Cada llamada nace con su hilo, aunque la sesion sea la misma.
    const correlacionId = nuevaCorrelacionId();

    const cabeceras: Record<string, string> = {
      [CABECERA_CORRELACION]: correlacionId,
      ...cabecerasExtra,
    };

    // Desde M4 la identidad no se declara, se demuestra: va el token de sesion en
    // la cabecera estandar, y el servidor lo resuelve contra `estook.sesion`.
    const token = elTokenDeAhora();
    if (token) cabeceras['authorization'] = `Bearer ${token}`;

    if (cuerpo !== undefined) cabeceras['content-type'] = 'application/json';

    const conRegion = region;
    if (conRegion !== null) cabeceras['x-region'] = conRegion;

    const tope = opciones.topeMs?.(camino.split('?')[0] ?? camino) ?? null;
    const corte = tope === null ? null : new AbortController();
    const elReloj =
      corte === null || tope === null
        ? null
        : setTimeout(() => {
            corte.abort();
          }, tope);
    const sinTope = () => {
      if (elReloj !== null) clearTimeout(elReloj);
    };

    let respuesta: Response;
    try {
      // **La región, también en la dirección** (0205). Antes de cada dirección nueva el navegador
      // pregunta si puede (un `OPTIONS`), y esa pregunta no lleva cabeceras: iba siempre a París, a
      // despertar otra función. En la dirección sí la lleva (Supabase, «forceFunctionRegion»). Solo en
      // los `POST`: un `GET` lee lo que va detrás de la «?» como suyo.
      const donde =
        metodo === 'POST' && conRegion !== null ? `?${REGION_EN_LA_DIRECCION}=${conRegion}` : '';
      respuesta = await pedir(`${raiz}/v${VERSION_DE_LA_API}${camino}${donde}`, {
        method: metodo,
        headers: cabeceras,
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
        ...(corte === null ? {} : { signal: corte.signal }),
      });
    } catch {
      sinTope();
      // Cortada por el tope no se repite sin la región: sería esperar dos veces lo mismo.
      if (conRegion !== null && corte?.signal.aborted !== true) {
        recordarLaRegion(null);
        return llamar<T>(metodo, camino, cuerpo, cabecerasExtra, alResponder);
      }
      opciones.registro?.aviso('sin conexion con la API', { camino });
      return { ok: false, error: ERROR_SIN_RED, correlacionId };
    }

    const dicha = respuesta.headers.get(CABECERA_REGION_DE_LA_BASE);
    if (dicha !== null && ES_UNA_REGION.test(dicha)) recordarLaRegion(dicha);

    alResponder?.(respuesta.status);

    const devuelto = (await respuesta.json().catch(() => null)) as {
      datos?: T;
      error?: ErrorDeLaApi;
    } | null;
    sinTope();
    // **No ha contestado Estook, sino lo que hay delante** (0205): si es que esa región está caída, la
    // siguiente va por donde quiera Supabase, en vez de insistir en ella.
    if (respuesta.status >= 500 && devuelto === null) recordarLaRegion(null);
    // Empezó a contestar y se quedó a medias: no se sabe qué decía, así que no se da por bueno.
    if (devuelto === null && corte?.signal.aborted === true) {
      opciones.registro?.aviso('la API ha tardado demasiado', { camino });
      return { ok: false, error: ERROR_SIN_RED, correlacionId };
    }

    if (CAIDO_POR_DELANTE.has(respuesta.status) && devuelto?.error?.quePasa === undefined) {
      opciones.registro?.aviso('Estook no responde', { camino, estado: respuesta.status });
      return { ok: false, error: ESTOOK_NO_RESPONDE, correlacionId };
    }

    if (!respuesta.ok || devuelto?.error) {
      const error = devuelto?.error ?? {
        codigo: 'fallo_nuestro',
        quePasa: 'Se nos ha roto algo por dentro.',
        queSePuedeHacer:
          'No es cosa tuya y no has perdido nada. Ya lo estamos viendo; inténtalo en un minuto.',
        boton: { texto: 'Reintentar', accion: 'reintentar' },
      };
      opciones.registro?.aviso('la API ha dicho que no', { codigo: error.codigo, camino });

      // La sesion ha caducado, o se ha cerrado desde otro aparato, o le han
      // retirado el acceso a quien la tenia abierta. Se avisa una vez, arriba, en
      // vez de que cada pantalla tenga que acordarse.
      if (error.codigo === 'sin_sesion') laSesionYaNoVale(token);

      // **Lo que se nos rompe lleva su código** (Richi, 6-dic: «un número de identificación del
      // error para que lo sepas»): el principio de su hilo, que va en el aviso de Sentry como
      // `correlacion_id`. Quien lo ve lo puede decir, y con él se encuentra el fallo entero.
      if (error.codigo === 'fallo_nuestro') {
        return {
          ok: false,
          error: {
            ...error,
            detalle: { ...error.detalle, referencia: laReferencia(correlacionId) },
          },
          correlacionId,
        };
      }
      return { ok: false, error, correlacionId };
    }

    return { ok: true, datos: devuelto?.datos as T, correlacionId };
  }

  function consultarSuelta<T>(nombre: string, parametros: Record<string, string>) {
    const query = new URLSearchParams(parametros).toString();
    return llamar<T>('GET', `/consultas/${nombre}${query ? `?${query}` : ''}`, undefined, {});
  }

  // ── Las consultas juntas (0085) ────────────────────────────────────────────
  //
  // Lo que se pide en el mismo instante espera unos milisegundos en la cola y sale
  // en una sola petición. Si la API desplegada todavía no conoce el lote —la web se
  // publica al fusionar, y la API se despliega después—, contesta «no existe» y a
  // partir de ahí todo va suelto, como antes: nada deja de funcionar por el orden.

  interface EnLaCola {
    readonly nombre: string;
    readonly parametros: Record<string, string>;
    readonly contestar: (respuesta: Respuesta<unknown>) => void;
  }
  let cola: EnLaCola[] = [];
  let reloj: ReturnType<typeof setTimeout> | null = null;
  let laApiNoJunta = false;

  async function mandarElLote(lote: readonly EnLaCola[]): Promise<void> {
    // **Una sola también va por aquí en cuanto se sabe la región** (0205): es siempre la misma dirección,
    // y el navegador no vuelve a preguntar si puede. Suelta, cada mesa que se abría era una dirección
    // nueva, con su pregunta por delante.
    if ((lote.length === 1 && region === null) || laApiNoJunta) {
      await Promise.all(
        lote.map(async (una) => {
          una.contestar(await consultarSuelta(una.nombre, una.parametros));
        }),
      );
      return;
    }

    let estado = 0;
    const token = elTokenDeAhora();
    const juntas = await llamar<readonly { datos?: unknown; error?: ErrorDeLaApi }[]>(
      'POST',
      '/consultas/varias',
      { consultas: lote.map(({ nombre, parametros }) => ({ nombre, parametros })) },
      {},
      (elEstado) => {
        estado = elEstado;
      },
    );

    if (!juntas.ok) {
      // Sin red, o sin sesión: a cada una, lo mismo, que es lo que le habría pasado sola.
      if (juntas.error.codigo === 'sin_conexion' || juntas.error.codigo === 'sin_sesion') {
        for (const una of lote) una.contestar(juntas);
        return;
      }
      // Una API de antes del lote no tiene la ruta (404): se recuerda, y desde ahora
      // todo va suelto. Cualquier otro no del lote entero, esta vez sueltas.
      if (estado === 404) laApiNoJunta = true;
      await Promise.all(
        lote.map(async (una) => {
          una.contestar(await consultarSuelta(una.nombre, una.parametros));
        }),
      );
      return;
    }

    let caducada = false;
    for (const [i, una] of lote.entries()) {
      const suya = juntas.datos[i];
      if (suya !== undefined && suya.error === undefined) {
        una.contestar({ ok: true, datos: suya.datos, correlacionId: juntas.correlacionId });
        continue;
      }
      const error = suya?.error ?? ERRORES.fallo_nuestro;
      opciones.registro?.aviso('la API ha dicho que no', {
        codigo: error.codigo,
        camino: `/consultas/${una.nombre}`,
      });
      if (error.codigo === 'sin_sesion') caducada = true;
      una.contestar({ ok: false, error, correlacionId: juntas.correlacionId });
    }
    // Una vez, aunque lo digan todas: es la misma sesión.
    if (caducada) laSesionYaNoVale(token);
  }

  function vaciarLaCola(): void {
    reloj = null;
    const todas = cola;
    cola = [];
    for (let desde = 0; desde < todas.length; desde += CONSULTAS_POR_LOTE) {
      void mandarElLote(todas.slice(desde, desde + CONSULTAS_POR_LOTE));
    }
  }

  return {
    consultar<T>(nombre: string, parametros: Record<string, string> = {}) {
      if (opciones.juntar !== true) return consultarSuelta<T>(nombre, parametros);
      return new Promise<Respuesta<T>>((contestar) => {
        cola.push({
          nombre,
          parametros: { ...parametros },
          contestar: contestar as (respuesta: Respuesta<unknown>) => void,
        });
        reloj ??= setTimeout(vaciarLaCola, ESPERA_PARA_JUNTAR_MS);
      });
    },

    ejecutar<T>(nombre: string, entrada: unknown, opcionesDeLlamada: OpcionesDeUnComando = {}) {
      // Si no se pasa clave, se pone una. Un comando SIEMPRE lleva la suya: es lo
      // que hace que reintentar no duplique nada.
      const clave = opcionesDeLlamada.claveDeIdempotencia ?? nuevaCorrelacionId();
      const hace = opcionesDeLlamada.hechoHaceMs;
      return llamar<T>('POST', `/comandos/${nombre}`, entrada, {
        'x-idempotencia': clave,
        ...(hace === undefined
          ? {}
          : { [CABECERA_HECHO_HACE]: String(Math.max(0, Math.trunc(hace))) }),
        ...(hace !== undefined && opcionesDeLlamada.porLaCaja === true
          ? { [CABECERA_POR_LA_CAJA]: '1' }
          : {}),
      });
    },
  };
}
