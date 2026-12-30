import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { CIFRAS_DEL_PIN } from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import { IconoBien, IconoCobrar, IconoDinero, IconoDocumento, IconoMovil } from '@estook/iconos';
import { euros, eurosConSimbolo } from '../logica/texto.ts';
import { Avatar } from '../inicio/Avatar.tsx';
import { Puntos, Teclado } from '../puerta/Teclado.tsx';
import { cifraDeLaTecla } from '../puerta/teclas.ts';
import { deEurosACentimos } from './dinero.ts';
import { losBilletesQueLoCubren } from './losBilletes.ts';

/**
 * **Las piezas de la ventana de cobrar** (0260; la maqueta del 30-dic, `un-solo-cobro-y-las-rapidas`): las
 * mismas venga de donde venga el cobro (la mesa, la venta rápida, para llevar, lo que trae un camarero o
 * la pantalla del PIN), para que cobrar sea siempre igual.
 */

/** **Lo que se cobra**, en grande, y con qué, a su derecha. */
export function ElTotalDelCobro({
  importe,
  forma,
  children,
}: {
  readonly importe: number;
  readonly forma: 'efectivo' | 'tarjeta' | 'bizum' | 'cheque' | null;
  /** Lo que va debajo de la cifra: el IVA, lo ya pagado, el descuento. */
  readonly children?: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <p className="letra-[46px] font-extrabold leading-[0.95] tracking-[-0.035em] whitespace-nowrap tabular-nums md:letra-[54px]">
          {eurosConSimbolo(importe)}
        </p>
        {forma !== null && <ConQuePaga forma={forma} />}
      </div>
      {children}
    </div>
  );
}

const CON_QUE = {
  efectivo: { nombre: 'Efectivo', icono: IconoDinero, clase: 'bg-bien-suave text-bien' },
  tarjeta: { nombre: 'Tarjeta', icono: IconoCobrar, clase: 'bg-info-suave text-info' },
  bizum: { nombre: 'Bizum', icono: IconoMovil, clase: 'bg-info-suave text-info' },
  cheque: {
    nombre: 'Cheque',
    icono: IconoDocumento,
    clase: 'bg-[var(--relieve-fuerte)] text-texto-suave',
  },
} as const;

function ConQuePaga({ forma }: { readonly forma: keyof typeof CON_QUE }) {
  const como = CON_QUE[forma];
  const Dibujo = como.icono;
  return (
    <span
      className={`inline-flex min-h-[34px] items-center gap-[7px] rounded-[11px] px-3 letra-[14px] font-extrabold whitespace-nowrap ${como.clase}`}
    >
      <Dibujo size={17} aria-hidden />
      {como.nombre}
    </span>
  );
}

/** «25 €», «20,20 €»: sin decimales si es redondo. */
export const enCorto = (centimos: number) => `${euros(centimos).replace(',00', '')} €`;

/** **Quién trae el dinero** y cuánto, si lo dijo en su móvil: «Ricardo trae 25 €». */
export function QuienLoTrae({
  por,
  entregado,
}: {
  readonly por: string;
  readonly entregado: number | null;
}) {
  return (
    <div className="flex items-center gap-[11px] rounded-[16px] border border-[var(--linea-vidrio)] bg-[var(--relieve)] px-[13px] py-[10px] font-extrabold leading-[1.25]">
      <Avatar nombre={por} lado={32} />
      <span>
        {entregado === null ? `${por} trae el efectivo` : `${por} trae ${enCorto(entregado)}`}
        <small className="block letra-[13px] font-semibold text-texto-tenue">
          {entregado === null ? 'No ha dicho con cuánto pagan' : 'Lo ha apuntado en su móvil'}
        </small>
      </span>
    </div>
  );
}

// ── Con cuánto paga ───────────────────────────────────────────────────────────────

/** Lo que da el cliente: justo, un billete, otra cantidad escrita, o sin decir todavía. */
export interface LoQueDaElCliente {
  readonly da: number | 'justo' | 'otro' | null;
  readonly otro: string;
  readonly propina: number;
}

export const SIN_DECIR: LoQueDaElCliente = { da: null, otro: '', propina: 0 };

