import { centimos, conSimbolo, porFraccion, repartirEnPartesIguales } from './dinero.ts';
import {
  ESCALONES_COMO_MUCHO,
  MESES_COMO_MUCHO,
  PLANES_CON_OFERTA,
  comoEscalones,
  duranteEnLetra,
  elMesDelCliente,
  elPorcentajeEnLetra,
  esPorcentajeDeOferta,
  loQueDescuentaElMes,
  losTramosDelPlan,
  type EscalonDeOferta,
  type PlanConOferta,
} from './ofertas.ts';
import { planPorCodigo, type CodigoDePlan } from './registro.ts';
import { masMeses } from './suscripcion.ts';
import { fechaEnElLocal, type FechaOperativa } from './tiempo.ts';

/**
 * La comisión de cada vendedor (0245, apartado 5; decisión 0248): cómo se pacta y **toda la cuenta de lo que
 * gana**, sin leer nada. La API junta los cobros que avisó Stripe, y esto dice cuánto es de cada uno.
 *
 * Las reglas, dichas una vez:
 *
 *   · Sale **de lo que el restaurante ha pagado de verdad, sin IVA y con su descuento**. Sin cobro no hay
 *     comisión: ni en los días gratis, ni de quien no paga, ni de quien se fue.
 *   · Los meses son **del cliente** y cuentan desde su primer cobro. No se paran en Pausa, ni al cambiar de
 *     plan, ni al abrir otro local.
 *   · Un cobro que cubre varios meses **se reparte entre ellos**, y cada mes lleva su tanto por ciento.
 *   · Cada cliente conserva la comisión que su vendedor tenía **el día que lo trajo**.
 *   · Un cobro es de quien era su vendedor **cuando se cobró**: cambiarlo vale desde el siguiente.
 *   · Lo devuelto se resta en el mes en que se devuelve, y al mismo que lo ganó.
 */

// ── Cómo se pacta ────────────────────────────────────────────────────────────

/** Los tres tipos, en el orden en que se eligen: el pago inicial, el último (0245). */
export const TIPOS_DE_COMISION = ['lineal', 'escalonado', 'inicial'] as const;
export type TipoDeComision = (typeof TIPOS_DE_COMISION)[number];

/** Un importe, una sola vez por cada local que trae. */
export interface PagoInicial {
  /** En céntimos, el de cada plan. */
  readonly importes: Readonly<Record<PlanConOferta, number>>;
  /** El mes del cliente en que se gana, al pagarlo. */
  readonly mes: number;
}

/** Lo que pesa como mucho su contrato, en PDF (0249). El mismo tope que una nómina. */
export const TOPE_DEL_CONTRATO = 10 * 1024 * 1024;

export interface Comision {
  readonly tipo: TipoDeComision;
  /**
   * Su parte, con **la misma tabla que un descuento** (0245): cuántos meses dura cada escalón y el tanto por
   * ciento de cada plan. Vacía en el pago inicial. Acabados los escalones, ya no gana.
   */
  readonly escalones: readonly EscalonDeOferta[];
  /** Nulo: no lleva. Con la cuota lineal y con el escalonado es un añadido. */
  readonly inicial: PagoInicial | null;
}

export const NOMBRE_DE_LA_COMISION: Readonly<Record<TipoDeComision, string>> = {
  lineal: 'Cuota lineal',
  escalonado: 'Pago escalonado',
  inicial: 'Pago inicial',
};

/** El pago inicial llega hasta 999 €, y se gana como muy tarde al año. */
export const PAGO_INICIAL_COMO_MUCHO = 99_900;
export const MES_DEL_PAGO_INICIAL_COMO_MUCHO = 12;

function porQueNoValeElInicial({ importes, mes }: PagoInicial): string | null {
  if (!Number.isInteger(mes) || mes < 1 || mes > MES_DEL_PAGO_INICIAL_COMO_MUCHO) {
    return `El pago inicial se gana entre el mes 1 y el ${String(MES_DEL_PAGO_INICIAL_COMO_MUCHO)}.`;
  }
  const valen = PLANES_CON_OFERTA.every(
    (p) =>
      Number.isInteger(importes[p]) && importes[p] >= 0 && importes[p] <= PAGO_INICIAL_COMO_MUCHO,
  );
  if (!valen) return 'El pago inicial va de 0 a 999 €.';
  return PLANES_CON_OFERTA.some((p) => importes[p] > 0)
    ? null
    : 'Escribe cuánto es el pago inicial.';
}

