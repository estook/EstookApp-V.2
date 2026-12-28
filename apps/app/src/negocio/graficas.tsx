import type { CSSProperties, ReactNode } from 'react';
import type { UnTramoDelRitmo } from '@estook/dominio';
import { usarLaPista } from '../ganchos/usarLaPista.tsx';
import { usarLoAncho } from '../ganchos/usarLoAncho.ts';
import { lasRayas, euros } from '../panel/elPanel/piezas.tsx';

/**
 * Las gráficas de Servicio y de Negocio (0240), como en su maqueta: el día por medias horas y el mes por días,
 * con lo normal marcado encima. Al pasar por cada barra, o al tocarla, dice lo suyo.
 */

const ENTERO = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' });
/** El eje, en euros y corto: «500», «12 mil». */
const alEje = (centimos: number) =>
  centimos >= 1_000_000
    ? `${ENTERO.format(centimos / 100_000)} mil`
    : ENTERO.format(centimos / 100);

export function Leyenda({ children }: { readonly children: ReactNode }) {
  return (
    <div className="leyenda" style={{ marginTop: 14 }}>
      {children}
    </div>
  );
}

// ── El ritmo del día ─────────────────────────────────────────────────────────

const ALTO = 210;
const IZQUIERDA = 38;

export function ElRitmo({
  tramos,
  normal,
  esHoy,
}: {
  readonly tramos: readonly UnTramoDelRitmo[];
  /** «Un lunes normal». */
  readonly normal: string;
  readonly esHoy: boolean;
}) {
  const { donde, ancho } = usarLoAncho();
  const pista = usarLaPista();
  const paso = (ancho - IZQUIERDA) / Math.max(1, tramos.length);
  const rayas = lasRayas(
    Math.max(1, ...tramos.map((t) => Math.max(t.vendido ?? 0, t.normal ?? 0))),
  );
  const tope = rayas.at(-1) ?? 1;
  const y = (v: number) => ALTO - (v / tope) * (ALTO - 10);
  const x = (i: number) => IZQUIERDA + paso * (i + 0.5);
  const grueso = Math.min(24, paso * 0.62);
  const conNormal = tramos.some((t) => t.normal !== null);
  const linea = tramos
    .map((t, i) =>
      t.normal === null
        ? ''
        : `${i === 0 || t.trasUnaPausa ? 'M' : 'L'}${x(i).toFixed(1)},${y(t.normal).toFixed(1)}`,
    )
    .join('');
  // Las horas en punto que caben, sin pisarse: cada una pide unos 46 píxeles.
  const cadaCuantos = Math.max(1, Math.ceil(46 / Math.max(1, paso)));
  const conHora = new Set<number>();
  let ultima = -Infinity;
  tramos.forEach((t, i) => {
    if (t.desde.endsWith(':00') && i - ultima >= cadaCuantos) {
      conHora.add(i);
      ultima = i;
    }
  });
  return (
    <div className="lineas" ref={donde} style={{ minHeight: ALTO + 26 }}>
      {ancho > 0 && (
        <svg height={ALTO + 26} viewBox={`0 0 ${String(ancho)} ${String(ALTO + 26)}`}>
          {rayas
            .filter((v) => v > 0)
            .map((v) => (
              <g key={v}>
                <line x1={IZQUIERDA} x2={ancho} y1={y(v)} y2={y(v)} stroke="var(--rejilla)" />
                <text x={IZQUIERDA - 8} y={y(v) + 4} textAnchor="end">
                  {alEje(v)}
                </text>
              </g>
            ))}
          {tramos.map((t, i) => {
            if (t.vendido === null || y(t.vendido) > ALTO - 4) return null;
            const izq = x(i) - grueso / 2;
            const curva = Math.min(4, grueso / 2);
            return (
              <path
                key={t.desde}
                d={`M${izq.toFixed(1)},${String(ALTO)}V${(y(t.vendido) + curva).toFixed(1)}q0,-${String(curva)} ${String(curva)},-${String(curva)}h${(grueso - 2 * curva).toFixed(1)}q${String(curva)},0 ${String(curva)},${String(curva)}V${String(ALTO)}Z`}
                fill="var(--serv)"
                style={{
                  transformOrigin: `0 ${String(ALTO)}px`,
                  animation: 'syn-subir .5s var(--curva) both',
                  animationDelay: `${String(i * 25)}ms`,
                }}
              />
            );
          })}
          {conNormal && (
            <path
              d={linea}
              fill="none"
              stroke="var(--texto)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.62}
            />
          )}
          <line x1={IZQUIERDA} x2={ancho} y1={ALTO} y2={ALTO} stroke="var(--borde-fuerte)" />
          {tramos.map((t, i) => (
            <g key={t.desde}>
              {conHora.has(i) && (
                <text x={x(i)} y={ALTO + 20} textAnchor="middle">
                  {t.desde}
                </text>
              )}
              <rect
                x={IZQUIERDA + paso * i}
                y={0}
                width={paso}
                height={ALTO}
                fill="transparent"
                {...pista.de({
                  titulo: `De ${t.desde} a ${t.hasta}`,
                  filas: [
                    {
                      que: esHoy ? 'Hoy' : 'Ese día',
                      cuanto: t.vendido === null ? 'Aún no' : euros(t.vendido),
                      color: 'var(--serv)',
                    },
                    ...(t.normal === null ? [] : [{ que: normal, cuanto: euros(t.normal) }]),
                  ],
                })}
              />
            </g>
          ))}
        </svg>
      )}
      {pista.dibujo}
    </div>
  );
}

