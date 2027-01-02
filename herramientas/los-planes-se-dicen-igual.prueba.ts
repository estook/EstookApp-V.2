import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LO_QUE_CAMBIA,
  PLANES,
  VERSION_DE_LAS_CONDICIONES,
  planPorCodigo,
} from '../packages/dominio/src/index.ts';

/**
 * **Los planes se dicen igual en todas partes** (0235). Los textos viven en el dominio y los leen la app y el
 * carrusel de la web; la tabla de Precios está escrita en su página, para los buscadores, y aquí se compara.
 *
 * Y lo que Richi no quiere al elegir plan (27-dic): Estook no cobra a los clientes de nadie, así que ni «cobras
 * con Estook», ni «sin datáfono», ni una palabra de comisiones. Eso va en las condiciones.
 */
const lee = (ruta: string) => readFileSync(join(import.meta.dirname, '..', ruta), 'utf8');
const seguido = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const PRECIOS = lee('apps/web/precios/index.html');
const DE_CUOTA = PLANES.filter((p) => p.codigo !== 'pausa');
const PROHIBIDO = /comisi[oó]n|sin dat[aá]fono|cobras? con estook|entran solas/i;

describe('los planes', () => {
  it('ni comisiones, ni «sin datáfono», ni «cobras con Estook»', () => {
    const textos = [
      ...PLANES.flatMap((p) => [
        p.enCorto,
        p.paraQuien,
        ...p.loQueLleva,
        ...(p.prontoLleva ?? []),
        p.comoSeCobra ?? '',
      ]),
      ...LO_QUE_CAMBIA.flatMap((f) => [f.que, f.nota ?? '', ...Object.values(f.en).map(String)]),
      seguido(
        PRECIOS.slice(
          PRECIOS.indexOf('id="que-lleva-cada-plan"'),
          PRECIOS.indexOf('aria-labelledby="titulo-ademas"'),
        ),
      ),
      lee('apps/web/src/web/web.js'),
      lee('apps/app/src/sesion/ElegirPlan.tsx'),
    ];
    for (const texto of textos) expect(texto).not.toMatch(PROHIBIDO);
  });

  it('en Pro se dice que la tarjeta va por el datáfono de cada uno, y que Estook lo registra', () => {
    const pro = planPorCodigo('pro');
    expect(pro?.enCorto).toBe('Versión TPV');
    expect(pro?.comoSeCobra).toMatch(/efectivo.*datáfono.*fuera de Estook.*lo registra todo/);
    expect(planPorCodigo('pay')?.enCorto).toBe('Pagos integrados');
  });

  it('Pay es Pro con los pagos integrados, y no repite lo que ya lleva Pro (0252)', () => {
    const pay = planPorCodigo('pay');
    expect(pay?.todoLoDe).toBe('Pro');
    expect(pay?.paraQuien).toMatch(/plan Pro, con los pagos con tarjeta integrados/);
    expect(pay?.loQueLleva.join(' ')).toMatch(/cobrar con tu teléfono Android.*Tap to Pay/);
    const loDePro = new Set(planPorCodigo('pro')?.loQueLleva);
    expect(pay?.loQueLleva.filter((l) => loDePro.has(l))).toEqual([
      'Compatible con Windows y Android',
    ]);
  });

  it('el APPCC se dice en Gestión, Esencial y Pro, y en los cuatro de la tabla de Precios (0239, 0252)', () => {
    const frase = 'APPCC digital: registros, trazabilidad e informe para Sanidad';
    for (const plan of DE_CUOTA.filter((p) => p.codigo !== 'pay')) {
      expect(plan.loQueLleva, plan.nombre).toContain(frase);
    }
    expect(seguido(PRECIOS)).toContain(
      'APPCC digital Registros, trazabilidad e informe para Sanidad Sí Sí Sí Sí',
    );
  });

  it('lo que aún no existe dice «próximamente», y no va entre lo que lleva', () => {
    for (const plan of DE_CUOTA) {
      expect(plan.loQueLleva.join(' ')).not.toMatch(/Uber|Glovo|gestoría/);
    }
    const reparto = LO_QUE_CAMBIA.find((f) => f.que === 'Uber Eats y Glovo');
    expect(reparto?.en).toEqual({ gestion: false, esencial: false, pro: 'Pronto', pay: 'Pronto' });
  });

  it('la tabla de Precios dice lo mismo que la app en lo que comparten', () => {
    const filas = new Map(
      [...PRECIOS.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map((m) => {
        const [, titulo = ''] = /<th[^>]*>(.*?)<\/th>/s.exec(m[1] ?? '') ?? [];
        const celdas = [...(m[1] ?? '').matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((c) =>
          seguido(c[1] ?? ''),
        );
        return [seguido(titulo.replace(/<small.*/s, '')), celdas] as const;
      }),
    );
    const comoEnLaWeb = (v: boolean | string) =>
      v === true || v === 'Pronto' ? 'Sí' : v === false ? 'No' : v;
    for (const que of [
      'Las ventas del día',
      'El almacén descuenta lo vendido',
      'Pagos con tarjeta',
      'Uber Eats y Glovo',
      'Estook TPV: sala, cocina y caja',
    ]) {
      const suya = LO_QUE_CAMBIA.find((f) => f.que === que);
      const enLaWeb = filas.get(que);
      expect(enLaWeb, que).toEqual(
        DE_CUOTA.map((p) => comoEnLaWeb(suya?.en[p.codigo as 'pro'] ?? '')),
      );
    }
    const enEuros = (c: number | null) =>
      `${((c ?? 0) / 100).toFixed(2).replace('.', ',').replace(',00', '')} €`;
    expect(filas.get('Al mes, por local')).toEqual(DE_CUOTA.map((p) => enEuros(p.alMesPorLocal)));
    expect(filas.get('Al año, por local')).toEqual(DE_CUOTA.map((p) => enEuros(p.alAnoPorLocal)));
  });
});

describe('las condiciones', () => {
  it('dicen quién cobra, qué hace cada empresa de fuera y quién cobra comisión', () => {
    const condiciones = lee('apps/web/src/Condiciones.tsx').replace(/\s+/g, ' ');
    for (const que of [
      'Estook no cobra a tus clientes ni tiene nunca tu dinero',
      'Tapaya cobra una comisión por cada cobro',
      // Lo que obliga de verdad va arriba, y el límite dice cuándo no vale (Ley 7/1998, art. 7; CC, 1102).
      'titulo="En corto"',
      'dolo o culpa grave',
      ...['Stripe', 'Verifacti', 'Uber Eats y Glovo', 'Google', 'Anthropic'],
    ]) {
      expect(condiciones).toContain(que);
    }
    expect(lee('apps/web/src/Legal.tsx')).toContain('Versión del ${VERSION_DE_LAS_CONDICIONES}');
    expect(VERSION_DE_LAS_CONDICIONES).toMatch(/^\d{1,2} de [a-z]+ de \d{4}( \(\d\.ª\))?$/);
  });
});
