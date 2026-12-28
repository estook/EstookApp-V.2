import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import type { ConQueSeCompara, PeriodoDeNegocio } from '@estook/dominio';
import { IconoAdelante, IconoFlechaDerecha, IconoFlechaIzquierda } from '@estook/iconos';
import { EstadoVacio, clases } from '@estook/ui';
import { usarElHuecoDeLosBotones } from '../ganchos/laCabecera.ts';
import './negocio.css';
import './dinero.css';

/**
 * Las piezas de Servicio y de Negocio (0240), iguales que en su maqueta: el periodo con sus flechas, las
 * cifras en fila, lo que cambia y los enlaces. Su estilo, en `negocio.css`, cuelga de `.syn`.
 */

/** La página: sus tarjetas en columna, y los mandos arriba, a la derecha del título. */
export function Pagina({
  mandos,
  children,
}: {
  readonly mandos?: ReactNode;
  readonly children: ReactNode;
}) {
  const hueco = usarElHuecoDeLosBotones(mandos !== undefined);
  return (
    <>
      {mandos !== undefined &&
        hueco !== null &&
        createPortal(<div className="syn syn-mandos">{mandos}</div>, hueco)}
      <div className="syn syn-pagina">
        <div className="syn-dentro">{children}</div>
      </div>
    </>
  );
}

const NOMBRE: Readonly<Record<PeriodoDeNegocio, string>> = {
  dia: 'Día',
  semana: 'Semana',
  mes: 'Mes',
  anio: 'Año',
};

/** Elegir una de varias, en una tira. */
export function Carril<T extends string>({
  etiqueta,
  opciones,
  valor,
  alElegir,
}: {
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: T; readonly texto: string }[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
}) {
  return (
    <div className="carril" role="tablist" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="tab"
          aria-selected={o.valor === valor}
          onClick={() => {
            alElegir(o.valor);
          }}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Las flechas con lo que se está mirando en medio. */
export function LasFechas({
  titulo,
  anteriorDel,
  siguienteDel,
  alIr,
  que = 'periodo',
}: {
  readonly titulo: string;
  readonly anteriorDel: string | null;
  readonly siguienteDel: string | null;
  readonly alIr: (del: string | null) => void;
  readonly que?: string;
}) {
  return (
    <div className="fechas">
      <button
        type="button"
        aria-label={`El ${que} anterior`}
        disabled={anteriorDel === null}
        onClick={() => {
          alIr(anteriorDel);
        }}
      >
        <IconoFlechaIzquierda size={18} />
      </button>
      <b aria-live="polite">{titulo}</b>
      <button
        type="button"
        aria-label={`El ${que} siguiente`}
        disabled={siguienteDel === null}
        onClick={() => {
          alIr(siguienteDel);
        }}
      >
        <IconoFlechaDerecha size={18} />
      </button>
    </div>
  );
}

export function LosMandos({
  periodo,
  conAnio = false,
  alElegir,
  ...fechas
}: {
  readonly periodo: PeriodoDeNegocio;
  readonly conAnio?: boolean;
  readonly alElegir: (periodo: PeriodoDeNegocio) => void;
  readonly titulo: string;
  readonly anteriorDel: string | null;
  readonly siguienteDel: string | null;
  readonly alIr: (del: string | null) => void;
}) {
  return (
    <div className="mandos">
      <Carril
        etiqueta="Qué periodo"
        opciones={(['dia', 'semana', 'mes', 'anio'] as const)
          .filter((p) => conAnio || p !== 'anio')
          .map((p) => ({ valor: p, texto: NOMBRE[p] }))}
        valor={periodo}
        alElegir={alElegir}
      />
      <LasFechas {...fechas} />
    </div>
  );
}

/** «Sin IVA. Comparado con noviembre, hasta el mismo día.» y el botón para compararlo con el año pasado. */
export function Frente({
  periodo,
  con,
  frenteA,
  enCurso,
  alComparar,
}: {
  readonly periodo: PeriodoDeNegocio;
  readonly con: ConQueSeCompara;
  readonly frenteA: string;
  readonly enCurso: boolean;
  readonly alComparar: (con: ConQueSeCompara) => void;
}) {
  const loDeAntes = periodo === 'mes' ? 'el mes anterior' : 'la semana anterior';
  return (
    <p className="frente">
      Sin IVA. Comparado con {frenteA}
      {enCurso && periodo !== 'dia' ? ', hasta el mismo día' : ''}.
      {periodo !== 'anio' && (
        <button
          type="button"
          onClick={() => {
            alComparar(con === 'antes' ? 'anio' : 'antes');
          }}
        >
          Comparar con {con === 'antes' ? 'el año pasado' : loDeAntes}
        </button>
      )}
    </p>
  );
}

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Una cifra que cuenta hasta su valor al entrar (menos de medio segundo). Quien no quiere movimiento la ve
 * puesta, y el lector de pantalla lee siempre la de verdad.
 */
export function Cuenta({
  valor,
  como,
}: {
  readonly valor: number;
  readonly como: (n: number) => string;
}) {
  const [visto, setVisto] = useState(valor);
  const ultimo = useRef<number | null>(null);
  useEffect(() => {
    if (sinMovimiento() || ultimo.current === valor) {
      setVisto(valor);
      return undefined;
    }
    // Al llegar un cobro nuevo sigue desde donde estaba: no vuelve a cero cada vez.
    const salida = ultimo.current ?? 0;
    const empezo = performance.now();
    let turno = 0;
    const paso = (ahora: number) => {
      const x = Math.min(1, (ahora - empezo) / 420);
      const k = 1 - (1 - x) ** 3;
      setVisto(x < 1 ? salida + (valor - salida) * k : valor);
      if (x < 1) turno = requestAnimationFrame(paso);
      else ultimo.current = valor;
    };
    turno = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(turno);
    };
  }, [valor]);
  return (
    <>
      <span aria-hidden>{como(visto)}</span>
      <span className="sr-only">{como(valor)}</span>
    </>
  );
}

/** Una cifra de la fila: qué es, cuánto y, debajo, con qué se compara. */
export function UnaCifra({
  que,
  children,
  debajo,
  estilo,
}: {
  readonly que: string;
  readonly children: ReactNode;
  readonly debajo?: ReactNode;
  readonly estilo?: CSSProperties;
}) {
  return (
    <div className="cifra" style={estilo}>
      <p>{que}</p>
      <b>{children}</b>
      {debajo}
    </div>
  );
}

const UN_DECIMAL = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: 'always',
});

