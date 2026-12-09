/**
 * Ir a Google y volver (0042).
 *
 * El paso del navegador en el flujo de «código con PKCE»: aquí se prepara un
 * verificador al azar y un `state`, se guardan en `sessionStorage` y se manda a
 * Google. Cuando Google vuelve a `estook.com/app/?code=…&state=…`, se comprueba
 * que el `state` es el que se mandó —si no, alguien ha fabricado la vuelta— y se
 * le pasan el código y el verificador a la API, que es quien los canjea con el
 * secreto del cliente.
 *
 * **Sin scripts de Google en la página**: es una navegación de ida y vuelta, así
 * que la política de seguridad no se abre (ver `identidad-de-google.ts`).
 */

import type { LlegadaDelEnlace } from '@estook/dominio';

/**
 * Dónde se guarda lo de la ida, para comprobarlo a la vuelta. Estook y Estook TPV comparten el
 * sitio (estook.com), así que cada puerta lo guarda aparte: la del TPV con su propio nombre
 * (la pausa del 8-nov, 0142).
 */
function dondeSeGuarda(): string {
  return window.location.pathname.includes('/tpv') ? 'estook.tpv.google' : 'estook.google';
}

export type IntencionConGoogle = 'entrar' | 'crear';

/**
 * **Desde la caja para Windows** (0171): el `state` de su ida empieza así. Google vuelve a
 * `estook.com/tpv/` en el navegador de Windows, y esa página, al verlo, se la devuelve a la caja con
 * `estook-tpv://google?…` (`elEnlaceParaLaCaja`). El verificador no sale de la caja.
 */
export const PREFIJO_DE_LA_CAJA = 'caja.';

interface LoGuardado {
  readonly estado: string;
  readonly verificador: string;
  readonly vuelta: string;
  readonly intencion: IntencionConGoogle;
  readonly negocio?: string;
  readonly aceptaCondiciones?: true;
  /** El código de vendedor y por dónde llegó (A3): lo que se escribió para crear la cuenta. */
  readonly llegada?: LlegadaDelEnlace;
}

export type VueltaDeGoogle =
  | {
      readonly codigo: string;
      readonly verificador: string;
      readonly redireccion: string;
      readonly intencion: IntencionConGoogle;
      readonly negocio?: string;
      readonly aceptaCondiciones?: true;
      readonly llegada?: LlegadaDelEnlace;
    }
  | { readonly fallo: string };

function base64Url(bytes: Uint8Array): string {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** La dirección a la que vuelve Google: la de la app, sin nada detrás. */
function laVuelta(): string {
  const camino = window.location.pathname.endsWith('/')
    ? window.location.pathname
    : `${window.location.pathname}/`;
  return `${window.location.origin}${camino}`;
}

export async function irAGoogle(
  clienteId: string,
  datos: {
    readonly intencion: IntencionConGoogle;
    readonly negocio?: string;
    readonly aceptaCondiciones?: true;
    readonly llegada?: LlegadaDelEnlace;
  },
  /**
   * A dónde vuelve, si no es la página en la que se está. Estook TPV vuelve siempre a su raíz
   * (`/tpv/`), que es la apuntada en Google, aunque se pulse desde otra dirección (0142).
   */
  vueltaFija?: string,
  /**
   * **En la caja para Windows** (0171): con qué abrir la ida en el navegador de Windows (el puente
   * de la caja), porque Google no deja entrar dentro del programa. Sin ella, se va en esta página.
   */
  enLaCaja?: (direccion: string) => Promise<boolean>,
): Promise<void> {
  const verificador = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const reto = base64Url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))),
  );
  const estado = `${enLaCaja === undefined ? '' : PREFIJO_DE_LA_CAJA}${base64Url(
    crypto.getRandomValues(new Uint8Array(16)),
  )}`;
  const vuelta = vueltaFija ?? laVuelta();

  const guardado: LoGuardado = { estado, verificador, vuelta, ...datos };
  try {
    window.sessionStorage.setItem(dondeSeGuarda(), JSON.stringify(guardado));
  } catch {
    // Sin poder guardar no se puede comprobar la vuelta: mejor no ir.
    throw new Error('Este navegador no deja guardar lo necesario para entrar con Google.');
  }

  const parametros = new URLSearchParams({
    client_id: clienteId,
    redirect_uri: vuelta,
    response_type: 'code',
    scope: 'openid email profile',
    state: estado,
    code_challenge: reto,
    code_challenge_method: 'S256',
    // Que Google pregunte qué cuenta usar: en una tablet compartida, la última que
    // entró no tiene por qué ser la tuya.
    prompt: 'select_account',
  });

  const ida = `https://accounts.google.com/o/oauth2/v2/auth?${parametros.toString()}`;
  if (enLaCaja === undefined) {
    window.location.assign(ida);
    return;
  }
  if (!(await enLaCaja(ida))) {
    window.sessionStorage.removeItem(dondeSeGuarda());
    throw new Error('La caja no ha podido abrir el navegador de Windows.');
  }
}

