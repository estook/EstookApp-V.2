import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { NOMBRE_DE_DONDE_SALE, type DeDondeSale } from '@estook/dominio';
import { clases, Hoja } from '@estook/ui';
import {
  IconoAgotado,
  IconoAlmacen,
  IconoAnimales,
  IconoAtencion,
  IconoBorrarCifra,
  IconoCajon,
  IconoCamara,
  IconoCerrar,
  IconoChat,
  IconoCongelado,
  IconoCubiertos,
  IconoDisgusto,
  IconoDocumento,
  IconoEscanear,
  IconoEtiqueta,
  IconoFlechaAbajo,
  IconoFlechaDerecha,
  IconoFogon,
  IconoFormacion,
  IconoGotas,
  IconoHecho,
  IconoHuevo,
  IconoInfo,
  IconoInspeccion,
  IconoLimpieza,
  IconoPescado,
  IconoPlagas,
  IconoReloj,
  IconoReparar,
  IconoReparto,
  IconoSinConexion,
  IconoSubir,
  IconoTableta,
  IconoTermometro,
  ICONO_DEL_ALERGENO,
  type Icono,
} from '@estook/iconos';
import { CaraDe } from './puerta.tsx';
import { losGrados } from './losGrados.ts';
import type { QuienLoHizo } from './contrato.ts';

/**
 * Las piezas del APPCC (0236), como en su maqueta (`docs/maquetas/appcc.html`): cada tipo de control con su
 * color, el camino del día y las pantallas de un tirón, con el botón grande abajo.
 */

// ── El icono de cada tipo de control ─────────────────────────────────────────

const TIPOS = {
  frio: [IconoTermometro, '#2f86d6', '#1b5ca8'],
  helado: [IconoCongelado, '#5aa9e6', '#2c6e9b'],
  limpio: [IconoLimpieza, '#14a7a2', '#0b6b6e'],
  jabon: [IconoGotas, '#8263d8', '#523a9c'],
  aceite: [IconoGotas, '#d8a80f', '#8d640a'],
  plaga: [IconoPlagas, '#a5744a', '#684323'],
  genero: [IconoAlmacen, '#dd9010', '#9a5c00'],
  papel: [IconoDocumento, '#8263d8', '#523a9c'],
  mal: [IconoAtencion, '#e04a38', '#a02115'],
  bien: [IconoHecho, '#22a366', '#126a40'],
  sanidad: [IconoInspeccion, '#14a0a2', '#0a6163'],
  huevo: [IconoHuevo, '#e0a800', '#94690a'],
  pescado: [IconoPescado, '#2f86d6', '#1b5ca8'],
  calor: [IconoFogon, '#fb7a1e', '#c2410c'],
  testigo: [IconoCajon, '#a5744a', '#684323'],
  reparto: [IconoReparto, '#14a0a2', '#0a6163'],
  animales: [IconoAnimales, '#a5744a', '#684323'],
  nube: [IconoSinConexion, '#d98a00', '#9a5c00'],
  etiqueta: [IconoEtiqueta, '#4a6d78', '#22363c'],
  tablet: [IconoTableta, '#14a0a2', '#0a6163'],
  alergeno: [ICONO_DEL_ALERGENO['gluten'] ?? IconoAtencion, '#cc4a86', '#8d2457'],
  foto: [IconoCamara, '#ff8a1e', '#c2410c'],
  // Para Sanidad (0239).
  lote: [IconoEscanear, '#4a6d78', '#22363c'],
  plato: [IconoCubiertos, '#14a0a2', '#0a6163'],
  arreglo: [IconoReparar, '#68777e', '#3c4a50'],
  formacion: [IconoFormacion, '#8263d8', '#523a9c'],
  reloj: [IconoReloj, '#8263d8', '#523a9c'],
  no: [IconoAgotado, '#8263d8', '#523a9c'],
  enfermo: [IconoDisgusto, '#8263d8', '#523a9c'],
  tabla: [IconoCubiertos, '#8263d8', '#523a9c'],
  hablar: [IconoChat, '#8263d8', '#523a9c'],
} as const satisfies Record<string, readonly [Icono, string, string]>;
export type TipoDeControl = keyof typeof TIPOS;