/** Por qué no vale, en una frase para quien la escribe. Nulo: vale. */
export function porQueNoValeLaComision({ tipo, escalones, inicial }: Comision): string | null {
  const no = inicial === null ? null : porQueNoValeElInicial(inicial);
  if (no !== null) return no;
  if (tipo === 'inicial') {
    if (escalones.length > 0) return 'Un pago inicial no lleva tanto por ciento.';
    return inicial === null ? 'Escribe cuánto es el pago inicial.' : null;
  }
  if (escalones.length === 0) return 'Escribe qué parte se lleva.';
  if (tipo === 'lineal' && escalones.length > 1) return 'Una cuota lineal no lleva escalones.';
  if (escalones.length > ESCALONES_COMO_MUCHO) {
    return `Son ${String(ESCALONES_COMO_MUCHO)} escalones como mucho.`;
  }
  for (const [i, e] of escalones.entries()) {
    if (e.meses === null) {
      if (i < escalones.length - 1) return 'Solo el último escalón puede ser para siempre.';
    } else if (!Number.isInteger(e.meses) || e.meses < 1 || e.meses > MESES_COMO_MUCHO) {
      return `Los meses van de 1 a ${String(MESES_COMO_MUCHO)}.`;
    }
    if (!PLANES_CON_OFERTA.every((p) => esPorcentajeDeOferta(e.menos[p]))) {
      return 'Su parte va de 0 a 100, de medio en medio punto.';
    }
  }
  return escalones.some((e) => PLANES_CON_OFERTA.some((p) => e.menos[p] > 0))
    ? null
    : 'Escribe qué parte se lleva.';
}

const esElMismo = (de: Readonly<Record<PlanConOferta, number>>) =>
  PLANES_CON_OFERTA.every((p) => de[p] === de.pro);
/** «45 €», «37,50 €». */
const sinCeros = (c: number) => conSimbolo(centimos(c)).replace(',00', '');

/** «20 % siempre», «20 → 15 → 10 → 5 %», «45 € con un Pro, una vez»: la comisión en una línea. */
export function laComisionEnPalabras({ tipo, escalones, inicial }: Comision): string {
  const con = inicial === null ? '' : `${sinCeros(inicial.importes.pro)} `;
  if (tipo === 'inicial') return `${con}con un Pro, una vez`;
  const mas = inicial === null ? '' : `, y ${con}al empezar con un Pro`;
  const [primero] = escalones;
  if (primero === undefined) return '';
  if (tipo === 'lineal') {
    const cuanto = esElMismo(primero.menos)
      ? elPorcentajeEnLetra(primero.menos.pro)
      : 'según el plan';
    return `${cuanto} ${primero.meses === null ? 'siempre' : duranteEnLetra(primero.meses)}${mas}`;
  }
  if (!escalones.every((e) => esElMismo(e.menos))) return `según el plan${mas}`;
  const pasos = [
    ...escalones.map((e) => e.menos.pro),
    ...(escalones.at(-1)?.meses === null ? [] : [0]),
  ];
  return `${pasos.map((n) => String(n).replace('.', ',')).join(' → ')} %${mas}`;
}

/** «Cuota lineal · 20 % siempre». */
export const laComisionEnCorto = (c: Comision): string =>
  `${NOMBRE_DE_LA_COMISION[c.tipo]} · ${laComisionEnPalabras(c)}`;

/** Lo guardado o recibido, comprobado: un dato raro nunca puede acabar en un pago. Nulo si no vale. */
export function comoComision(cosa: {
  readonly tipo: unknown;
  readonly escalones: unknown;
  readonly inicial: unknown;
}): Comision | null {
  const tipo = TIPOS_DE_COMISION.find((t) => t === cosa.tipo);
  if (tipo === undefined) return null;
  let inicial: PagoInicial | null = null;
  if (cosa.inicial !== null && cosa.inicial !== undefined) {
    const { importes, mes } = cosa.inicial as { importes?: Record<string, unknown>; mes?: unknown };
    const de = (p: PlanConOferta) => (typeof importes?.[p] === 'number' ? importes[p] : Number.NaN);
    inicial = {
      importes: {
        gestion: de('gestion'),
        esencial: de('esencial'),
        pro: de('pro'),
        pay: de('pay'),
      },
      mes: typeof mes === 'number' ? mes : Number.NaN,
    };
  }
  const comision: Comision = { tipo, escalones: comoEscalones(cosa.escalones), inicial };
  return porQueNoValeLaComision(comision) === null ? comision : null;
}

