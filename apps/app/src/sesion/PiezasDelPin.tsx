import { useEffect, type CSSProperties, type ReactNode } from 'react';

/**
 * Las piezas de entrar con PIN (0200), iguales que la maqueta aprobada
 * (`docs/maquetas/entrar-con-pin.html`): los dos botones de «¿Cómo quieres entrar?», quién
 * entra, los puntos y el teclado. Las usan la puerta y el enlace del PIN nuevo.
 */

const trazo = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

export function IconoDelTeclado() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {[4.5, 11, 17.5].flatMap((y) =>
        [5, 12, 19].map((x) => <circle key={`${String(x)}-${String(y)}`} cx={x} cy={y} r={2.1} />),
      )}
    </svg>
  );
}

export function IconoDelCandado() {
  return (
    <svg {...trazo} strokeWidth={2.3}>
      <rect x="4" y="10.5" width="16" height="10" rx="3" />
      <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5M12 14.5v2" />
    </svg>
  );
}

export function IconoDelSobre() {
  return (
    <svg {...trazo} strokeWidth={2}>
      <rect x="2.5" y="5" width="19" height="14" rx="3" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </svg>
  );
}

/** Uno de los dos botones de «¿Cómo quieres entrar?», con para qué sirve debajo. */
export function BotonDeForma({
  que,
  nota,
  cargando = false,
  disabled = false,
  onClick,
}: {
  readonly que: 'pin' | 'contrasena';
  readonly nota?: ReactNode;
  readonly cargando?: boolean;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}) {
  return (
    <div>
      <button
        type="button"
        className={que === 'pin' ? 'forma' : 'forma clave'}
        onClick={onClick}
        disabled={disabled || cargando}
        aria-busy={cargando || undefined}
      >
        {que === 'pin' ? <IconoDelTeclado /> : <IconoDelCandado />}
        {cargando ? 'Un momento…' : que === 'pin' ? 'PIN' : 'Contraseña'}
      </button>
      {nota !== undefined && <small>{nota}</small>}
    </div>
  );
}

/** Un botón entero y discreto, con su icono: «He olvidado mi PIN». */
export function BotonSegundo({
  icono,
  children,
  onClick,
}: {
  readonly icono?: ReactNode;
  readonly children: ReactNode;
  readonly onClick: () => void;
}) {
  return (
    <button type="button" className="boton-segundo" onClick={onClick}>
      {icono}
      {children}
    </button>
  );
}

/** El dibujo grande de arriba: el sobre del correo, o el candado del PIN bloqueado. */
export function Dibujo({ que }: { readonly que: 'sobre' | 'candado' }) {
  return (
    <div className={que === 'sobre' ? 'sobre' : 'sobre candado'} aria-hidden="true">
      {que === 'sobre' ? <IconoDelSobre /> : <IconoDelCandado />}
    </div>
  );
}

const inicial = (texto: string) => (texto.trim()[0] ?? '·').toUpperCase();

/** Quién está entrando, por si se equivocó de correo. */
export function QuienEntra({
  correo,
  alCambiar,
}: {
  readonly correo: string;
  readonly alCambiar: () => void;
}) {
  return (
    <div className="quien">
      <div className="cara" aria-hidden="true">
        {inicial(correo)}
      </div>
      <span>{correo}</span>
      <button type="button" onClick={alCambiar}>
        Cambiar
      </button>
    </div>
  );
}

/** La cara de «Hola, Sara», encima del título. */
export function LaCara({ nombre }: { readonly nombre: string }) {
  return (
    <div className="cara-grande" aria-hidden="true">
      {inicial(nombre)}
    </div>
  );
}

/** Dónde vale el PIN nuevo, con un dibujo cada uno. */
export function ParaQueSirve({ enEstook }: { readonly enEstook: boolean }) {
  return (
    <ul className="sirve" aria-label="Dónde vale">
      {enEstook && (
        <li style={{ '--c': '#ff7a00' } as CSSProperties}>
          <svg {...trazo} strokeWidth={2.2}>
            <rect x="6" y="2.5" width="12" height="19" rx="3" />
            <path d="M11 18h2" />
          </svg>
          Estook
        </li>
      )}
      <li style={{ '--c': '#14b8a6' } as CSSProperties}>
        <svg {...trazo} strokeWidth={2.2}>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
        </svg>
        El TPV
      </li>
      <li style={{ '--c': '#8b5cf6' } as CSSProperties}>
        <svg {...trazo} strokeWidth={2.2}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        Fichar
      </li>
    </ul>
  );
}

const CIFRAS = 6;

/**
 * Los seis puntos y el teclado grande. A la sexta cifra se manda solo. También vale el
 * teclado del ordenador: los números y la de borrar.
 */
export function TecladoDelPin({
  valor,
  alCambiar,
  ocupado,
  mal,
}: {
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
  /** Mientras se comprueba, no se teclea. */
  readonly ocupado: boolean;
  /**
   * Lo que se dice al fallar. Se queda mientras se teclea el siguiente: si se quitara a la
   * primera cifra, el teclado subiría y la segunda caería en otra tecla.
   */
  readonly mal?: ReactNode;
}) {
  function tocar(tecla: string) {
    if (ocupado) return;
    if (tecla === 'borrar') alCambiar(valor.slice(0, -1));
    else if (valor.length < CIFRAS) alCambiar(valor + tecla);
  }

  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
      if (evento.target instanceof HTMLInputElement) return;
      if (/^[0-9]$/.test(evento.key)) tocar(evento.key);
      else if (evento.key === 'Backspace') tocar('borrar');
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  });

  return (
    <>
      <div
        className={mal !== undefined && valor === '' ? 'puntos mal' : 'puntos'}
        role="img"
        aria-label={`${String(valor.length)} de ${String(CIFRAS)} cifras`}
      >
        {Array.from({ length: CIFRAS }, (_, n) => (
          <i key={n} className={n < valor.length ? 'si' : undefined} />
        ))}
      </div>
      {mal !== undefined && (
        <div className="no-va" role="alert">
          {mal}
        </div>
      )}
      <div className="teclas" aria-busy={ocupado || undefined}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              tocar(n);
            }}
          >
            {n}
          </button>
        ))}
        <span aria-hidden="true" />
        <button
          type="button"
          onClick={() => {
            tocar('0');
          }}
        >
          0
        </button>
        <button
          type="button"
          className="borrar"
          aria-label="Borrar"
          onClick={() => {
            tocar('borrar');
          }}
        >
          <svg {...trazo} width="30" height="30" strokeWidth={2}>
            <path d="M21 5H9l-6 7 6 7h12zM17 9l-6 6M11 9l6 6" />
          </svg>
        </button>
      </div>
    </>
  );
}
