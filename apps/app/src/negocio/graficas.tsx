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
  /** De dónde viene lo vendido, de abajo arriba. Sin ello, una sola barra. */
  readonly canales?: readonly {
    readonly nombre: string;
    readonly color: string;
    readonly valor: number;
  }[];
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
  const rayas = hastaCuatro(
    Math.max(1, ...columnas.map((c) => Math.max(c.vendido ?? 0, c.marca ?? 0))),
  );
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
                    : {
                        que: 'Vendido',
                        cuanto: euros(c.vendido),
                        ...(c.canales === undefined ? { color } : {}),
                      },
                  ...(c.vendido === null
                    ? []
                    : (c.canales ?? []).map((x) => ({
                        que: x.nombre,
                        cuanto: euros(x.valor),
                        color: x.color,
                      }))),
                  ...(c.marca === null ? [] : [{ que: marca, cuanto: euros(c.marca) }]),
                ],
              })}
            >
              {c.vendido !== null && c.vendido > 0 && (
                <span className="pila" style={{ '--i': i } as CSSProperties}>
                  {(c.canales ?? [{ nombre: '', color, valor: c.vendido }])
                    .filter((x) => x.valor > 0)
                    .map((x, j) => (
                      <i
                        key={x.nombre}
                        style={
                          {
                            '--p': x.color,
                            height: `calc(${y(x.valor).toFixed(2)}% - ${j === 0 ? '0' : '2'}px)`,
                          } as CSSProperties
                        }
                      />
                    ))}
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

/** Las rayas de un dibujo que empieza en cero: tres o cuatro redondas, y la última, justo por encima. */
function hastaCuatro(maximo: number): readonly number[] {
  const bruto = maximo / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto) ?? bruto;
  return Array.from({ length: Math.max(1, Math.ceil(maximo / paso)) }, (_, i) => (i + 1) * paso);
}

// ── Sumando ──────────────────────────────────────────────────────────────────

export interface UnPasoDeLaSuma {
  readonly id: string;
  readonly pie: string;
  /** «Hasta el lunes 28 de diciembre». */
  readonly largo: string;
  /** Lo que se suma ese día. Nulo si aún no ha llegado. */
  readonly ahora: number | null;
  readonly antes: number;
}

const IZQUIERDA_DE_LA_SUMA = 44;
const DERECHA_DE_LA_SUMA = 12;
const ALTO_DE_LA_SUMA = 230;

/** Lo vendido sumando día a día, frente al periodo de antes: por dónde va, y no solo cuánto. */
export function LaSuma({
  pasos,
  este,
  elDeAntes,
}: {
  readonly pasos: readonly UnPasoDeLaSuma[];
  readonly este: string;
  readonly elDeAntes: string;
}) {
  const { donde, ancho } = usarLoAncho();
  const pista = usarLaPista();
  let a = 0;
  let b = 0;
  const puntos = pasos.map((p) => {
    a += p.ahora ?? 0;
    b += p.antes;
    return { ...p, suma: p.ahora === null ? null : a, sumaDeAntes: b };
  });
  const conSuma = puntos.filter((p) => p.suma !== null).length;
  const rayas = hastaCuatro(Math.max(1, a, b));
  const tope = rayas.at(-1) ?? 1;
  const util = ancho - IZQUIERDA_DE_LA_SUMA - DERECHA_DE_LA_SUMA;
  const x = (i: number) => IZQUIERDA_DE_LA_SUMA + (i * util) / Math.max(1, pasos.length - 1);
  const y = (v: number) => ALTO_DE_LA_SUMA - (v / tope) * (ALTO_DE_LA_SUMA - 12);
  const camino = (valores: readonly number[]) =>
    valores.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const deAhora = camino(puntos.slice(0, conSuma).map((p) => p.suma ?? 0));
  const ultimo = conSuma - 1;
  const trozo = (ancho - IZQUIERDA_DE_LA_SUMA) / Math.max(1, pasos.length);
  return (
    <div className="lineas" ref={donde} style={{ minHeight: ALTO_DE_LA_SUMA + 26 }}>
      {ancho > 0 && (
        <svg
          height={ALTO_DE_LA_SUMA + 26}
          viewBox={`0 0 ${String(ancho)} ${String(ALTO_DE_LA_SUMA + 26)}`}
        >
          <defs>
            <linearGradient id="syn-agua" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--caja)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--caja)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {rayas.map((v) => (
            <g key={v}>
              <line
                x1={IZQUIERDA_DE_LA_SUMA}
                x2={ancho}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--rejilla)"
              />
              <text x={IZQUIERDA_DE_LA_SUMA - 10} y={y(v) + 4} textAnchor="end">
                {alEje(v)}
              </text>
            </g>
          ))}
          <line
            x1={IZQUIERDA_DE_LA_SUMA}
            x2={ancho}
            y1={ALTO_DE_LA_SUMA}
            y2={ALTO_DE_LA_SUMA}
            stroke="var(--borde-fuerte)"
          />
          {conSuma > 0 && (
            <path
              className="entra"
              d={`${deAhora}L${x(ultimo).toFixed(1)},${String(ALTO_DE_LA_SUMA)}L${x(0).toFixed(1)},${String(ALTO_DE_LA_SUMA)}Z`}
              fill="url(#syn-agua)"
            />
          )}
          {b > 0 && (
            <path
              d={camino(puntos.map((p) => p.sumaDeAntes))}
              pathLength={1}
              className="trazo"
              style={{ '--l': 1 } as CSSProperties}
              stroke="var(--antes)"
            />
          )}
          {conSuma > 0 && (
            <>
              <path
                d={deAhora}
                pathLength={1}
                className="trazo"
                style={{ '--l': 1 } as CSSProperties}
                stroke="var(--caja)"
              />
              <circle
                cx={x(ultimo)}
                cy={y(a)}
                r={5}
                fill="var(--caja)"
                stroke="var(--superficie)"
                strokeWidth={2}
              />
            </>
          )}
          {puntos.map((p, i) => (
            <g key={p.id}>
              {p.pie !== '' && (
                <text x={x(i)} y={ALTO_DE_LA_SUMA + 20} textAnchor="middle">
                  {p.pie}
                </text>
              )}
              <rect
                x={x(i) - trozo / 2}
                y={0}
                width={Math.min(trozo, ancho - x(i) + trozo / 2)}
                height={ALTO_DE_LA_SUMA}
                fill="transparent"
                {...pista.de({
                  titulo: p.largo,
                  filas: [
                    p.suma === null
                      ? { que: 'Aún no ha llegado', cuanto: '' }
                      : { que: este, cuanto: euros(p.suma), color: 'var(--caja)' },
                    ...(b > 0
                      ? [{ que: elDeAntes, cuanto: euros(p.sumaDeAntes), color: 'var(--antes)' }]
                      : []),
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

/** De qué canal es cada color y qué dice la rayita: solo lo que sale en el dibujo. */
export function LaLeyendaDeLosCanales({
  columnas,
  marca,
}: {
  readonly columnas: readonly UnaColumna[];
  readonly marca: string;
}) {
  const canales = columnas[0]?.canales ?? [];
  return (
    <Leyenda>
      {canales.map((c) => (
        <span key={c.nombre}>
          <i className="punto" style={{ '--p': c.color } as CSSProperties} />
          {c.nombre}
        </span>
      ))}
      {columnas.some((c) => c.marca !== null) && (
        <span>
          <i className="raya" style={{ '--p': 'var(--texto)' } as CSSProperties} />
          {marca}
        </span>
      )}
    </Leyenda>
  );
}