// ── Lo que saldría, mientras se escribe ──────────────────────────────────────

const elPrecio = (plan: PlanConOferta) => planPorCodigo(plan)?.alMesPorLocal ?? 0;
const suParte = (importe: number, parte: number) => porFraccion(centimos(importe), parte / 100);

/** Lo que gana con un local de ese plan en su mes `mes`, al precio normal. */
export function loQueGanaElMes(c: Comision, plan: PlanConOferta, mes: number): number {
  return (
    suParte(elPrecio(plan), loQueDescuentaElMes(c.escalones, plan, mes)) +
    (c.inicial?.mes === mes ? c.inicial.importes[plan] : 0)
  );
}

/**
 * Lo que cuesta un local al mes, en céntimos: **es una estimación**, la de `docs/coste-por-local.md`, y una
 * prueba mira que digan lo mismo. Con Estook TPV en Pro y en Pay, que es el caso que más cuesta de los
 * normales. En Gestión, sin analizar la zona y sin conector, que ese plan no lleva (0251).
 */
export const LO_QUE_CUESTA_UN_LOCAL: Readonly<Record<PlanConOferta, number>> = {
  gestion: 124,
  esencial: 315,
  pro: 769,
  pay: 1696,
};

export interface UnAnoVendiendo {
  /** El primer año, el segundo o el tercero. */
  readonly ano: number;
  readonly lePagamos: number;
  readonly nosQueda: number;
}

/** Lo que pasa cada doce meses si vende `locales` de un plan todos los meses y ninguno se va. */
export function siVendeAlMes(
  c: Comision,
  plan: PlanConOferta,
  locales: number,
): readonly UnAnoVendiendo[] {
  const cuesta = LO_QUE_CUESTA_UN_LOCAL[plan];
  const gana = Array.from({ length: 36 }, (_, i) => loQueGanaElMes(c, plan, i + 1));
  return [1, 2, 3].map((ano) => {
    let mesesPagados = 0;
    let lePagamos = 0;
    for (let mes = 12 * (ano - 1) + 1; mes <= 12 * ano; mes += 1) {
      // Ese mes hay un local en su mes 1, otro en el 2… hasta el que entró el primero.
      mesesPagados += mes * locales;
      for (let suyo = 1; suyo <= mes; suyo += 1) lePagamos += (gana[suyo - 1] ?? 0) * locales;
    }
    return {
      ano,
      lePagamos,
      nosQueda: mesesPagados * (elPrecio(plan) - cuesta) - lePagamos,
    };
  });
}

/** En qué mes de un local se ha recuperado ya el pago inicial. Nulo si no lo hay o no llega. */
export function cuandoSeRecupera(c: Comision, plan: PlanConOferta): number | null {
  const cuesta = LO_QUE_CUESTA_UN_LOCAL[plan];
  if (c.inicial === null) return null;
  let queda = 0;
  let malo = 0;
  for (let mes = 1; mes <= 36; mes += 1) {
    queda += elPrecio(plan) - cuesta - loQueGanaElMes(c, plan, mes);
    if (queda < 0) malo = mes;
  }
  return malo === 36 ? null : Math.max(malo + 1, c.inicial.mes);
}

// ── La cuenta ────────────────────────────────────────────────────────────────

/** Un cobro de Stripe, con lo que dice su factura. */
export interface CobroDelCliente {
  readonly id: string;
  readonly organizacionId: string;
  readonly cobradoEn: Date;
  /** Lo cobrado con su IVA, para saber qué parte es una devolución. */
  readonly importe: number;
  readonly sinIva: number;
  /** El que pagaba. Nulo si no se sabe. */
  readonly plan: CodigoDePlan | null;
  readonly locales: number;
  /** Lo de cada plan, si cada local lleva el suyo (0286). Suman `sinIva`, y el mayor va el primero. */
  readonly partes?: readonly ParteDeUnCobro[] | null | undefined;
  /** El periodo que cubre. */
  readonly desde: Date;
  readonly hasta: Date | null;
}

export interface ParteDeUnCobro {
  readonly plan: CodigoDePlan;
  readonly locales: number;
  readonly sinIva: number;
}

