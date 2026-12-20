import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Logo } from '@estook/ui';

/**
 * La escena viva de la puerta (0175): lo que pasa en un restaurante con Estook, mientras
 * entras o mientras creas tu cuenta. Es la de la maqueta aprobada
 * (`docs/maquetas/la-web/entrar.html` y `crear-cuenta.html`), tal cual: dos columnas de
 * tarjetas que suben sin fin, brasas detrás y el lema abajo.
 *
 * Es decoración: va escondida para quien usa un lector de pantalla, salvo el lema. Con
 * «menos movimiento» en el aparato, nada se mueve (`puerta.css`).
 */

interface Evento {
  readonly color: string;
  readonly titulo: string;
  readonly detalle: string;
  readonly importe?: string;
  readonly icono: ReactNode;
}

const trazo = (hijos: ReactNode, grueso = 2.2) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={grueso}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {hijos}
  </svg>
);
const ESTRELLA = (
  <svg viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2 15 9l7 .6-5.3 4.6L18.3 21 12 17.3 5.7 21l1.6-6.8L2 9.6 9 9z" />
  </svg>
);
const CALENDARIO = trazo(
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 11h18" />
  </>,
);
const CAJA = trazo(<path d="M21 8 12 3 3 8v8l9 5 9-5z" />);
const HECHO = trazo(<path d="M20 6 9 17l-5-5" />, 2.4);

const LO_QUE_PASA: readonly (readonly Evento[])[] = [
  [
    {
      color: 'var(--p-cobra)',
      titulo: 'Mesa 3 · cobrada',
      detalle: 'Con tarjeta · 15:42',
      importe: '59,30 €',
      icono: trazo(
        <>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </>,
      ),
    },
    {
      color: 'var(--p-fogon)',
      titulo: 'Mesa 6 · todo listo',
      detalle: 'La cocina lo ha sacado',
      icono: HECHO,
    },
    {
      color: 'var(--p-equipo)',
      titulo: 'Ane ha fichado',
      detalle: 'Entrada · 12:02',
      icono: trazo(
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>,
      ),
    },
    {
      color: 'var(--p-negocio)',
      titulo: 'Reserva para 4',
      detalle: 'Hoy · 21:30 · por internet',
      icono: CALENDARIO,
    },
    {
      color: 'var(--p-coste)',
      titulo: 'Albarán apuntado',
      detalle: 'Fogón lo ha leído de la foto',
      icono: trazo(
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </>,
      ),
    },
    {
      color: 'var(--p-vende)',
      titulo: 'Mesa 10 · sin mandar',
      detalle: 'Apuntado hace 2 min',
      icono: trazo(<path d="m22 2-7 20-4-9-9-4z" />),
    },
  ],
  [
    {
      color: 'var(--p-ambar)',
      titulo: 'Nueva reseña en Google',
      detalle: 'Fogón te propone la respuesta',
      icono: ESTRELLA,
    },
    {
      color: 'var(--p-coste)',
      titulo: 'El almacén pide',
      detalle: 'Pulpo y bacalao, para el jueves',
      icono: CAJA,
    },
    {
      color: 'var(--p-fogon)',
      titulo: 'Mesa 8 pide la cuenta',
      detalle: 'Café y torrija',
      importe: '8,70 €',
      icono: trazo(<path d="M4 4h16v12H5.2L4 17.2z" />),
    },
    {
      color: 'var(--p-equipo)',
      titulo: 'Turnos publicados',
      detalle: 'La semana que viene, lista',
      icono: trazo(
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 11h18M9 16h6" />
        </>,
      ),
    },
    {
      color: 'var(--p-vende)',
      titulo: 'Barra · 2 cañas',
      detalle: 'A la barra, al momento',
      importe: '5,00 €',
      icono: trazo(<path d="M8 22h8M12 15v7M5 3h14l-1 7a6 6 0 0 1-12 0z" />),
    },
    {
      color: 'var(--p-cobra)',
      titulo: 'Caja cerrada',
      detalle: 'El día cuadra',
      icono: trazo(<path d="M3 3h18v18H3zM3 9h18M9 21V9" />),
    },
  ],
];

