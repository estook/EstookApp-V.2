import { describe, expect, it } from 'vitest';
import type { LoDeLlevar, OnlineEnElTablero } from '../datos/tipos.ts';
import {
  cuandoSeAbre,
  elResumenDeLasTiendas,
  lasTiendasDe,
  losOnlineAMedias,
} from './lasTiendas.ts';

const AHORA = new Date(2026, 11, 31, 20, 0).getTime();
const dentroDe = (min: number) => new Date(AHORA + min * 60_000).toISOString();

const ONLINE = {
  abierta: true,
  porque: null,
  abreALas: null,
  pausa: null,
  recoger: true,
  aDomicilio: true,
  pausaDelDomicilio: null,
} satisfies NonNullable<OnlineEnElTablero['tienda']>;

function lo(p: {
  readonly online?: Partial<NonNullable<OnlineEnElTablero['tienda']>>;
  readonly uber?: {
    readonly pausadaHasta?: string;
    readonly pausadaSinFin?: boolean;
    readonly retraso?: string;
  };
  readonly glovo?: { readonly cerradaHasta?: string; readonly cerradaSinFin?: boolean };
}): LoDeLlevar {
  return {
    minutosDePreparacion: 15,
    minutosDelAmbar: 5,
    ...(p.online === undefined
      ? {}
      : { online: { tienda: { ...ONLINE, ...p.online }, nuevos: [], anulados: [] } }),
    ...(p.uber === undefined
      ? {}
      : {
          uber: {
            abierto: true,
            tienda: {
              nombre: 'Casa Lola',
              aceptarSolos: false,
              pausadaHasta: p.uber.pausadaHasta ?? null,
              pausadaSinFin: p.uber.pausadaSinFin ?? false,
              retrasoMinutos: p.uber.retraso === undefined ? null : 20,
              retrasoHasta: p.uber.retraso ?? null,
            },
            nuevos: [],
            cancelados: [],
          },
        }),
    ...(p.glovo === undefined
      ? {}
      : {
          glovo: {
            abierto: true,
            tienda: {
              aceptarSolos: false,
              cerradaHasta: p.glovo.cerradaHasta ?? null,
              cerradaSinFin: p.glovo.cerradaSinFin ?? false,
            },
            nuevos: [],
            cancelados: [],
          },
        }),
    enMarcha: [],
    listos: [],
    salieron: [],
    salieronHoy: 0,
    leidoEn: new Date(AHORA).toISOString(),
  };
}
const resumen = (p: Parameters<typeof lo>[0]) =>
  elResumenDeLasTiendas(lasTiendasDe(lo(p), AHORA), AHORA);

describe('tus tiendas, en un botón', () => {
  it('como siempre, dice cuántas están abiertas', () => {
    expect(resumen({ online: {}, uber: {}, glovo: {} })).toEqual({
      titulo: '3 abiertas',
      debajo: 'Tus tiendas',
      tono: 'bien',
    });
    expect(resumen({ glovo: {} })).toMatchObject({ titulo: 'Abierta', debajo: 'Glovo' });
  });

  it('una en pausa se dice la primera, y hasta cuándo', () => {
    expect(resumen({ online: {}, glovo: { cerradaHasta: dentroDe(90) } })).toEqual({
      titulo: 'Glovo, en pausa',
      debajo: 'Hasta las 21:30',
      tono: 'mal',
    });
    expect(resumen({ uber: { pausadaHasta: dentroDe(1440), pausadaSinFin: true } })).toMatchObject({
      debajo: 'Hasta que la abras',
    });
    expect(resumen({ online: { pausa: { hasta: null } }, uber: {} })).toMatchObject({
      titulo: 'Tu tienda, en pausa',
    });
  });

  it('una pausa vencida ya no lo es, aunque el servidor todavía no se haya vuelto a leer', () => {
    expect(
      resumen({
        online: { abierta: false, porque: 'pausada', pausa: { hasta: dentroDe(-1) } },
        glovo: { cerradaHasta: dentroDe(-1) },
      }),
    ).toMatchObject({ titulo: '2 abiertas' });
  });

  it('sin domicilio, con retraso o con la caja cerrada, también se dice', () => {
    expect(
      resumen({ online: { pausaDelDomicilio: { hasta: null } }, uber: { retraso: dentroDe(30) } }),
    ).toMatchObject({ titulo: 'Sin domicilio', debajo: 'Hasta que la abras' });
    expect(resumen({ uber: { retraso: dentroDe(30) } })).toMatchObject({ tono: 'atencion' });
    expect(resumen({ online: { abierta: false, porque: 'sin_caja' }, uber: {} })).toEqual({
      titulo: '1 abierta',
      debajo: 'Tu tienda, cerrada',
      tono: 'mal',
    });
  });
});

describe('cada tienda', () => {
  it('la que solo reparte, con su reparto en pausa, está en pausa entera', () => {
    const [tienda] = lasTiendasDe(
      lo({
        online: {
          abierta: false,
          porque: 'pausada',
          recoger: false,
          pausaDelDomicilio: { hasta: null },
        },
      }),
      AHORA,
    );
    expect(tienda).toMatchObject({ pausa: { hastaMs: null }, domicilio: null });
  });

  it('dice cuándo se abre sola, o que la abre el local', () => {
    expect(cuandoSeAbre({ hastaMs: AHORA + 30 * 60_000 }, AHORA)).toBe(
      'En pausa · se abre sola a las 20:30',
    );
    expect(cuandoSeAbre({ hastaMs: AHORA + 9 * 3_600_000 }, AHORA)).toBe(
      'En pausa · se abre sola mañana',
    );
    expect(cuandoSeAbre({ hastaMs: null }, AHORA)).toBe('En pausa hasta que la abras');
  });
});

describe('al cerrar la caja', () => {
  it('cuenta lo online por aceptar y lo aceptado que no ha salido, y nada más', () => {
    const base = lo({ online: {} });
    const pedido = (puerta: 'web' | null) =>
      ({ cuentaId: String(puerta), puerta }) as unknown as LoDeLlevar['enMarcha'][number];
    expect(losOnlineAMedias(base)).toBe(0);
    expect(
      losOnlineAMedias({
        ...base,
        enMarcha: [pedido('web'), pedido(null)],
        listos: [pedido('web')],
      }),
    ).toBe(2);
  });
});