/**
 * Lo de cada plan en un cobro: uno solo, salvo que cada local lleve el suyo. `cola` es lo que se añade a la clave
 * del mes para no repetirla: el primero no lleva, y así lo ya apuntado sigue llamándose igual.
 */
export function loDeCadaPlanEn(
  cobro: Pick<CobroDelCliente, 'plan' | 'locales' | 'sinIva' | 'partes'>,
): readonly {
  readonly plan: CodigoDePlan | null;
  readonly locales: number;
  readonly sinIva: number;
  readonly cola: string;
}[] {
  const { plan, locales, sinIva, partes } = cobro;
  if (partes == null || partes.length < 2) return [{ plan, locales, sinIva, cola: '' }];
  return partes.map((p, i) => ({ ...p, cola: i === 0 ? '' : `:${p.plan}` }));
}

export interface DevolucionAlCliente {
  readonly id: string;
  readonly organizacionId: string;
  readonly devueltoEn: Date;
  /** Con su IVA. */
  readonly importe: number;
  /** De qué cobro es. Nulo si no se sabe: entonces, del último que pudo ser. */
  readonly cobroId: string | null;
}

/** Desde cuándo un cliente es de un vendedor. Nulo: se quedó sin vendedor. */
export interface QuienLoTrajo {
  readonly organizacionId: string;
  readonly vendedorId: string | null;
  readonly desde: Date;
}

export interface ComisionPactada extends Comision {
  readonly vendedorId: string;
  readonly desde: Date;
}

export interface LoQueHayParaLaCuenta {
  readonly cobros: readonly CobroDelCliente[];
  readonly devoluciones: readonly DevolucionAlCliente[];
  readonly quienLosTrajo: readonly QuienLoTrajo[];
  readonly comisiones: readonly ComisionPactada[];
  /** De los que están de baja, hasta cuándo ganan. */
  readonly gananHasta: ReadonlyMap<string, Date>;
  /**
   * Con lo que han pagado los clientes de un vendedor que ya no gana: con su parte a cero. No hace falta para
   * las comisiones, pero sí para saber lo que nos queda (0251).
   */
  readonly conLosQueYaNoGanan?: boolean;
}

/** Una línea de la cuenta: un mes de un cliente, un pago inicial o una devolución. */
export interface ApunteDeComision {
  /** Siempre la misma para lo mismo: así un mes cerrado no se vuelve a contar. */
  readonly clave: string;
  readonly tipo: 'cuota' | 'inicial' | 'devolucion';
  readonly organizacionId: string;
  /** Nulo: el cliente no era de nadie. Se cuenta lo que pagó, y no lo gana nadie. */
  readonly vendedorId: string | null;
  readonly cuando: Date;
  readonly plan: CodigoDePlan | null;
  /** El mes del cliente, desde su primer cobro. */
  readonly mesDelCliente: number;
  /** Lo que pagó, sin IVA. En negativo, lo devuelto. */
  readonly pagado: number;
  /** El tanto por ciento que se le aplica. */
  readonly parte: number;
  readonly importe: number;
}

const MADRID = 'Europe/Madrid';
const diaEnMadrid = (d: Date): FechaOperativa => fechaEnElLocal(d, MADRID);
/** El mes de un día o de un instante, en Madrid: «2026-12». */
export const elMesDe = (cuando: Date): string => diaEnMadrid(cuando).slice(0, 7);
export const elMesSiguiente = (mes: string): string =>
  masMeses(`${mes}-01` as FechaOperativa, 1).slice(0, 7);
export const elMesAnterior = (mes: string): string =>
  masMeses(`${mes}-01` as FechaOperativa, -1).slice(0, 7);

const DIA_MS = 86_400_000;

/** Unos meses después, a la misma hora. Del 31 de enero, el 28 de febrero. */
function unosMesesDespues(cuando: Date, meses: number): Date {
  const dia = masMeses(cuando.toISOString().slice(0, 10) as FechaOperativa, meses);
  return new Date(`${dia}T${cuando.toISOString().slice(11)}`);
}

/**
 * Cuándo empieza cada mes que cubre un cobro: uno al mes, uno; el año entero, doce; y una subida de plan a
 * mitad de año, los que queden. Un pico de menos de cinco días no es otro mes: son los finales de mes, que
 * no miden lo mismo (del 28 de febrero al 31 de marzo hay un mes y tres días).
 */
