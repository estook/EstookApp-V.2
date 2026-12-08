/**
 * **Entrar con Google desde la caja para Windows** (0171; Richi, 8-dic: «¿cómo se supone que van a
 * ingresar las cuentas que solo han creado cuenta con Google? Es IMPERATIVO»).
 *
 * Google no deja entrar desde dentro de un programa (bloquea las ventanas incrustadas). Se hace como
 * los programas de escritorio que lo hacen bien (RFC 8252, «OAuth para apps nativas»):
 *
 *   1. La caja prepara la ida en su ventana (con PKCE: el verificador se queda en la caja) y pide al
 *      programa abrirla **en el navegador de Windows** (`esLaIdaAGoogle` comprueba que es Google).
 *   2. Google vuelve a `estook.com/tpv/`, la dirección ya apuntada en Google, en ese navegador. Esa
 *      página ve que la vuelta es de la caja (el `state` empieza por `caja.`) y la devuelve con un
 *      enlace `estook-tpv://google?…`, que Windows entrega a este programa.
 *   3. El programa se la pasa a la ventana (`laVueltaDeGoogleEn`), que comprueba el `state` y canjea
 *      el código con su verificador, como en la web.
 *
 * **El código solo no sirve**: sin el verificador, que no ha salido de la caja, Google no lo canjea.
 * Y el `state` lo inventa la caja: una vuelta que no empezó aquí se rechaza.
 */

/** El esquema de los enlaces que Windows entrega a la caja. */
export const ESQUEMA_DE_LA_CAJA = 'estook-tpv';

/** El `state` de una ida de la caja empieza así (la página de la web lo reconoce por esto). */
export const PREFIJO_DE_LA_CAJA = 'caja.';

/** A dónde puede volver Google desde la caja: las de Estook TPV apuntadas en Google. */
const VUELTAS_DE_LA_CAJA = new Set([
  'https://estook.com/tpv/',
  'https://www.estook.com/tpv/',
  'http://localhost:5178/',
]);

export type VueltaDeGoogleALaCaja =
  | { readonly codigo: string; readonly estado: string }
  | { readonly error: string; readonly estado: string };

const SOLO_SEGURO = /^[A-Za-z0-9._~\-/+=%]{1,2048}$/;

/** Si la dirección es una ida a Google preparada por la caja, y nada más. */
export function esLaIdaAGoogle(direccion: string): boolean {
  let url: URL;
  try {
    url = new URL(direccion);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'accounts.google.com') return false;
  if (url.pathname !== '/o/oauth2/v2/auth') return false;
  const vuelta = url.searchParams.get('redirect_uri');
  const estado = url.searchParams.get('state') ?? '';
  return (
    vuelta !== null &&
    VUELTAS_DE_LA_CAJA.has(vuelta) &&
    estado.startsWith(PREFIJO_DE_LA_CAJA) &&
    url.searchParams.get('code_challenge_method') === 'S256' &&
    (url.searchParams.get('code_challenge') ?? '') !== ''
  );
}

/**
 * La vuelta de Google en lo que Windows le pasa al programa (al abrirlo o, si ya estaba abierto, en
 * `second-instance`): `estook-tpv://google?code=…&state=caja.…`. Nula si no hay ninguna o no es de la
 * caja.
 */
export function laVueltaDeGoogleEn(argumentos: readonly string[]): VueltaDeGoogleALaCaja | null {
  for (const argumento of argumentos) {
    if (!argumento.toLowerCase().startsWith(`${ESQUEMA_DE_LA_CAJA}:`)) continue;
    let url: URL;
    try {
      url = new URL(argumento);
    } catch {
      continue;
    }
    if (url.hostname !== 'google' && url.pathname.replace(/^\/+/, '') !== 'google') continue;
    const estado = url.searchParams.get('state') ?? '';
    if (!estado.startsWith(PREFIJO_DE_LA_CAJA) || !SOLO_SEGURO.test(estado)) continue;
    const codigo = url.searchParams.get('code');
    const error = url.searchParams.get('error');
    if (codigo !== null && SOLO_SEGURO.test(codigo)) return { codigo, estado };
    if (error !== null && /^[a-z_]{1,64}$/.test(error)) return { error, estado };
  }
  return null;
}
