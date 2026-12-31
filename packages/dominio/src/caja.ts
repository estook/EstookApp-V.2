import { centimos, repartirEnPartesIguales } from './dinero.ts';
import { laLineaSinPlatos } from './lo-consumido.ts';
import { enDinero } from './lo-que-se-vende.ts';

/**
 * **La caja** (R3 · 1, decisión 0144; Anexo 5.5, 10.5, 10.6 y 11.6): lo que se decide sin red. Lo que
 * debería haber en el cajón, cómo cuadra, las partes iguales, el cambio y si un cobro se puede hacer.
 * Todo en céntimos, como el resto de Estook.
 */

// ── Billetes y monedas ─────────────────────────────────────────────────────────────

/** Los billetes de euro, de mayor a menor, en céntimos. */
export const BILLETES = [50000, 20000, 10000, 5000, 2000, 1000, 500] as const;
/** Las monedas de euro, de mayor a menor, en céntimos. */
export const MONEDAS = [200, 100, 50, 20, 10, 5, 2, 1] as const;
export const DENOMINACIONES: readonly number[] = [...BILLETES, ...MONEDAS];

/** Lo contado billete a billete: `{ "5000": 2, "200": 5 }` (cuántos de cada uno). */
export type ElRecuento = Readonly<Record<string, number>>;

/** Hasta cuántos de un mismo billete o moneda: un cajón no tiene diez mil. */
export const CUANTOS_COMO_MUCHO = 9999;

/** «500 €», «2 €», «50 c». */
export function nombreDeLaDenominacion(centimos: number): string {
  return centimos >= 100 ? `${String(centimos / 100)} €` : `${String(centimos)} c`;
}

/** Si lo que llega es un recuento que se puede guardar: solo billetes y monedas de euro, enteros. */
export function esLoContado(valor: unknown): valor is ElRecuento {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return false;
  return Object.entries(valor).every(
    ([d, n]) =>
      DENOMINACIONES.includes(Number(d)) &&
      String(Number(d)) === d &&
      typeof n === 'number' &&
      Number.isInteger(n) &&
      n >= 0 &&
      n <= CUANTOS_COMO_MUCHO,
  );
}

/** Lo que suma lo contado. */
export function elTotalContado(contado: ElRecuento): number {
  return Object.entries(contado).reduce((suma, [d, n]) => suma + Number(d) * n, 0);
}

/** Lo contado sin los ceros: lo que se guarda. */
export function sinLosCeros(contado: ElRecuento): ElRecuento {
  return Object.fromEntries(Object.entries(contado).filter(([, n]) => n > 0));
}

// ── Lo que debería haber y cómo cuadra ─────────────────────────────────────────────

export interface LoQueMueveElCajon {
  readonly fondo: number;
  readonly efectivo: number;
  readonly metido: number;
  readonly sacado: number;
  /** Lo devuelto en efectivo desde la caja. */
  readonly devuelto: number;
  /** Las propinas en efectivo que se quedaron en el cajón (E5, 0152). Sin ellas, ninguna. Las que fueron al bote (0140) no van aquí. */
  readonly propinas?: number;
}

/**
 * **Lo que debería haber en el cajón** (0144): el fondo + lo cobrado en efectivo + lo metido + las
 * propinas del cajón − lo sacado − lo devuelto. Las propinas del cajón cuentan porque están dentro
 * (0152): sin ellas, cada propina sería un sobrante. Las del bote (0140) no: no están en el cajón. Los
 * cheques y Bizum van aparte: no son efectivo.
 */
export function loQueDeberiaHaber(c: LoQueMueveElCajon): number {
  return c.fondo + c.efectivo + c.metido + (c.propinas ?? 0) - c.sacado - c.devuelto;
}

// ── Los avisos de la caja (E2 y E3, 0152) ─────────────────────────────────────────

/** Desde cuánto en el cajón sale «Retirar», de fábrica: 800 € (maqueta del 9-nov). */
export const RETIRAR_DESDE_DE_FABRICA = 80000;
/** Desde cuánto de diferencia se avisa al gerente, de fábrica: 10 €, la raya del rojo. */
export const AVISAR_DESDE_DE_FABRICA = 1000;

/**
 * **Lo que se propone retirar** (E2, 0152): lo que pasa del fondo de siempre, **en billetes de 50 €**,
 * que es lo que se lleva a la caja fuerte; el resto se queda para dar cambio. Sin fondo de siempre, el
 * de esta caja. Con 860,40 € y un fondo de 150 €: 710,40 € → 700 €. Nunca menos de cero.
 */