export function MosaicoDelControl({
  tipo,
  tamano = 42,
}: {
  readonly tipo: TipoDeControl;
  readonly tamano?: number;
}) {
  const [Suyo, claro, oscuro] = TIPOS[tipo];
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center text-white"
      style={{
        width: tamano,
        height: tamano,
        borderRadius: Math.trunc(tamano * 0.3),
        background: `linear-gradient(145deg, ${claro}, ${oscuro})`,
        boxShadow: `0 ${String(Math.trunc(tamano / 9))}px ${String(Math.trunc(tamano / 3))}px ${oscuro}55`,
      }}
    >
      <Suyo size={Math.trunc(tamano * 0.5)} />
    </span>
  );
}

// ── Lo de arriba: qué toca, en grande ────────────────────────────────────────

const LUZ = {
  toca: ['#1fb3ad', '#0a6f6f', '#0a3f45', 'rgb(10 97 99 / 0.27)'],
  hecho: ['#3cc985', '#137247', '#0c4a35', 'rgb(18 106 64 / 0.27)'],
  mal: ['#f07a5c', '#b93024', '#7c1a12', 'rgb(160 33 21 / 0.27)'],
  atento: ['#f2ae3c', '#935500', '#643a00', 'rgb(154 92 0 / 0.27)'],
} as const;

export function Heroe({
  tono = 'toca',
  arriba,
  titulo,
  debajo,
  children,
  centrado = false,
  sello,
  className,
}: {
  readonly tono?: keyof typeof LUZ;
  readonly arriba?: ReactNode;
  readonly titulo: ReactNode;
  readonly debajo?: ReactNode;
  readonly children?: ReactNode;
  readonly centrado?: boolean;
  /** Lo que va encima del título: el tic grande de lo que ya está hecho. */
  readonly sello?: ReactNode;
  readonly className?: string;
}) {
  const [luz, medio, fondo, sombra] = LUZ[tono];
  return (
    <section
      className={clases(
        'relative overflow-hidden rounded-[26px] p-[20px] text-white',
        centrado && 'text-center',
        className,
      )}
      style={{
        background: `radial-gradient(120% 140% at 100% 0, ${luz} 0, ${medio} 26%, ${fondo} 100%)`,
        boxShadow: `0 12px 28px ${sombra}`,
      }}
    >
      {sello}
      {arriba !== undefined && (
        <p className="text-[0.875rem] font-semibold text-white/90">{arriba}</p>
      )}
      <h2 className="mb-[4px] mt-[3px] text-balance text-[1.5625rem] font-extrabold leading-[1.15] tracking-[-0.02em]">
        {titulo}
      </h2>
      {debajo !== undefined && <p className="text-[0.90625rem] text-white/90">{debajo}</p>}
      {children !== undefined && <div className="mt-[14px]">{children}</div>}
    </section>
  );
}

// ── Los botones ──────────────────────────────────────────────────────────────

const COMO_ES_EL_BOTON = {
  naranja:
    'bg-[linear-gradient(180deg,#ff922b,#ff7a00)] text-[#111c1f] shadow-[0_6px_16px_rgb(255_122_0/0.25)]',
  verde:
    'bg-[linear-gradient(180deg,#1a8552,#126a40)] text-white shadow-[0_8px_20px_rgb(21_121_74/0.27)]',
  rojo: 'border-2 border-mal/40 bg-superficie text-mal',
  blanco: 'border border-borde-fuerte/60 bg-superficie text-texto',
} as const;

