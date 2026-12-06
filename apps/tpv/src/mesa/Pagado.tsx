import type { CSSProperties } from 'react';

/**
 * **«Pagado», en dorado** (la mesa que paga y se queda, 0167; Richi, 6-dic: «los productos ya pagados,
 * atenuados y con un "pagado" en dorado»). Se distingue de lo que falta por servir y de lo servido sin
 * pagar, en la comanda, en el cobro y en el plano. Con unidades, «1 de 4 pagadas».
 */
export const DORADO: CSSProperties = {
  backgroundImage: 'linear-gradient(135deg, #fbe3a1 0%, #f2c14e 55%, #d9a21b 100%)',
  color: '#5b3d00',
};

export function Pagado({
  pagadas,
  de,
  grande = false,
}: {
  /** Las unidades pagadas, y de cuántas: sin ellas, el plato entero. */
  readonly pagadas?: number;
  readonly de?: number;
  readonly grande?: boolean;
}) {
  const aMedias = pagadas !== undefined && de !== undefined && pagadas < de;
  return (
    <span
      style={DORADO}
      className={[
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-[7px] font-extrabold tabular-nums shadow-[0_1px_2px_rgba(91,61,0,0.25)]',
        grande ? 'px-[9px] py-[3px] letra-[12.5px]' : 'px-[7px] py-[2px] letra-[11px]',
      ].join(' ')}
    >
      {aMedias ? `${String(pagadas)} de ${String(de)} pagadas` : 'Pagado'}
    </span>
  );
}
