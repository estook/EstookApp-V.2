import { describe, expect, it, vi } from 'vitest';
import type { ErrorDeLaApi, Respuesta } from '@estook/cliente-api';
import { guardarEnOrden } from './guardarEnOrden.ts';

/**
 * Dos cambios seguidos en Carta online (19-dic): se ponía el envío y, acto seguido, el mínimo, y el
 * envío se perdía. Aquí se contesta a mano, para que la respuesta llegue justo cuando molesta.
 */
interface Ajustes {
  readonly llevar: boolean;
  readonly envio: number | null;
  readonly minimo: number | null;
}
const DE_ENTRADA: Ajustes = { llevar: false, envio: null, minimo: null };

function montar() {
  const guardado = guardarEnOrden<Ajustes>();
  guardado.leido(DE_ENTRADA);
  const mandados: { todo: Ajustes; contestar: (r: Respuesta<Ajustes>) => void }[] = [];
  const pintados: Ajustes[] = [];
  const alGuardar = vi.fn();
  const alFallar = vi.fn();
  const cambiar = (parte: Partial<Ajustes>) =>
    guardado.cambiar(parte, {
      mandar: (todo) =>
        new Promise((contestar) => {
          mandados.push({ todo, contestar });
        }),
      pintar: (todo) => pintados.push(todo),
      alGuardar,
      alFallar,
    });
  const contesta = async (cual: number, fallo?: ErrorDeLaApi) => {
    const m = mandados[cual];
    if (m === undefined) throw new Error(`no se ha mandado el ${String(cual)}`);
    m.contestar(
      (fallo === undefined
        ? { ok: true, datos: m.todo }
        : { ok: false, error: fallo }) as Respuesta<Ajustes>,
    );
    await new Promise((listo) => setTimeout(listo, 0));
  };
  return { guardado, mandados, pintados, alGuardar, alFallar, cambiar, contesta };
}
const unRato = () => new Promise((listo) => setTimeout(listo, 0));
const FALLO = { codigo: 'x', mensaje: 'x' } as unknown as ErrorDeLaApi;

describe('guardar al momento, en orden', () => {
  it('la respuesta de lo primero no borra lo segundo, y lo tercero lo lleva todo', async () => {
    const { mandados, pintados, cambiar, contesta, alGuardar } = montar();
    void cambiar({ llevar: true });
    await unRato();
    void cambiar({ envio: 200 });
    await contesta(0);
    expect(pintados.at(-1)).toEqual({ llevar: true, envio: 200, minimo: null });

    void cambiar({ minimo: 2000 });
    await contesta(1);
    await contesta(2);
    expect(mandados.at(-1)?.todo).toEqual({ llevar: true, envio: 200, minimo: 2000 });
    expect(pintados.at(-1)).toEqual({ llevar: true, envio: 200, minimo: 2000 });
    expect(alGuardar).toHaveBeenCalledTimes(1);
  });

  it('de uno en uno: el segundo espera, y los de en medio no se mandan', async () => {
    const { mandados, cambiar, contesta } = montar();
    void cambiar({ envio: 100 });
    await unRato();
    void cambiar({ envio: 200 });
    void cambiar({ envio: 300 });
    await unRato();
    expect(mandados).toHaveLength(1);
    await contesta(0);
    expect(mandados.map((m) => m.todo.envio)).toEqual([100, 300]);
  });

  it('una lectura con algo sin guardar no se pinta; después, sí', async () => {
    const { guardado, cambiar, contesta } = montar();
    void cambiar({ envio: 200 });
    await unRato();
    expect(guardado.leido(DE_ENTRADA)).toBe(false);
    await contesta(0);
    expect(guardado.leido(DE_ENTRADA)).toBe(true);
  });

  it('si falla, vuelve a lo último que se guardó, y se puede seguir', async () => {
    const { mandados, pintados, cambiar, contesta, alFallar } = montar();
    void cambiar({ envio: 200 });
    await unRato();
    void cambiar({ minimo: 2000 });
    await contesta(0);
    await contesta(1, FALLO);
    expect(alFallar).toHaveBeenCalledWith(FALLO);
    expect(pintados.at(-1)).toEqual({ llevar: false, envio: 200, minimo: null });
    void cambiar({ llevar: true });
    await unRato();
    expect(mandados.at(-1)?.todo).toEqual({ llevar: true, envio: 200, minimo: null });
  });
});
