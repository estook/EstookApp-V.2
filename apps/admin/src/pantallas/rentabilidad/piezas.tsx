import { useEffect, useRef, useState } from 'react';
import { comoPorcentaje, planPorCodigo } from '@estook/dominio';
import { Etiqueta, clases } from '@estook/ui';
import { elContrato, laActividad, type ClienteEnLista } from '../../datos/clientes.ts';
import {
  PARTES,
  elColorDe,
  euros,
  type LoDeUnClienteEsteMes,
  type Parte,
} from '../../datos/rentabilidad.ts';
import { elNombreDelMes } from '../../datos/vendedores.ts';

/**
 * Lo que comparten Rentabilidad, Vendedores y la ficha de un vendedor (0245, 0251): a dónde va lo cobrado, en
 * cuatro colores que son siempre los mismos; la gráfica por meses, con sus números debajo; y la fila de un
 * cliente con lo que paga, lo que cuesta y lo que deja.
 */

// ── La franja de arriba ──────────────────────────────────────────────────────

/** Una cifra grande y, al lado, cómo se reparte lo que han pagado los clientes. */
export function LaFranja({
  de,
  que,
  cifra,
  pie,
  partes,
  violeta = false,
}: {
  readonly de: string;
  readonly que: string;
  readonly cifra: number;
  readonly pie: string;
  readonly partes: readonly { readonly parte: Parte; readonly cuanto: number }[];
  readonly violeta?: boolean;
}) {
  const total = partes.reduce((s, p) => s + Math.max(0, p.cuanto), 0);
  return (
    <section
      aria-label={de}
      className={clases(
        'grid items-center gap-x-[44px] gap-y-[20px] rounded-[24px] px-[20px] py-[22px] text-white min-[861px]:grid-cols-[auto_minmax(0,1fr)] min-[861px]:px-[28px]',
        violeta
          ? '[background:radial-gradient(110%_160%_at_100%_0%,rgba(255,122,0,0.55),transparent_52%),linear-gradient(115deg,#4a32a0_0%,#33246f_50%,#1b1b38_100%)]'
          : '[background:radial-gradient(120%_160%_at_100%_0%,rgba(255,122,0,0.5),transparent_55%),linear-gradient(115deg,#0f5f45_0%,#123b3a_48%,#1a2230_100%)]',
      )}
    >
      <div>
        <p className="font-semibold">{que}</p>
        <p className="text-[40px] leading-[1.05] font-bold tracking-[-0.03em] whitespace-nowrap tabular-nums min-[861px]:text-[46px]">
          {euros(cifra)}
        </p>
        <p className="text-secundario text-white/85">{pie}</p>
      </div>
      {total > 0 && (
        <div>
          <div aria-hidden className="mt-e2 mb-e3 flex h-[22px] gap-[3px]">
            {partes.map((p) => (
              <i
                key={p.parte}
                className="min-w-[4px] rounded-[5px] [box-shadow:0_0_0_1px_rgba(255,255,255,0.35)]"
                style={{ flex: Math.max(p.cuanto, 0.001), background: elColorDe(p.parte) }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-[22px] gap-y-[6px] text-secundario">
            {partes.map((p) => (
              <li key={p.parte} className="inline-flex items-baseline gap-[7px]">
                <i
                  aria-hidden
                  className="size-[11px] shrink-0 rounded-[3px] [box-shadow:0_0_0_1px_rgba(255,255,255,0.35)]"
                  style={{ background: elColorDe(p.parte) }}
                />
                <span>
                  {PARTES[p.parte].nombre} <b className="whitespace-nowrap">{euros(p.cuanto)}</b> ·{' '}
                  {comoPorcentaje(Math.max(0, p.cuanto) / total)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ── Por meses ────────────────────────────────────────────────────────────────

export interface UnaColumna {
  readonly mes: string;
  readonly partes: Readonly<Partial<Record<Parte, number>>>;
  /** Lo que dice al tocarla, línea a línea. */
  readonly dice: readonly string[];
}

const ABAJO = 28;
/** Cuánto vale cada raya, en céntimos: la primera con la que caben cuatro o cinco. */
const RAYAS = [
  500, 1000, 2000, 5000, 10_000, 20_000, 25_000, 50_000, 100_000, 200_000, 500_000, 1_000_000,
  2_000_000, 5_000_000,
];
/** Con dos meses, dos columnas a la izquierda y no una en cada punta. */
const HUECOS_COMO_POCO = 6;

const sinDecimales = (c: number) =>
  new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
    useGrouping: 'always',
  }).format(c / 100);

/** Una columna por mes, apilada. Lo que sea negativo no se dibuja: se lee en los números de debajo. */
export function PorMeses({
  columnas,
  partes,
  alto,
  filas,
  titulos,
}: {
  readonly columnas: readonly UnaColumna[];
  readonly partes: readonly Parte[];
  readonly alto: number;
  readonly titulos: readonly string[];
  readonly filas: readonly (readonly string[])[];
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [mirando, setMirando] = useState<number | null>(null);
  // Se dibuja a su medida: así las letras no encogen con la pantalla.
  useEffect(() => {
    const esta = caja.current;
    if (esta === null) return undefined;
    const mirar = new ResizeObserver(([x]) => {
      if (x !== undefined) setAncho(Math.trunc(x.contentRect.width));
    });
    mirar.observe(esta);
    return () => {
      mirar.disconnect();
    };
  }, []);

  const deCada = (c: UnaColumna) => partes.map((p) => ({ p, v: Math.max(0, c.partes[p] ?? 0) }));
  const maximo = Math.max(1, ...columnas.map((c) => deCada(c).reduce((s, x) => s + x.v, 0)));
  const raya = RAYAS.find((r) => maximo / r <= 4.5) ?? Math.ceil(maximo / 4);
  const tope = Math.ceil(maximo / raya) * raya;
  const y = (v: number) => 8 + (alto - ABAJO - 8) * (1 - v / tope);
  const rayas = Array.from({ length: tope / raya + 1 }, (_, i) => i * raya);
  // Lo que ocupa la cifra más larga del eje, a 13 px.
  const izquierda = 14 + sinDecimales(tope).length * 7.4;
  const paso = (ancho - izquierda) / Math.max(columnas.length, HUECOS_COMO_POCO);
  const grueso = Math.min(30, paso * 0.62);
  const globo = mirando === null ? undefined : columnas[mirando];

  return (
    <>
      <Leyenda partes={partes} />
      <div className="px-[14px] pt-e1 pb-[20px] min-[861px]:px-e5">
        <div ref={caja} className="relative" style={{ minHeight: alto }}>
          {ancho > 0 && (
            <svg
              width={ancho}
              height={alto}
              role="group"
              aria-label="Gráfica por meses. Debajo, en «Ver los números», está lo mismo en una tabla."
              className="block overflow-visible"
            >
              {rayas.map((v) => (
                <g key={v} aria-hidden>
                  <line x1={izquierda} x2={ancho} y1={y(v)} y2={y(v)} stroke="var(--color-borde)" />
                  <text
                    x={izquierda - 10}
                    y={y(v) + 4}
                    textAnchor="end"
                    fontSize={13}
                    fill="var(--color-texto-suave)"
                  >
                    {sinDecimales(v)}
                  </text>
                </g>
              ))}
              {columnas.map((c, i) => {
                const x = izquierda + paso * i;
                let base = 0;
                return (
                  <g
                    key={c.mes}
                    role="img"
                    tabIndex={0}
                    aria-label={c.dice.join('. ')}
                    className="outline-none"
                    onMouseEnter={() => {
                      setMirando(i);
                    }}
                    onMouseLeave={() => {
                      setMirando(null);
                    }}
                    onFocus={() => {
                      setMirando(i);
                    }}
                    onBlur={() => {
                      setMirando(null);
                    }}
                  >
                    <rect
                      x={x}
                      y={0}
                      width={Math.max(0, paso)}
                      height={alto - ABAJO}
                      rx={8}
                      fill={mirando === i ? 'var(--color-texto)' : 'transparent'}
                      opacity={mirando === i ? 0.06 : 1}
                    />
                    {deCada(c).map(({ p, v }) => {
                      if (v <= 0) return null;
                      const arriba = y(base + v);
                      const suyo = Math.max(1, y(base) - arriba - 2);
                      base += v;
                      return (
                        <rect
                          key={p}
                          x={x + (paso - grueso) / 2}
                          y={arriba}
                          width={Math.max(0, grueso)}
                          height={suyo}
                          rx={Math.min(4, suyo / 2)}
                          fill={elColorDe(p)}
                        />
                      );
                    })}
                    <text
                      x={x + paso / 2}
                      y={alto - 6}
                      textAnchor="middle"
                      fontSize={13}
                      fill="var(--color-texto-suave)"
                    >
                      {elNombreDelMes(c.mes).slice(0, paso < 28 ? 1 : 3)}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
          {globo !== undefined && mirando !== null && (
            <p
              aria-hidden
              className="pointer-events-none absolute top-0 z-10 w-max max-w-[240px] rounded-medio bg-[#111c1f] px-[14px] py-[10px] text-secundario whitespace-pre-line text-white [box-shadow:0_12px_30px_-10px_rgba(0,0,0,0.6)]"
              // A un lado de la columna, y sin salirse: en la mitad derecha, a su izquierda.
              style={
                izquierda + paso * (mirando + 0.5) > ancho / 2
                  ? { right: ancho - (izquierda + paso * mirando) }
                  : { left: izquierda + paso * (mirando + 1) }
              }
            >
              {globo.dice.join('\n')}
            </p>
          )}
        </div>
      </div>
      <details className="border-t border-borde">
        <summary className="min-h-toque cursor-pointer px-[18px] py-[14px] font-semibold text-[var(--tinta-naranja)] min-[861px]:px-e5">
          Ver los números
        </summary>
        <div className="overflow-x-auto px-[14px] pb-[20px] min-[861px]:px-e5">
          <table className="w-full border-collapse text-secundario tabular-nums">
            <thead>
              <tr>
                {titulos.map((t, i) => (
                  <th
                    key={t}
                    scope="col"
                    className={clases(CELDA, 'text-texto-suave', i === 0 && 'text-left')}
                  >
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f[0]}>
                  {f.map((c, i) => (
                    <td key={titulos[i]} className={clases(CELDA, i === 0 && 'text-left')}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

const CELDA =
  'border-b border-borde px-[4px] py-e2 text-right font-semibold whitespace-nowrap min-[861px]:px-[10px] [td&]:font-normal';

function Leyenda({ partes }: { readonly partes: readonly Parte[] }) {
  return (
    <ul className="flex flex-wrap gap-x-[22px] gap-y-[6px] px-[18px] pb-[10px] text-secundario min-[861px]:px-e5">
      {partes.map((p) => (
        <li key={p} className="inline-flex items-center gap-[7px]">
          <i
            aria-hidden
            className="size-[11px] shrink-0 rounded-[3px]"
            style={{ background: elColorDe(p) }}
          />
          {PARTES[p].nombre}
        </li>
      ))}
    </ul>
  );
}

// ── Lo que deja cada cliente ─────────────────────────────────────────────────

const DE_CLIENTE =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[14px] gap-y-[2px] px-[18px] ' +
  'min-[861px]:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(76px,0.8fr))] min-[861px]:gap-e4 min-[861px]:px-e5 ' +
  'min-[1021px]:grid-cols-[minmax(170px,1.6fr)_repeat(4,minmax(84px,0.8fr))]';
const CIFRA = 'text-right font-semibold whitespace-nowrap tabular-nums';

/** Lo que paga, lo que cuesta, la comisión y lo que queda de cada uno. */
export function LoQueDejanLosClientes({
  filas,
  comision = 'Comisión',
  bajo,
}: {
  readonly filas: readonly LoDeUnClienteEsteMes[];
  /** Cómo se llama su columna: «Comisión», o «Gana Marta» en su ficha. */
  readonly comision?: string;
  /** Lo que se dice bajo el nombre, después de su plan y su mes. */
  readonly bajo: (c: ClienteEnLista) => string | undefined;
}) {
  return (
    <>
      <div
        aria-hidden
        className={clases(
          DE_CLIENTE,
          'border-t border-borde pt-e2 pb-[10px] text-secundario font-semibold text-texto-suave max-[860px]:hidden',
        )}
      >
        <span>Cliente</span>
        <span className="text-right">Paga</span>
        <span className="text-right">Cuesta</span>
        <span className="text-right">{comision}</span>
        <span className="text-right">Nos queda</span>
      </div>
      <ul className="divide-y divide-borde border-t border-borde">
        {filas.map((x) => (
          <li key={x.cliente.organizacionId} className={clases(DE_CLIENTE, 'py-e4')}>
            <span className="min-w-0 font-semibold break-words">
              {x.cliente.nombre} <SusEtiquetas cliente={x.cliente} />
              <span className="block text-secundario font-normal text-texto-suave">
                {[
                  x.cliente.plan === null
                    ? 'Sin plan'
                    : (planPorCodigo(x.cliente.plan)?.nombre ?? x.cliente.plan),
                  x.mes === null ? undefined : `mes ${String(x.mes)}`,
                  bajo(x.cliente),
                ]
                  .filter((t) => t !== undefined)
                  .join(' · ')}
              </span>
            </span>
            <span className={CIFRA}>
              <span className="sr-only">Paga </span>
              {euros(x.pagado)}
            </span>
            <span className={clases(CIFRA, 'max-[860px]:hidden')}>
              <span className="sr-only">Cuesta </span>
              {euros(x.cuesta)}
            </span>
            <span className={clases(CIFRA, 'max-[860px]:col-start-2 max-[860px]:row-start-2')}>
              {euros(x.comision)}
              <span className="text-secundario font-normal text-texto-suave min-[861px]:hidden">
                {' '}
                comisión
              </span>
              <span className="block text-secundario font-normal whitespace-normal text-texto-suave">
                {x.porque}
              </span>
            </span>
            <span
              className={clases(
                'font-semibold whitespace-nowrap tabular-nums max-[860px]:row-start-2 max-[860px]:self-start min-[861px]:text-right',
                x.queda < 0 ? 'text-mal' : 'text-bien',
              )}
            >
              {euros(x.queda)}{' '}
              <span className="text-secundario font-normal text-texto-suave min-[861px]:hidden">
                nos queda
              </span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Solo lo que no es lo normal: que ha fallado su cobro, que se va, que ya casi no entra. */
function SusEtiquetas({ cliente: c }: { readonly cliente: ClienteEnLista }) {
  const contrato = elContrato(c);
  const actividad = laActividad(c.actividad);
  return (
    <>
      {contrato.tono !== 'bien' && <Etiqueta tono={contrato.tono}>{contrato.texto}</Etiqueta>}{' '}
      {(c.actividad === 'dormido' || c.actividad === 'bajando') && (
        <Etiqueta tono={actividad.tono}>{actividad.texto}</Etiqueta>
      )}
    </>
  );
}