/** Lo que apuntó el camarero, puesto: el billete si es de los de un toque; si no, escrito. */
export function loQueApuntoElCamarero(
  aCobrar: number,
  apuntado: { readonly entregado?: number; readonly propina?: number },
): LoQueDaElCliente {
  const { entregado } = apuntado;
  if (entregado === undefined || entregado < aCobrar) return SIN_DECIR;
  const propina = Math.min(apuntado.propina ?? 0, entregado - aCobrar);
  if (entregado === aCobrar) return { da: 'justo', otro: '', propina: 0 };
  return losBilletesQueLoCubren(aCobrar).includes(entregado)
    ? { da: entregado, otro: '', propina }
    : { da: 'otro', otro: euros(entregado), propina };
}

/** En céntimos: lo que da, el cambio y la propina de verdad. `entregado` nulo: no se ha dicho. */
export function lasCuentasDelEfectivo(
  lo: LoQueDaElCliente,
  aCobrar: number,
): {
  readonly entregado: number | null;
  /** Lo que sobra, con la propina dentro; negativo si no llega. */
  readonly sobra: number;
  readonly propina: number;
  /** Lo que se devuelve de verdad. */
  readonly cambio: number;
} {
  const entregado =
    lo.da === null
      ? null
      : lo.da === 'justo'
        ? aCobrar
        : lo.da === 'otro'
          ? (deEurosACentimos(lo.otro) ?? 0)
          : lo.da;
  const sobra = entregado === null ? 0 : entregado - aCobrar;
  const propina = sobra > 0 ? Math.min(lo.propina, sobra) : 0;
  return { entregado, sobra, propina, cambio: Math.max(0, sobra - propina) };
}

/**
 * **«¿Con cuánto paga?»** (0260): el justo, los tres billetes que lo cubren y «Otro», de un toque, y el
 * cambio en grande. Con cambio, «Han dejado propina» (0140).
 */
export function ConCuantoPaga({
  aCobrar,
  lo,
  alCajon,
  alCambiar,
}: {
  readonly aCobrar: number;
  readonly lo: LoQueDaElCliente;
  /** Si las propinas se quedan en el cajón (el ajuste de la caja). */
  readonly alCajon: boolean;
  readonly alCambiar: (lo: LoQueDaElCliente) => void;
}) {
  const { entregado, sobra } = lasCuentasDelEfectivo(lo, aCobrar);
  return (
    <>
      <div>
        <p className="mb-2 letra-[15px] font-extrabold">¿Con cuánto paga?</p>
        <div
          className="grid grid-cols-6 gap-2 md:grid-cols-5 [&>button]:col-span-2 md:[&>button]:col-span-1 [&>button:nth-child(n+4)]:col-span-3 md:[&>button:nth-child(n+4)]:col-span-1"
          role="group"
          aria-label="Con cuánto paga"
        >
          {(['justo', ...losBilletesQueLoCubren(aCobrar), 'otro'] as const).map((b) => (
            <button
              key={String(b)}
              type="button"
              aria-pressed={lo.da === b}
              onClick={() => {
                alCambiar({ da: b, otro: lo.otro, propina: 0 });
              }}
              className={`min-h-[60px] rounded-[15px] letra-[17px] font-extrabold whitespace-nowrap tabular-nums ${
                lo.da === b ? 'elegido-naranja' : 'relieve-fuerte'
              }`}
            >
              {b === 'justo' ? 'Justo' : b === 'otro' ? 'Otro' : enCorto(b)}
            </button>
          ))}
        </div>
      </div>
      {lo.da === 'otro' && (
        <CasillaDeEuros
          etiqueta="Paga con"
          valor={lo.otro}
          alCambiar={(otro) => {
            alCambiar({ da: 'otro', otro, propina: 0 });
          }}
        />
      )}
      {entregado === null || (lo.da === 'otro' && lo.otro.trim() === '') ? (
        <SinCambio>
          {lo.da === null ? 'El cambio sale al tocar un billete' : 'Escribe con cuánto paga'}
        </SinCambio>
      ) : sobra > 0 ? (
        <ElCambio
          cambio={sobra}
          propina={lo.propina}
          alCajon={alCajon}
          alCambiar={(propina) => {
            alCambiar({ ...lo, propina });
          }}
        />
      ) : sobra === 0 ? (
        <SinCambio>Justo, sin cambio</SinCambio>
      ) : (
        <p className="flex min-h-[78px] items-center rounded-[18px] bg-atencion-suave px-[18px] letra-[17px] font-extrabold text-atencion">
          Faltan {eurosConSimbolo(-sobra)}
        </p>
      )}
    </>
  );
}

function SinCambio({ children }: { readonly children: ReactNode }) {
  return (
    <p className="flex min-h-[78px] items-center rounded-[18px] bg-[var(--relieve)] px-[18px] letra-[16px] font-bold text-texto-tenue">
      {children}
    </p>
  );
}