export function loQueSeProponeRetirar(a: {
  readonly enElCajon: number;
  readonly fondoDeSiempre: number | null;
  readonly fondoDeLaCaja: number;
}): number {
  const fondo = a.fondoDeSiempre ?? a.fondoDeLaCaja;
  return Math.max(0, Math.floor((a.enElCajon - fondo) / 5000) * 5000);
}

/** Si una diferencia pide avisar al gerente: **más** de la cifra, a favor o en contra. */
export function avisaDelDescuadre(diferencia: number, desde: number): boolean {
  return Math.abs(diferencia) > desde;
}

/** Desde cuánto una diferencia sale en rojo, y no en ámbar: la misma cifra que el aviso (E3). */
export const UMBRAL_DEL_DESCUADRE = 1000;

export type ComoCuadra = 'cuadra' | 'poco' | 'mucho';

/** «Cuadra» en verde; hasta 10 € en ámbar; más, en rojo (0144). */
export function comoCuadra(diferencia: number): ComoCuadra {
  if (diferencia === 0) return 'cuadra';
  return Math.abs(diferencia) > UMBRAL_DEL_DESCUADRE ? 'mucho' : 'poco';
}

/** «Cuadra», «Faltan 5,00 €» o «Sobran 2,30 €». */
export function laDiferenciaEnTexto(diferencia: number): string {
  if (diferencia === 0) return 'Cuadra';
  return `${diferencia < 0 ? 'Faltan' : 'Sobran'} ${enDinero(Math.abs(diferencia))}`;
}

export const MOTIVOS_DE_LA_DIFERENCIA = [
  'error_al_dar_el_cambio',
  'propina_sin_apuntar',
  'no_se_sabe',
] as const;
export type MotivoDeLaDiferencia = (typeof MOTIVOS_DE_LA_DIFERENCIA)[number];

export const NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA: Readonly<Record<MotivoDeLaDiferencia, string>> = {
  error_al_dar_el_cambio: 'Error al dar el cambio',
  propina_sin_apuntar: 'Propina sin apuntar',
  no_se_sabe: 'No se sabe',
};

// ── Abrir y cerrar ─────────────────────────────────────────────────────────────────

/**
 * **Lo que se propone al abrir** (Anexo 11.6): lo que se dejó en el cajón la última vez. El primer
 * día no hay nada que proponer: se pregunta con cuánto se empieza.
 */
export function loQueSeProponeAlAbrir(loDeLaUltimaVez: number | null): number | null {
  return loDeLaUltimaVez;
}

/**
 * **Lo que se propone dejar para mañana**: el fondo de siempre o, sin él, lo de la última vez; nunca
 * más de lo que hay. El primer día, sin nada de eso, todo lo contado.
 */
export function loQueSeProponeParaManana(a: {
  readonly fondoDeSiempre: number | null;
  readonly loDeLaUltimaVez: number | null;
  readonly contado: number;
}): number {
  const propuesto = a.fondoDeSiempre ?? a.loDeLaUltimaVez ?? a.contado;
  return Math.max(0, Math.min(propuesto, a.contado));
}

// ── Cobrar ─────────────────────────────────────────────────────────────────────────

export const FORMAS_DE_PAGO = ['efectivo', 'tarjeta', 'bizum', 'cheque'] as const;
export type FormaDePago = (typeof FORMAS_DE_PAGO)[number];

export const NOMBRE_DE_LA_FORMA_DE_PAGO: Readonly<Record<FormaDePago, string>> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  bizum: 'Bizum',
  cheque: 'Cheque',
};

/** Una devolución de una venta: lo que se devolvió y lo que salió del cajón por ella. */
export interface LoQueSeDevolvio {
  readonly id: string;
  /** Con IVA, en positivo. */
  readonly importe: number;
  readonly delCajon: number;
}

/**
 * **De qué forma de pago resta lo devuelto** (0213): de dos menús pagados con tarjeta, 33,00 €, si se
 * devuelve uno quedan 16,50 € en «Tarjeta». Por orden, y nunca más de lo que queda de cada forma: lo que
 * salió del cajón, del efectivo; el resto, de la tarjeta, el Bizum y los cheques; y lo que ya no quepa en
 * ellas, del efectivo. Una sola regla para el Panel, Cobros, el cierre y Tickets.
 */