export function losMesesDelCobro(c: Pick<CobroDelCliente, 'desde' | 'hasta'>): readonly Date[] {
  const meses = [c.desde];
  if (c.hasta === null) return meses;
  const tope = c.hasta.getTime() - 5 * DIA_MS;
  for (let i = 1; i < 12; i += 1) {
    const empieza = unosMesesDespues(c.desde, i);
    if (empieza.getTime() >= tope) break;
    meses.push(empieza);
  }
  return meses;
}

/**
 * La comisión con la que lo trajo: la que tenía **ese día**. Cuenta el día entero, en Madrid: la que se le
 * pone hoy vale ya para el cliente de esta mañana.
 */
export function laComisionQueTenia(
  comisiones: readonly ComisionPactada[],
  vendedorId: string,
  desde: Date,
): ComisionPactada | null {
  const dia = diaEnMadrid(desde);
  return comisiones
    .filter((c) => c.vendedorId === vendedorId && diaEnMadrid(c.desde) <= dia)
    .reduce<ComisionPactada | null>(
      (ultima, c) => (ultima === null || c.desde >= ultima.desde ? c : ultima),
      null,
    );
}

/** Los cobros con lo que se devolvió de cada uno. Lo que no diga de cuál es, del último que pudo ser. */
function susDevoluciones(
  cobros: readonly CobroDelCliente[],
  devoluciones: readonly DevolucionAlCliente[],
): ReadonlyMap<string, readonly DevolucionAlCliente[]> {
  const deCada = new Map<string, DevolucionAlCliente[]>();
  for (const d of [...devoluciones].sort(
    (a, b) => a.devueltoEn.getTime() - b.devueltoEn.getTime(),
  )) {
    const suyo =
      cobros.find((c) => c.id === d.cobroId) ??
      cobros.filter((c) => c.cobradoEn <= d.devueltoEn && c.importe >= d.importe).at(-1);
    if (suyo !== undefined) deCada.set(suyo.id, [...(deCada.get(suyo.id) ?? []), d]);
  }
  return deCada;
}

const porCliente = <T extends { readonly organizacionId: string }>(cosas: readonly T[]) => {
  const de = new Map<string, T[]>();
  for (const c of cosas) {
    const suyas = de.get(c.organizacionId);
    if (suyas === undefined) de.set(c.organizacionId, [c]);
    else suyas.push(c);
  }
  return de;
};

/** Toda la cuenta hasta un momento: lo de cada cliente, mes a mes, y de quién es. */
export function losApuntesDeLasComisiones(
  d: LoQueHayParaLaCuenta,
  hasta: Date,
): readonly ApunteDeComision[] {
  const cobrosDe = porCliente(d.cobros);
  const devueltoDe = porCliente(d.devoluciones);
  const trajoDe = porCliente(d.quienLosTrajo);
  return [...cobrosDe]
    .flatMap(([organizacionId, cobros]) =>
      losDeUnCliente(
        cobros,
        devueltoDe.get(organizacionId) ?? [],
        trajoDe.get(organizacionId) ?? [],
        d,
      ),
    )
    .filter((a) => a.cuando <= hasta)
    .sort((a, b) => a.cuando.getTime() - b.cuando.getTime() || a.clave.localeCompare(b.clave));
}

interface UnMesPagado {
  readonly cobro: CobroDelCliente;
  readonly clave: string;
  readonly cuando: Date;
  readonly mes: number;
  readonly plan: CodigoDePlan | null;
  readonly importe: number;
  readonly trajo: QuienLoTrajo | null;
  readonly comision: ComisionPactada | null;
}