/** El cambio, en grande y en verde: lo que se da en la mano. */
export function ElCambioEnGrande({ cambio }: { readonly cambio: number }) {
  return (
    <div className="flex min-h-[78px] w-full items-center justify-between gap-3 rounded-[18px] bg-bien-suave px-[18px] py-[10px] font-extrabold text-bien">
      <span className="letra-[18px]">Cambio</span>
      <span className="letra-[38px] leading-none tracking-[-0.03em] whitespace-nowrap tabular-nums">
        {eurosConSimbolo(cambio)}
      </span>
    </div>
  );
}

// ── Cobrado ───────────────────────────────────────────────────────────────────────

/** **El final**, igual para todos: el ✓, qué se ha cobrado y lo que hay que dar. */
export function ElVisto({
  titulo,
  children,
}: {
  readonly titulo: string;
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 pb-1 pt-3 text-center">
      <span
        aria-hidden
        className="grid size-[72px] place-items-center rounded-redondo text-white shadow-[0_0_0_9px_var(--color-bien-suave)]"
        style={{ backgroundImage: 'radial-gradient(circle at 35% 30%, #6fe0a6, #17864c)' }}
      >
        <IconoBien size={34} strokeWidth={3} />
      </span>
      <h3 className="mt-[6px] letra-[22px] font-extrabold leading-[1.15] [overflow-wrap:anywhere]">
        {titulo}
      </h3>
      {children}
    </div>
  );
}

// ── Quién cobra ───────────────────────────────────────────────────────────────────

/**
 * **El PIN de quien cobra** (0260; Richi, 30-dic: «inicia sesión un gerente, pero no todos los cobros los
 * hace él… pedir el código para saber quién es, siempre»). Va al final, con el cambio ya hecho, y es lo
 * que abre el cajón: teclearlo cobra, sin otro botón. Un PIN que no vale se dice aquí y se teclea otra vez.
 */
export function ElPinDeQuienCobra({
  que,
  cambio,
  ocupado,
  alTeclear,
  alVolver,
}: {
  /** «20,20 € en efectivo». */
  readonly que: string;
  readonly cambio: number;
  readonly ocupado: boolean;
  /** Cobra con ese PIN. Contesta el fallo si es del PIN; nulo si ya no hay nada que teclear. */
  readonly alTeclear: (pin: string) => Promise<ErrorDeLaApi | null>;
  readonly alVolver: () => void;
}) {
  const [pin, setPin] = useState('');
  const [mirando, setMirando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const parado = ocupado || mirando;

  useEffect(() => {
    if (pin.length !== CIFRAS_DEL_PIN || mirando) return;
    setMirando(true);
    void alTeclear(pin).then((fallo) => {
      setMirando(false);
      setPin('');
      setError(fallo);
    });
  }, [pin, mirando, alTeclear]);

  const teclear = useCallback(
    (cifra: string) => {
      if (parado) return;
      setError(null);
      setPin((p) => (p.length >= CIFRAS_DEL_PIN ? p : `${p}${cifra}`));
    },
    [parado],
  );
  const borrar = useCallback(() => {
    setPin((p) => p.slice(0, -1));
  }, []);
  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      const tecla = cifraDeLaTecla(evento);
      if (tecla === 'borrar') borrar();
      else if (tecla !== null) teclear(tecla);
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [teclear, borrar]);

  return (
    <section aria-label="Quién cobra" className="flex flex-col items-center gap-4">
      <div className="flex flex-col items-center gap-1 text-center">
        <h3 className="letra-[22px] font-extrabold leading-[1.15]">Tu PIN para cobrar</h3>
        <p className="font-semibold text-texto-suave">
          {que}
          {cambio > 0 && (
            <>
              {' '}
              · cambio{' '}
              <b className="whitespace-nowrap tabular-nums text-bien">{eurosConSimbolo(cambio)}</b>
            </>
          )}
        </p>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <Puntos tecleadas={pin.length} de={CIFRAS_DEL_PIN} />
      <p role="status" className="sr-only">
        {parado ? 'Cobrando…' : ''}
      </p>
      <div className="w-full max-w-[20rem]">
        <Teclado alTeclear={teclear} alBorrar={borrar} ocupado={parado} />
      </div>
      <button
        type="button"
        disabled={parado}
        onClick={alVolver}
        className="min-h-[48px] w-full rounded-[15px] relieve-fuerte letra-[14px] font-bold disabled:opacity-50"
      >
        {parado ? 'Cobrando…' : 'Volver al cambio'}
      </button>
    </section>
  );
}