// ── Día a día ────────────────────────────────────────────────────────────────

export interface UnaColumna {
  readonly id: string;
  /** Lo que va debajo. Vacío, si no cabe el de todos. */
  readonly pie: string;
  /** «Lunes 28 de diciembre». */
  readonly largo: string;
  readonly vendido: number | null;
  readonly marca: number | null;
  /** Qué se dice si no hay nada: «Cerrado» o «Aún no ha llegado». */
  readonly sinNada: string;
}

export function LasColumnas({
  columnas,
  marca,
  color = 'var(--serv)',
  alto = 230,
}: {
  readonly columnas: readonly UnaColumna[];
  /** Qué dice la rayita: «Lo normal ese día». */
  readonly marca: string;
  readonly color?: string;
  readonly alto?: number;
}) {
  const pista = usarLaPista();
  const rayas = lasRayas(
    Math.max(1, ...columnas.map((c) => Math.max(c.vendido ?? 0, c.marca ?? 0))),
  ).filter((v) => v > 0);
  const tope = rayas.at(-1) ?? 1;
  const y = (v: number) => (100 * v) / tope;
  return (
    <div className="columnas">
      <div className="eje" style={{ height: alto }}>
        {rayas.map((v) => (
          <span key={v} style={{ top: `${String(100 - y(v))}%` }}>
            {alEje(v)}
          </span>
        ))}
      </div>
      <div className="plano" style={{ height: alto }}>
        {rayas.map((v) => (
          <hr key={v} style={{ top: `${String(100 - y(v))}%` }} />
        ))}
        <div className="barras">
          {columnas.map((c, i) => (
            <div
              key={c.id}
              className="dia"
              {...pista.de({
                titulo: c.largo,
                filas: [
                  c.vendido === null
                    ? { que: c.sinNada, cuanto: '' }
                    : { que: 'Vendido', cuanto: euros(c.vendido), color },
                  ...(c.marca === null ? [] : [{ que: marca, cuanto: euros(c.marca) }]),
                ],
              })}
            >
              {c.vendido !== null && c.vendido > 0 && (
                <span className="pila" style={{ '--i': i } as CSSProperties}>
                  <i
                    style={{ '--p': color, height: `${y(c.vendido).toFixed(2)}%` } as CSSProperties}
                  />
                </span>
              )}
              {c.marca !== null && (
                <span
                  className="antes"
                  style={{ bottom: `calc(${y(c.marca).toFixed(2)}% - 1px)` }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="pies">
        {columnas.map((c) => (
          <span key={c.id}>{c.pie}</span>
        ))}
      </div>
      {pista.dibujo}
    </div>
  );
}