/**
 * **En el navegador de Windows, la vuelta de una ida de la caja** (0171): el enlace que se la devuelve
 * a la caja (`estook-tpv://google?…`), o nulo si la vuelta no es de la caja. Quita el código de la
 * dirección, como siempre: aquí no sirve de nada sin el verificador, que está en la caja.
 */
export function elEnlaceParaLaCaja(): string | null {
  const parametros = new URLSearchParams(window.location.search);
  const estado = parametros.get('state');
  const codigo = parametros.get('code');
  const error = parametros.get('error');
  if (estado === null || !estado.startsWith(PREFIJO_DE_LA_CAJA)) return null;
  if (codigo === null && error === null) return null;
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
  const vuelta = new URLSearchParams({ state: estado });
  if (codigo !== null) vuelta.set('code', codigo);
  else if (error !== null) vuelta.set('error', error);
  return `estook-tpv://google?${vuelta.toString()}`;
}

/**
 * **En la caja, la vuelta que le pasa el programa** (0171): se comprueba igual que la de la web, con
 * lo guardado al irse.
 */
export function laVueltaDeGoogleEnLaCaja(
  vuelta:
    | { readonly codigo: string; readonly estado: string }
    | { readonly error: string; readonly estado: string },
): VueltaDeGoogle {
  // Una vuelta que no empezó en esta caja ni siquiera gasta la que espera: la que sí es de aquí
  // puede llegar después (un enlace de otra página no la estropea).
  let esperada: string | null = null;
  try {
    const texto = window.sessionStorage.getItem(dondeSeGuarda());
    esperada = texto === null ? null : (JSON.parse(texto) as LoGuardado).estado;
  } catch {
    esperada = null;
  }
  if (esperada === null || esperada !== vuelta.estado) {
    return {
      fallo:
        'La vuelta de Google no coincide con la que empezaste aquí. Por seguridad, vuelve a pulsar «Continuar con Google».',
    };
  }
  return comprobarLaVuelta(
    'codigo' in vuelta ? vuelta.codigo : null,
    vuelta.estado,
    'error' in vuelta ? vuelta.error : null,
  );
}

/**
 * Si se está volviendo de Google, lo que hay que mandar a la API. Nulo si no.
 *
 * Quita el `?code=…` de la dirección **siempre**, vaya bien o mal: un código de un
 * solo uso no se queda en el historial ni en una captura de pantalla.
 */
export function laVueltaDeGoogle(): VueltaDeGoogle | null {
  const parametros = new URLSearchParams(window.location.search);
  const codigo = parametros.get('code');
  const estado = parametros.get('state');
  const error = parametros.get('error');
  if (codigo === null && error === null) return null;
  // La de una ida de la caja no es de esta página: se le devuelve a la caja (`elEnlaceParaLaCaja`).
  if (estado?.startsWith(PREFIJO_DE_LA_CAJA) === true) return null;

  window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
  return comprobarLaVuelta(codigo, estado, error);
}

/** Lo de la vuelta, comprobado con lo guardado al irse; se gasta una vez. */
function comprobarLaVuelta(
  codigo: string | null,
  estado: string | null,
  error: string | null,
): VueltaDeGoogle {
  let guardado: LoGuardado | null = null;
  try {
    const texto = window.sessionStorage.getItem(dondeSeGuarda());
    window.sessionStorage.removeItem(dondeSeGuarda());
    guardado = texto === null ? null : (JSON.parse(texto) as LoGuardado);
  } catch {
    guardado = null;
  }

  if (error !== null) {
    return {
      fallo:
        error === 'access_denied'
          ? 'Has cancelado la entrada con Google. Puedes volver a intentarlo cuando quieras.'
          : 'Google no ha dejado entrar. Vuelve a intentarlo.',
    };
  }

  if (guardado === null || estado === null || estado !== guardado.estado || codigo === null) {
    return {
      fallo:
        'La vuelta de Google no coincide con la que empezaste aquí. Por seguridad, vuelve a pulsar «Continuar con Google».',
    };
  }

  return {
    codigo,
    verificador: guardado.verificador,
    redireccion: guardado.vuelta,
    intencion: guardado.intencion,
    ...(guardado.negocio === undefined ? {} : { negocio: guardado.negocio }),
    ...(guardado.aceptaCondiciones === undefined ? {} : { aceptaCondiciones: true as const }),
    ...(guardado.llegada === undefined ? {} : { llegada: guardado.llegada }),
  };
}