export function repartirLoDevuelto(
  pagado: Readonly<Partial<Record<FormaDePago, number>>>,
  devoluciones: readonly LoQueSeDevolvio[],
): ReadonlyMap<string, Readonly<Record<FormaDePago, number>>> {
  const queda: Record<FormaDePago, number> = {
    efectivo: pagado.efectivo ?? 0,
    tarjeta: pagado.tarjeta ?? 0,
    bizum: pagado.bizum ?? 0,
    cheque: pagado.cheque ?? 0,
  };
  const repartidas = new Map<string, Readonly<Record<FormaDePago, number>>>();
  for (const d of devoluciones) {
    const suya: Record<FormaDePago, number> = { efectivo: 0, tarjeta: 0, bizum: 0, cheque: 0 };
    let falta = d.importe;
    const quitar = (forma: FormaDePago, tope: number) => {
      const cuanto = Math.max(0, Math.min(falta, queda[forma], tope));
      suya[forma] += cuanto;
      queda[forma] -= cuanto;
      falta -= cuanto;
    };
    quitar('efectivo', d.delCajon);
    for (const forma of ['tarjeta', 'bizum', 'cheque', 'efectivo'] as const) quitar(forma, falta);
    // No debería: no se devuelve más de lo que se cobró. Si pasara, a la forma con que más se pagó.
    if (falta > 0) {
      const [mayor] = [...FORMAS_DE_PAGO].sort((a, b) => (pagado[b] ?? 0) - (pagado[a] ?? 0));
      suya[mayor ?? 'efectivo'] += falta;
    }
    repartidas.set(d.id, suya);
  }
  return repartidas;
}

/** Las que abren el cajón al cobrar: el dinero y los cheques en papel van dentro. */
export function abreElCajon(forma: FormaDePago): boolean {
  return forma === 'efectivo' || forma === 'cheque';
}

/** Un pago tal como llega del aparato. */
export interface UnPago {
  readonly forma: FormaDePago;
  readonly importe: number;
  /** Solo en efectivo: lo que dio el cliente. */
  readonly entregado?: number | null | undefined;
}

/**
 * **Las partes iguales** (Anexo 10.5): los céntimos que no se reparten van a las primeras, así que
 * la suma es siempre el total. 48,50 € entre 4: 12,13 + 12,13 + 12,12 + 12,12.
 */
export function lasPartesIguales(total: number, partes: number): number[] {
  // La única forma de repartir de Estook (la Auditoría 3, 9).
  return repartirEnPartesIguales(centimos(total), partes);
}

/** Lo que vale la parte `parte` (de 1 a `de`) de un total. */
export function laParte(total: number, parte: number, de: number): number {
  return lasPartesIguales(total, de)[parte - 1] ?? 0;
}

/** El cambio de un cobro: lo que sobra de lo entregado en efectivo. */
export function elCambio(pagos: readonly UnPago[]): number {
  return pagos.reduce(
    (cambio, p) =>
      cambio + (p.forma === 'efectivo' && p.entregado != null ? p.entregado - p.importe : 0),
    0,
  );
}

export type PorQueNoSeCobra =
  | 'sin_pagos'
  | 'forma_repetida'
  | 'forma_apagada'
  | 'no_suma'
  | 'entregado_corto'
  | 'entregado_sin_efectivo'
  | 'mas_de_lo_que_queda'
  | 'ticket_demasiado_grande';

export const POR_QUE_NO_SE_COBRA: Readonly<Record<PorQueNoSeCobra, string>> = {
  sin_pagos: 'Elige cómo paga.',
  forma_repetida: 'Cada forma de pago, una vez: si mezcla, son dos distintas.',
  forma_apagada: 'Esa forma de pago no está encendida en Ajustes del TPV › La caja.',
  no_suma: 'Lo que pagan no suma lo que se cobra.',
  entregado_corto: 'Te ha dado menos de lo que paga en efectivo.',
  entregado_sin_efectivo: 'Lo que te da solo se apunta en efectivo.',
  mas_de_lo_que_queda: 'Es más de lo que queda por cobrar en esta cuenta.',
  ticket_demasiado_grande:
    'Un ticket no pasa de 3.000 €: divide la cuenta o haz una factura con los datos del cliente.',
};

