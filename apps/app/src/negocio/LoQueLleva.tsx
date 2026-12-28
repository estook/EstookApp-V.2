import type { ObjetivoDeVenta } from '@estook/dominio';
import { euros } from '../panel/elPanel/piezas.tsx';
import { elPeriodoEnCorto } from './elPeriodo.ts';
import './negocio.css';

const UN_DIA = 86_400_000;
const losDias = (desde: string, hasta: string) =>
  (Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / UN_DIA + 1;

/** Lo que lleva, frente a la cifra que se está poniendo, y dónde tocaría ir hoy. */
export function LoQueLleva({
  hoy,
  de,
  meta,
  mio = false,
}: {
  readonly hoy: string;
  /** El periodo de su objetivo, y lo vendido en él, sin IVA. */
  readonly de: { readonly desde: string; readonly hasta: string; readonly lleva: number };
  readonly meta: ObjetivoDeVenta | null;
  /** El de quien mira, en su Panel: se le habla de tú. */
  readonly mio?: boolean;
}) {
  const periodo = meta?.periodo ?? 'mes';
  const parte = losDias(de.desde, hoy) / losDias(de.desde, de.hasta);
  const toca = meta === null ? null : meta.centimos * parte;
  const titulo =
    periodo === 'semana'
      ? 'Esta semana, hasta hoy'
      : `${elPeriodoEnCorto({ periodo: 'mes', desde: de.desde, hasta: de.hasta, hoy })}, hasta hoy`;
  return (
    <div className="en-su-movil">
      <small>{titulo}</small>
      <b>
        {euros(de.lleva)}
        {meta !== null && (
          <span style={{ fontSize: 15, fontWeight: 500 }}> de {euros(meta.centimos)}</span>
        )}
      </b>
      {meta !== null && toca !== null && (
        <>
          <div className="via" aria-hidden>
            <i
              style={{ width: `${Math.min(100, (100 * de.lleva) / meta.centimos).toFixed(1)}%` }}
            />
            <u style={{ left: `${(100 * parte).toFixed(1)}%` }} />
          </div>
          <small style={{ display: 'block', marginTop: 10 }}>
            {de.lleva >= toca
              ? `${mio ? 'Vas' : 'Va'} por delante de lo que tocaría hoy.`
              : `Hoy tocaría llevar ${euros(toca)}.`}
          </small>
        </>
      )}
    </div>
  );
}
