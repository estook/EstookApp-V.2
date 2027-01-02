import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PapelCompuesto, PuntosDelLogo } from '@estook/dominio';
import { elFallo, losDatos } from './despachador.ts';
import { levantarUnBar, MARCOS, ROSA, SARA, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **El logo en el ticket** (0280), contra la base: lo pone quien lleva los Ajustes del TPV; **la caja lo baja con su
 * cola, solo si es otro**; y un ticket no lo lee nunca: sale igual con él, sin él y sin la migración.
 */
let bar: UnBar;
let rosa: string;
let marcos: string;

const puntos = (alto: number): PuntosDelLogo => ({
  anchoEnBytes: 3,
  alto,
  filas: 'AAAA'.repeat(alto),
});
const EL_LOGO = { tamano: 'grande', sitio: 'al_final', para80: puntos(20), para58: puntos(10) };

interface Cola {
  logo?: { version: string | null; logo: unknown };
  trabajos: { id: string; tipo: string; papel: PapelCompuesto }[];
}
const laCola = async (logo?: string | null) =>
  losDatos<Cola>(
    await bar.api.ejecutar(null, 'la_cola_de_la_caja', {
      llave: bar.llaveDeLaCaja,
      papeles: 9,
      ...(logo === undefined ? {} : { logo }),
    }),
  );
const comoVa = async () =>
  losDatos<Record<string, unknown>>(await bar.api.consultar(rosa, 'el_logo_del_ticket', {}));
const guardar = (entrada: Record<string, unknown>, quien = rosa) =>
  bar.api.ejecutar(quien, 'guardar_el_logo_del_ticket', entrada);
const conElLogoDelLocal = (clave: string | null) =>
  bar.comoDuena(
    `update estook.local set logo_clave = $2::text, logo_puesto_en = case when $2::text is null then null else now() end where id = $1`,
    [bar.local, clave],
  );

beforeAll(async () => {
  bar = await levantarUnBar();
  rosa = await bar.api.entrar(ROSA);
  marcos = await bar.api.entrar(MARCOS);
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('se pone en Ajustes', () => {
  it('sin logo en el local no se puede poner, y lo dice', async () => {
    await conElLogoDelLocal(null);
    expect(await comoVa()).toMatchObject({ puesto: false, hayLogo: false, yaElegido: false });
    expect(elFallo(await guardar({ puesto: true, ...EL_LOGO }))).toBe('faltan_datos');
    expect((await laCola(null)).logo).toBeUndefined();
  });

  it('con logo, se guarda con su tamaño y su sitio', async () => {
    await conElLogoDelLocal('logo-1');
    losDatos(await guardar({ puesto: true, ...EL_LOGO }));
    expect(await comoVa()).toMatchObject({
      puesto: true,
      tamano: 'grande',
      sitio: 'al_final',
      esElDeAntes: false,
      yaElegido: true,
    });
  });

  it('unos puntos que no cuadran, o sin ellos, no entran', async () => {
    const mal = { ...EL_LOGO, para80: { ...EL_LOGO.para80, alto: 21 } };
    expect(elFallo(await guardar({ puesto: true, ...mal }))).toBe('faltan_datos');
    expect(elFallo(await guardar({ puesto: true, tamano: 'grande', sitio: 'arriba' }))).toBe(
      'faltan_datos',
    );
  });

  it('un camarero ni lo ve ni lo toca, y el de otro local no es el suyo', async () => {
    const sara = await bar.api.entrar(SARA);
    expect(elFallo(await bar.api.consultar(sara, 'el_logo_del_ticket', {}))).toBe('sin_permiso');
    expect(elFallo(await guardar({ puesto: false, ...EL_LOGO }, sara))).toBe('sin_permiso');
    const deMarcos = await bar.api.consultar(marcos, 'el_logo_del_ticket', {});
    if (deMarcos.estado !== 'fallo') {
      expect(losDatos<{ puesto: boolean }>(deMarcos).puesto).toBe(false);
    }
  });
});

describe('la caja lo baja con su cola', () => {
  it('una de antes no dice nada, y no se le manda', async () => {
    expect((await laCola()).logo).toBeUndefined();
  });

  it('la que no lo tiene lo baja, y la que tiene el de ahora no baja nada', async () => {
    const { logo } = await laCola(null);
    expect(logo?.logo).toEqual({
      sitio: 'al_final',
      para80: EL_LOGO.para80,
      para58: EL_LOGO.para58,
    });
    expect((await laCola(logo?.version)).logo).toBeUndefined();
    losDatos(await guardar({ puesto: true, ...EL_LOGO, sitio: 'arriba' }));
    const otro = (await laCola(logo?.version)).logo;
    expect(otro?.logo).toMatchObject({ sitio: 'arriba' });
    expect(otro?.version).not.toBe(logo?.version);
  });

  it('si cambian el logo del local, sale el de antes y se dice; si lo quitan, se quita', async () => {
    const version = (await laCola(null)).logo?.version;
    await conElLogoDelLocal('logo-2');
    expect(await comoVa()).toMatchObject({ puesto: true, esElDeAntes: true });
    expect((await laCola(version)).logo).toBeUndefined();
    await conElLogoDelLocal(null);
    expect((await laCola(version)).logo).toEqual({ version: null, logo: null });
    await conElLogoDelLocal('logo-2');
  });

  it('al quitarlo, sin mandar los puntos, la caja lo borra', async () => {
    const version = (await laCola(null)).logo?.version;
    losDatos(await guardar({ puesto: false, tamano: 'grande', sitio: 'arriba' }));
    expect((await laCola(version)).logo).toEqual({ version: null, logo: null });
    expect((await laCola(null)).logo).toBeUndefined();
    expect(await comoVa()).toMatchObject({ puesto: false, yaElegido: true });
  });
});

describe('las impresoras', () => {
  it('sin impresora, «Probarlo» dice dónde se añade', async () => {
    expect(
      elFallo(
        await bar.api.ejecutar(rosa, 'probar_el_logo_del_ticket', {
          sitio: 'arriba',
          para80: EL_LOGO.para80,
          para58: EL_LOGO.para58,
        }),
      ),
    ).toBe('faltan_datos');
  });

  it('dice por cuáles no sale y por qué, y «Probarlo» va por la que sí', async () => {
    for (const nombre of ['Vieja', 'Matricial', 'Buena']) {
      await bar.hacerEnLaCaja('guardar_impresora', {
        nombre,
        direccion: '192.168.77.31:9100',
        imprime: ['caja'],
      });
    }
    await bar.comoDuena(
      `update estook.impresora set como = coalesce(como, '{}'::jsonb) || '{"imagenes": true}'::jsonb
        where nombre = 'Buena'`,
    );
    await bar.comoDuena(`update estook.impresora set ancho_mm = 76 where nombre = 'Matricial'`);
    expect(await comoVa()).toMatchObject({
      hayImpresora: true,
      sinLogoEn: [
        { nombre: 'Vieja', porque: 'sin_probar' },
        { nombre: 'Matricial', porque: 'no_puede' },
      ],
      conLogoEn: ['Buena'],
    });
    const { impresora } = losDatos<{ impresora: string }>(
      await bar.api.ejecutar(rosa, 'probar_el_logo_del_ticket', {
        sitio: 'arriba',
        para80: EL_LOGO.para80,
        para58: EL_LOGO.para58,
      }),
    );
    expect(impresora).toBe('Buena');
    const prueba = (await laCola()).trabajos.find((t) => t.tipo === 'prueba');
    expect(prueba?.papel.logo).toMatchObject({ sitio: 'arriba', para80: EL_LOGO.para80 });
    // No se ha guardado: sigue quitado.
    expect(await comoVa()).toMatchObject({ puesto: false });
  });
});

describe('el ticket no lo lee', () => {
  it('con el logo puesto, el papel lleva solo su sitio, no los puntos', async () => {
    losDatos(await guardar({ puesto: true, ...EL_LOGO }));
    await bar.cobrar(await bar.pedir('mesa', [{ plato: 'Caña' }]), { importe: 220 });
    const ticket = (await laCola()).trabajos.find((t) => t.tipo === 'ticket');
    expect(ticket).toBeDefined();
    expect(ticket?.papel.logo).toBeUndefined();
    expect(JSON.stringify(ticket?.papel)).toContain('"logoEncima":"arriba"');
  });

  it('con la API desplegada y sin migrar, se cobra, la cola sale y Ajustes lo dice', async () => {
    await bar.base.bd.exec(
      await readFile(
        new URL('../migraciones/0220_el_logo_en_el_ticket.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    await bar.cobrar(await bar.pedir('mesa', [{ plato: 'Caña' }]), { importe: 220 });
    const cola = await laCola('11111111-1111-4111-8111-111111111111');
    expect(cola.logo).toBeUndefined();
    expect(cola.trabajos.some((t) => t.tipo === 'ticket')).toBe(true);
    expect(await comoVa()).toMatchObject({ puesto: false });
    expect(elFallo(await guardar({ puesto: true, ...EL_LOGO }))).toBe('fallo_nuestro');
  });
});
