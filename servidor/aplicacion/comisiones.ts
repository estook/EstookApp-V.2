import {
  comoComision,
  elMesDe,
  elMesSiguiente,
  elPorcentajeEnLetra,
  enQueMesEntra,
  laComisionQueTenia,
  losApuntesDeLasComisiones,
  masMeses,
  type ApunteDeComision,
  type CodigoDePlan,
  type Comision,
  type ComisionPactada,
  type LoQueHayParaLaCuenta,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { hoyEnMadrid, sabeDeComisiones } from './pago.ts';

/**
 * Las comisiones de los vendedores (0245, apartado 5; decisión 0248): lo que la API junta para la cuenta, y
 * cerrar cada mes. **La cuenta la hace el dominio** (`losApuntesDeLasComisiones`).
 *
 * El mes en curso se cuenta cada vez que se mira, con los cobros que ya ha avisado Stripe. El día 1 el reloj
 * cierra el anterior (`cerrar-las-comisiones.ts`): lo escribe en `comision_ganada` y **no cambia más**. Lo que llegue tarde de un
 * mes cerrado entra en el que siga abierto.
 *
 * No cuentan los de ejemplo, los de la casa, ni lo cobrado con el otro modo de Stripe, como en Ventas (0077).
 */

export type Modo = 'prueba' | 'real';

export interface ComisionDelVendedor extends Comision {
  /** Desde qué día vale, `AAAA-MM-DD`. */
  readonly desde: string;
}

/** Una línea de la cuenta de un mes, venga de un mes cerrado o del que está en curso. */
export interface LineaDeComision {
  readonly mes: string;
  readonly vendedorId: string | null;
  readonly organizacionId: string | null;
  readonly cliente: string;
  readonly tipo: ApunteDeComision['tipo'] | 'no_cuenta' | 'arrastre';
  readonly plan: string | null;
  readonly mesDelCliente: number | null;
  readonly pagado: number;
  readonly parte: number;
  readonly importe: number;
  readonly motivo: PorQueNoCuenta | null;
}

/** Por qué un local que ya pagaba no cuenta en un mes. */
export type PorQueNoCuenta = 'impago' | 'baja' | 'sin_cobro';

export interface PagoApuntado {
  readonly vendedorId: string;
  readonly mes: string;
  readonly comision: number;
  readonly iva: number;
  readonly retencionPct: number;
  readonly retencion: number;
  readonly total: number;
  readonly factura: string;
  readonly pagadoEl: string;
}

export interface LasComisiones {
  readonly modo: Modo;
  /** El mes en curso, «2026-12». */
  readonly mes: string;
  readonly ultimoCerrado: string | null;
  /** La que tiene hoy cada vendedor. */
  readonly pactada: ReadonlyMap<string, ComisionDelVendedor>;
  /** Todo lo contado: los meses cerrados, tal cual quedaron, y lo que sigue abierto. */
  readonly lineas: readonly LineaDeComision[];
  readonly pagos: readonly PagoApuntado[];
  /** La que vale para cada cliente: la que su vendedor tenía el día que lo trajo. */
  readonly laDeCadaCliente: ReadonlyMap<string, Comision | null>;
  /** De los que están de baja, hasta cuándo ganan. */
  readonly gananHasta: ReadonlyMap<string, Date>;
  /** Los cobros, las devoluciones y de quién es cada cliente: con lo mismo se cuenta la rentabilidad (0251). */
  readonly conLoQueSeCuenta: LoQueHayParaLaCuenta;
}

/** Lo que hace falta saber de un cliente: es una fila de la lista de Clientes. */
export interface ClienteDeLasComisiones {
  readonly organizacionId: string;
  readonly nombre: string;
  readonly esEjemplo: boolean;
  readonly deLaCasa: boolean;
  readonly plan: string | null;
  readonly intervalo: string | null;
}
type Cliente = ClienteDeLasComisiones;

export const elModo = (contexto: Contexto): Modo => contexto.pagos?.modo ?? 'prueba';

/** Los meses ya cerrados de este modo: del primero al último, sin huecos. */
export interface LoCerrado {
  readonly primero: string | null;
  readonly ultimo: string | null;
}

export async function loCerrado(contexto: Contexto, modo: Modo): Promise<LoCerrado> {
  const [fila] = await contexto.sql<LoCerrado[]>`
    select to_char(min(mes), 'YYYY-MM') as primero, to_char(max(mes), 'YYYY-MM') as ultimo
      from plataforma.mes_de_comisiones where modo = ${modo}
  `;
  return { primero: fila?.primero ?? null, ultimo: fila?.ultimo ?? null };
}

/**
 * En qué mes se cuenta un apunte que no está en ninguno cerrado. Lo de antes de la primera comisión es
 * historia, y lo que no es de ningún vendedor no se cierra: las dos cosas se quedan en su mes.
 */
export function suMes(a: ApunteDeComision, { primero, ultimo }: LoCerrado): string {
  const suyo = elMesDe(a.cuando);
  if (a.vendedorId === null || (primero !== null && suyo < primero)) return suyo;
  return enQueMesEntra(a.cuando, ultimo);
}

async function lasPactadas(contexto: Contexto): Promise<readonly ComisionPactada[]> {
  const filas = await contexto.sql<
    { vendedor_id: string; tipo: string; escalones: unknown; inicial: unknown; desde: string }[]
  >`
    select vendedor_id, tipo, escalones, inicial, desde::text as desde
      from plataforma.comision_de_vendedor order by desde, id
  `;
  return filas.flatMap((f) => {
    const comision = comoComision(f);
    return comision === null
      ? []
      : [{ ...comision, vendedorId: f.vendedor_id, desde: new Date(f.desde) }];
  });
}

/** Lo que hace falta para la cuenta, y la cuenta hasta ahora. */
export async function laCuenta(
  contexto: Contexto,
  modo: Modo,
  clientes: readonly Cliente[],
): Promise<{
  readonly apuntes: readonly ApunteDeComision[];
  readonly comisiones: readonly ComisionPactada[];
  readonly gananHasta: ReadonlyMap<string, Date>;
  readonly laDeCadaCliente: ReadonlyMap<string, Comision | null>;
  readonly conLoQueSeCuenta: LoQueHayParaLaCuenta;
}> {
  const { sql } = contexto;
  const cobros = await sql<
    {
      id: string;
      organizacion_id: string;
      cobrado_en: string;
      importe: number;
      sin_iva: number;
      plan: string | null;
      locales: number | null;
      desde: string | null;
      hasta: string | null;
      /** De la 0224. */
      partes: { plan: CodigoDePlan; locales: number; sin_iva: number }[] | null;
    }[]
  >`
    select id, organizacion_id, cobrado_en::text as cobrado_en, importe, sin_iva, plan, locales,
           desde::text as desde, hasta::text as hasta, to_jsonb(c) -> 'partes' as partes
      from plataforma.cobro c where modo = ${modo}
  `;
  const devoluciones = await sql<
    {
      id: string;
      organizacion_id: string;
      devuelto_en: string;
      importe: number;
      cobro_id: string | null;
    }[]
  >`
    select id::text as id, organizacion_id, devuelto_en::text as devuelto_en, importe, cobro_id
      from plataforma.devolucion where modo = ${modo}
  `;
  const quienes = await sql<
    { organizacion_id: string; vendedor_id: string | null; desde: string }[]
  >`
    select organizacion_id, vendedor_id, desde::text as desde from plataforma.quien_lo_trajo order by id
  `;
  const bajas = await sql<{ id: string; gana_hasta: string }[]>`
    select id, gana_hasta::text as gana_hasta from plataforma.vendedor where gana_hasta is not null
  `;
  const comisiones = await lasPactadas(contexto);
  const gananHasta = new Map(bajas.map((b) => [b.id, new Date(b.gana_hasta)]));
  const cuentan = new Map(
    clientes.filter((c) => !c.esEjemplo && !c.deLaCasa).map((c) => [c.organizacionId, c]),
  );
  const conLoQueSeCuenta: LoQueHayParaLaCuenta = {
    cobros: cobros.flatMap((c) => {
      const cliente = cuentan.get(c.organizacion_id);
      if (cliente === undefined) return [];
      const cobradoEn = new Date(c.cobrado_en);
      const desde = c.desde === null ? cobradoEn : new Date(c.desde);
      return [
        {
          id: c.id,
          organizacionId: c.organizacion_id,
          cobradoEn,
          importe: c.importe,
          sinIva: c.sin_iva,
          // De los de antes de la 0207 no se apuntó de qué eran: se cuentan como lo que paga hoy.
          plan: (c.plan ?? cliente.plan) as CodigoDePlan | null,
          locales: c.locales ?? 1,
          partes: c.partes?.map((p) => ({ plan: p.plan, locales: p.locales, sinIva: p.sin_iva })),
          desde,
          hasta:
            c.hasta !== null
              ? new Date(c.hasta)
              : cliente.intervalo === 'ano'
                ? new Date(`${masMeses(hoyEnMadrid(desde), 12)}T12:00:00Z`)
                : null,
        },
      ];
    }),
    devoluciones: devoluciones.map((d) => ({
      id: d.id,
      organizacionId: d.organizacion_id,
      devueltoEn: new Date(d.devuelto_en),
      importe: d.importe,
      cobroId: d.cobro_id,
    })),
    quienLosTrajo: quienes.map((q) => ({
      organizacionId: q.organizacion_id,
      vendedorId: q.vendedor_id,
      desde: new Date(q.desde),
    })),
    comisiones,
    gananHasta,
  };
  const apuntes = losApuntesDeLasComisiones(conLoQueSeCuenta, contexto.ahora);
  // Van por orden: manda el último.
  const laDeCadaCliente = new Map(
    quienes.map((q) => [
      q.organizacion_id,
      q.vendedor_id === null
        ? null
        : laComisionQueTenia(comisiones, q.vendedor_id, new Date(q.desde)),
    ]),
  );
  return { apuntes, comisiones, gananHasta, laDeCadaCliente, conLoQueSeCuenta };
}

export async function lasClavesCerradas(
  contexto: Contexto,
  modo: Modo,
): Promise<ReadonlySet<string>> {
  const filas = await contexto.sql<{ clave: string }[]>`
    select clave from plataforma.comision_ganada where modo = ${modo}
  `;
  return new Set(filas.map((f) => f.clave));
}

const comoLinea = (a: ApunteDeComision, mes: string, cliente: string): LineaDeComision => ({
  mes,
  vendedorId: a.vendedorId,
  organizacionId: a.organizacionId,
  cliente,
  tipo: a.tipo,
  plan: a.plan,
  mesDelCliente: a.mesDelCliente,
  pagado: a.pagado,
  parte: a.parte,
  importe: a.importe,
  motivo: null,
});

/** Todo lo de las comisiones, para las pantallas del admin. Nulo si la base todavía no las conoce. */
export async function lasComisiones(
  contexto: Contexto,
  clientes: readonly Cliente[],
): Promise<LasComisiones | null> {
  if (!(await sabeDeComisiones(contexto))) return null;
  const modo = elModo(contexto);
  const mes = elMesDe(contexto.ahora);
  const cerrado = await loCerrado(contexto, modo);
  const { apuntes, comisiones, gananHasta, laDeCadaCliente, conLoQueSeCuenta } = await laCuenta(
    contexto,
    modo,
    clientes,
  );
  const cerradas = await contexto.sql<
    {
      mes: string;
      clave: string;
      vendedor_id: string;
      organizacion_id: string | null;
      cliente: string | null;
      tipo: string;
      plan: string | null;
      mes_del_cliente: number | null;
      pagado: number;
      parte: number;
      importe: number;
      motivo: string | null;
    }[]
  >`
    select to_char(mes, 'YYYY-MM') as mes, clave, vendedor_id, organizacion_id, cliente, tipo, plan,
           mes_del_cliente, pagado, parte::float8 as parte, importe, motivo
      from plataforma.comision_ganada where modo = ${modo} order by mes, id
  `;
  const pagos = await contexto.sql<
    {
      vendedor_id: string;
      mes: string;
      comision: number;
      iva: number;
      retencion_pct: number;
      retencion: number;
      total: number;
      factura: string;
      pagado_el: string;
    }[]
  >`
    select vendedor_id, to_char(mes, 'YYYY-MM') as mes, comision, iva, retencion_pct, retencion, total,
           factura, to_char(pagado_el, 'YYYY-MM-DD') as pagado_el
      from plataforma.pago_a_vendedor where modo = ${modo}
  `;
  const nombreDe = new Map(clientes.map((c) => [c.organizacionId, c.nombre]));
  const yaCerradas = new Set(cerradas.map((c) => c.clave));
  const pactada = new Map<string, ComisionDelVendedor>();
  for (const { vendedorId, desde, ...comision } of comisiones) {
    pactada.set(vendedorId, { ...comision, desde: hoyEnMadrid(desde) });
  }
  const arrastran = loQueArrastran(
    cerradas
      .filter((c) => c.mes === cerrado.ultimo)
      .map((c) => ({ vendedorId: c.vendedor_id, importe: c.importe })),
  );
  return {
    modo,
    mes,
    ultimoCerrado: cerrado.ultimo,
    laDeCadaCliente,
    gananHasta,
    conLoQueSeCuenta,
    pactada,
    lineas: [
      ...cerradas.map((c): LineaDeComision => ({
        mes: c.mes,
        vendedorId: c.vendedor_id,
        organizacionId: c.organizacion_id,
        cliente: c.cliente ?? '',
        tipo: c.tipo as LineaDeComision['tipo'],
        plan: c.plan,
        mesDelCliente: c.mes_del_cliente,
        pagado: c.pagado,
        parte: c.parte,
        importe: c.importe,
        motivo: c.motivo as PorQueNoCuenta | null,
      })),
      ...apuntes
        .filter((a) => !yaCerradas.has(a.clave))
        .map((a) => comoLinea(a, suMes(a, cerrado), nombreDe.get(a.organizacionId) ?? '')),
      ...(cerrado.ultimo === null
        ? []
        : arrastran.map((x) => unArrastre(x, elMesSiguiente(cerrado.ultimo ?? mes)))),
    ],
    pagos: pagos.map((p) => ({
      vendedorId: p.vendedor_id,
      mes: p.mes,
      comision: p.comision,
      iva: p.iva,
      retencionPct: p.retencion_pct,
      retencion: p.retencion,
      total: p.total,
      factura: p.factura,
      pagadoEl: p.pagado_el,
    })),
  };
}

/** Quien acaba un mes en negativo —se devolvió más de lo que ganó— empieza el siguiente con eso restado. */
export function loQueArrastran(
  lineas: readonly { readonly vendedorId: string; readonly importe: number }[],
): readonly { readonly vendedorId: string; readonly importe: number }[] {
  const suma = new Map<string, number>();
  for (const l of lineas) suma.set(l.vendedorId, (suma.get(l.vendedorId) ?? 0) + l.importe);
  return [...suma]
    .filter(([, importe]) => importe < 0)
    .map(([vendedorId, importe]) => ({ vendedorId, importe }));
}

const unArrastre = (
  x: { readonly vendedorId: string; readonly importe: number },
  mes: string,
): LineaDeComision => ({
  mes,
  vendedorId: x.vendedorId,
  organizacionId: null,
  cliente: '',
  tipo: 'arrastre',
  plan: null,
  mesDelCliente: null,
  pagado: 0,
  parte: 0,
  importe: x.importe,
  motivo: null,
});

// ── Lo que enseñan las pantallas ─────────────────────────────────────────────

/** Lo de un cliente en el mes en curso, para su fila en Clientes y en la ficha de su vendedor. */
export interface LoQueGanaConUnCliente {
  readonly pagado: number;
  readonly gana: number;
  /** De dónde sale: «20 %», «pago inicial», «en el mes 2», «ya acabó». Vacío: este mes no ha pagado aún. */
  readonly porque: string;
  /** En qué mes suyo va, desde su primer cobro. Nulo: no ha pagado nunca. */
  readonly mes: number | null;
}

export function loDeCadaCliente(
  c: LasComisiones,
  clientes: readonly Cliente[],
): Readonly<Record<string, LoQueGanaConUnCliente>> {
  const de = new Map<string, LineaDeComision[]>();
  for (const l of c.lineas) {
    if (l.organizacionId !== null) {
      de.set(l.organizacionId, [...(de.get(l.organizacionId) ?? []), l]);
    }
  }
  return Object.fromEntries(
    clientes.map((x) => {
      const suyas = de.get(x.organizacionId) ?? [];
      const este = suyas.filter((l) => l.mes === c.mes);
      const meses = suyas.flatMap((l) => (l.mesDelCliente === null ? [] : [l.mesDelCliente]));
      return [
        x.organizacionId,
        {
          pagado: laSuma(este, 'pagado'),
          gana: laSuma(este),
          porque: elPorque(este, c.laDeCadaCliente.get(x.organizacionId) ?? null),
          mes: meses.length === 0 ? null : Math.max(...meses),
        },
      ];
    }),
  );
}

/** «20 %», «20 % + pago inicial», «en el mes 2», «ya acabó». */
export function elPorque(lineas: readonly LineaDeComision[], comision: Comision | null): string {
  const cuotas = lineas.filter((l) => l.tipo === 'cuota' && l.vendedorId !== null);
  const partes = [...new Set(cuotas.filter((l) => l.parte > 0).map((l) => l.parte))];
  const dice = [
    ...partes.map(elPorcentajeEnLetra),
    ...(lineas.some((l) => l.tipo === 'inicial') ? ['pago inicial'] : []),
  ].join(' + ');
  const [una] = cuotas;
  if (dice !== '' || una === undefined) return dice;
  if (comision === null) return 'sin comisión';
  const espera = comision.inicial;
  return espera !== null && (una.mesDelCliente ?? 0) < espera.mes
    ? `en el mes ${String(espera.mes)}`
    : 'ya acabó';
}

/** Un mes de un vendedor, para sus pagos. */
export interface MesDeUnVendedor {
  readonly mes: string;
  readonly clientes: number;
  readonly pagado: number;
  readonly importe: number;
  readonly pago: PagoApuntado | null;
}

/** Los meses cerrados de un vendedor con algo que contar, del último al primero. */
export function susMeses(c: LasComisiones, vendedorId: string): readonly MesDeUnVendedor[] {
  const de = new Map<string, LineaDeComision[]>();
  for (const l of c.lineas) {
    if (l.vendedorId !== vendedorId || c.ultimoCerrado === null || l.mes > c.ultimoCerrado)
      continue;
    de.set(l.mes, [...(de.get(l.mes) ?? []), l]);
  }
  return [...de]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([mes, lineas]) => ({
      mes,
      clientes: cuantosPagan(lineas),
      pagado: laSuma(lineas, 'pagado'),
      importe: laSuma(lineas),
      pago: c.pagos.find((p) => p.vendedorId === vendedorId && p.mes === mes) ?? null,
    }));
}

// ── Sumas que usan varias pantallas ──────────────────────────────────────────

export const laSuma = (
  lineas: readonly LineaDeComision[],
  de: 'pagado' | 'importe' = 'importe',
): number => lineas.reduce((s, l) => s + l[de], 0);

/** Cuántos locales han pagado algo en esas líneas. */
export const cuantosPagan = (lineas: readonly LineaDeComision[]): number =>
  new Set(lineas.filter((l) => l.tipo === 'cuota' && l.pagado > 0).map((l) => l.organizacionId))
    .size;
