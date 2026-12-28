import type { CSSProperties } from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clases } from '@estook/ui';
import { euros } from '../panel/elPanel/piezas.tsx';
import type { ElResumen } from './contratoDelDinero.ts';
import { deLoVendido, enCiento, enCientoCorto, lasLineas } from './delDinero.ts';

/**
 * **A dónde va cada euro** (0240; maqueta del 28-dic): de lo vendido sale una corriente a cada parte, tan ancha
 * como lo que se lleva, y cada una es un botón que abre su línea en Dinero. En el móvil, las mismas en barras.
 */
const ALTO = 348;
/** Lo que pide una línea para leerse, por poco que se lleve. */
const MINIMO = 47;

export function ElRio({
  d,
  ir,
}: {
  readonly d: ElResumen;
  readonly ir: (parte?: string) => string;
}) {
  const navegar = useNavigate();
  const [mirada, setMirada] = useState<string | null>(null);
  const lineas = lasLineas(d).map((l) => ({ ...l, parte: Math.max(0, l.valor) }));
  const total = lineas.reduce((s, l) => s + l.parte, 0) || 1;
  // Cada fila mide lo suyo o lo mínimo: se ajusta hasta que todas juntas dan el alto.
  let k = ALTO / total;
  for (let i = 0; i < 40; i += 1) {
    const mide = lineas.reduce((s, l) => s + Math.max(MINIMO, l.parte * k), 0);
    k *= 1 - (mide - ALTO) / ALTO / 1.6;
  }
  let sale = (ALTO - total * k) / 2;
  let entra = 0;
  const filas = lineas.map((l) => {
    const grueso = Math.max(l.parte * k, 0);
    const fila = Math.max(MINIMO, grueso);
    const alto = Math.max(grueso - 2, 2);
    const arriba = entra + (fila - alto) / 2;
    const uno = { ...l, fila, alto, de: sale, a: arriba };
    sale += grueso;
    entra += fila;
    return uno;
  });
  const abre = (id: string) => {
    void navegar(ir(id === 'queda' ? undefined : id));
  };
  const sube = <Sube d={d} />;
  return (
    <>
      <div className={clases('rio', mirada !== null && 'uno')} style={{ height: ALTO }}>
        <div className="vendido">
          <small>Vendido</small>
          <b>{euros(d.ahora.vendido)}</b>
          {sube}
        </div>
        <svg viewBox={`0 0 1000 ${String(ALTO)}`} preserveAspectRatio="none" aria-hidden>
          {filas.map((l) => {
            if (l.valor < 0) return null;
            const [y0, y1, h] = [l.de, l.a, l.alto];
            const n = (v: number) => v.toFixed(1);
            return (
              <g key={l.id}>
                <linearGradient id={`rio-${l.id}`}>
                  <stop offset="0" stopColor="#cfd6db" stopOpacity=".55" />
                  <stop offset=".62" stopColor={`var(--${l.id})`} stopOpacity=".8" />
                  <stop offset="1" stopColor={`var(--${l.id})`} />
                </linearGradient>
                <path
                  className={mirada === l.id ? 'si' : undefined}
                  fill={`url(#rio-${l.id})`}
                  d={`M0,${n(y0)} C480,${n(y0)} 520,${n(y1)} 1000,${n(y1)} L1000,${n(y1 + h)} C520,${n(y1 + h)} 480,${n(y0 + h)} 0,${n(y0 + h)} Z`}
                />
              </g>
            );
          })}
        </svg>
        <ol>
          {filas.map((l) => {
            const de = deLoVendido(d.ahora, Math.abs(l.valor));
            return (
              <li key={l.id} style={{ height: `${l.fila.toFixed(1)}px` }}>
                <button
                  type="button"
                  className={l.id === 'queda' ? 'queda' : undefined}
                  style={{ height: '100%', '--p': `var(--${l.id})` } as CSSProperties}
                  onClick={() => {
                    abre(l.id);
                  }}
                  onPointerEnter={() => {
                    setMirada(l.id);
                  }}
                  onPointerLeave={() => {
                    setMirada(null);
                  }}
                >
                  <i style={{ height: `${l.alto.toFixed(1)}px` }} />
                  <span>
                    {l.nombre}
                    <small>
                      {l.valor < 0
                        ? 'Para cubrir gastos'
                        : de === null
                          ? 'Sin ventas todavía'
                          : `${de < 10 ? enCiento(de) : enCientoCorto(Number(de.toFixed(0)))} de lo vendido`}
                    </small>
                  </span>
                  <b>{euros(l.valor)}</b>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="partes">
        <button
          type="button"
          onClick={() => {
            abre('queda');
          }}
        >
          <span>
            Vendido
            {sube}
          </span>
          <b>{euros(d.ahora.vendido)}</b>
          <span className="via">
            <i style={{ '--p': '#cfd6db', width: '100%' } as CSSProperties} />
          </span>
        </button>
        {filas.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => {
              abre(l.id);
            }}
          >
            <span>{l.nombre}</span>
            <b>{euros(l.valor)}</b>
            <span className="via">
              <i
                style={
                  {
                    '--p': `var(--${l.id})`,
                    width: `${Math.min(100, Math.max(0.8, (100 * l.parte) / Math.max(1, d.ahora.vendido))).toFixed(1)}%`,
                  } as CSSProperties
                }
              />
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

/** «+4,1 %» de lo vendido. Un día a medias no se compara con uno entero. */
function Sube({ d }: { readonly d: ElResumen }) {
  if (d.antes === null || d.antes.vendido <= 0 || (d.periodo === 'dia' && d.enCurso)) return null;
  const x = 100 * (d.ahora.vendido / d.antes.vendido - 1);
  return (
    <em className={Math.abs(x) < 0.5 ? undefined : x > 0 ? 'bien' : 'mal'}>
      {x >= 0 ? '+' : '−'}
      {enCiento(Math.abs(x))}
    </em>
  );
}
