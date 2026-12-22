import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { centimos, enEuros } from '@estook/dominio';
import { aCentimos, clases, inicialesDe } from '@estook/ui';
import {
  IconoAnadir,
  IconoAtras,
  IconoBorrar,
  IconoBuscar,
  IconoEscanear,
  IconoFlechaDerecha,
  IconoQuitar,
} from '@estook/iconos';
import { usarElHuecoDeLosBotones, usarPaginaPorPasos } from '../ganchos/laCabecera.ts';
import { numeroEscrito } from './utilidades.ts';
import { enLetra } from './albaranDeFogon.ts';

/**
 * Las piezas de Compras por pasos (0199), como en su maqueta
 * (`docs/maquetas/compras-registrar-con-las-mejoras.html`): una pregunta por pantalla, filas que se
 * pulsan enteras y el botón de seguir pegado abajo.
 */

/** El naranja que se lee como texto, en claro y en oscuro. */
const NARANJA_DE_TEXTO =
  'text-[color-mix(in_oklab,var(--color-naranja)_62%,var(--color-texto))] [[data-cocina=si]_&]:text-texto' as const;

// ── El color de cada uno ─────────────────────────────────────────────────────

const DEGRADADOS = {
  azul: 'linear-gradient(145deg, #2b8aa2, #0b6478)',
  rojo: 'linear-gradient(145deg, #d2604a, #a3382a)',
  verde: 'linear-gradient(145deg, #3f9a4c, #2d7a3c)',
  morado: 'linear-gradient(145deg, #8f6fdb, #5f3db3)',
  naranja: 'linear-gradient(145deg, #d58016, #a35c04)',
} as const;
export type ColorDeMosaico = keyof typeof DEGRADADOS;

const LOS_DE_LOS_NOMBRES = ['azul', 'verde', 'morado', 'rojo', 'naranja'] as const;

/** El mismo proveedor, siempre del mismo color. */
function colorDelNombre(nombre: string): ColorDeMosaico {
  let suma = 0;
  for (const letra of nombre) suma = (suma * 31 + letra.charCodeAt(0)) % 9973;
  return LOS_DE_LOS_NOMBRES[suma % LOS_DE_LOS_NOMBRES.length] ?? 'azul';
}

export function MosaicoDe({
  nombre,
  color,
  grande = false,
  children,
}: {
  /** El de la cabecera del pedido: 42 px en el móvil y 48 en el ordenador. */
  readonly grande?: boolean;
  /** Con nombre, sus iniciales; si no, el icono que venga dentro. */
  readonly nombre?: string;
  readonly color?: ColorDeMosaico;
  readonly children?: ReactNode;
}) {
  const suyo = color ?? colorDelNombre(nombre ?? '');
  return (
    <span
      aria-hidden
      className={clases(
        'grid shrink-0 place-items-center font-extrabold text-white',
        grande
          ? 'size-[42px] rounded-[14px] text-[0.9375rem] lg:size-[48px] lg:rounded-[16px]'
          : 'size-10 rounded-[13px] text-[0.875rem]',
      )}
      style={{ background: DEGRADADOS[suyo] }}
    >
      {children ?? inicialesDe(nombre ?? '')}
    </span>
  );
}

// ── Los botones ──────────────────────────────────────────────────────────────

type TonoRedondo = 'principal' | 'secundario' | 'texto' | 'peligro';

function comoRedondo(tono: TonoRedondo, chico: boolean, ancho: boolean): string {
  return clases(
    // El icono no se encoge para que quepa el texto (lección 357).
    'inline-flex select-none items-center justify-center gap-e2 whitespace-nowrap rounded-redondo border font-semibold [&>svg]:shrink-0',
    'text-[0.90625rem] transition-[background-color,box-shadow,filter] duration-[--rapido]',
    'disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none',
    chico ? 'min-h-toque px-e4' : 'min-h-[46px] px-[18px] [[data-cocina=si]_&]:min-h-toque',
    ancho && 'w-full',
    tono === 'principal' &&
      'border-transparent bg-naranja text-sobre-naranja shadow-[0_12px_24px_-14px_var(--color-naranja)] [background-image:linear-gradient(180deg,rgb(255_255_255/0.17),transparent)] hover:brightness-95',
    tono === 'secundario' && 'border-borde-fuerte/60 bg-superficie text-texto hover:bg-fondo',
    tono === 'texto' &&
      clases('border-transparent bg-transparent hover:bg-borde/40', NARANJA_DE_TEXTO),
    tono === 'peligro' && 'border-mal/40 bg-superficie text-mal hover:bg-mal-suave',
  );
}

