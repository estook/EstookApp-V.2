import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  DERECHA,
  IZQUIERDA,
  escalaDe,
  mesDe,
  separados,
  trazoDe,
  xDe,
  yDe,
  type Medidas,
} from './graficaDelPrecio.ts';

const ALTO = 210;
const COLORES = ['var(--color-linea-1)', 'var(--color-linea-2)', 'var(--color-linea-3)'] as const;

/**
 * Lo que ha cobrado cada proveedor en seis meses, como en la maqueta de Precios (0199, 26): una
 * línea por proveedor, su nombre arriba, su último precio al final y los de cada mes al pasar.
 *
 * Se dibuja **a su tamaño de verdad** y no encogida: en el móvil, la letra sigue midiendo doce. Los
 * mismos números, escritos, están debajo en «Cada precio».
 */
export function GraficaDelPrecio({
  producto,
  unidad,
  meses,
  lineas,
}: {
  readonly producto: string;
  readonly unidad: string;
  readonly meses: readonly string[];
  readonly lineas: readonly {
    readonly proveedorId: string;
    readonly proveedor: string;
    readonly euros: readonly (number | null)[];
  }[];
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [mirando, setMirando] = useState<number | null>(null);

  useEffect(() => {
    const suya = caja.current;
    if (suya === null) return;
    const mira = new ResizeObserver(([una]) => {
      if (una !== undefined) setAncho(una.contentRect.width);
    });
    mira.observe(suya);
    return () => {
      mira.disconnect();
    };
  }, []);

  const valores = lineas.flatMap((l) => l.euros.filter((v): v is number => v !== null));
  const escala = escalaDe(valores);
  const m: Medidas = { ancho, alto: ALTO, cuantos: meses.length, escala };
  // Lo muy barato, con los decimales que hagan falta: «0,00 €» sería mentir.
  const decimales = Math.max(2, escala.decimales);
  const enEuros = (v: number, cuantos = decimales) =>
    v.toLocaleString('es-ES', { minimumFractionDigits: cuantos, maximumFractionDigits: cuantos });

  const finales = lineas.map((l) => {
    const i = l.euros.findLastIndex((v) => v !== null);
    return { i, valor: l.euros[i] ?? 0 };
  });
  const letreros = separados(
    finales.map((f) => yDe(f.valor, m)),
    ALTO - 26,
  );

  const alMirar = (e: PointerEvent<SVGSVGElement>) => {
    setMirando(mesDe(e.clientX - e.currentTarget.getBoundingClientRect().left, m));
  };
  const dejarDeMirar = () => {
    setMirando(null);
  };

  const enPalabras = lineas
    .map((l) => {
      const primero = l.euros.findIndex((v) => v !== null);
      const ultimo = l.euros.findLastIndex((v) => v !== null);
      return `${l.proveedor}, de ${enEuros(l.euros[primero] ?? 0)} en ${meses[primero] ?? ''} a ${enEuros(l.euros[ultimo] ?? 0)} en ${meses[ultimo] ?? ''}`;
    })
    .join('; ');

  return (
    <div>
      <ul className="mb-e2 mt-[2px] flex flex-wrap gap-x-e4 gap-y-e1 text-secundario text-texto-suave">
        {lineas.map((l, i) => (
          <li key={l.proveedorId} className="flex min-w-0 items-center gap-[6px]">
            <i
              aria-hidden
              className="h-[3px] w-[14px] shrink-0 rounded-[2px]"
              style={{ background: COLORES[i] }}
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">{l.proveedor}</span>
          </li>
        ))}
      </ul>
      <div ref={caja} className="relative" style={{ height: ALTO }}>
        {ancho > 0 && (
          <svg
            role="img"
            aria-label={`${producto}, en euros por ${unidad}: ${enPalabras}`}
            width={ancho}
            height={ALTO}
            className="block touch-pan-y text-[0.75rem] tabular-nums"
            onPointerMove={alMirar}
            onPointerDown={alMirar}
            onPointerLeave={dejarDeMirar}
            onPointerCancel={dejarDeMirar}
          >
            {escala.marcas.map((marca) => (
              <g key={marca}>
                <line
                  x1={IZQUIERDA}
                  x2={ancho - DERECHA}
                  y1={yDe(marca, m)}
                  y2={yDe(marca, m)}
                  stroke="var(--color-borde)"
                />
                <text
                  x={IZQUIERDA - 8}
                  y={yDe(marca, m) + 4}
                  textAnchor="end"
                  fill="var(--color-texto-tenue)"
                >
                  {enEuros(marca, escala.decimales)}
                </text>
              </g>
            ))}
            {meses.map((mes, i) => (
              <text
                key={mes}
                x={xDe(i, m)}
                y={ALTO - 5}
                textAnchor="middle"
                fill="var(--color-texto-tenue)"
              >
                {mes}
              </text>
            ))}
            {mirando !== null && (
              <line
                x1={xDe(mirando, m)}
                x2={xDe(mirando, m)}
                y1={8}
                y2={ALTO - 26}
                stroke="var(--color-texto-tenue)"
              />
            )}
            {/* La de a quien se le compra, la última: si se cruzan, queda encima. */}
            {[...lineas.keys()].reverse().map((i) => {
              const linea = lineas[i];
              const final = finales[i];
              if (linea === undefined || final === undefined || final.i < 0) return null;
              return (
                <g key={linea.proveedorId}>
                  <path
                    d={trazoDe(linea.euros, m)}
                    fill="none"
                    stroke={COLORES[i]}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {(mirando === null ? [final.i] : [mirando]).map((cual) => {
                    const valor = linea.euros[cual];
                    return valor === null || valor === undefined ? null : (
                      <circle
                        key={cual}
                        cx={xDe(cual, m)}
                        cy={yDe(valor, m)}
                        r={4.5}
                        fill={COLORES[i]}
                        stroke="var(--color-superficie)"
                        strokeWidth={2}
                      />
                    );
                  })}
                  <text
                    x={xDe(final.i, m) + 10}
                    y={(letreros[i] ?? 0) + 4}
                    fontWeight={700}
                    fill="var(--color-texto)"
                  >
                    {enEuros(final.valor)} €
                  </text>
                </g>
              );
            })}
          </svg>
        )}
        {mirando !== null && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 max-w-[80%] -translate-x-1/2 rounded-[10px] bg-texto px-[10px] py-[6px] text-[0.78125rem] leading-snug text-superficie"
            style={{ left: Math.min(ancho - 90, Math.max(90, xDe(mirando, m))) }}
          >
            <b className="block font-semibold">{meses[mirando]}</b>
            {lineas.map((l, i) => {
              const valor = l.euros[mirando];
              return valor === null || valor === undefined ? null : (
                <span key={l.proveedorId} className="flex items-center gap-[6px]">
                  <i className="h-[3px] w-[10px] shrink-0" style={{ background: COLORES[i] }} />
                  <span className="min-w-0 truncate">{l.proveedor}</span>
                  <span className="ml-auto whitespace-nowrap pl-e2 tabular-nums">
                    {enEuros(valor)} €
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
