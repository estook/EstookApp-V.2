import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CUBO_DE_LAS_COMPRAS,
  CUBO_DE_LAS_FACTURAS,
  almacenDeSupabase,
  claveDeLaFoto,
  claveDeLaHoja,
  seRepiteElEnlace,
  type AlmacenDeFicheros,
} from '../../servidor/infraestructura/almacen.ts';
import { borrarLosEnlacesCaducados } from '../../servidor/aplicacion/fotos-firmadas.ts';
import type { Contexto } from '../../servidor/aplicacion/contrato.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

// Con todas las pruebas a la vez, un servicio entero tarda más que los cinco segundos de fábrica.
vi.setConfig({ testTimeout: 60_000 });

/**
 * **El mismo enlace de cada foto, mientras dure** (0225, migración 0191). Cada petición firmaba uno nuevo y
 * el navegador, que guarda las fotos por su dirección, las descargaba todas otra vez.
 *
 *   · la misma foto, pedida dos veces, sale con el mismo enlace y sin volver a firmar
 *   · nadie recibe un enlace que dure menos que antes: con menos de 12 horas por delante, se firma otro
 *   · **un papel nunca se guarda ni se repite**, ni aunque alguien lo intente contra la base
 *   · sin la migración, todo como estaba
 */
const ROSA = 'rosa@ejemplo.estook.com';
const HORA = 3_600_000;

let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let ahora = Date.now();
let clave: string;
let firmas: { claves: readonly string[]; segundos: number }[] = [];

/** Como el de verdad: cada vez que firma, el enlace es otro. */
const almacen: AlmacenDeFicheros = {
  guardar: () => Promise.resolve(),
  borrar: () => Promise.resolve(),
  enlace: (cual) => Promise.resolve(`https://fotos.ejemplo/${cual}?t=${crypto.randomUUID()}`),
  enlaces: (claves, segundos) => {
    firmas.push({ claves, segundos });
    return Promise.resolve(
      new Map(claves.map((c) => [c, `https://fotos.ejemplo/${c}?t=${crypto.randomUUID()}`])),
    );
  },
};

const laFoto = async () => {
  const { productos } = losDatos<{ productos: { nombre: string; miniatura: string | null }[] }>(
    await api.consultar(rosa, 'mis_productos'),
  );
  return productos.find((p) => p.nombre === 'Con foto')?.miniatura ?? null;
};

const laMigracion = (cual: '' | '.revertir') =>
  readFile(
    new URL(`../migraciones/0191_el_mismo_enlace_de_cada_foto${cual}.sql`, import.meta.url),
    'utf8',
  );

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { almacen, ahora: () => new Date(ahora) });
  rosa = await api.entrar(ROSA);
  const local = await base.localPorCodigo('bar-centro');
  losDatos(await api.ejecutar(rosa, 'cambiar_de_contexto', { local_id: local }));
  const { productoId } = losDatos<{ productoId: string }>(
    await api.ejecutar(rosa, 'crear_producto', {
      nombre: 'Con foto',
      unidad_de_uso: 'kg',
      factor: 1,
      cantidad_inicial: 3,
      precio_centimos: 200,
    }),
  );
  clave = claveDeLaFoto(local, productoId, 'miniatura', 'webp', new Date(ahora));
  await base.bd.query(
    `update estook.producto set foto_clave = $2, miniatura_clave = $2, foto_puesta_en = now() where id = $1`,
    [productoId, clave],
  );
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('el mismo enlace mientras dure', () => {
  it('sin la migración, cada petición firma el suyo, como antes', async () => {
    await base.bd.exec(await laMigracion('.revertir'));
    const una = await laFoto();
    expect(una).toContain(clave);
    expect(await laFoto()).not.toBe(una);
    await base.bd.exec(await laMigracion(''));
  });

  it('dos veces la misma foto, el mismo enlace y una sola firma', async () => {
    firmas = [];
    const una = await laFoto();
    expect(una).toContain(clave);
    expect(await laFoto()).toBe(una);
    ahora += 11 * HORA;
    expect(await laFoto()).toBe(una);
    expect(firmas.filter((f) => f.claves.includes(clave))).toHaveLength(1);
    // Se firma por un día, para que a las once horas todavía le queden las doce de siempre.
    expect(firmas.at(-1)?.segundos).toBe(24 * 3600);
    ahora += 2 * HORA;
    const otra = await laFoto();
    expect(otra).not.toBe(una);
    expect(await laFoto()).toBe(otra);
  });

  it('lo caducado se borra, y lo que vale se queda', async () => {
    const cuantos = async () =>
      (await base.bd.query<{ n: number }>(`select count(*)::int as n from estook.enlace_de_foto`))
        .rows[0]?.n;
    const borrar = (en: number) =>
      borrarLosEnlacesCaducados({
        ahora: new Date(en),
        sql: async (trozos: TemplateStringsArray, ...valores: unknown[]) =>
          (
            await base.bd.query(
              trozos.reduce((t, x, i) => (i === 0 ? x : `${t}$${String(i)}${x}`), ''),
              valores,
            )
          ).rows,
      } as unknown as Contexto);
    const antes = await cuantos();
    expect(antes).toBeGreaterThan(0);
    await borrar(ahora);
    expect(await cuantos()).toBe(antes);
    await borrar(ahora + 25 * HORA);
    expect(await cuantos()).toBe(0);
  });
});

describe('los papeles, nunca', () => {
  const papeles = [
    claveDeLaHoja('l', 'x', 1, 'webp'),
    `${CUBO_DE_LAS_COMPRAS}/l/x/hoja-1.webp`,
    `${CUBO_DE_LAS_FACTURAS}/l/x/papel-1.pdf`,
    'documentos-de-personas/l/nomina.pdf',
    'chat/l/contrato.pdf',
    'fotos-de-producto-privado/x.webp',
  ];

  it('ni se repiten ni los admite la base', async () => {
    for (const papel of papeles) {
      expect(seRepiteElEnlace(papel), papel).toBe(false);
      await expect(
        base.bd.query(
          `select estook.guardar_los_enlaces_de_las_fotos(array[$1], array['https://x/y'], now())`,
          [papel],
        ),
        papel,
      ).rejects.toThrow(/solo_de_fotos/);
    }
  });

  it('nadie lee la tabla: ni la dueña del bar', async () => {
    await laFoto();
    await base.comoPersona(await base.personaPorCorreo(ROSA), async () => {
      const { rows } = await base.bd.query(`select * from estook.enlace_de_foto`);
      expect(rows).toEqual([]);
    });
  });

  it('una foto se guarda en el aparato para no volver a preguntar por ella; un papel, no', async () => {
    const cabeceras: Record<string, string>[] = [];
    const deVerdad = almacenDeSupabase({
      url: 'https://proyecto.supabase.co',
      clave: 'x',
      pedir: ((_: string, o: { headers: Record<string, string> }) => {
        cabeceras.push(o.headers);
        return Promise.resolve(new Response('{}'));
      }) as unknown as typeof fetch,
    });
    await deVerdad?.guardar(clave, new Uint8Array(1), 'image/webp');
    await deVerdad?.guardar(papeles[2] ?? '', new Uint8Array(1), 'application/pdf');
    expect(cabeceras[0]?.['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(cabeceras[1]?.['cache-control']).toBeUndefined();
  });
});