/** Un enlace que se ve como un botón: abre WhatsApp o el correo, y eso solo lo hace un enlace. */
export function EnlaceRedondo({
  tono = 'secundario',
  icono,
  children,
  ...resto
}: {
  readonly tono?: TonoRedondo;
  readonly icono?: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className'>) {
  return (
    <a className={comoRedondo(tono, false, true)} {...resto}>
      {icono}
      {children}
    </a>
  );
}

export function BotonRedondo({
  tono = 'secundario',
  chico = false,
  ancho = false,
  cargando = false,
  icono,
  children,
  disabled,
  ...resto
}: {
  readonly tono?: TonoRedondo;
  readonly chico?: boolean;
  readonly ancho?: boolean;
  readonly cargando?: boolean;
  readonly icono?: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'>) {
  return (
    <button
      type="button"
      disabled={disabled === true || cargando}
      aria-busy={cargando || undefined}
      className={comoRedondo(tono, chico, ancho)}
      {...resto}
    >
      {icono}
      {children}
    </button>
  );
}

/** Los botones de la app junto a su título, los mismos en todas sus pestañas. */
export function BotonesDeLaCabecera({ children }: { readonly children: ReactNode }) {
  const hueco = usarElHuecoDeLosBotones(true);
  if (hueco === null) return null;
  return createPortal(
    // En un móvil estrecho no cabe todo: la letra baja un punto y, por debajo de 350,
    // el botón se queda con su texto, que es lo que se lee (lección 357).
    <div className="grid grid-cols-2 gap-[10px] lg:flex [&>button]:max-lg:px-[6px] [&>button]:max-[389px]:gap-[4px] [&>button]:max-[389px]:text-[0.84375rem] [&>button>svg]:max-[349px]:hidden">
      {children}
    </div>,
    hueco,
  );
}

// ── La página por pasos ──────────────────────────────────────────────────────

export function Pagina({
  donde,
  alVolver,
  paso,
  titulo,
  guia,
  aLaDerecha,
  ancha = false,
  sello,
  pie,
  children,
}: {
  /** Lo que se está haciendo, junto a «Atrás»: «Registrar a mano». */
  readonly donde: string;
  /** Sin él no hay «Atrás»: ya está hecho y no se vuelve. */
  readonly alVolver: (() => void) | null;
  /** [por cuál va, de cuántos]. */
  readonly paso?: readonly [number, number];
  readonly titulo: string;
  readonly guia?: ReactNode;
  /** En la línea del título: «+9 % en un mes». */
  readonly aLaDerecha?: ReactNode;
  readonly ancha?: boolean;
  /** Lo que se ve encima del título cuando ya está hecho: entonces va todo centrado. */
  readonly sello?: ReactNode;
  readonly pie?: ReactNode;
  readonly children: ReactNode;
}) {
  usarPaginaPorPasos();
  // Cada página se empieza a leer por arriba, también «Compra registrada».
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [titulo]);
  return (
    <section
      aria-label={donde}
      className={clases(
        'mx-auto flex w-full flex-col anima-aparece',
        'min-h-[calc(100dvh-var(--alto-barra-movil)*2-7rem)] lg:min-h-[calc(100dvh-var(--alto-barra-escritorio)-8rem)]',
        ancha ? 'max-w-[960px]' : 'max-w-[680px]',
      )}
    >
      {alVolver !== null && (
        <div className="mb-e4 flex items-center gap-e3 text-secundario font-semibold text-texto-suave">
          <button
            type="button"
            onClick={alVolver}
            className="inline-flex min-h-toque shrink-0 items-center gap-e1 rounded-redondo border border-borde-fuerte/60 bg-superficie pl-e2 pr-e3 text-[0.90625rem] text-texto hover:bg-fondo"
          >
            <IconoAtras size={18} />
            Atrás
          </button>
          <span className="min-w-0 truncate">{donde}</span>
          {paso !== undefined && (
            <span
              role="img"
              aria-label={`Paso ${String(paso[0])} de ${String(paso[1])}`}
              className="ml-auto flex shrink-0 gap-[6px]"
            >
              {Array.from({ length: paso[1] }, (_, i) => (
                <i
                  key={i}
                  className={clases(
                    'h-[5px] w-[22px] rounded-redondo',
                    i < paso[0] ? 'bg-naranja' : 'bg-borde-fuerte/60',
                  )}
                />
              ))}
            </span>
          )}
        </div>
      )}
      {sello !== undefined && <div className="mb-e3 mt-e5 flex justify-center">{sello}</div>}
      <div className={clases(aLaDerecha !== undefined && 'flex items-center gap-e3')}>
        <div className="min-w-0 flex-1">
          <h1
            className={clases(
              'text-[1.4375rem] font-bold leading-tight tracking-[-0.015em] lg:text-[1.6875rem]',
              sello !== undefined && 'text-center',
            )}
          >
            {titulo}
          </h1>
          {guia !== undefined && (
            <p
              className={clases(
                'mt-e1 text-cuerpo text-texto-suave',
                sello !== undefined && 'text-center',
              )}
            >
              {guia}
            </p>
          )}
        </div>
        {aLaDerecha !== undefined && <span className="shrink-0">{aLaDerecha}</span>}
      </div>
      {/* Con el teclado, lo que toma el foco no se queda bajo el pie pegado. */}
      <div className="mt-e4 flex flex-col gap-e3 [&_:is(a,button,input,select,textarea)]:scroll-mb-[9rem]">
        {children}
      </div>
      {pie}
    </section>
  );
}

/** Lo que llevas y el botón de seguir, pegados abajo. */
export function PieDeLaPagina({
  titulo,
  debajo,
  children,
}: {
  readonly titulo: string;
  readonly debajo?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="sticky bottom-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom))] z-10 -mx-e2 mt-auto flex items-center gap-e4 px-e2 pb-e3 pt-e5 [background:linear-gradient(transparent,var(--color-fondo)_26%)] max-lg:[[data-teclado]_&]:bottom-0 lg:bottom-0 lg:pb-e4">
      <span className="min-w-0 flex-1">
        <b className="block text-seccion font-semibold">{titulo}</b>
        {debajo !== undefined && (
          <small className="block text-secundario tabular-nums text-texto-tenue">{debajo}</small>
        )}
      </span>
      {children}
    </div>
  );
}

// ── Las filas ────────────────────────────────────────────────────────────────

/** Una opción: se pulsa entera, con una línea que dice qué es. */
export function Opcion({
  mosaico,
  titulo,
  debajo,
  aLaDerecha,
  principal = false,
  ocupada = false,
  disabled = false,
  alPulsar,
}: {
  readonly mosaico: ReactNode;
  readonly titulo: string;
  readonly debajo?: ReactNode;
  /** En vez de la flecha: «Toca hoy», o lo que hace al tocarla. */
  readonly aLaDerecha?: ReactNode;
  readonly principal?: boolean;
  readonly ocupada?: boolean;
  readonly disabled?: boolean;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      disabled={disabled || ocupada}
      aria-busy={ocupada || undefined}
      className={clases(
        'ms-0! flex w-full items-center gap-[14px] rounded-[20px] border px-e4 py-[13px] text-left [box-shadow:var(--sombra-tarjeta)]',
        'transition-colors duration-[--rapido] hover:border-naranja disabled:opacity-60',
        principal
          ? 'border-[color-mix(in_srgb,var(--color-naranja)_40%,var(--color-borde))] [background:linear-gradient(100deg,color-mix(in_srgb,var(--color-naranja)_13%,var(--color-superficie)),var(--color-superficie)_62%)]'
          : 'border-borde bg-superficie',
      )}
    >
      {mosaico}
      <span className="min-w-0 flex-1">
        <b className="block text-[1rem] font-semibold leading-snug">{titulo}</b>
        {debajo !== undefined && (
          <small className="block text-[0.84375rem] leading-snug text-texto-tenue">{debajo}</small>
        )}
      </span>
      {aLaDerecha ?? (
        <span aria-hidden className="shrink-0 text-texto-tenue">
          <IconoFlechaDerecha size={20} />
        </span>
      )}
    </button>
  );
}

/** Una tarjeta con su título y, si hace falta, algo a la derecha. */
export function Bloque({
  titulo,
  junto,
  aLaDerecha,
  resaltado = false,
  children,
}: {
  readonly titulo?: string;
  readonly junto?: ReactNode;
  readonly aLaDerecha?: ReactNode;
  readonly resaltado?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section
      {...(titulo === undefined ? {} : { 'aria-label': titulo })}
      className={clases(
        'rounded-[20px] border bg-superficie px-[14px] py-[14px] [box-shadow:var(--sombra-tarjeta)] lg:rounded-[22px] lg:px-[18px] lg:py-e4',
        resaltado
          ? 'border-[color-mix(in_srgb,var(--color-naranja)_45%,var(--color-borde))]'
          : 'border-borde',
      )}
    >
      {titulo !== undefined && (
        <div className="mb-[6px] flex items-center gap-[9px]">
          <h2 className="text-[0.96875rem] font-semibold">{titulo}</h2>
          {junto !== undefined && (
            <span className="text-secundario font-medium text-texto-tenue">{junto}</span>
          )}
          {aLaDerecha !== undefined && <span className="ml-auto">{aLaDerecha}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** «Ver todo ›», a la derecha del título. */
export function VerTodo({ alPulsar }: { readonly alPulsar: () => void }) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      className={clases(
        'inline-flex min-h-toque items-center gap-e1 rounded-redondo px-e2 text-[0.90625rem] font-semibold',
        NARANJA_DE_TEXTO,
      )}
    >
      Ver todo
      <IconoFlechaDerecha size={16} />
    </button>
  );
}

/** Una fila dentro de un bloque. Con `alPulsar`, se pulsa entera. */
export function Fila({
  mosaico,
  titulo,
  debajo,
  etiquetas,
  alPulsar,
  alTocarElTexto,
  children,
}: {
  readonly mosaico?: ReactNode;
  readonly titulo: ReactNode;
  readonly debajo?: ReactNode;
  readonly etiquetas?: ReactNode;
  readonly alPulsar?: () => void;
  /** Se toca lo escrito, y lo de la derecha hace lo suyo: con guantes, un enlace suelto no se acierta. */
  readonly alTocarElTexto?: { readonly que: string; readonly hacer: () => void };
  readonly children?: ReactNode;
}) {
  const escrito = (
    <>
      <b className="block text-cuerpo font-semibold leading-snug [overflow-wrap:anywhere]">
        {titulo}
      </b>
      {debajo !== undefined && (
        <small className="block text-secundario leading-snug tabular-nums text-texto-tenue">
          {debajo}
        </small>
      )}
      {etiquetas !== undefined && (
        <span className="mt-[6px] flex flex-wrap gap-e1 empty:hidden">{etiquetas}</span>
      )}
    </>
  );
  const dentro = (
    <>
      {mosaico}
      {alTocarElTexto === undefined ? (
        <span className="min-w-0 flex-1">{escrito}</span>
      ) : (
        <button
          type="button"
          title={alTocarElTexto.que}
          onClick={alTocarElTexto.hacer}
          className="group min-h-toque min-w-0 flex-1 text-left"
        >
          {escrito}
        </button>
      )}
      {children}
    </>
  );
  const como = 'flex items-center gap-e3 py-[11px] text-left';
  return alPulsar === undefined ? (
    <div className={como}>{dentro}</div>
  ) : (
    <button
      type="button"
      onClick={alPulsar}
      className={clases(como, '-mx-e2 w-[calc(100%+16px)] rounded-medio px-e2 hover:bg-fondo/60')}
    >
      {dentro}
    </button>
  );
}

/** Las filas de un bloque, con su raya entre una y otra. */
export function Filas({ children }: { readonly children: ReactNode }) {
  return (
    <ul className="flex flex-col divide-y divide-borde [&>li:last-child>*]:pb-0">{children}</ul>
  );
}

/** Los datos de una ficha: qué es, y a la derecha lo que es. Con su raya entre uno y otro. */
export function Datos({ children }: { readonly children: ReactNode }) {
  return <dl className="-my-[10px] flex flex-col divide-y divide-borde">{children}</dl>;
}

export function UnDato({
  que,
  debajo,
  children,
}: {
  readonly que: string;
  /** Una línea más, en pequeño: «Se guarda 6 años». */
  readonly debajo?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-e4 py-[10px] text-[0.90625rem]">
      <dt className="shrink-0 text-texto-suave">{que}</dt>
      <dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">
        {children}
        {debajo !== undefined && (
          <small className="block text-secundario font-medium text-texto-tenue">{debajo}</small>
        )}
      </dd>
    </div>
  );
}

const TONOS = {
  neutro: 'bg-fondo text-texto-suave',
  bien: 'bg-bien-suave text-bien',
  atencion: 'bg-atencion-suave text-atencion',
  mal: 'bg-mal-suave text-mal',
} as const;

export function Pastilla({
  tono = 'neutro',
  children,
}: {
  readonly tono?: keyof typeof TONOS;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={clases(
        'inline-flex items-center rounded-redondo px-[10px] py-[3px] text-[0.78125rem] font-bold leading-snug',
        TONOS[tono],
      )}
    >
      {children}
    </span>
  );
}

// ── Escribir cantidades y precios ────────────────────────────────────────────

/**
 * «− 12 +», y el número también se escribe. Mientras se teclea manda lo tecleado: si no, «2,» se
 * quedaría en «2» y no habría forma de escribir «2,5».
 */
export function Contador({
  de,
  valor,
  alCambiar,
  alQuitar,
  disabled = false,
}: {
  /** Para quien no lo ve: «Cuántos de Leche entera». */
  readonly de: string;
  /** Nulo: sin decir todavía. */
  readonly valor: number | null;
  readonly alCambiar: (valor: number | null) => void;
  /** Con él, el «−» del último es una papelera: quita el producto (el pedido, 0199). */
  readonly alQuitar?: { readonly etiqueta: string; readonly hacer: () => void };
  readonly disabled?: boolean;
}) {
  const quita = alQuitar !== undefined && (valor ?? 0) <= 1 ? alQuitar : null;
  const [tecleando, setTecleando] = useState<string | null>(null);
  const boton =
    'grid size-toque shrink-0 place-items-center rounded-redondo disabled:opacity-40 hover:bg-borde/50';
  const mover = (cuanto: number) => {
    setTecleando(null);
    alCambiar(Number(Math.max(0, (valor ?? 0) + cuanto).toFixed(3)));
  };
  return (
    <span
      role="group"
      aria-label={de}
      className="inline-flex shrink-0 items-center rounded-redondo border border-borde-fuerte/60 bg-fondo"
    >
      <button
        type="button"
        aria-label={quita?.etiqueta ?? 'Uno menos'}
        disabled={disabled || (quita === null && (valor ?? 0) <= 0)}
        onClick={() => {
          if (quita === null) mover(-1);
          else quita.hacer();
        }}
        className={clases(boton, NARANJA_DE_TEXTO)}
      >
        {quita === null ? <IconoQuitar size={18} /> : <IconoBorrar size={18} />}
      </button>
      <input
        aria-label={de}
        inputMode="decimal"
        disabled={disabled}
        value={tecleando ?? (valor === null ? '' : enLetra(valor))}
        onFocus={(e) => {
          e.currentTarget.select();
        }}
        onChange={(e) => {
          setTecleando(e.currentTarget.value);
          alCambiar(numeroEscrito(e.currentTarget.value));
        }}
        onBlur={() => {
          setTecleando(null);
        }}
        className="min-h-toque w-[3.25rem] [[data-cocina=si]_&]:w-[4rem] rounded-medio bg-transparent text-center text-[0.96875rem] font-semibold tabular-nums text-texto"
      />
      <button
        type="button"
        aria-label="Uno más"
        disabled={disabled}
        onClick={() => {
          mover(1);
        }}
        className={clases(boton, NARANJA_DE_TEXTO)}
      >
        <IconoAnadir size={18} />
      </button>
    </span>
  );
}

const LA_CAJA =
  'flex min-h-[50px] w-full items-center gap-[10px] rounded-grande border border-borde-fuerte/60 bg-superficie pl-[14px] pr-[6px] text-texto-tenue focus-within:border-naranja';

/** «Precio  0,95 €», en una caja. */
export function CajaDePrecio({
  etiqueta,
  nombre,
  valor,
  alCambiar,
}: {
  readonly etiqueta: string;
  /** El nombre entero, si lo que se ve es corto. */
  readonly nombre?: string;
  readonly valor: number | null;
  readonly alCambiar: (valor: number | null) => void;
}) {
  const [tecleando, setTecleando] = useState<string | null>(null);
  return (
    <label className={LA_CAJA}>
      <span className="shrink-0 text-cuerpo">{etiqueta}</span>
      <input
        aria-label={nombre ?? etiqueta}
        inputMode="decimal"
        value={tecleando ?? (valor === null ? '' : enEuros(centimos(valor)))}
        onChange={(e) => {
          setTecleando(e.currentTarget.value);
          alCambiar(aCentimos(e.currentTarget.value));
        }}
        onBlur={() => {
          setTecleando(null);
        }}
        className="h-[46px] [[data-cocina=si]_&]:h-toque min-w-0 flex-1 bg-transparent text-right text-[1rem] tabular-nums text-texto"
      />
      <span aria-hidden className="pr-[10px]">
        €
      </span>
    </label>
  );
}

/** Una caja de texto con lo que es dentro: «Nº del albarán … si lo trae». */
export function CajaDeTexto({
  etiqueta,
  detras,
  valor,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly detras?: string;
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
}) {
  return (
    <label className={LA_CAJA}>
      <input
        aria-label={etiqueta}
        placeholder={etiqueta}
        value={valor}
        onChange={(e) => {
          alCambiar(e.currentTarget.value);
        }}
        className="h-[46px] [[data-cocina=si]_&]:h-toque min-w-0 flex-1 bg-transparent text-cuerpo text-texto placeholder:text-texto-tenue"
      />
      {detras !== undefined && valor === '' && (
        <span className="shrink-0 pr-[10px] text-cuerpo">{detras}</span>
      )}
    </label>
  );
}

/** Una caja para escribir una frase o dos. */
export function CajaLarga({
  etiqueta,
  ejemplo,
  valor,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly ejemplo: string;
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
}) {
  return (
    <textarea
      aria-label={etiqueta}
      placeholder={ejemplo}
      rows={3}
      maxLength={400}
      value={valor}
      onChange={(e) => {
        alCambiar(e.currentTarget.value);
      }}
      className="w-full rounded-grande border border-borde-fuerte/60 bg-superficie px-[14px] py-[12px] text-cuerpo text-texto placeholder:text-texto-tenue focus:border-naranja"
    />
  );
}

/** El buscador, con «Escanear» dentro. */
export function CajaDeBuscar({
  etiqueta,
  pista = etiqueta,
  valor,
  alCambiar,
  alEscanear,
}: {
  readonly etiqueta: string;
  /** Lo que se lee dentro, si la etiqueta entera no cabe. */
  readonly pista?: string;
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
  readonly alEscanear?: () => void;
}) {
  return (
    <div className={LA_CAJA}>
      <IconoBuscar size={20} aria-hidden />
      <input
        type="search"
        aria-label={etiqueta}
        placeholder={pista}
        autoComplete="off"
        value={valor}
        onChange={(e) => {
          alCambiar(e.currentTarget.value);
        }}
        className="h-[46px] [[data-cocina=si]_&]:h-toque min-w-0 flex-1 bg-transparent text-cuerpo text-texto placeholder:text-texto-tenue"
      />
      {alEscanear !== undefined && (
        <button
          type="button"
          onClick={alEscanear}
          className="inline-flex min-h-[40px] [[data-cocina=si]_&]:min-h-toque shrink-0 items-center gap-e2 rounded-redondo border border-borde-fuerte/60 px-[13px] text-[0.90625rem] font-semibold text-texto-suave hover:bg-fondo"
        >
          <IconoEscanear size={18} />
          Escanear
        </button>
      )}
    </div>
  );
}

/** El «+» redondo de «Lo de siempre». */
export function BotonMas({
  etiqueta,
  alPulsar,
}: {
  readonly etiqueta: string;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={alPulsar}
      className={clases(
        'grid size-toque shrink-0 place-items-center rounded-redondo bg-naranja-suave hover:brightness-95',
        NARANJA_DE_TEXTO,
      )}
    >
      <IconoAnadir size={20} />
    </button>
  );
}

/** Un icono suelto que se pulsa: quitar, más cosas de una línea. */
export function BotonDeIcono({
  etiqueta,
  alPulsar,
  abierto,
  children,
}: {
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  readonly abierto?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      {...(abierto === undefined ? {} : { 'aria-expanded': abierto })}
      onClick={alPulsar}
      className="grid size-toque shrink-0 place-items-center rounded-redondo text-texto-suave hover:bg-fondo hover:text-texto"
    >
      {children}
    </button>
  );
}

/** «Tique de Mercacentro · hoy ✎»: lo que se ha elegido, y se cambia al tocarlo. */
export function Elegido({
  etiqueta,
  alPulsar,
  children,
}: {
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={alPulsar}
      className={clases(
        'inline-flex min-h-toque max-w-full items-center gap-e2 rounded-redondo bg-naranja-suave px-[14px] text-left text-[0.875rem] font-semibold hover:brightness-95',
        NARANJA_DE_TEXTO,
      )}
    >
      {children}
    </button>
  );
}