const LO_QUE_TENDRAS: readonly (readonly Evento[])[] = [
  [
    {
      color: 'var(--p-vende)',
      titulo: 'Tu carta, montada',
      detalle: '4 secciones · 20 platos',
      icono: trazo(
        <>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" />
          <path d="M8 7h8M8 11h6" />
        </>,
      ),
    },
    {
      color: 'var(--p-negocio)',
      titulo: 'La sala, dibujada',
      detalle: 'Salón · 12 mesas',
      icono: trazo(
        <>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </>,
      ),
    },
    {
      color: 'var(--p-cobra)',
      titulo: 'La caja, vinculada',
      detalle: 'Caja 1 · lista para cobrar',
      icono: trazo(
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
        </>,
      ),
    },
    {
      color: 'var(--p-equipo)',
      titulo: 'Tu equipo, dentro',
      detalle: 'Cada uno con su PIN',
      icono: trazo(
        <>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
        </>,
      ),
    },
    {
      color: 'var(--p-fogon)',
      titulo: 'Fogón, a tu lado',
      detalle: 'Pregúntale lo que necesites',
      icono: trazo(
        <path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" />,
      ),
    },
  ],
  [
    {
      color: 'var(--p-coste)',
      titulo: 'Tu género, apuntado',
      detalle: 'Con lo que vale hoy',
      icono: CAJA,
    },
    {
      color: 'var(--p-vende)',
      titulo: 'Tu QR, en las mesas',
      detalle: 'La carta en el móvil del cliente',
      icono: trazo(<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3z" />),
    },
    {
      color: 'var(--p-negocio)',
      titulo: 'Reservas, abiertas',
      detalle: 'Comidas y cenas',
      icono: CALENDARIO,
    },
    {
      color: 'var(--p-cobra)',
      titulo: 'Primera mesa, abierta',
      detalle: 'Mesa 1 · 2 personas',
      icono: HECHO,
    },
    {
      color: 'var(--p-ambar)',
      titulo: 'Tu nota de Google',
      detalle: 'En tu Panel, al día',
      icono: ESTRELLA,
    },
  ],
];

const ESCENAS = {
  entrar: {
    nombre: 'Lo que pasa en tu restaurante mientras tanto',
    chapita: 'En directo',
    columnas: LO_QUE_PASA,
    luz: '#f43f5e',
    lema: (
      <>
        Tu restaurante, <span className="fuego-texto">en marcha.</span>
      </>
    ),
    frase: 'Mientras entras, la sala cobra, la cocina saca y tu equipo ficha.',
  },
  crear: {
    nombre: 'Lo que tendrás en marcha en unos minutos',
    chapita: 'En unos minutos',
    columnas: LO_QUE_TENDRAS,
    luz: '#8b5cf6',
    lema: (
      <>
        Monta tu negocio <span className="fuego-texto">en minutos.</span>
      </>
    ),
    frase: 'Y eliges tu plan al terminar. Sin permanencia.',
  },
} as const;

export type QueEscena = keyof typeof ESCENAS;

export function LaEscena({ que }: { readonly que: QueEscena }) {
  const escena = ESCENAS[que];
  return (
    <section className="escena-viva" aria-label={escena.nombre}>
      <Brasas />
      <span
        className="respira"
        aria-hidden="true"
        style={{ width: '60%', height: '50%', left: '-10%', top: '10%', background: '#ff7a00' }}
      />
      <span
        className="respira"
        aria-hidden="true"
        style={{
          width: '55%',
          height: '45%',
          right: '-12%',
          bottom: '12%',
          background: escena.luz,
          animationDelay: '-4s',
        }}
      />
      <div className="capa" aria-hidden="true" />
      <div className="arriba-escena">
        <a href="../" aria-label="Estook, la portada">
          <Logo alto={24} enOscuro />
        </a>
        <span className="chapita">{escena.chapita}</span>
      </div>
      <div className="eventos" aria-hidden="true">
        {escena.columnas.map((columna, c) => (
          <div key={c} className={c === 0 ? 'columna-eventos a' : 'columna-eventos b'}>
            {/* Dos veces seguidas: la columna sube hasta la mitad y vuelve, sin salto. */}
            {[...columna, ...columna].map((evento, i) => (
              <div key={i} className="evento" style={{ '--c': evento.color } as CSSProperties}>
                <i>{evento.icono}</i>
                <div>
                  <b>{evento.titulo}</b>
                  <small>{evento.detalle}</small>
                </div>
                {evento.importe !== undefined && <span className="importe">{evento.importe}</span>}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="lema">
        <h2>{escena.lema}</h2>
        <p>{escena.frase}</p>
      </div>
    </section>
  );
}

/** Brasas que suben despacio detrás de las tarjetas. Sin movimiento si el aparato lo pide. */
function Brasas() {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = lienzo.current;
    const c = el?.getContext('2d');
    if (!el || !c) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let ancho = 0;
    let alto = 0;
    let cuantas = 70;
    const ajustar = () => {
      const caja = el.getBoundingClientRect();
      const densidad = Math.min(window.devicePixelRatio, 2);
      ancho = el.width = caja.width * densidad;
      alto = el.height = caja.height * densidad;
      // En la franja de los pasos de entrar (0200), pocas: setenta juntas tapaban el logo.
      cuantas = Math.min(70, Math.ceil(caja.height / 4));
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(el);

    const brasas = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: 0.0006 + Math.random() * 0.0016,
      r: 0.6 + Math.random() * 2.2,
      f: Math.random() * 6,
    }));
    let t = 0;
    let fotograma = 0;
    const dibujar = () => {
      t += 0.016;
      c.clearRect(0, 0, ancho, alto);
      c.globalCompositeOperation = 'lighter';
      for (const b of brasas.slice(0, cuantas)) {
        b.y -= b.v;
        if (b.y < -0.05) {
          b.y = 1.05;
          b.x = Math.random();
        }
        const x = (b.x + Math.sin(t * 0.6 + b.f) * 0.015) * ancho;
        const y = b.y * alto;
        const luz =
          (0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + b.f))) * Math.min(1, (1 - b.y) * 3, b.y * 4);
        const radio = b.r * (ancho / 700) * 3;
        const degradado = c.createRadialGradient(x, y, 0, x, y, radio * 4);
        degradado.addColorStop(0, `rgba(255,190,110,${String(luz)})`);
        degradado.addColorStop(0.3, `rgba(255,122,0,${String(luz * 0.5)})`);
        degradado.addColorStop(1, 'rgba(255,61,0,0)');
        c.fillStyle = degradado;
        c.beginPath();
        c.arc(x, y, Math.max(0, radio * 4), 0, Math.PI * 2);
        c.fill();
      }
      fotograma = requestAnimationFrame(dibujar);
    };
    fotograma = requestAnimationFrame(dibujar);
    return () => {
      cancelAnimationFrame(fotograma);
      observador.disconnect();
    };
  }, []);

  return <canvas ref={lienzo} aria-hidden="true" />;
}
