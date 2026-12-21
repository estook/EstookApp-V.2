import { describe, expect, it } from 'vitest';
import { crearLaCola } from '../herramientas/la-cola-de-pglite.mjs';

/**
 * La cola de la API de pruebas (0011). Sin esto, lo que un navegador deja a medias
 * al cambiar de pantalla se seguía leyendo para nadie, y las pruebas de pantalla caían de
 * vez en cuando, cada vez una.
 */
function conFreno() {
  let soltar: () => void = () => undefined;
  const freno = new Promise<void>((resolver) => {
    soltar = resolver;
  });
  return { freno, soltar };
}

describe('la cola de la API de pruebas', () => {
  it('hace una transacción cada vez, en el orden en que se piden', async () => {
    const cola = crearLaCola();
    const hecho: string[] = [];
    const una = (nombre: string) =>
      cola.deUnaEnUna(async () => {
        hecho.push(`${nombre} empieza`);
        await new Promise((resolver) => setTimeout(resolver, 1));
        hecho.push(`${nombre} acaba`);
      });
    await Promise.all([una('A'), una('B')]);
    expect(hecho).toEqual(['A empieza', 'A acaba', 'B empieza', 'B acaba']);
  });

  it('no lee para un navegador que se ha ido, y lo siguiente pasa', async () => {
    const cola = crearLaCola();
    const { freno, soltar } = conFreno();
    const hecho: string[] = [];
    let seHaIdo = false;

    const delante = cola.deUnaEnUna(() => freno);
    // Como el lote del Panel: la transacción se pide después de un `await`.
    void cola.paraQuienLee(
      () => seHaIdo,
      async () => {
        await Promise.resolve();
        await cola.deUnaEnUna(() => hecho.push('para nadie'));
        hecho.push('contestada a nadie');
      },
    );
    await new Promise((resolver) => setTimeout(resolver, 1));
    const laNueva = cola.deUnaEnUna(() => hecho.push('la pantalla nueva'));

    seHaIdo = true;
    soltar();
    await Promise.all([delante, laNueva]);
    expect(hecho).toEqual(['la pantalla nueva']);
  });

  it('lo que escribe se hace siempre, aunque nadie espere: no pasa por «paraQuienLee»', async () => {
    const cola = crearLaCola();
    await expect(cola.deUnaEnUna(() => 'guardado')).resolves.toBe('guardado');
  });

  it('un fallo no para la cola', async () => {
    const cola = crearLaCola();
    const falla = cola.deUnaEnUna(() => Promise.reject(new Error('mal')));
    await expect(falla).rejects.toThrow('mal');
    await expect(cola.deUnaEnUna(() => 'sigue')).resolves.toBe('sigue');
  });
});
