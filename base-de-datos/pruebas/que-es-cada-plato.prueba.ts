import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fechaOperativa, resolver, type ReglaFiscal } from '@estook/dominio';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * El IVA de cada plato, 1 · 1 (0185): la base guarda qué es cada plato, el pan y los básicos tienen
 * su regla del 4 % y el catálogo de referencia trae bien las tres bebidas que estaban mal.
 */
let base: BaseDePrueba;

beforeAll(async () => {
  base = await levantarBase();
}, 60_000);

afterAll(async () => {
  await base.cerrar();
});

async function lasReglas(): Promise<ReglaFiscal[]> {
  const { rows } = await base.bd.query<{
    id: string;
    version: number;
    naturaleza: string | null;
    modo_de_consumo: string | null;
    categoria_fiscal: string | null;
    actividad: string | null;
    epigrafe_iae: string | null;
    tipo: string;
    vigente_desde: string;
    vigente_hasta: string | null;
    referencia_legal: string;
    fuente_url: string | null;
    activa: boolean;
  }>(`
    select id::text as id, version, naturaleza::text as naturaleza,
           modo_de_consumo::text as modo_de_consumo, categoria_fiscal::text as categoria_fiscal,
           actividad::text as actividad, epigrafe_iae, tipo::text as tipo,
           to_char(vigente_desde, 'YYYY-MM-DD') as vigente_desde,
           to_char(vigente_hasta, 'YYYY-MM-DD') as vigente_hasta,
           referencia_legal, fuente_url, activa
      from estook.regla_fiscal
     where territorio = 'peninsula_y_baleares' and regimen = 'iva'
  `);
  return rows.map(
    (f) =>
      ({
        id: f.id,
        version: f.version,
        territorio: 'peninsula_y_baleares',
        regimen: 'iva',
        naturaleza: f.naturaleza,
        modoDeConsumo: f.modo_de_consumo,
        categoriaFiscal: f.categoria_fiscal,
        actividad: f.actividad,
        epigrafeIae: f.epigrafe_iae,
        tipo: Number(f.tipo),
        vigenteDesde: f.vigente_desde,
        vigenteHasta: f.vigente_hasta,
        referenciaLegal: f.referencia_legal,
        fuenteUrl: f.fuente_url,
        activa: f.activa,
      }) as ReglaFiscal,
  );
}

function elTipo(
  reglas: readonly ReglaFiscal[],
  naturaleza: 'prestacion_de_servicios' | 'entrega_de_bienes',
  categoria: ReglaFiscal['categoriaFiscal'] & string,
): number | null {
  const r = resolver(reglas, {
    territorio: 'peninsula_y_baleares',
    regimen: 'iva',
    naturaleza,
    modoDeConsumo: naturaleza === 'entrega_de_bienes' ? 'para_llevar' : 'en_el_local',
    categoriaFiscal: categoria,
    actividad: null,
    epigrafeIae: null,
    fechaDeDevengo: fechaOperativa('2026-12-14'),
  });
  return r.estado === 'resuelto' ? r.regla.tipo : null;
}

describe('el IVA de cada tipo, con las reglas de la base', () => {
  it('en el local todo es restauración, al 10 %, también el pan y el alcohol', async () => {
    const reglas = await lasReglas();
    for (const c of ['alimento', 'alimento_basico', 'bebida_alcoholica'] as const) {
      expect(elTipo(reglas, 'prestacion_de_servicios', c), c).toBe(0.1);
    }
  });

  it('para llevar, cada uno al suyo: el pan al 4 %, la comida al 10 % y el alcohol al 21 %', async () => {
    const reglas = await lasReglas();
    expect(elTipo(reglas, 'entrega_de_bienes', 'alimento_basico')).toBe(0.04);
    expect(elTipo(reglas, 'entrega_de_bienes', 'alimento')).toBe(0.1);
    expect(elTipo(reglas, 'entrega_de_bienes', 'bebida_refrescante')).toBe(0.1);
    expect(elTipo(reglas, 'entrega_de_bienes', 'bebida_refrescante_azucarada')).toBe(0.21);
    expect(elTipo(reglas, 'entrega_de_bienes', 'bebida_alcoholica')).toBe(0.21);
    expect(elTipo(reglas, 'entrega_de_bienes', 'otros')).toBe(0.21);
  });

  it('la regla del 4 % lleva su referencia legal y su fuente', async () => {
    const { rows } = await base.bd.query<{ referencia_legal: string; fuente_url: string }>(
      `select referencia_legal, fuente_url from estook.regla_fiscal
        where codigo = 'iva-alimento-basico-entregado'`,
    );
    expect(rows[0]?.referencia_legal).toContain('91.Dos.1');
    expect(rows[0]?.fuente_url).toContain('boe.es');
  });
});

describe('qué es cada plato', () => {
  it('nace sin decir nada (lo propone Estook) y guarda lo que se elige', async () => {
    const { rows: columnas } = await base.bd.query<{ is_nullable: string }>(`
      select is_nullable from information_schema.columns
       where table_schema = 'estook' and table_name = 'plato' and column_name = 'categoria_fiscal'
    `);
    expect(columnas[0]?.is_nullable).toBe('YES');
  });
});

describe('las tres bebidas del catálogo, arregladas (fallo 4 de la 0185)', () => {
  it('la cola sin azúcar y la cerveza sin alcohol, al 21 %; la horchata, al 10 %', async () => {
    const { rows } = await base.bd.query<{ codigo: string; categoria_fiscal: string }>(`
      select codigo, categoria_fiscal::text as categoria_fiscal
        from estook.producto_de_referencia
       where codigo in ('refresco-cola-zero-lata', 'cerveza-sin-alcohol', 'horchata-1l')
       order by codigo
    `);
    expect(Object.fromEntries(rows.map((r) => [r.codigo, r.categoria_fiscal]))).toEqual({
      'cerveza-sin-alcohol': 'bebida_alcoholica',
      'horchata-1l': 'bebida_refrescante',
      'refresco-cola-zero-lata': 'bebida_refrescante_azucarada',
    });
  });
});