/** Cuánto ha cambiado, en verde o en rojo. `alReves`: que suba es malo (lo que cuesta el personal). */
export function Cambio({
  ahora,
  antes,
  alReves = false,
  puntos = false,
  frente,
}: {
  readonly ahora: number | null;
  readonly antes: number | null;
  readonly alReves?: boolean;
  /** Si lo que se compara son tantos por ciento: «+1,2 puntos». */
  readonly puntos?: boolean;
  /** Con qué, para el lector de pantalla y al pasar por encima. */
  readonly frente: string;
}) {
  if (ahora === null || antes === null || (antes === 0 && !puntos)) {
    return <span className="sub">Sin nada con qué comparar</span>;
  }
  const x = puntos ? ahora - antes : (ahora / antes - 1) * 100;
  const igual = Math.abs(x) < (puntos ? 0.15 : 0.5);
  const texto = igual
    ? 'Igual'
    : `${x > 0 ? '+' : '−'}${UN_DECIMAL.format(Math.abs(x))} ${puntos ? 'puntos' : '%'}`;
  // «al domingo anterior», nunca «a el».
  const frenteA = `frente ${frente.startsWith('el ') ? `al ${frente.slice(3)}` : `a ${frente}`}`;
  return (
    <span
      className={clases('cambio', !igual && (x > 0 !== alReves ? 'bien' : 'mal'))}
      title={`F${frenteA.slice(1)}`}
    >
      {texto}
      <span className="sr-only"> {frenteA}</span>
    </span>
  );
}

/** Un enlace a otra pantalla, con su flecha. */
export function Enlace({ ir, children }: { readonly ir: string; readonly children: ReactNode }) {
  const navegar = useNavigate();
  return (
    <button
      type="button"
      className="enlace"
      onClick={() => {
        void navegar(ir);
      }}
    >
      {children}
      <IconoAdelante size={16} />
    </button>
  );
}

/** Una tarjeta con su título, lo que explica y lo que lleva a la derecha. */
export function Caja({
  titulo,
  debajo,
  derecha,
  clase = 'c12',
  orden = 0,
  children,
}: {
  readonly titulo: string;
  readonly debajo?: string;
  readonly derecha?: ReactNode;
  readonly clase?: string;
  /** En qué momento entra, detrás de las de antes. */
  readonly orden?: number;
  readonly children: ReactNode;
}) {
  return (
    <section
      className={clases('caja entra', clase)}
      style={{ '--i': orden } as CSSProperties}
      aria-label={titulo}
    >
      <header style={{ paddingBottom: 12 }}>
        <div>
          <h3>{titulo}</h3>
          {debajo !== undefined && <p>{debajo}</p>}
        </div>
        {derecha}
      </header>
      {children}
    </section>
  );
}

/** Quien no ve las ventas y llega por un enlace: qué es y por qué no lo ve. */
export function NoEsTuyo({ frase }: { readonly frase: string }) {
  return (
    <EstadoVacio
      dibujo="candado"
      titulo="Tu acceso no incluye esta pantalla"
      frase={frase}
      sinAccionPorque="Lo cambia quien lleva el local, en Equipo › Personas."
    />
  );
}
