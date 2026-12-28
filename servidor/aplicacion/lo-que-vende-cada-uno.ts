import {
  laMetaDelPeriodo,
  laMetaHastaHoy,
  type ObjetivoDeVenta,
  type PeriodoDelObjetivo,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import {
  cantidadVendida,
  importeDe,
  lasLineasVendidas,
  lasMesasDelServicio,
  loDevueltoEn,
  seCobro,
  seVendio,
  type LineaVendida,
} from './lo-que-se-vende.ts';

/**
 * **Lo que vende cada uno y sus objetivos** (0142, 0143 y 0241): lo comparten Negocio › Personal, la ventana de
 * Equipo › Personas y la tarjeta de cada camarero en su Panel.
 *
 * Lo cobrado (0156): la venta es de quien llevó la mesa, aunque el efectivo lo cobrara otro en la caja; y lo
 * devuelto resta a quien llevó la mesa del ticket, el día en que se devolvió.
 */

export interface ElObjetivoDeTodos extends ObjetivoDeVenta {
  readonly cadaUnoLoVe: boolean;
}

export interface ElDeUnaPersona {
  readonly personaId: string;
  /** Nulo: tiene el de todos, y solo cambia si lo ve. */
  readonly suyo: ObjetivoDeVenta | null;
  /** Nulo: lo que diga el de todos. */
  readonly loVe: boolean | null;
}

export interface LosObjetivosDelLocal {
  readonly deTodos: ElObjetivoDeTodos | null;
  readonly deCadaUno: readonly ElDeUnaPersona[];
}

export async function losObjetivosDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<LosObjetivosDelLocal> {
  const filas = await contexto.sql<
    {
      persona_id: string | null;
      periodo: PeriodoDelObjetivo | null;
      centimos: number | null;
      cada_uno_lo_ve: boolean | null;
    }[]
  >`
    select persona_id::text as persona_id, periodo, centimos, cada_uno_lo_ve
      from estook.objetivo_de_venta where local_id = ${localId}::uuid
  `;
  const comoObjetivo = (f: (typeof filas)[number]): ObjetivoDeVenta | null =>
    f.periodo === null || f.centimos === null ? null : { periodo: f.periodo, centimos: f.centimos };
  const general = filas.find((f) => f.persona_id === null);
  const deTodos = general === undefined ? null : comoObjetivo(general);
  return {
    deTodos: deTodos === null ? null : { ...deTodos, cadaUnoLoVe: general?.cada_uno_lo_ve ?? true },
    deCadaUno: filas.flatMap((f) =>
      f.persona_id === null
        ? []
        : [{ personaId: f.persona_id, suyo: comoObjetivo(f), loVe: f.cada_uno_lo_ve }],
    ),
  };
}

export interface ElObjetivoDeAlguien {
  readonly objetivo: ObjetivoDeVenta | null;
  readonly esSuyo: boolean;
  /** Lo que debería vender en el periodo que se mira, repartido por días si es otro. */
  readonly meta: number | null;
  /** Lo que toca llevar vendido hoy: dice si va por delante o por detrás. */
  readonly metaHastaHoy: number | null;
}

/** El suyo o el de todos, y lo que le toca en un periodo (0143). */
export function elObjetivoDe(
  objetivos: LosObjetivosDelLocal,
  personaId: string,
  periodo: { readonly desde: string; readonly hasta: string },
  hoy: string,
): ElObjetivoDeAlguien {
  const suyo = objetivos.deCadaUno.find((d) => d.personaId === personaId)?.suyo ?? null;
  const objetivo =
    suyo ??
    (objetivos.deTodos === null
      ? null
      : { periodo: objetivos.deTodos.periodo, centimos: objetivos.deTodos.centimos });
  const meta = objetivo === null ? null : laMetaDelPeriodo(objetivo, periodo.desde, periodo.hasta);
  return {
    objetivo,
    esSuyo: suyo !== null,
    meta,
    metaHastaHoy: meta === null ? null : laMetaHastaHoy(meta, periodo.desde, periodo.hasta, hoy),
  };
}

export interface LoQueVendeUno {
  readonly personaId: string;
  readonly conIva: number;
  readonly mesas: number;
  readonly platos: readonly {
    readonly platoId: string | null;
    readonly nombre: string;
    readonly uds: number;
  }[];
}

/** Lo que ha vendido cada uno entre dos jornadas, con IVA, y las líneas de las que sale. */
export async function loQueVendeCadaUno(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<{
  readonly personas: readonly LoQueVendeUno[];
  readonly lineas: readonly LineaVendida[];
}> {
  const [lineas, mesas, devuelto] = await Promise.all([
    lasLineasVendidas(contexto, localId, desde, hasta),
    lasMesasDelServicio(contexto, localId, desde, hasta),
    loDevueltoEn(contexto, localId, desde, hasta),
  ]);
  interface Suyo {
    conIva: number;
    mesas: number;
    platos: Map<string, { platoId: string | null; nombre: string; uds: number }>;
  }
  const deCadaUno = new Map<string, Suyo>();
  // Un pedido de Uber Eats o Glovo lleva a quien pulsó «Aceptar»: no lo ha vendido esa persona, y en su Panel
  // tampoco cuenta (`lo_que_he_vendido` mira lo cobrado en el local).
  const dePlataforma = new Set(mesas.filter((m) => m.tipo === 'reparto').map((m) => m.cuentaId));
  for (const l of lineas) {
    if (!seVendio(l) || l.camareroId === null || dePlataforma.has(l.cuentaId)) continue;
    const uno: Suyo = deCadaUno.get(l.camareroId) ?? {
      conIva: 0,
      mesas: 0,
      platos: new Map<string, { platoId: string | null; nombre: string; uds: number }>(),
    };
    deCadaUno.set(l.camareroId, uno);
    uno.conIva += importeDe(l);
    if (l.destino === 'ninguno') continue;
    const clave = l.platoId ?? l.nombre;
    const plato = uno.platos.get(clave);
    if (plato === undefined) {
      uno.platos.set(clave, { platoId: l.platoId, nombre: l.nombre, uds: cantidadVendida(l) });
    } else plato.uds += cantidadVendida(l);
  }
  for (const d of devuelto) {
    const uno = d.camareroId === null ? undefined : deCadaUno.get(d.camareroId);
    if (uno !== undefined) uno.conIva = Math.max(0, uno.conIva - d.importe);
  }
  for (const m of mesas) {
    if (!seCobro(m) || m.camareroId === null || dePlataforma.has(m.cuentaId)) continue;
    const uno = deCadaUno.get(m.camareroId);
    if (uno !== undefined) uno.mesas += 1;
  }
  return {
    lineas,
    personas: [...deCadaUno].map(([personaId, uno]) => ({
      personaId,
      conIva: uno.conIva,
      mesas: uno.mesas,
      platos: [...uno.platos.values()].filter((p) => p.uds > 0).sort((a, b) => b.uds - a.uds),
    })),
  };
}
