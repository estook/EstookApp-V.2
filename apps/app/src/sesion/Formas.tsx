import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Logo } from '@estook/ui';
import { LaEscena, type QueEscena } from './LaEscena.tsx';
import './puerta.css';

/**
 * Las piezas que comparten entrar y crear cuenta (0042), con el aspecto de la web desde la
 * 0175: la maqueta aprobada (`docs/maquetas/la-web/entrar.html` y `crear-cuenta.html`).
 *
 * Viven juntas porque son **la misma puerta** vista desde dos lados, y si cada pantalla
 * pintara su botón de Google o su separador, a los dos meses serían dos botones distintos.
 * Lo que hacen es lo de siempre: solo cambia cómo se ven.
 */

/** Lo que devuelve `como_se_entra`. */
export interface ComoSeEntra {
  readonly google: { readonly clienteId: string } | null;
  readonly conCorreo: boolean;
  /** Si la plantilla entra con su PIN (0200). Una API de antes no lo dice: entonces, no. */
  readonly conPin?: boolean;
  readonly oferta: { readonly activa: boolean; readonly dias: number };
}

/**
 * El marco de la puerta: la escena viva a un lado y el formulario al otro (en el móvil, la
 * escena arriba y el formulario debajo). Arriba del formulario, «Volver» a la web y el otro
 * lado de la puerta («¿No tienes cuenta?» o «¿Ya tienes cuenta?»).
 *
 * Es oscuro siempre, con cualquier tema, como la web y el arranque: lleva `.zona-oscura`, así
 * que lo de `@estook/ui` que haya dentro (avisos, errores) sale en oscuro sin saberlo.
 */
export function MarcoDeLaPuerta({
  titulo,
  frase,
  escena = 'entrar',
  paso,
  otroLado,
  aspecto = 'entera',
  alVolver,
  sinVolver = false,
  encima,
  centrado = encima !== undefined,
  children,
}: {
  readonly titulo: string;
  readonly frase?: ReactNode;
  /** Qué cuenta la escena: lo que pasa mientras entras, o lo que tendrás al crear la cuenta. */
  readonly escena?: QueEscena;
  /** En crear cuenta, en qué paso va: el código de vendedor, la cuenta, el correo y el plan (0247). */
  readonly paso?: 1 | 2 | 3 | 4;
  readonly otroLado?: ReactNode;
  /**
   * Cuánto ocupa la escena en el móvil (0200): `entera` en crear cuenta, `media` en entrar, y
   * `corta` —una franja con el logo— en los pasos de después, para que el teclado quepa.
   */
  readonly aspecto?: 'entera' | 'media' | 'corta';
  /** Al paso de antes. Sin él, «Volver» lleva a la web. */
  readonly alVolver?: () => void;
  /** Ya está dentro y solo le queda este paso: no hay adónde volver (0284). */
  readonly sinVolver?: boolean;
  /** Lo que va encima del título, y lo centra: un dibujo o la cara de quien vuelve. */
  readonly encima?: ReactNode;
  readonly centrado?: boolean;
  readonly children: ReactNode;
}) {
  const idDelTitulo = useId();
  const raiz = useRef<HTMLElement>(null);
  const elTitulo = useRef<HTMLHeadingElement>(null);

  // Al pasar de un paso a otro se empieza por arriba, y el lector de pantalla lo dice. Si la
  // pantalla nueva ya ha puesto el cursor en su casilla, se queda en ella.
  const tituloDeAntes = useRef(titulo);
  useEffect(() => {
    if (tituloDeAntes.current === titulo) return;
    tituloDeAntes.current = titulo;
    window.scrollTo(0, 0);
    if (document.activeElement instanceof HTMLInputElement) return;
    elTitulo.current?.focus({ preventScroll: true });
  }, [titulo]);

  // La luz del fondo sigue al puntero, como en la web.
  function alMover(evento: PointerEvent<HTMLElement>) {
    if (evento.pointerType !== 'mouse') return;
    raiz.current?.style.setProperty('--mx', `${String(evento.clientX)}px`);
    raiz.current?.style.setProperty('--my', `${String(evento.clientY)}px`);
  }

  return (
    <main ref={raiz} className={`puerta zona-oscura ${aspecto}`} onPointerMove={alMover}>
      <div className="fondo-vivo" aria-hidden="true">
        <div className="luces" />
        <div className="rejilla" />
        <div className="grano" />
        <div className="vineta" />
      </div>

      <LaEscena que={escena} />

      <section className="lado-formulario" aria-labelledby={idDelTitulo}>
        <div className="arriba-formulario">
          {sinVolver ? null : alVolver === undefined ? (
            <a className="volver" href="../">
              <span aria-hidden="true">←</span> Volver
            </a>
          ) : (
            <button type="button" className="volver" onClick={alVolver}>
              <span aria-hidden="true">←</span> Atrás
            </button>
          )}
          {otroLado !== undefined && <span className="otro-lado">{otroLado}</span>}
        </div>
        {/* Cada pantalla, la suya: al cambiar de paso, sus líneas vuelven a entrar. */}
        <div className="caja-formulario" key={titulo}>
          {paso !== undefined && (
            <div className="pasos-alta" role="img" aria-label={`Paso ${String(paso)} de 4`}>
              {[1, 2, 3, 4].map((n) => (
                <i key={n} className={n <= paso ? 'hecho' : undefined} />
              ))}
            </div>
          )}
          {encima}
          <h1
            id={idDelTitulo}
            ref={elTitulo}
            tabIndex={-1}
            className={centrado ? 'centro' : undefined}
          >
            {titulo}
          </h1>
          {frase !== undefined && <p className={centrado ? 'bajada centro' : 'bajada'}>{frase}</p>}
          {children}
        </div>
      </section>
    </main>
  );
}