function losDeUnCliente(
  sinOrden: readonly CobroDelCliente[],
  devoluciones: readonly DevolucionAlCliente[],
  trajeron: readonly QuienLoTrajo[],
  { comisiones, gananHasta, conLosQueYaNoGanan = false }: LoQueHayParaLaCuenta,
): ApunteDeComision[] {
  const cobros = [...sinOrden].sort((a, b) => a.cobradoEn.getTime() - b.cobradoEn.getTime());
  const [primero] = cobros;
  if (primero === undefined) return [];
  const { organizacionId } = primero;
  const devueltas = susDevoluciones(cobros, devoluciones);
  const quienes = [...trajeron].sort((a, b) => a.desde.getTime() - b.desde.getTime());

  // 1 · Los meses que cubre cada cobro, con quién lo trajo y su comisión.
  const meses: UnMesPagado[] = [];
  let planDeAntes: CodigoDePlan | null = null;
  for (const cobro of cobros) {
    // En Pausa se sigue con el tanto por ciento del plan que tenía (0245: «lo mismo, sobre los 9 €»).
    const cadaPlan = loDeCadaPlanEn(cobro);
    if (cadaPlan.every((p) => p.plan !== 'pausa')) planDeAntes = cobro.plan;
    const trajo = quienes.filter((q) => q.desde <= cobro.cobradoEn).at(-1) ?? null;
    const comision =
      trajo?.vendedorId == null
        ? null
        : laComisionQueTenia(comisiones, trajo.vendedorId, trajo.desde);
    const empiezan = losMesesDelCobro(cobro);
    for (const { plan, sinIva, cola } of cadaPlan) {
      const partes = repartirEnPartesIguales(centimos(sinIva), empiezan.length);
      for (const [i, empieza] of empiezan.entries()) {
        meses.push({
          cobro,
          clave: `${cobro.id}:${String(i)}${cola}`,
          cuando: i === 0 || empieza < cobro.cobradoEn ? cobro.cobradoEn : empieza,
          mes: elMesDelCliente(primero.desde, empieza),
          plan: plan === 'pausa' ? (planDeAntes ?? 'pro') : plan,
          importe: partes[i] ?? 0,
          trajo,
          comision,
        });
      }
    }
  }
  meses.sort((a, b) => a.cuando.getTime() - b.cuando.getTime() || a.mes - b.mes);

  const gana = (vendedorId: string | null, cuando: Date) =>
    vendedorId === null || cuando <= (gananHasta.get(vendedorId) ?? cuando);
  /** Qué parte de un cobro se había devuelto ya en un momento. */
  const devuelto = (cobro: CobroDelCliente, cuando: Date) =>
    Math.min(
      1,
      (devueltas.get(cobro.id) ?? [])
        .filter((x) => x.devueltoEn <= cuando)
        .reduce((suma, x) => suma + x.importe, 0) / cobro.importe,
    );

  // 2 · Lo que se gana en cada mes, y el pago inicial, una sola vez.
  const apuntes: ApunteDeComision[] = [];
  let iniciales = 0;
  let inicialVivo: CobroDelCliente | null = null;
  const cobroDelInicial = new Map<string, CobroDelCliente>();
  for (const m of meses) {
    const vendedorId = m.trajo?.vendedorId ?? null;
    const aunGana = gana(vendedorId, m.cuando);
    if (!aunGana && !conLosQueYaNoGanan) continue;
    const quedaba = 1 - devuelto(m.cobro, m.cuando);
    const pagado = porFraccion(centimos(m.importe), quedaba);
    const parte =
      !aunGana || m.comision === null || m.plan === null
        ? 0
        : loQueDescuentaElMes(m.comision.escalones, m.plan, m.mes);
    const comun = {
      organizacionId,
      vendedorId,
      cuando: m.cuando,
      plan: m.plan,
      mesDelCliente: m.mes,
    };
    apuntes.push({
      ...comun,
      clave: m.clave,
      tipo: 'cuota',
      pagado,
      parte,
      importe: suParte(pagado, parte),
    });
    if (!aunGana) continue;
    // Si aquel cobro se devolvió entero, el siguiente lo gana de nuevo.
    if (inicialVivo !== null && devuelto(inicialVivo, m.cuando) === 1) inicialVivo = null;
    const inicial = m.comision?.inicial ?? null;
    if (inicial === null || inicialVivo !== null || quedaba === 0 || m.mes < inicial.mes) continue;
    // Quien llega cuando ese mes ya se había pagado no lo trajo.
    const elDeLlegada = m.trajo?.desde ?? m.cuando;
    const yaPagados = meses.some(
      (x) => x.cuando < elDeLlegada && x.mes >= inicial.mes && devuelto(x.cobro, elDeLlegada) < 1,
    );
    if (yaPagados) continue;
    // De cada local que trae, el de su plan.
    const cuanto = loDeCadaPlanEn(m.cobro).reduce((suma, { plan, locales }) => {
      const suyo = plan === 'pausa' ? planDeAntes : plan;
      return suma + inicial.importes[PLANES_CON_OFERTA.find((p) => p === suyo) ?? 'pro'] * locales;
    }, 0);
    if (cuanto === 0) continue;
    iniciales += 1;
    inicialVivo = m.cobro;
    const clave = `inicial:${organizacionId}:${String(iniciales)}`;
    cobroDelInicial.set(clave, m.cobro);
    apuntes.push({
      ...comun,
      clave,
      tipo: 'inicial',
      pagado: 0,
      parte: 0,
      importe: cuanto,
    });
  }

  // 3 · Lo devuelto: se le quita lo que ese cobro le había dado hasta ese día.
  const ganados = new Map(apuntes.map((a) => [a.clave, a]));
  for (const cobro of cobros) {
    const suyos = meses.flatMap((m) => {
      const ganado = m.cobro === cobro ? ganados.get(m.clave) : undefined;
      return ganado === undefined ? [] : [{ entero: m.importe, ganado }];
    });
    const [uno] = suyos;
    if (uno === undefined) continue;
    let pagadoYa = 0;
    let quitadoYa = 0;
    for (const x of devueltas.get(cobro.id) ?? []) {
      const deAntes = suyos.filter((m) => m.ganado.cuando <= x.devueltoEn);
      const suma = (de: (m: (typeof suyos)[number]) => number) =>
        deAntes.reduce((s, m) => s + de(m), 0);
      const entera = devuelto(cobro, x.devueltoEn) === 1;
      /** La parte que se devuelve ahora, o todo lo que quede. Nunca más de lo que hubo. */
      const loQueToca = (entero: number, hubo: number) =>
        entera ? hubo : Math.min(hubo, porFraccion(centimos(entero), x.importe / cobro.importe));
      const pagado = loQueToca(
        suma((m) => m.entero),
        suma((m) => m.ganado.pagado) - pagadoYa,
      );
      const deSuParte = loQueToca(
        suma((m) => suParte(m.entero, m.ganado.parte)),
        suma((m) => m.ganado.importe) - quitadoYa,
      );
      pagadoYa += pagado;
      quitadoYa += deSuParte;
      // El pago inicial solo se quita si se devuelve entero el cobro con el que se ganó.
      const inicial = apuntes.find(
        (a) => cobroDelInicial.get(a.clave) === cobro && a.cuando <= x.devueltoEn,
      );
      const importe = deSuParte + (entera ? (inicial?.importe ?? 0) : 0);
      if (pagado === 0 && importe === 0) continue;
      apuntes.push({
        ...uno.ganado,
        clave: `devolucion:${x.id}`,
        tipo: 'devolucion',
        cuando: x.devueltoEn,
        pagado: -pagado,
        importe: -importe,
      });
    }
  }
  return apuntes;
}

