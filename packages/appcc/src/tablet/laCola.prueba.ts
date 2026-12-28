import { beforeEach, expect, it, vi } from 'vitest';
import type { ClienteApi } from '@estook/cliente-api';
import { laCola, loQueEspera, meterEnLaCola, subirLaCola, vaciarLaCola } from './laCola.ts';

/** Lo apuntado en la tablet sin internet (0238): sube en su orden, una vez, y nada desaparece sin decirlo. */
const cosa = (id: string) => ({
  id,
  personaId: 'marcos',
  nombre: 'Marcos',
  operacion: 'apuntar_en_el_appcc',
  entrada: { cosas: [] },
  hechoEn: Date.now() - 60_000,
  que: `Lo de ${id}`,
});
const responde = (codigos: readonly (string | null)[]) => {
  const ejecutar = vi.fn((..._lo: unknown[]) => {
    const codigo = codigos[ejecutar.mock.calls.length - 1] ?? null;
    return Promise.resolve(
      codigo === null
        ? { ok: true, datos: {} }
        : {
            ok: false,
            error: { codigo, quePasa: `Fallo: ${codigo}`, queSePuedeHacer: '', boton: null },
          },
    );
  });
  return { ejecutar, cliente: { ejecutar } as unknown as ClienteApi };
};

beforeEach(() => {
  vaciarLaCola();
  for (const id of ['uno', 'dos', 'tres']) meterEnLaCola(cosa(id));
});

it('sube en su orden, con su clave y diciendo cuánto hace', async () => {
  const { ejecutar, cliente } = responde([]);
  expect(await subirLaCola(cliente, 'llave')).toBe(3);
  expect(laCola()).toEqual([]);
  const como = ejecutar.mock.calls.map(
    (c) => c[2] as { claveDeIdempotencia: string; hechoHaceMs: number },
  );
  expect(como.map((c) => c.claveDeIdempotencia)).toEqual(['uno', 'dos', 'tres']);
  expect(como[0]?.hechoHaceMs).toBeGreaterThanOrEqual(60_000);
});

it('sin internet se para y no pierde nada', async () => {
  const { ejecutar, cliente } = responde([null, 'sin_conexion']);
  expect(await subirLaCola(cliente, 'llave')).toBe(1);
  expect(ejecutar).toHaveBeenCalledTimes(2);
  expect(loQueEspera().map((c) => c.id)).toEqual(['dos', 'tres']);
});

it('lo que Estook no admite se queda a la vista con su porqué, y lo demás sube', async () => {
  const { cliente } = responde([null, 'sin_permiso']);
  expect(await subirLaCola(cliente, 'llave')).toBe(2);
  expect(laCola().map((c) => [c.id, c.porque])).toEqual([['dos', 'Fallo: sin_permiso']]);
  expect(loQueEspera()).toEqual([]);
});

it('dos veces a la vez manda una', async () => {
  const { ejecutar, cliente } = responde([]);
  await Promise.all([subirLaCola(cliente, 'llave'), subirLaCola(cliente, 'llave')]);
  expect(ejecutar).toHaveBeenCalledTimes(3);
});
