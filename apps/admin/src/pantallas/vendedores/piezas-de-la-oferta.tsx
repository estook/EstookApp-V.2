import type { ReactNode } from 'react';
import {
  PLANES_CON_OFERTA,
  conSuDescuento,
  elPrecioEnLetra,
  elPorcentajeEnLetra,
  elTramoEnLetra,
  losTramosDelPlan,
  type Oferta,
  type PlanConOferta,
  type TipoDeCodigo,
} from '@estook/dominio';
import { IconoAcuerdo } from '@estook/iconos';
import { Flecha } from '../../armazon/piezas.tsx';
import { clases } from '@estook/ui';
import { elPlan } from '../../datos/vendedores.ts';

/** Lo que se dibuja y se dice igual de una oferta en todas partes (0247). */

const BARRAS: Readonly<Record<Exclude<TipoDeCodigo, 'sin'>, readonly number[]>> = {
  fijo: [55, 55, 55, 55, 55, 55, 55],
  escalonado: [100, 100, 72, 72, 46, 46, 24],
  dias: [100, 100, 4, 4, 4, 4, 4],
};

/** El dibujo de cada tipo: el que no descuenta, en verde y con las manos; los demás, sus meses. */
export function DibujoDelTipo({
  tipo,
  pequeno = false,
}: {
  readonly tipo: TipoDeCodigo;
  readonly pequeno?: boolean;
}) {
  if (tipo === 'sin') {
    return (
      <span
        aria-hidden
        className={clases(
          'grid place-items-center text-white [background:linear-gradient(135deg,#1a7f50,#0f5f45)]',
          pequeno
            ? 'mx-[4px] size-[36px] rounded-[11px]'
            : 'size-[44px] rounded-[14px] min-[861px]:mx-[8px]',
        )}
      >
        <IconoAcuerdo size={pequeno ? 20 : 24} />
      </span>
    );
  }
  const colores = tipo === 'dias' ? '#4db3dc,#0086b3' : '#ff9a3c,#ff7a00';
  return (
    <span
      aria-hidden
      className={clases('flex items-end gap-[3px]', pequeno ? 'h-[30px]' : 'h-[40px]')}
    >
      {BARRAS[tipo].map((alto, i) => (
        <i
          key={i}
          className={clases('flex-1 rounded-t-[3px]', alto < 5 && 'bg-borde-fuerte')}
          style={{
            height: `${String(alto)}%`,
            ...(alto < 5 ? {} : { background: `linear-gradient(180deg,${colores})` }),
          }}
        />
      ))}
    </span>
  );
}

/** Una fila para elegir: su dibujo, qué es y, si se toca, su flecha. */
export function FilaDelTipo({
  tipo,
  nombre,
  que,
  alElegir,
  children,
}: {
  readonly tipo: TipoDeCodigo;
  readonly nombre: string;
  readonly que: string;
  readonly alElegir?: () => void;
  readonly children?: ReactNode;
}) {
  const aspecto = clases(
    'grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-[14px] rounded-grande border p-[14px] text-left',
    'min-[861px]:grid-cols-[60px_minmax(0,1fr)_auto] min-[861px]:gap-[20px] min-[861px]:px-[18px] min-[861px]:py-[15px]',
    tipo === 'sin'
      ? 'border-[var(--relleno-bien)] bg-bien-suave'
      : 'border-borde bg-superficie hover:border-naranja hover:bg-naranja-suave',
  );
  const dentro = (
    <>
      <DibujoDelTipo tipo={tipo} />
      <span className="min-w-0">
        <span className="block text-[18px] font-semibold">{nombre}</span>
        <span className={clases('block text-secundario', tipo !== 'sin' && 'text-texto-suave')}>
          {que}
        </span>
      </span>
      {children ?? <Flecha />}
    </>
  );
  return alElegir === undefined ? (
    <div className={aspecto}>{dentro}</div>
  ) : (
    <button type="button" onClick={alElegir} className={aspecto}>
      {dentro}
    </button>
  );
}

/** Lo que paga el restaurante con una oferta, mes a mes y en cada plan. */
export function TablaDePrecios({ oferta }: { readonly oferta: Oferta }) {
  // Cada plan puede cambiar en un mes distinto: una fila por cada mes en que cambia alguno.
  const cortes = [
    ...new Set(
      PLANES_CON_OFERTA.flatMap((p) => losTramosDelPlan(oferta.escalones, p).map((t) => t.de)),
    ),
  ].sort((a, b) => a - b);
  const filas = cortes.map((de, i) => {
    const siguiente = cortes[i + 1];
    return { de, a: siguiente === undefined ? null : siguiente - 1 };
  });
  const loDe = (p: PlanConOferta, mes: number) => {
    const tramos = losTramosDelPlan(oferta.escalones, p);
    const menos = tramos.find((t) => t.a === null || mes <= t.a)?.menos ?? 0;
    return { menos, precio: conSuDescuento(elPlan(p).alMes, menos) };
  };
  const celda = 'border-b border-borde px-[2px] py-e2 whitespace-nowrap';
  return (
    <table className="w-full border-collapse text-etiqueta tabular-nums max-[359px]:text-[11px] max-[359px]:tracking-[-0.02em] sm:text-cuerpo">
      <thead>
        <tr className="text-texto-suave">
          <th className={clases(celda, 'text-left')}>
            <span className="sr-only">Cuándo</span>
          </th>
          {PLANES_CON_OFERTA.map((p) => (
            <th key={p} scope="col" className={clases(celda, 'text-right font-semibold')}>
              {elPlan(p).nombre}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {oferta.dias !== null && (
          <tr>
            <th scope="row" className={clases(celda, 'text-left font-normal')}>
              {oferta.dias === 1 ? '1 día' : `${String(oferta.dias)} días`}
            </th>
            {PLANES_CON_OFERTA.map((p) => (
              <td key={p} className={clases(celda, 'text-right')}>
                Gratis
              </td>
            ))}
          </tr>
        )}
        {filas.map((f) => (
          <tr key={f.de}>
            <th scope="row" className={clases(celda, 'text-left font-normal')}>
              {oferta.dias !== null && f.de === 1 && f.a === null ? 'Después' : elTramoEnLetra(f)}
            </th>
            {PLANES_CON_OFERTA.map((p) => {
              const { menos, precio } = loDe(p, f.de);
              return (
                <td
                  key={p}
                  className={clases(celda, 'text-right')}
                  title={menos === 0 ? undefined : `${elPorcentajeEnLetra(menos)} menos`}
                >
                  {elPrecioEnLetra(precio)} €
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