/**
 * En qué mes entra un apunte: en el suyo, o en el primero que siga abierto si el suyo ya se cerró. **Un mes
 * cerrado no cambia más**, así que un aviso de Stripe que llega tarde cuenta en el siguiente.
 */
export function enQueMesEntra(cuando: Date, ultimoCerrado: string | null): string {
  const suyo = elMesDe(cuando);
  if (ultimoCerrado === null || suyo > ultimoCerrado) return suyo;
  return elMesSiguiente(ultimoCerrado);
}

// ── Lo que se le paga ────────────────────────────────────────────────────────

/** El IVA de la factura del vendedor. */
export const IVA_DE_LA_COMISION = 21;
/** Lo que se le retiene: lo normal, los primeros años, o nada si es una empresa (0245, apartado 7). */
export const RETENCIONES = [15, 7, 0] as const;
export type Retencion = (typeof RETENCIONES)[number];

export interface LoQueSeLePaga {
  readonly comision: number;
  readonly iva: number;
  readonly retencion: number;
  readonly total: number;
}

export function loQueSeLePaga(comision: number, retencion: Retencion): LoQueSeLePaga {
  const iva = suParte(comision, IVA_DE_LA_COMISION);
  const quitado = suParte(comision, retencion);
  return { comision, iva, retencion: quitado, total: comision + iva - quitado };
}

/** «noviembre de 2026». */
export function elMesEnLetra(mes: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${mes}-01T00:00:00Z`));
}

/** Los meses en que cambia algo en algún plan: una fila por cada uno. */
export function losTramosDeLaTabla(
  escalones: readonly EscalonDeOferta[],
): readonly { readonly de: number; readonly a: number | null }[] {
  const cortes = [
    ...new Set(PLANES_CON_OFERTA.flatMap((p) => losTramosDelPlan(escalones, p).map((t) => t.de))),
  ].sort((a, b) => a - b);
  return cortes.map((de, i) => {
    const siguiente = cortes[i + 1];
    return { de, a: siguiente === undefined ? null : siguiente - 1 };
  });
}