/** Los fallos que son del PIN: se dicen en el teclado y se teclea otra vez, sin perder lo de antes. */
export function esDelPin(error: ErrorDeLaApi): boolean {
  return (
    error.codigo === 'pin_desconocido' ||
    error.codigo === 'demasiados_intentos' ||
    error.codigo === 'sin_permiso'
  );
}

// ── Los botones ───────────────────────────────────────────────────────────────────

/**
 * El botón de cobrar: **siempre a la vista**, pegado al pie de la ventana aunque lo de arriba (los
 * billetes, la propina) se desplace. Apagado, se oscurece en vez de transparentarse, para que no se
 * vea lo que pasa por debajo.
 */
export function BotonDeCobrar({
  texto,
  ocupado,
  apagado,
  alTocar,
}: {
  readonly texto: string;
  readonly ocupado: boolean;
  readonly apagado: boolean;
  readonly alTocar: () => void;
}) {
  return (
    <button
      type="button"
      disabled={ocupado || apagado}
      onClick={alTocar}
      className="sticky bottom-0 z-[1] min-h-[66px] w-full rounded-[18px] boton-naranja-grande px-3 letra-[19px] font-extrabold shadow-[0_-10px_24px_-6px_rgba(0,0,0,0.25)] disabled:brightness-[0.62] disabled:saturate-50"
    >
      {ocupado ? 'Cobrando…' : texto}
    </button>
  );
}

/** Lo secundario, debajo del botón grande y en una fila: «Paga con tarjeta», «Más opciones». */
export function DebajoDelBoton({ children }: { readonly children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 [&>button:only-child]:col-span-2">{children}</div>;
}

export function BotonSecundario({
  icono: Dibujo,
  children,
  ocupado = false,
  alTocar,
}: {
  readonly icono?: typeof IconoCobrar;
  readonly children: ReactNode;
  readonly ocupado?: boolean;
  readonly alTocar: () => void;
}) {
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={alTocar}
      className="flex min-h-[50px] items-center justify-center gap-2 rounded-[15px] relieve-fuerte px-[10px] text-center letra-[14px] font-bold leading-tight text-balance disabled:opacity-50"
    >
      {Dibujo !== undefined && <Dibujo size={18} aria-hidden className="shrink-0" />}
      {children}
    </button>
  );
}

/** Con el datáfono de siempre: qué hacer, en su cuadro. */
export function EnElDatafono({ children }: { readonly children: ReactNode }) {
  return (
    <p className="rounded-[18px] bg-info-suave p-[18px] text-center letra-[17px] font-extrabold text-info">
      {children}
    </p>
  );
}