export function BotonDelAppcc({
  tono = 'naranja',
  alto = false,
  medio = false,
  icono,
  cargando = false,
  disabled,
  children,
  ...resto
}: {
  readonly tono?: keyof typeof COMO_ES_EL_BOTON;
  /** El de abajo de la pantalla: 68 px y a todo lo ancho. */
  readonly alto?: boolean;
  /** A todo lo ancho, sin ser el principal. */
  readonly medio?: boolean;
  readonly icono?: ReactNode;
  readonly cargando?: boolean;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'>) {
  return (
    <button
      type="button"
      disabled={disabled === true || cargando}
      aria-busy={cargando || undefined}
      className={clases(
        'inline-flex select-none items-center justify-center gap-[9px] font-bold transition-[filter] duration-[--rapido] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:shrink-0',
        alto
          ? 'min-h-[68px] w-full rounded-[22px] px-e4 text-[1.25rem] leading-tight'
          : 'min-h-[52px] rounded-redondo px-[16px] text-[0.9375rem] max-[359px]:gap-[6px] max-[359px]:px-[10px] max-[359px]:text-[0.875rem]',
        medio && 'w-full',
        COMO_ES_EL_BOTON[tono],
      )}
      {...resto}
    >
      {icono}
      {children}
    </button>
  );
}

// ── Las filas y las tarjetas ─────────────────────────────────────────────────

export function TarjetaDeFilas({
  children,
  resaltada = false,
}: {
  readonly children: ReactNode;
  readonly resaltada?: boolean;
}) {
  return (
    <div
      className={clases(
        'overflow-hidden rounded-[20px] border bg-superficie [box-shadow:var(--sombra-tarjeta)] [&>*+*]:border-t [&>*+*]:border-borde',
        resaltada ? 'border-2 border-atencion/60' : 'border-borde',
      )}
    >
      {children}
    </div>
  );
}

export function FilaDelControl({
  tipo,
  titulo,
  debajo,
  aLaDerecha,
  delante,
  alPulsar,
  desactivada = false,
}: {
  readonly tipo?: TipoDeControl;
  /** En vez del icono: una cara. */
  readonly delante?: ReactNode;
  readonly titulo: string;
  readonly debajo?: ReactNode;
  readonly aLaDerecha?: ReactNode;
  readonly alPulsar?: () => void;
  readonly desactivada?: boolean;
}) {
  const dentro = (
    <>
      {delante ?? (tipo !== undefined && <MosaicoDelControl tipo={tipo} />)}
      <span className="min-w-0 flex-1">
        <b className="block text-[0.96875rem] font-semibold leading-tight">
          {titulo.replaceAll(' °C', '\u00a0°C')}
        </b>
        {debajo !== undefined && debajo !== '' && (
          <small className="mt-[2px] block text-[0.8125rem] leading-snug text-texto-suave">
            {debajo}
          </small>
        )}
      </span>
      {aLaDerecha}
    </>
  );
  const como = 'flex w-full items-center gap-[13px] px-[13px] py-[11px] text-left';
  return alPulsar === undefined ? (
    <div className={como}>{dentro}</div>
  ) : (
    <button
      type="button"
      onClick={alPulsar}
      disabled={desactivada}
      className={clases(como, 'transition-colors duration-[--rapido] hover:bg-fondo/60')}
    >
      {dentro}
    </button>
  );
}

export function FlechaDeSeguir() {
  return (
    <span aria-hidden className="shrink-0 text-texto-tenue">
      <IconoFlechaDerecha size={20} />
    </span>
  );
}

/** Quién y a qué hora, y si aún no ha subido. */
export function QuienYCuando({ hizo }: { readonly hizo: QuienLoHizo }) {
  return (
    <span className="flex shrink-0 flex-col items-end gap-[3px]">
      <span className="flex items-center gap-[8px]">
        <CaraDe nombre={hizo.quien ?? '·'} personaId={hizo.personaId} tamano={26} />
        <span className="text-[0.84375rem] font-bold tabular-nums text-bien">{hizo.hora}</span>
      </span>
      {hizo.porSubir === true ? (
        <span className="flex items-center gap-[4px] text-[0.75rem] font-bold text-atencion">
          <IconoSubir size={13} />
          Por subir
        </span>
      ) : (
        hizo.tarde && <span className="text-[0.75rem] font-bold text-atencion">Tarde</span>
      )}
    </span>
  );
}

const TONO_DE_PASTILLA = {
  bien: 'bg-bien-suave text-bien',
  mal: 'bg-mal text-superficie',
  ojo: 'bg-atencion-suave text-atencion',
  malSuave: 'bg-mal-suave text-mal',
  teal: 'bg-[color-mix(in_srgb,var(--color-app-servicio)_16%,var(--color-superficie))] text-[color-mix(in_oklab,var(--color-app-servicio)_70%,var(--color-texto))]',
  nada: 'bg-borde/60 text-texto-suave',
} as const;

export function PastillaDelAppcc({
  tono,
  icono,
  children,
}: {
  readonly tono: keyof typeof TONO_DE_PASTILLA;
  readonly icono?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={clases(
        'inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap rounded-redondo px-[11px] py-[5px] text-[0.8125rem] font-bold',
        TONO_DE_PASTILLA[tono],
      )}
    >
      {icono}
      {children}
    </span>
  );
}

// ── El camino del día ────────────────────────────────────────────────────────

export function Momento({
  icono,
  titulo,
  junto,
}: {
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly junto?: string;
}) {
  return (
    <h3 className="mt-[2px] flex items-center gap-[9px] text-[0.9375rem] font-extrabold">
      {icono}
      {titulo}
      {junto !== undefined && (
        <small className="text-[0.8125rem] font-semibold text-texto-suave">{junto}</small>
      )}
    </h3>
  );
}

export type ComoVaElPaso = 'hecho' | 'ahora' | 'luego' | 'falta';

/** La línea que une lo del día: verde hasta donde se ha llegado. */
export function Camino({
  pasos,
}: {
  readonly pasos: readonly {
    readonly clave: string;
    readonly como: ComoVaElPaso;
    readonly dentro: ReactNode;
    /** En el móvil sale en otro sitio (lo que está en marcha, en grande). */
    readonly soloEnElOrdenador?: boolean;
  }[];
}) {
  return (
    <ol className="relative flex flex-col gap-[9px] pl-[28px]">
      {pasos.map((p, i) => (
        <li
          key={p.clave}
          className={clases('relative', p.soloEnElOrdenador === true && 'max-lg:hidden')}
        >
          {/* El trozo de línea de este paso; el primero y el último, por la mitad. */}
          <span
            aria-hidden
            className={clases(
              'absolute left-[-19px] w-[4px]',
              pasos.length === 1
                ? 'inset-y-[18%] rounded-redondo'
                : i === 0
                  ? 'bottom-[-5px] top-[16%] rounded-t-redondo'
                  : i === pasos.length - 1
                    ? 'bottom-[16%] top-[-5px] rounded-b-redondo'
                    : 'inset-y-[-5px]',
              p.como === 'hecho' ? 'bg-[#1f9a5e]' : 'bg-borde-fuerte/50',
            )}
          />
          <span
            className={clases(
              'absolute left-[-28px] top-1/2 grid size-[22px] -translate-y-1/2 place-items-center rounded-redondo',
              p.como === 'hecho' && 'bg-[#1f9a5e] text-white',
              p.como === 'falta' && 'bg-[#c4372b] text-white',
              p.como === 'ahora' &&
                'border-4 border-naranja bg-superficie shadow-[0_0_0_5px_rgb(255_122_0/0.19)]',
              p.como === 'luego' && 'border-4 border-borde-fuerte bg-superficie',
            )}
          >
            <span className="sr-only">
              {p.como === 'hecho'
                ? 'Hecho'
                : p.como === 'falta'
                  ? 'No registrado'
                  : p.como === 'ahora'
                    ? 'Toca ahora'
                    : 'Por hacer'}
            </span>
            {p.como === 'hecho' && <IconoHecho size={14} />}
            {p.como === 'falta' && <IconoCerrar size={13} />}
          </span>
          <div className="overflow-hidden rounded-[20px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]">
            {p.dentro}
          </div>
        </li>
      ))}
    </ol>
  );
}

// ── El porqué, plegado ───────────────────────────────────────────────────────

export function Porque({
  titulo,
  abierto = false,
  children,
}: {
  readonly titulo: string;
  readonly abierto?: boolean;
  readonly children: ReactNode;
}) {
  const [esta, setEsta] = useState(abierto);
  const id = useId();
  return (
    <div className="rounded-[14px] bg-borde/70 text-[0.84375rem] text-texto-suave">
      <button
        type="button"
        aria-expanded={esta}
        aria-controls={id}
        onClick={() => {
          setEsta(!esta);
        }}
        className="flex min-h-toque w-full items-center gap-[9px] px-[14px] py-[9px] text-left font-semibold text-texto"
      >
        <IconoInfo size={17} className="shrink-0" />
        <span className="min-w-0 flex-1">{titulo}</span>
        <IconoFlechaAbajo size={17} className={clases('shrink-0', esta && 'rotate-180')} />
      </button>
      {esta && (
        <div id={id} className="flex flex-col gap-[8px] px-[14px] pb-[13px] font-medium text-texto">
          {children}
        </div>
      )}
    </div>
  );
}

/** Una nota que siempre se lee, sin plegar. */
export function Nota({
  tono = 'gris',
  icono,
  children,
}: {
  readonly tono?: 'gris' | 'ambar' | 'azul';
  readonly icono?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <p
      className={clases(
        'flex items-start gap-[9px] rounded-[14px] px-[14px] py-[11px] text-[0.84375rem] font-semibold',
        tono === 'ambar'
          ? 'bg-atencion-suave text-atencion'
          : tono === 'azul'
            ? 'bg-info-suave text-info'
            : 'bg-borde/70 text-texto',
      )}
    >
      <span aria-hidden className="mt-[1px] shrink-0">
        {icono ?? <IconoInfo size={17} />}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </p>
  );
}

/** De dónde sale: la ley, una guía oficial o un consejo nuestro. Siempre se dice cuál. */
export function DeDonde({
  sale,
  children,
}: {
  readonly sale: DeDondeSale;
  readonly children: ReactNode;
}) {
  return (
    <span className="flex items-start gap-[9px]">
      <span
        className={clases(
          'shrink-0 rounded-[7px] px-[8px] py-[2px] text-[0.75rem] font-bold text-white',
          sale === 'ley' && 'bg-[#111c1f]',
          sale === 'guia' && 'bg-[#1f5a85]',
          (sale === 'consejo' || sale === 'local') && 'bg-[#5b4aa8]',
        )}
      >
        {NOMBRE_DE_DONDE_SALE[sale]}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </span>
  );
}

// ── Una pantalla de un tirón ─────────────────────────────────────────────────

export function PantallaDeUnTiron({
  nombre,
  paso,
  titulo,
  guia,
  alCerrar,
  alVolver,
  pie,
  children,
}: {
  /** Lo que se está haciendo, para quien no ve la pantalla. */
  readonly nombre: string;
  /** [por cuál va, de cuántos], contando desde 1. */
  readonly paso: readonly [number, number];
  readonly titulo?: string;
  readonly guia?: ReactNode;
  readonly alCerrar: () => void;
  readonly alVolver?: (() => void) | undefined;
  readonly pie: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Hoja
      abierta
      entera
      alCerrar={alCerrar}
      titulo={nombre}
      cabecera={
        <header className="flex shrink-0 items-center gap-[14px] px-e4 pb-[6px] pt-[calc(12px+env(safe-area-inset-top))] md:pt-[14px]">
          <button
            type="button"
            onClick={alVolver ?? alCerrar}
            aria-label={alVolver === undefined ? 'Cerrar' : 'Atrás'}
            className="-ml-e2 grid size-toque shrink-0 place-items-center rounded-redondo text-texto hover:bg-borde/60"
          >
            {alVolver === undefined ? (
              <IconoCerrar size={24} />
            ) : (
              <IconoFlechaDerecha size={24} className="rotate-180" />
            )}
          </button>
          <span
            role="img"
            aria-label={`Paso ${String(paso[0])} de ${String(paso[1])}`}
            className="flex flex-1 gap-[6px]"
          >
            {Array.from({ length: paso[1] }, (_, i) => (
              <i
                key={i}
                className="h-[7px] flex-1 rounded-redondo"
                style={{
                  background:
                    i + 1 < paso[0]
                      ? '#1f9a5e'
                      : i + 1 === paso[0]
                        ? 'linear-gradient(90deg, #14a0a2 55%, color-mix(in srgb, var(--color-borde-fuerte) 45%, transparent) 55%)'
                        : 'color-mix(in srgb, var(--color-borde-fuerte) 45%, transparent)',
                }}
              />
            ))}
          </span>
          {alVolver !== undefined && (
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="-mr-e2 grid size-toque shrink-0 place-items-center rounded-redondo text-texto hover:bg-borde/60"
            >
              <IconoCerrar size={24} />
            </button>
          )}
        </header>
      }
      pie={<div className="flex flex-col gap-[12px]">{pie}</div>}
    >
      <div className="flex flex-col gap-[14px] pt-[8px]">
        {titulo !== undefined && (
          <div>
            <h2 className="text-balance text-[1.5rem] font-extrabold leading-[1.2] tracking-[-0.02em]">
              {titulo}
            </h2>
            {guia !== undefined && (
              <p className="mt-[5px] text-[0.90625rem] text-texto-suave">{guia}</p>
            )}
          </div>
        )}
        {children}
      </div>
    </Hoja>
  );
}

// ── Elegir ───────────────────────────────────────────────────────────────────

export function Elegible({
  elegida,
  varias = false,
  tipo,
  icono,
  titulo,
  debajo,
  chica = false,
  alPulsar,
}: {
  readonly elegida: boolean;
  /** Si se pueden marcar varias: es una casilla, y no una opción entre otras. */
  readonly varias?: boolean;
  readonly tipo?: TipoDeControl;
  readonly icono?: ReactNode;
  readonly titulo: string;
  readonly debajo?: string;
  readonly chica?: boolean;
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      role={varias ? 'checkbox' : 'radio'}
      aria-checked={elegida}
      onClick={alPulsar}
      className={clases(
        'flex w-full items-center rounded-[18px] border-2 bg-superficie py-[12px] text-left font-bold',
        chica
          ? 'min-h-[60px] gap-[10px] px-[11px] text-[0.875rem]'
          : 'min-h-[64px] gap-[12px] px-[14px] text-[0.96875rem]',
        elegida
          ? 'border-[#0f8b8d] bg-[color-mix(in_srgb,#0f8b8d_8%,var(--color-superficie))] shadow-[0_0_0_3px_rgb(15_139_141/0.13)]'
          : 'border-borde',
      )}
    >
      {tipo !== undefined && <MosaicoDelControl tipo={tipo} tamano={36} />}
      {icono}
      <span className="min-w-0 flex-1 leading-tight">
        {titulo}
        {debajo !== undefined && (
          <small className="mt-[2px] block text-[0.8125rem] font-medium text-texto-suave">
            {debajo}
          </small>
        )}
      </span>
      {elegida && !chica && (
        <span
          aria-hidden
          className="grid size-[24px] shrink-0 place-items-center rounded-redondo border-2 border-[#0f8b8d] text-[#0f8b8d]"
        >
          <IconoHecho size={14} />
        </span>
      )}
    </button>
  );
}

// ── El teclado de las temperaturas ───────────────────────────────────────────

const VISOR = {
  azul: 'linear-gradient(150deg, #1b4a63, #12303f)',
  mal: 'linear-gradient(150deg, #c4372b, #7c1a12)',
} as const;

/** Lo escrito, con una tecla más: sin números imposibles, y con el menos puesto si es un congelador. */
export function teclearGrados(
  escrito: string,
  tecla: string,
  { enteros, bajoCero }: { readonly enteros: number; readonly bajoCero: boolean },
): string {
  if (tecla === 'borrar') {
    const queda = escrito.slice(0, -1);
    return queda === '–' ? '' : queda;
  }
  const cifras = escrito.replace('–', '');
  if (tecla === ',') {
    if (cifras === '' || cifras.includes(',')) return escrito;
  } else {
    const [delante = '', decimales] = cifras.split(',');
    if (decimales === undefined ? delante.length >= enteros : decimales.length >= 1) return escrito;
  }
  return `${(cifras === '' ? bajoCero : escrito.startsWith('–')) ? '–' : ''}${cifras}${tecla}`;
}

export function VisorYTeclado({
  titulo,
  limite,
  tieneQue = 'bajar',
  debajo,
  escrito,
  bajoCero,
  alEscribir,
}: {
  readonly titulo: string;
  /** Nulo: el que diga el envase. */
  readonly limite: number | null;
  /** Recalentar tiene que llegar a ese número; lo demás, bajar de él. */
  readonly tieneQue?: 'bajar' | 'subir';
  /** En vez del límite. */
  readonly debajo?: string;
  readonly escrito: string;
  /** Un congelador: el menos sale puesto. */
  readonly bajoCero: boolean;
  readonly alEscribir: (texto: string) => void;
}) {
  const grados = losGrados(escrito);
  const alta =
    grados !== null &&
    limite !== null &&
    (tieneQue === 'bajar' ? grados > limite : grados < limite);
  const enteros = tieneQue === 'bajar' ? 2 : 3;
  const negativo = escrito.startsWith('–');
  const pulsar = (tecla: string) => {
    alEscribir(teclearGrados(escrito, tecla, { enteros, bajoCero }));
  };
  return (
    <>
      <div
        role="status"
        className="flex min-h-[84px] items-center gap-[12px] rounded-[24px] px-[20px] py-[12px] text-white"
        style={{ background: alta ? VISOR.mal : VISOR.azul }}
      >
        <span className="min-w-0 flex-1">
          <b className="block text-[1rem]">{titulo}</b>
          <small className="text-[0.84375rem] text-white/90">
            {debajo ??
              (limite === null
                ? 'La que diga el envase'
                : alta
                  ? `${Math.abs(grados - limite).toLocaleString('es-ES', { maximumFractionDigits: 1 })} °C por ${tieneQue === 'bajar' ? 'encima' : 'debajo'}`
                  : `${String(limite).replace('-', '–').replace('.', ',')} °C o ${tieneQue === 'bajar' ? 'menos' : 'más'}`)}
          </small>
        </span>
        <span
          className={clases(
            'text-[3.5rem] font-extrabold leading-none tracking-[-0.05em] tabular-nums',
            alta ? 'text-white' : grados === null ? 'text-white/40' : 'text-[#8ff0bd]',
          )}
        >
          {escrito === '' ? '–' : escrito}°
        </span>
      </div>
      <div
        role="group"
        aria-label={`Temperatura de ${titulo}`}
        className="grid grid-cols-3 gap-[8px]"
      >
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'borrar'].map((t) => (
          <button
            key={t}
            type="button"
            aria-label={t === 'borrar' ? 'Borrar' : t === ',' ? 'Coma' : t}
            onClick={() => {
              pulsar(t);
            }}
            className="grid h-[56px] place-items-center rounded-[20px] border border-borde bg-superficie text-[1.75rem] font-bold hover:bg-fondo active:brightness-95"
          >
            {t === 'borrar' ? <IconoBorrarCifra size={26} /> : t}
          </button>
        ))}
      </div>
      {tieneQue === 'bajar' && (
        <button
          type="button"
          onClick={() => {
            const cifras = escrito.replace('–', '');
            alEscribir(negativo ? cifras : `–${cifras}`);
          }}
          disabled={grados === null}
          className="min-h-toque self-center px-e3 text-[0.875rem] font-semibold text-texto-suave underline-offset-4 hover:underline disabled:opacity-40"
        >
          {negativo ? 'Es sobre cero' : 'Es bajo cero'}
        </button>
      )}
    </>
  );
}