/** Un ticket no pasa de 3.000 € (RD 1619/2012, art. 4.2.e; Anexo 4.6). */
export const TOPE_DE_UN_TICKET = 300000;

/**
 * **Si un cobro se puede hacer**, antes de numerar nada: los pagos suman lo que se cobra, cada forma
 * una vez y encendida, lo entregado cubre el efectivo, y no se cobra más de lo que queda.
 */
export function porQueNoSeCobra(a: {
  readonly importe: number;
  readonly queda: number;
  readonly pagos: readonly UnPago[];
  readonly encendidas: readonly FormaDePago[];
}): PorQueNoSeCobra | null {
  if (a.pagos.length === 0) return 'sin_pagos';
  const formas = a.pagos.map((p) => p.forma);
  if (new Set(formas).size !== formas.length) return 'forma_repetida';
  if (formas.some((f) => !a.encendidas.includes(f))) return 'forma_apagada';
  for (const p of a.pagos) {
    if (p.entregado != null && p.forma !== 'efectivo') return 'entregado_sin_efectivo';
    if (p.entregado != null && p.entregado < p.importe) return 'entregado_corto';
  }
  if (a.pagos.some((p) => !Number.isInteger(p.importe) || p.importe <= 0)) return 'no_suma';
  if (a.pagos.reduce((s, p) => s + p.importe, 0) !== a.importe) return 'no_suma';
  if (a.importe > a.queda) return 'mas_de_lo_que_queda';
  if (a.importe > TOPE_DE_UN_TICKET) return 'ticket_demasiado_grande';
  return null;
}

/** Las formas que se pueden usar en un local: efectivo y tarjeta siempre; Bizum y cheque si se encienden. */
export function lasFormasEncendidas(a: {
  readonly bizum: boolean;
  readonly cheque: boolean;
}): FormaDePago[] {
  return [
    'efectivo',
    'tarjeta',
    ...(a.bizum ? (['bizum'] as const) : []),
    ...(a.cheque ? (['cheque'] as const) : []),
  ];
}

/**
 * **La línea del ticket de una parte igual** (0144): lo que pide la factura simplificada es el tipo de
 * servicio (RD 1619/2012, art. 7), no los platos de otro. «Servicio de restauración · Mesa 12 · parte
 * 1 de 4».
 */
export function laLineaDeUnaParte(donde: string, parte: number, de: number): string {
  return laLineaSinPlatos(donde, `parte ${String(parte)} de ${String(de)}`);
}

// ── Abrir el cajón ─────────────────────────────────────────────────────────────────

export const PARA_QUE_SE_ABRE = ['cambio', 'sacar', 'meter'] as const;
export type ParaQueSeAbre = (typeof PARA_QUE_SE_ABRE)[number];

/** Para qué se saca y para qué se mete (Anexo 11.6, Richi, 28-oct); «Otro» se escribe. */
export const MOTIVOS_PARA_SACAR = [
  'Compras',
  'Un proveedor',
  // Lo que se retira a media jornada cuando el cajón pasa de la cifra (E2, 0152).
  'A la caja fuerte',
  'Propinas',
  'Al banco',
  'Otro',
] as const;
export const MOTIVOS_PARA_METER = ['Cambio del banco', 'Otro'] as const;

// ── Cambiar la forma de pago (M20C · 1, decisión 0156) ─────────────────────────────

/** Por qué se cambia: las justas, como en las devoluciones («para que el camarero no se haga el lío»). */
export const MOTIVOS_DEL_CAMBIO_DE_PAGO = ['se_marco_mal', 'el_cliente_cambio', 'otro'] as const;
export type MotivoDelCambioDePago = (typeof MOTIVOS_DEL_CAMBIO_DE_PAGO)[number];

export const NOMBRE_DEL_MOTIVO_DEL_CAMBIO: Readonly<Record<MotivoDelCambioDePago, string>> = {
  se_marco_mal: 'Se marcó mal',
  el_cliente_cambio: 'El cliente cambió',
  otro: 'Otro',
};

/**
 * **Lo que tiene que decir el datáfono**: la tarjeta, menos lo devuelto con tarjeta (0226) y menos lo que se
 * pagó en la tienda online, que no pasa por él (0267). `enLaWeb` ya va sin lo devuelto por la web, que está
 * dentro de lo devuelto.
 */
