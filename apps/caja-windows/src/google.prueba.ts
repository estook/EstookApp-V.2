import { describe, expect, it } from 'vitest';
import { esLaIdaAGoogle, laVueltaDeGoogleEn } from './google.ts';

/** Entrar con Google desde la caja para Windows (0171): solo Google a la ida, solo la caja a la vuelta. */

function unaIda(
  cambios: Record<string, string | null> = {},
  base = 'https://accounts.google.com/o/oauth2/v2/auth',
) {
  const p = new URLSearchParams({
    client_id: 'cliente',
    redirect_uri: 'https://estook.com/tpv/',
    response_type: 'code',
    scope: 'openid email profile',
    state: 'caja.abc123',
    code_challenge: 'reto',
    code_challenge_method: 'S256',
  });
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null) p.delete(k);
    else p.set(k, v);
  }
  return `${base}?${p.toString()}`;
}

describe('la ida a Google desde la caja', () => {
  it('abre solo una ida a Google preparada por la caja, que vuelve a Estook TPV', () => {
    expect(esLaIdaAGoogle(unaIda())).toBe(true);
    expect(esLaIdaAGoogle(unaIda({ redirect_uri: 'https://www.estook.com/tpv/' }))).toBe(true);
  });

  it('nada que no sea Google, ni que vuelva a otro sitio, ni sin PKCE ni sin ser de la caja', () => {
    expect(
      esLaIdaAGoogle(unaIda({}, 'https://accounts.google.com.malo.com/o/oauth2/v2/auth')),
    ).toBe(false);
    expect(esLaIdaAGoogle(unaIda({}, 'http://accounts.google.com/o/oauth2/v2/auth'))).toBe(false);
    expect(esLaIdaAGoogle(unaIda({}, 'https://accounts.google.com/otra'))).toBe(false);
    expect(esLaIdaAGoogle(unaIda({ redirect_uri: 'https://malo.com/tpv/' }))).toBe(false);
    expect(esLaIdaAGoogle(unaIda({ redirect_uri: 'https://estook.com/app/' }))).toBe(false);
    expect(esLaIdaAGoogle(unaIda({ state: 'abc123' }))).toBe(false);
    expect(esLaIdaAGoogle(unaIda({ code_challenge: null }))).toBe(false);
    expect(esLaIdaAGoogle(unaIda({ code_challenge_method: 'plain' }))).toBe(false);
    expect(esLaIdaAGoogle('no es una dirección')).toBe(false);
  });
});

describe('la vuelta de Google a la caja', () => {
  const vuelta = 'estook-tpv://google?code=4%2F0Ab-codigo&state=caja.abc123';

  it('la encuentra en lo que pasa Windows, al abrir o con el programa ya abierto', () => {
    expect(laVueltaDeGoogleEn(['C:\\Estook TPV.exe', '--allow-file-access', vuelta])).toEqual({
      codigo: '4/0Ab-codigo',
      estado: 'caja.abc123',
    });
    expect(laVueltaDeGoogleEn(['C:\\Estook TPV.exe'])).toBeNull();
  });

  it('el «cancelar» de Google también vuelve, para decirlo', () => {
    expect(
      laVueltaDeGoogleEn(['estook-tpv://google?error=access_denied&state=caja.abc123']),
    ).toEqual({
      error: 'access_denied',
      estado: 'caja.abc123',
    });
  });

  it('se rechaza lo que no es de la caja o trae cosas raras', () => {
    expect(laVueltaDeGoogleEn(['estook-tpv://google?code=x&state=otro'])).toBeNull();
    expect(laVueltaDeGoogleEn(['estook-tpv://otra?code=x&state=caja.a'])).toBeNull();
    expect(laVueltaDeGoogleEn(['https://estook.com/tpv/?code=x&state=caja.a'])).toBeNull();
    expect(laVueltaDeGoogleEn(['estook-tpv://google?code=<script>&state=caja.a'])).toBeNull();
    expect(laVueltaDeGoogleEn(['estook-tpv://google?state=caja.a'])).toBeNull();
  });
});