/**
 * El marco de «Elige tu plan», que ya es después de entrar: el de siempre, claro y centrado
 * (el de la puerta hasta la 0175). Rehacerlo con el aspecto de la web es otro paso.
 */
export function MarcoDelPlan({
  titulo,
  frase,
  children,
}: {
  readonly titulo: string;
  readonly frase?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-fondo px-e4 py-e6 pt-[calc(env(safe-area-inset-top)+var(--spacing-e6))]">
      <div className="w-full max-w-[26rem]">
        <div className="mb-e5 flex justify-center">
          <a href="../" aria-label="Estook, la portada">
            <Logo alto={40} />
          </a>
        </div>
        <h1 className="mb-e2 text-center text-pantalla font-semibold">{titulo}</h1>
        {frase !== undefined && (
          <p className="mb-e5 text-center text-secundario text-texto-suave">{frase}</p>
        )}
        {children}
      </div>
    </main>
  );
}

/** El cursor, en esa casilla al aparecer (o al pedirlo). */
function usarElCursor(enfocar: boolean) {
  const casilla = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (enfocar) casilla.current?.focus({ preventScroll: true });
  }, [enfocar]);
  return casilla;
}

/**
 * Un campo de la puerta: su etiqueta encima, la ayuda o el fallo debajo, y en la contraseña
 * el ojo para verla. La etiqueta es la de siempre: las pruebas y los lectores de pantalla
 * encuentran el campo por ella.
 */
export function CampoDeLaPuerta({
  etiqueta,
  name,
  value,
  onChange,
  tipo = 'texto',
  autoComplete,
  autoCapitalize,
  placeholder,
  ayuda,
  error,
  obligatorio = false,
  enfocar = false,
  descritoPor,
}: {
  readonly etiqueta: string;
  readonly name: string;
  readonly value: string;
  readonly onChange: (evento: ChangeEvent<HTMLInputElement>) => void;
  readonly tipo?: 'texto' | 'correo' | 'contrasena';
  readonly autoComplete?: string;
  readonly autoCapitalize?: string;
  readonly placeholder?: string;
  readonly ayuda?: ReactNode;
  readonly error?: string;
  readonly obligatorio?: boolean;
  /** Lo que la explica, si va fuera de ella. */
  readonly descritoPor?: string;
  /** Con el cursor dentro: se acaba de pulsar lo que lleva a esta casilla. */
  readonly enfocar?: boolean;
}) {
  const id = useId();
  const casilla = usarElCursor(enfocar);
  const [viendo, setViendo] = useState(false);
  const idDeLaNota = `${id}-nota`;
  const nota = error ?? ayuda;
  const esClave = tipo === 'contrasena';

  return (
    <div className={esClave ? 'campo con-ojo' : 'campo'}>
      <label htmlFor={id}>{etiqueta}</label>
      <input
        ref={casilla}
        id={id}
        name={name}
        type={esClave ? (viendo ? 'text' : 'password') : tipo === 'correo' ? 'email' : 'text'}
        inputMode={tipo === 'correo' ? 'email' : undefined}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize ?? (tipo === 'texto' ? undefined : 'none')}
        spellCheck={tipo === 'texto' ? undefined : false}
        placeholder={placeholder}
        required={obligatorio}
        aria-invalid={error !== undefined ? true : undefined}
        aria-describedby={nota !== undefined ? idDeLaNota : descritoPor}
      />
      {esClave && (
        <button
          type="button"
          className="ojo"
          aria-label={viendo ? 'Ocultar la contraseña' : 'Ver la contraseña'}
          aria-pressed={viendo}
          onClick={() => {
            setViendo((antes) => !antes);
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            {viendo && <path d="M4 4l16 16" />}
          </svg>
        </button>
      )}
      {nota !== undefined && (
        <small id={idDeLaNota} className={error !== undefined ? 'fallo' : 'ayuda'}>
          {nota}
        </small>
      )}
    </div>
  );
}

/**
 * Las seis cifras del código, como en la maqueta: seis cajas. Por debajo es **una sola
 * casilla** («El código»), así que pegar el código entero, o el que el móvil ofrece solo al
 * llegar el correo, funciona igual que escribirlo.
 */
export function LasSeisCifras({
  valor,
  alCambiar,
  soloLasCifras = false,
  enfocar = false,
}: {
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
  /** Sin la etiqueta ni la ayuda a la vista: la pantalla ya lo ha dicho (0200). */
  readonly soloLasCifras?: boolean;
  readonly enfocar?: boolean;
}) {
  const id = useId();
  const casilla = usarElCursor(enfocar);
  const [dentro, setDentro] = useState(false);
  return (
    <div className="campo">
      {!soloLasCifras && <label htmlFor={id}>El código</label>}
      <div className="cifras">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            aria-hidden="true"
            className={dentro && n === Math.min(valor.length, 5) ? 'aqui' : undefined}
          >
            {valor[n] ?? ''}
          </span>
        ))}
        <input
          ref={casilla}
          id={id}
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          value={valor}
          required
          {...(soloLasCifras
            ? { 'aria-label': 'El código' }
            : { 'aria-describedby': `${id}-ayuda` })}
          onChange={(evento) => {
            alCambiar(evento.target.value);
          }}
          onFocus={() => {
            setDentro(true);
          }}
          onBlur={() => {
            setDentro(false);
          }}
        />
      </div>
      {!soloLasCifras && (
        <small id={`${id}-ayuda`} className="ayuda">
          Si no llega en un minuto, mira en la carpeta de correo no deseado.
        </small>
      )}
    </div>
  );
}