export function loQueDiceElDatafono(c: {
  readonly tarjeta: number;
  readonly tarjetaDevuelta?: number | undefined;
  readonly enLaWeb?: number | undefined;
}): number {
  return c.tarjeta - (c.tarjetaDevuelta ?? 0) - (c.enLaWeb ?? 0);
}

/**
 * **Por qué no se puede cambiar la forma de pago de un cobro**, en llano; nulo si se puede (0156):
 *   · con la caja de ese cobro cerrada, no: el arqueo ya está hecho
 *   · un cobro con dos formas (efectivo y tarjeta), no: se devuelve y se vuelve a cobrar
 *   · con algo devuelto o el ticket anulado, no: lo devuelto ya salió por donde se pagó
 */
export function porQueNoSeCambiaLaForma(c: {
  readonly cajaCerrada: boolean;
  readonly pagos: number;
  readonly conDevolucion: boolean;
  readonly anulado: boolean;
  /** Se pagó en la tienda online (0267): el dinero ya ha ido por ahí. */
  readonly enLaWeb?: boolean;
}): string | null {
  if (c.anulado) return 'El ticket está anulado.';
  if (c.enLaWeb === true)
    return 'Se pagó en la web: si hay que cambiarlo, devuélvelo y cóbralo otra vez.';
  if (c.cajaCerrada) return 'La caja de este cobro ya está cerrada: el arqueo está hecho.';
  if (c.pagos !== 1) {
    return 'Se pagó de dos formas. Si está mal, devuélvelo y vuelve a cobrarlo.';
  }
  if (c.conDevolucion) return 'Ya tiene una devolución: lo devuelto salió por donde se pagó.';
  return null;
}

/** A qué se puede cambiar: las formas encendidas del local, menos la que tiene. */
export function aQueSePuedeCambiar(
  encendidas: readonly FormaDePago[],
  laDeAhora: FormaDePago,
): FormaDePago[] {
  return encendidas.filter((f) => f !== laDeAhora);
}

// ── La caja de otro día (0170) ──────────────────────────────────────────────────

const LOS_DIAS_DESDE_EL_DOMINGO = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
] as const;

/** **El día de una caja**, como se dice en la sala: «sábado 5» (de su fecha, `AAAA-MM-DD`). */
export function elDiaDeLaCaja(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const semana = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
  return `${LOS_DIAS_DESDE_EL_DOMINGO[semana] ?? ''} ${String(dia)}`;
}

/**
 * **Los días de una caja abierta, uno a uno** (0171): desde el día en que se abrió, tantos como
 * lleva, también los que no cobraron nada. `2026-12-05` y 3: sábado 5, domingo 6 y lunes 7.
 */
export function losDiasDesde(desde: string, cuantos: number): string[] {
  const [anio, mes, dia] = desde.split('-').map(Number) as [number, number, number];
  return Array.from({ length: Math.max(1, cuantos) }, (_, i) =>
    new Date(Date.UTC(anio, mes - 1, dia + i)).toISOString().slice(0, 10),
  );
}

/**
 * **El cierre automático de un día** (0171; Richi, 8-dic: «el día se cierra solo»): a las 5:00 del
 * día siguiente, la misma hora para todos. «Se cerró solo el domingo 6 a las 5:00».
 */
export function elCierreAutomatico(fecha: string): string {
  const siguiente = losDiasDesde(fecha, 2)[1] ?? fecha;
  return `Se cerró solo el ${elDiaDeLaCaja(siguiente)} a las 5:00`;
}

/** Cuántos días del restaurante lleva abierta una caja: 1 si es de hoy, 3 de sábado a lunes. */
export function cuantosDiasLleva(desde: string, hoy: string): number {
  const enDias = (f: string) => {
    const [a, m, d] = f.split('-').map(Number) as [number, number, number];
    return Date.UTC(a, m - 1, d) / 86_400_000;
  };
  // Días UTC enteros: la resta es exacta, sin redondear.
  return Math.max(1, enDias(hoy) - enDias(desde) + 1);
}

/**
 * **La caja de otro día, en palabras** (Richi, 7-dic, aprobado tal cual): «La caja del sábado 5
 * sigue abierta desde las 18:02». Nunca se cierra sola: el cajón hay que contarlo.
 */
export function laCajaDeOtroDia(fecha: string, desdeLas: string): string {
  return `La caja del ${elDiaDeLaCaja(fecha)} sigue abierta desde las ${desdeLas}`;
}
