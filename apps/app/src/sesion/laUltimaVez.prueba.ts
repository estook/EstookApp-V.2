import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  guardarLaLlave,
  laLlaveDe,
  laUltimaVez,
  olvidarLaLlave,
  recordarComoEntro,
  yaSeSabeQuien,
} from './laUltimaVez.ts';

const guardado = new Map<string, string>();
beforeEach(() => {
  guardado.clear();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (clave: string) => guardado.get(clave) ?? null,
      setItem: (clave: string, valor: string) => guardado.set(clave, valor),
    },
  });
});

describe('cómo entró la última vez', () => {
  it('con PIN se sabe ya quién es; con contraseña, cuando la app lo pregunta', () => {
    expect(laUltimaVez()).toBeNull();
    recordarComoEntro('pin', { correo: 'sara@bar.es', nombre: 'Sara' });
    expect(laUltimaVez()).toEqual({ como: 'pin', correo: 'sara@bar.es', nombre: 'Sara' });

    recordarComoEntro('contrasena');
    expect(laUltimaVez()).toBeNull();
    yaSeSabeQuien('Lola@bar.es', 'Lola');
    expect(laUltimaVez()).toEqual({ como: 'contrasena', correo: 'lola@bar.es', nombre: 'Lola' });
  });

  it('recargar con la sesión de otra persona no cambia lo recordado', () => {
    recordarComoEntro('pin', { correo: 'sara@bar.es', nombre: 'Sara' });
    yaSeSabeQuien('lola@bar.es', 'Lola');
    expect(laUltimaVez()?.nombre).toBe('Sara');
  });

  it('en el ordenador del local cada uno tiene su llave, y no se amontonan', () => {
    guardarLaLlave('Sara@bar.es', 'la de sara');
    guardarLaLlave('marcos@bar.es', 'la de marcos');
    expect(laLlaveDe('sara@bar.es ')).toBe('la de sara');
    olvidarLaLlave('sara@bar.es');
    expect(laLlaveDe('sara@bar.es')).toBeNull();
    expect(laLlaveDe('marcos@bar.es')).toBe('la de marcos');

    for (let n = 0; n < 20; n++) guardarLaLlave(`p${String(n)}@bar.es`, 'x');
    expect(laLlaveDe('marcos@bar.es')).toBeNull();
    expect(laLlaveDe('p19@bar.es')).toBe('x');
    expect(laLlaveDe('p8@bar.es')).toBe('x');
    expect(laLlaveDe('p7@bar.es')).toBeNull();
  });

  it('con algo roto guardado, se empieza de cero', () => {
    guardado.set('estook.entrada', '{esto no es nada');
    expect(laUltimaVez()).toBeNull();
    expect(laLlaveDe('sara@bar.es')).toBeNull();
  });
});