export function CasillaDeEuros({
  etiqueta,
  valor,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly valor: string;
  readonly alCambiar: (v: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-e3 rounded-[16px] relieve-fuerte px-e4 py-e2 focus-within:ring-2 focus-within:ring-naranja">
      <span className="text-texto-suave">{etiqueta}</span>
      <input
        inputMode="decimal"
        value={valor}
        placeholder="0,00"
        onFocus={(e) => {
          e.currentTarget.select();
        }}
        onChange={(e) => {
          alCambiar(e.currentTarget.value);
        }}
        className="w-[9ch] bg-transparent text-right text-cifra-larga font-bold tabular-nums outline-none"
      />
    </label>
  );
}

/**
 * **El cambio, y «Han dejado propina»** (0140; maqueta del 27-nov): el cambio, grande, y debajo un botón
 * que no estorba. Al tocarlo se elige **todo el cambio** o **una cantidad** (1, 2 o 5 €, o escrita). La
 * propina va **fuera del ticket**: de fábrica al bote, y la caja no la cuenta; con «Las propinas se quedan
 * en el cajón», al cajón y la caja sí la cuenta.
 */
export function ElCambio({
  cambio,
  propina,
  alCajon,
  alCambiar,
}: {
  readonly cambio: number;
  /** Lo que se queda de propina, en céntimos; cero sin ella. */
  readonly propina: number;
  /** Si las propinas se quedan en el cajón (el ajuste de la caja). */
  readonly alCajon: boolean;
  readonly alCambiar: (propina: number) => void;
}) {
  // Abierto si ya hay propina: al girar la tablet la pantalla se vuelve a pintar y no se pierde.
  const [abierto, setAbierto] = useState(propina > 0);
  const [escrita, setEscrita] = useState('');
  const [escribiendo, setEscribiendo] = useState(false);
  const deVerdad = Math.min(propina, cambio);
  const aDar = cambio - deVerdad;
  const rapidas = [100, 200, 500].filter((r) => r < cambio);
  const todo = deVerdad === cambio && deVerdad > 0;
  const donde = alCajon ? 'en el cajón' : 'al bote';

  function sinPropina() {
    setAbierto(false);
    setEscribiendo(false);
    setEscrita('');
    alCambiar(0);
  }

  return (
    <div className="flex flex-col gap-e3">
      <ElCambioEnGrande cambio={aDar} />

      {!abierto ? (
        <button
          type="button"
          onClick={() => {
            setAbierto(true);
          }}
          className="flex min-h-toque items-center gap-e2 self-start rounded-[14px] border border-dashed border-[var(--linea-vidrio-fuerte)] px-e4 font-bold"
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="text-atencion"
          >
            <path d="M19.5 12.6 12 20l-7.5-7.4A4.8 4.8 0 0 1 12 6.3a4.8 4.8 0 0 1 7.5 6.3Z" />
          </svg>
          Han dejado propina
        </button>
      ) : (
        <section
          aria-label="La propina"
          className="flex flex-col gap-e3 rounded-[16px] relieve p-e4"
        >
          <div className="flex items-center justify-between gap-e3">
            <h3 className="text-seccion font-bold">¿Cuánto han dejado?</h3>
            <button
              type="button"
              onClick={sinPropina}
              className="min-h-toque px-e2 font-semibold text-texto-suave underline"
            >
              Sin propina
            </button>
          </div>
          <div className="flex flex-col gap-e2">
            <button
              type="button"
              aria-pressed={todo}
              onClick={() => {
                setEscribiendo(false);
                alCambiar(cambio);
              }}
              className={`flex min-h-toque-cocina items-center justify-between gap-e3 rounded-[16px] border-2 px-e4 py-e2 text-left ${
                todo ? 'border-atencion bg-atencion-suave' : 'border-transparent relieve'
              }`}
            >
              <span className="text-secundario font-semibold text-texto-suave">Todo el cambio</span>
              <span
                className={`text-cifra-larga font-bold tabular-nums ${todo ? 'text-atencion' : ''}`}
              >
                {eurosConSimbolo(cambio)}
              </span>
            </button>
            <div
              className={`flex min-h-toque-cocina flex-wrap items-center justify-between gap-e3 rounded-[16px] border-2 px-e4 py-e2 ${
                deVerdad > 0 && !todo
                  ? 'border-atencion bg-atencion-suave'
                  : 'border-transparent relieve'
              }`}
            >
              <span className="text-secundario font-semibold text-texto-suave">Otra cantidad</span>
              <div className="flex flex-wrap gap-e2" role="group" aria-label="Otra cantidad">
                {rapidas.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={!escribiendo && deVerdad === r}
                    onClick={() => {
                      setEscribiendo(false);
                      alCambiar(r);
                    }}
                    className={`min-h-toque min-w-[3.5rem] rounded-[12px] px-e3 font-bold tabular-nums ${
                      !escribiendo && deVerdad === r ? 'bg-atencion text-fondo' : 'relieve-fuerte'
                    }`}
                  >
                    {euros(r).replace(',00', '')} €
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={escribiendo}
                  onClick={() => {
                    setEscribiendo(true);
                    alCambiar(Math.max(0, Math.min(cambio, deEurosACentimos(escrita) ?? 0)));
                  }}
                  className={`min-h-toque rounded-[12px] px-e3 font-bold ${
                    escribiendo ? 'bg-atencion text-fondo' : 'relieve-fuerte'
                  }`}
                >
                  Escribir
                </button>
              </div>
            </div>
          </div>
          {escribiendo && (
            <CasillaDeEuros
              etiqueta="Han dejado"
              valor={escrita}
              alCambiar={(v) => {
                setEscrita(v);
                alCambiar(Math.max(0, Math.min(cambio, deEurosACentimos(v) ?? 0)));
              }}
            />
          )}
          {deVerdad > 0 && (
            <div className="flex flex-col gap-e1 rounded-[16px] relieve p-e3 tabular-nums">
              <span className="flex justify-between gap-e3">
                <span className="text-texto-suave">Cambio a dar</span>
                <b>{eurosConSimbolo(aDar)}</b>
              </span>
              <span className="flex justify-between gap-e3">
                <span className="text-texto-suave">Propina, {donde}</span>
                <b className="text-atencion">{eurosConSimbolo(deVerdad)}</b>
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
