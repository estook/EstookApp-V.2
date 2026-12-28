import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { horaDeCorte, jornadaDe, masDias } from '@estook/dominio';
import type { LoParaSanidad } from '../../servidor/aplicacion/consultas/appcc-sanidad.ts';
import { losDatos, montarLaApi } from './despachador.ts';
import { ROSA, levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Enseñarle un año a Sanidad** (0239): seis equipos medidos dos veces al día y cinco zonas, 365 días, con
 * quien inspecciona delante. Son más de seis mil registros, y no puede quedarse pensando.
 */
let bar: UnBar;
let desde: string;
let hasta: string;
/** A solas tarda segundo y medio; con todas las pruebas a la vez, más. */
const TOPE_MS = 5_000;

beforeAll(async () => {
  bar = await levantarUnBar();
  const hoy = jornadaDe(bar.ahora(), 'Europe/Madrid', horaDeCorte('03:00'));
  hasta = hoy;
  desde = masDias(hoy, -364);
  const q = (texto: string) => bar.comoDuena(texto, [bar.local, desde]);
  await q(`insert into estook.appcc_plan (local_id, forma, abre_a, cierra_a, empezo_el)
           values ($1, 'completo', '08:00', '23:30', $2::date)`);
  await q(`insert into estook.appcc_equipo (local_id, nombre, limite, orden, desde)
           select $1, 'Nevera ' || e, 4, e, $2::date from generate_series(1, 6) e`);
  await q(`insert into estook.appcc_zona (local_id, nombre, orden, desde)
           select $1, 'Zona ' || z, z, $2::date from generate_series(1, 5) z`);
  await q(`insert into estook.appcc_registro (local_id, dia, que, equipo_id, grados, limite, hecho_en)
           select e.local_id, $2::date + d, 'temperatura', e.id, 3, 4,
                  ($2::date + d)::timestamptz + v * interval '9 hours'
             from estook.appcc_equipo e, generate_series(0, 363) d, generate_series(1, 2) v
            where e.local_id = $1`);
  await q(`insert into estook.appcc_registro (local_id, dia, que, zona_id, hecho_en)
           select z.local_id, $2::date + d, 'limpieza', z.id, ($2::date + d)::timestamptz + interval '22 hours'
             from estook.appcc_zona z, generate_series(0, 363) d where z.local_id = $1`);
  await bar.base.bd.exec('analyze');
}, 240_000);

afterAll(async () => {
  await bar.base.cerrar();
});

async function cronometrar<T>(que: string, hacer: () => Promise<T>): Promise<T> {
  const empieza = performance.now();
  const lo = await hacer();
  const ms = Math.trunc(performance.now() - empieza);
  process.stdout.write(`\n   un año para Sanidad, ${que}: ${String(ms)} ms\n`);
  expect(ms, que).toBeLessThan(TOPE_MS);
  return lo;
}

describe('un año entero para Sanidad', () => {
  it('se abre y se entra en las temperaturas sin esperar', async () => {
    const r = await cronometrar('en pantalla', () =>
      bar.leer<LoParaSanidad>('appcc_para_sanidad', { desde, hasta, apartado: 'temperaturas' }),
    );
    const filas = r.apartado?.bloques.reduce((s, b) => s + b.filas.length, 0) ?? 0;
    expect(filas).toBeGreaterThanOrEqual(364 * 6 * 2);
  });

  it('la hoja de cálculo sale entera', async () => {
    const r = await cronometrar('en hoja de cálculo', () =>
      bar.leer<{ base64: string }>('appcc_para_sanidad_en_hoja', { desde, hasta }),
    );
    const lineas = Buffer.from(r.base64, 'base64').toString('utf8').split('\r\n').length;
    expect(lineas).toBeGreaterThan(364 * (6 * 2 + 5));
  });

  it('el PDF se escribe entero, y lo que se manda a hacer cabe', async () => {
    let html = '';
    const conPdf = montarLaApi(bar.base.bd, {
      ahora: () => bar.ahora(),
      pdf: {
        quien: 'el de las pruebas',
        hacer: (texto) => {
          html = texto;
          return Promise.resolve(new TextEncoder().encode('%PDF-1.7'));
        },
      },
    });
    const rosa = await conPdf.entrar(ROSA);
    await cronometrar('en PDF', async () =>
      losDatos(await conPdf.consultar(rosa, 'appcc_para_sanidad_en_pdf', { desde, hasta })),
    );
    // Hoy pesa un mega. Si se cuadruplica, algo se está repitiendo.
    expect(html.length).toBeLessThan(4_000_000);
    expect(html).toContain('Registros de temperatura');
  });
});
