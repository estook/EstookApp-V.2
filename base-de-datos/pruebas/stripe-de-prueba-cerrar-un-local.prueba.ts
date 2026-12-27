import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { centimos, conIva, laCuota } from '@estook/dominio';
import { losDatos } from './despachador.ts';
import { HAY_CLAVE, laPantalla, unaVuelta } from './stripe-de-prueba.ts';

/**
 * **Cerrar un local, contra el Stripe de prueba de verdad** (0234). Lo que se enseña antes es lo que Stripe
 * cobra después: hoy nada, y el día que acaba lo pagado, un local menos y sin el 5 % si quedan dos. Echarse
 * atrás no cobra, y volver a abrirlo cobra ese día justo lo que se ha enseñado.
 */
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

const cuota = (locales: number, intervalo: 'mes' | 'ano' = 'mes') =>
  laCuota('pro', intervalo, locales) ?? 0;
const conSuIva = (importe: number) => conIva(centimos(importe), 0.21);

interface Mia {
  locales: number;
  periodoHasta: string;
  cancelaAlAcabar: boolean;
  pide: { locales: number; intervalo: string; soloPorCerrar: boolean } | null;
  restaurantes: { id: string; nombre: string; como: string; dia: string | null }[];
}

describe.skipIf(!HAY_CLAVE)('cerrar un local, con el Stripe de prueba', () => {
  const v = unaVuelta('cerrar');
  const p = laPantalla(v);
  const mia = async () => losDatos<Mia>(await v.consultar('mi_suscripcion'));
  const elLocal = async (nombre: string) =>
    (await mia()).restaurantes.find((r) => r.nombre === nombre);
  const con = async (comando: string, nombre: string, mas: Record<string, unknown> = {}) =>
    losDatos(await v.ejecutar(comando, { local_id: (await elLocal(nombre))?.id ?? '', ...mas }));
  beforeAll(v.montar);
  afterAll(v.quitar);

  it('empieza pagando por tres, al mes', async () => {
    await p.empezar();
    for (const nombre of ['Segundo', 'Tercero']) {
      losDatos(await v.ejecutar('crear_local', { nombre }));
    }
    await v.queLleguenLosAvisos();
    expect((await mia()).locales).toBe(3);
  });

  it('se enseña la cuenta de verdad, hoy no se cobra, y se puede echar atrás', async () => {
    const visto = losDatos<{
      dia: string;
      ahora: { cuota: number };
      despues: { cuota: number; locales: number };
    }>(await v.consultar('que_pasa_al_cerrar', { local_id: (await elLocal('Tercero'))?.id ?? '' }));
    expect(visto).toMatchObject({
      dia: (await mia()).periodoHasta,
      ahora: { cuota: cuota(3) },
      despues: { cuota: cuota(2), locales: 2 },
    });
    expect(
      await p.losNuevos(async () => {
        await con('cerrar_un_local', 'Tercero');
        expect(await mia()).toMatchObject({
          locales: 3,
          pide: { locales: 2, soloPorCerrar: true },
        });
        await con('no_cerrar_un_local', 'Tercero');
        expect((await mia()).pide).toBeNull();
        // Y se vuelve a pedir, esta vez los dos: el segundo cuenta con el primero.
        await con('cerrar_un_local', 'Tercero');
        await con('cerrar_un_local', 'Segundo');
        expect(await mia()).toMatchObject({ locales: 3, pide: { locales: 1 } });
        await con('no_cerrar_un_local', 'Segundo');
      }),
    ).toEqual([]);
    await v.queLleguenLosAvisos();
    expect(await mia()).toMatchObject({ locales: 3, pide: { locales: 2, soloPorCerrar: true } });
    expect(await elLocal('Tercero')).toMatchObject({ como: 'se_cierra', dia: visto.dia });
  });

  it('un local más con el cierre pedido: se cobra hoy, y el cierre sigue', async () => {
    const visto = await p.cuanto({ que: 'un_local_mas' });
    const nuevos = await p.losNuevos(async () =>
      losDatos(await v.ejecutar('crear_local', { nombre: 'Cuarto' })),
    );
    expect(nuevos).toEqual([visto.hoy]);
    await v.queLleguenLosAvisos();
    expect(await mia()).toMatchObject({ locales: 4, pide: { locales: 3 } });
    // Y se deja en tres, cerrando también el nuevo.
    await con('cerrar_un_local', 'Cuarto');
    expect((await mia()).pide).toMatchObject({ locales: 2 });
  });

  it('el día que acaba lo pagado se cobra por dos, y los otros dos se cierran', async () => {
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([conSuIva(cuota(2))]);
    expect(await mia()).toMatchObject({ locales: 2, pide: null });
    expect((await elLocal('Tercero'))?.como).toBe('cerrado');
    expect((await elLocal('Cuarto'))?.como).toBe('cerrado');
    await p.sinSaldo();
  });

  it('volver a abrirlo cobra hoy lo que se ha enseñado, y nada más', async () => {
    const visto = await p.cuanto({ que: 'un_local_mas' });
    const nuevos = await p.losNuevos(() =>
      con('volver_a_abrir_un_local', 'Tercero', { momento: visto.momento }),
    );
    expect(nuevos).toEqual([visto.hoy]);
    await v.queLleguenLosAvisos();
    expect((await mia()).locales).toBe(3);
    expect((await elLocal('Tercero'))?.como).toBe('abierto');
  });

  it('pedir la baja quita el cierre, y seguir lo deja todo como estaba', async () => {
    await con('cerrar_un_local', 'Tercero');
    losDatos(await v.ejecutar('cancelar_la_suscripcion', {}));
    expect(await mia()).toMatchObject({ cancelaAlAcabar: true, pide: null });
    expect((await elLocal('Tercero'))?.como).toBe('abierto');
    losDatos(await v.ejecutar('reanudar_la_suscripcion', {}));
    await v.queLleguenLosAvisos();
    expect(await mia()).toMatchObject({ cancelaAlAcabar: false, locales: 3, pide: null });
  });

  it('pagando al año, y con la tarjeta que falla ese día: se cierra igual, y se debe lo de dos', async () => {
    await p.cambiarA('pro', 'ano');
    await con('cerrar_un_local', 'Tercero');
    expect((await mia()).pide).toMatchObject({ intervalo: 'ano', locales: 2 });
    await v.conLaTarjeta('pm_card_chargeCustomerFail');
    await v.alSiguienteCobro();
    expect(await v.laFila()).toMatchObject({ estado: 'impago', locales_pagados: 2 });
    expect((await elLocal('Tercero'))?.como).toBe('cerrado');
  });
});