/** El botón naranja de la puerta, con su flecha. Mientras trabaja, dice qué está haciendo. */
export function BotonDeLaPuerta({
  children,
  type = 'button',
  cargando = false,
  textoCargando,
  disabled = false,
  onClick,
}: {
  readonly children: ReactNode;
  readonly type?: 'button' | 'submit';
  readonly cargando?: boolean;
  readonly textoCargando?: string;
  readonly disabled?: boolean;
  readonly onClick?: () => void;
}) {
  return (
    <button
      type={type}
      className="boton-principal"
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      onClick={onClick}
    >
      {cargando ? (
        `${textoCargando ?? 'Un momento'}…`
      ) : (
        <>
          {children}{' '}
          <span className="flecha" aria-hidden="true">
            →
          </span>
        </>
      )}
    </button>
  );
}

/** Un botón con aspecto de enlace: «¿La has olvidado?», «Crear cuenta», «Pedir otro código». */
export function EnlaceDeLaPuerta({
  children,
  onClick,
  disabled = false,
}: {
  readonly children: ReactNode;
  readonly onClick: () => void;
  readonly disabled?: boolean;
}) {
  return (
    <button type="button" className="enlace-suave" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

/**
 * «Continuar con Google», con su G de colores.
 *
 * Blanco, con la G a la izquierda y «Continuar con Google», como pide Google en su guía de
 * marca, que es además lo que la gente reconoce sin leer (la maqueta decía «Entrar con
 * Google»: se queda la frase de la guía, la que Google revisa al aprobar la app). La G es un
 * SVG nuestro en el código, no un script de Google.
 */
export function BotonDeGoogle({
  alPulsar,
  cargando = false,
  disabled = false,
}: {
  readonly alPulsar: () => void;
  readonly cargando?: boolean;
  readonly disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      disabled={disabled || cargando}
      className="boton-google"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
        />
        <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
        <path
          fill="#EA4335"
          d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c1-2.9 3.6-4.9 6.7-4.9Z"
        />
      </svg>
      {cargando ? 'Abriendo Google…' : 'Continuar con Google'}
    </button>
  );
}

/**
 * «o con tu correo», entre dos formas de hacer lo mismo. Es solo para la vista: sin nombre
 * para el lector de pantalla, que ya oye los dos caminos, y para que «Tu correo» siga siendo
 * una sola casilla al buscarla por su etiqueta.
 */
export function Separador({ texto = 'o con tu correo' }: { readonly texto?: string }) {
  return (
    <div className="separador" aria-hidden="true">
      {texto}
    </div>
  );
}

/** Las condiciones, la privacidad y el contrato de datos, en la web pública. */
export const DIRECCION_DE_LAS_CONDICIONES = '../condiciones/';
export const DIRECCION_DE_LA_PRIVACIDAD = '../privacidad/';
export const DIRECCION_DEL_CONTRATO_DE_DATOS = '../contrato-de-datos/';
