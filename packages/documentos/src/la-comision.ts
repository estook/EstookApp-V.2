import { centimos, conSimbolo, planPorCodigo, plural } from '@estook/dominio';
import {
  COLOR_DE_ESTOOK,
  conDebajo,
  paginaDelDocumento,
  unaNota,
  unaTabla,
  unTitulo,
} from './base.ts';

/**
 * El resumen de un mes de un vendedor, para enviárselo (0245, 0248): cada cliente, lo que pagó sin IVA y lo
 * que gana con él. **No es una factura**: la factura la hace el vendedor.
 */
interface UnaLinea {
  readonly cliente: string;
  readonly plan: string | null;
  readonly mesDelCliente: number | null;
  readonly pagado: number;
  readonly importe: number;
  readonly porque: string;
}

export interface DatosDeLaComision {
  readonly nombre: string;
  /** «noviembre de 2026». */
  readonly cuando: string;
  readonly hechoEl: string;
  readonly pagaron: readonly UnaLinea[];
  readonly devueltos: readonly UnaLinea[];
  readonly noCuentan: readonly {
    readonly cliente: string;
    readonly motivo: 'impago' | 'baja' | 'sin_cobro';
  }[];
  readonly arrastre: number;
  readonly comision: number;
  readonly pago: {
    readonly iva: number;
    readonly retencionPct: number;
    readonly retencion: number;
    readonly total: number;
    readonly factura: string;
    readonly pagadoEl: string;
  } | null;
}

const euros = (c: number) => conSimbolo(centimos(c));
const POR_QUE_NO = {
  impago: 'No ha pagado',
  baja: 'Se dio de baja',
  sin_cobro: 'Ese mes no se le cobró',
} as const;

const suPlan = (l: UnaLinea) =>
  [
    planPorCodigo(l.plan ?? '')?.nombre,
    l.mesDelCliente === null ? null : `mes ${String(l.mesDelCliente)}`,
  ]
    .filter(Boolean)
    .join(' · ');

const COLUMNAS = [
  { titulo: 'Cliente' },
  { titulo: 'Pagó, sin IVA', numero: true },
  { titulo: 'Tu parte', numero: true },
  { titulo: 'Tu comisión', numero: true },
];
const unaFila = (l: UnaLinea) => [
  conDebajo(l.cliente, suPlan(l)),
  euros(l.pagado),
  l.porque,
  euros(l.importe),
];

export function documentoDeLaComision(d: DatosDeLaComision): string {
  const cuerpo = [
    d.pagaron.length === 0
      ? ''
      : unTitulo('Los que pagaron') + unaTabla(COLUMNAS, d.pagaron.map(unaFila)),
    d.devueltos.length === 0
      ? ''
      : unTitulo('Cobros devueltos') + unaTabla(COLUMNAS, d.devueltos.map(unaFila)),
    d.noCuentan.length === 0
      ? ''
      : unTitulo('Los que no cuentan este mes') +
        unaTabla(
          [{ titulo: 'Cliente' }, { titulo: 'Por qué' }],
          d.noCuentan.map((l) => [l.cliente, POR_QUE_NO[l.motivo]]),
        ),
    unTitulo('La cuenta'),
    unaTabla(
      [{ titulo: 'Concepto' }, { titulo: 'Importe', numero: true }],
      [
        ...(d.arrastre === 0 ? [] : [['Pendiente de restar del mes anterior', euros(d.arrastre)]]),
        ['Tu comisión del mes', euros(d.comision)],
        ...(d.pago === null
          ? []
          : [
              ['IVA, 21 %', euros(d.pago.iva)],
              [`Retención de IRPF, ${String(d.pago.retencionPct)} %`, euros(-d.pago.retencion)],
              ['Total', euros(d.pago.total)],
            ]),
      ],
    ),
    unaNota(
      d.pago === null
        ? 'Los importes van sin IVA. Este resumen no es una factura.'
        : `Pagado el ${d.pago.pagadoEl.split('-').reverse().join('/')}, con la factura ${d.pago.factura}. Este resumen no es una factura.`,
    ),
  ].join('');
  return paginaDelDocumento({
    marca: { nombreDelLocal: 'Estook', color: COLOR_DE_ESTOOK, logo: null },
    titulo: `Tu comisión de ${d.cuando}`,
    subtitulo: `${d.nombre} · ${plural(d.pagaron.length, 'cliente pagó', 'clientes pagaron')}`,
    hechoEl: d.hechoEl,
    cuerpo,
  });
}
