import type { ReactNode } from 'react';
import {
  PLANES_CON_OFERTA,
  centimos,
  conSuDescuento,
  elPrecioEnLetra,
  elPorcentajeEnLetra,
  elTramoEnLetra,
  loQueDescuentaElMes,
  losTramosDeLaTabla,
  porFraccion,
  type Comision,
  type Oferta,
  type PlanConOferta,
  type TipoDeCodigo,
  type TipoDeComision,
} from '@estook/dominio';
import { IconoAcuerdo } from '@estook/iconos';
import { Flecha } from '../../armazon/piezas.tsx';
import { clases } from '@estook/ui';
import { elPlan } from '../../datos/vendedores.ts';

/** Lo que se dibuja y se dice igual de una oferta en todas partes (0247). */

type Tipo = TipoDeCodigo | TipoDeComision;

const BARRAS: Readonly<Record<Exclude<Tipo, 'sin'>, readonly number[]>> = {
  lineal: [55, 55, 55, 55, 55, 55, 55],
  inicial: [100, 4, 4, 4, 4, 4, 4],
  fijo: [55, 55, 55, 55, 55, 55, 55],
  escalonado: [100, 100, 72, 72, 46, 46, 24],
  dias: [100, 100, 4, 4, 4, 4, 4],
};

/** El dibujo de cada tipo: el que no descuenta, en verde y con las manos; los demás, sus meses. */
export function DibujoDelTipo({
  tipo,
  pequeno = false,
}: {
  readonly tipo: Tipo;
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
  elegido = false,
  alElegir,
  children,
}: {
  readonly tipo: Tipo;
  readonly nombre: string;
  readonly que: string;
  /** El que tiene ahora, al cambiarlo. */
  readonly elegido?: boolean;
  readonly alElegir?: () => void;
  readonly children?: ReactNode;
}) {
  const aspecto = clases(
    'grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-[14px] rounded-grande border p-[14px] text-left',
    'min-[861px]:grid-cols-[60px_minmax(0,1fr)_auto] min-[861px]:gap-[20px] min-[861px]:px-[18px] min-[861px]:py-[15px]',
    tipo === 'sin'
      ? 'border-[var(--relleno-bien)] bg-bien-suave'
      : 'bg-superficie hover:border-naranja hover:bg-naranja-suave',
    tipo !== 'sin' &&
      (elegido
        ? 'border-naranja [box-shadow:inset_0_0_0_1px_var(--color-naranja)]'
        : 'border-borde'),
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
    <button type="button" aria-pressed={elegido} onClick={alElegir} className={aspecto}>
      {dentro}
    </button>
  );
}

interface FilaDeLaTabla {
  readonly clave: string;
  readonly nombre: string;
  readonly deCada: (plan: PlanConOferta) => { readonly texto: string; readonly nota?: string };
}

/** Para leer: una fila por tramo de meses y una columna por plan. */
function TablaPorPlanes({ filas }: { readonly filas: readonly FilaDeLaTabla[] }) {
  const celda = 'border-b border-borde px-[2px] py-e2';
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
        {filas.map((f) => (
          <tr key={f.clave}>
            <th scope="row" className={clases(celda, 'text-left font-normal')}>
              {f.nombre}
            </th>
            {PLANES_CON_OFERTA.map((p) => {
              const { texto, nota } = f.deCada(p);
              return (
                <td key={p} className={clases(celda, 'text-right whitespace-nowrap')}>
                  {texto}
                  {nota !== undefined && (
                    <span className="block text-etiqueta text-texto-suave">{nota}</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Lo que paga el restaurante con una oferta, mes a mes y en cada plan. */
export function TablaDePrecios({ oferta }: { readonly oferta: Oferta }) {
  const { dias, escalones } = oferta;
  return (
    <TablaPorPlanes
      filas={[
        ...(dias === null
          ? []
          : [
              {
                clave: 'dias',
                nombre: dias === 1 ? '1 día' : `${String(dias)} días`,
                deCada: () => ({ texto: 'Gratis' }),
              },
            ]),
        ...losTramosDeLaTabla(escalones).map((f) => ({
          clave: String(f.de),
          nombre: dias !== null && f.de === 1 && f.a === null ? 'Después' : elTramoEnLetra(f),
          deCada: (p: PlanConOferta) => ({
            texto: `${elPrecioEnLetra(conSuDescuento(elPlan(p).alMes, loQueDescuentaElMes(escalones, p, f.de)))} €`,
          }),
        })),
      ]}
    />
  );
}

/** Lo que gana un vendedor por cada local, mes a mes y en cada plan, al precio normal. */
export function TablaDeLaComision({ comision: c }: { readonly comision: Comision }) {
  const { inicial, escalones } = c;
  return (
    <TablaPorPlanes
      filas={[
        ...(inicial === null
          ? []
          : [
              {
                clave: 'inicial',
                nombre: `Al pagar su mes ${String(inicial.mes)}, una vez`,
                deCada: (p: PlanConOferta) => ({
                  texto:
                    inicial.importes[p] === 0 ? '—' : `${elPrecioEnLetra(inicial.importes[p])} €`,
                }),
              },
            ]),
        ...(escalones.length === 0 ? [] : losTramosDeLaTabla(escalones)).map((f) => {
          const suya = (p: PlanConOferta) => loQueDescuentaElMes(escalones, p, f.de);
          const enTodos = PLANES_CON_OFERTA.every((p) => suya(p) === suya('pro'));
          return {
            clave: String(f.de),
            nombre: `${elTramoEnLetra(f)}${enTodos && suya('pro') > 0 ? ` · ${elPorcentajeEnLetra(suya('pro'))}` : ''}`,
            deCada: (p: PlanConOferta) =>
              suya(p) === 0
                ? { texto: '—' }
                : {
                    texto: `${elPrecioEnLetra(porFraccion(centimos(elPlan(p).alMes), suya(p) / 100))} €`,
                    ...(enTodos ? {} : { nota: elPorcentajeEnLetra(suya(p)) }),
                  },
          };
        }),
      ]}
    />
  );
}
