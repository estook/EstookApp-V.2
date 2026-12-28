import type { ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { clases } from '@estook/ui';
import { IconoBorrarCifra, IconoCerrar, IconoFlechaIzquierda, IconoHecho } from '@estook/iconos';
import type { QuienLoHizo } from '../contrato.ts';
import { MosaicoDelControl, type ComoVaElPaso, type TipoDeControl } from '../piezas.tsx';
import { CaraDe } from '../puerta.tsx';

/** Las piezas de la tablet de cocina (0236, láminas 2, 7 y 18): oscuras y para el dedo mojado. */

export const FONDO_DE_LA_TABLET = '#101819';

const COLOR_DE_LA_CASILLA = {
  hecho: 'border-[#2f8f63]/70 bg-[#13271f]',
  ahora: 'border-[#f59a3c] bg-[#2b2115]',
  luego: 'border-[#2a3a40] bg-[#19252a]',
  falta: 'border-[#e2685a] bg-[#371917]',
} as const satisfies Record<ComoVaElPaso, string>;

export function Casilla({
  como,
  tipo,
  titulo,
  debajo,
  aLaDerecha,
  alPulsar,
  className,
}: {
  readonly como: ComoVaElPaso;
  readonly tipo: TipoDeControl;
  readonly titulo: string;
  readonly debajo?: string;
  readonly aLaDerecha?: ReactNode;
  readonly alPulsar?: (() => void) | undefined;
  readonly className?: string;
}) {
  const dentro = (
    <>
      <MosaicoDelControl tipo={tipo} tamano={54} />
      <span className="min-w-0 flex-1">
        <b className="block text-balance text-[1.1875rem] font-bold leading-tight">{titulo}</b>
        {debajo !== undefined && (
          <small className="mt-[3px] block text-[0.9375rem] leading-snug text-[#c3cfd2]">
            {debajo}
          </small>
        )}
      </span>
      {aLaDerecha}
    </>
  );
  const clase = clases(
    'flex w-full items-center gap-[14px] rounded-[22px] border-[1.5px] px-[16px] py-[14px] text-left',
    COLOR_DE_LA_CASILLA[como],
    className,
  );
  return alPulsar === undefined ? (
    <div className={clase}>{dentro}</div>
  ) : (
    <button type="button" onClick={alPulsar} className={clases(clase, 'hover:brightness-110')}>
      {dentro}
    </button>
  );
}

/** La cara encima de la hora, a la derecha de lo hecho. */
export function QuienYHora({ hizo }: { readonly hizo: QuienLoHizo }) {
  return (
    <span className="flex shrink-0 flex-col items-center gap-[4px]">
      <CaraDe nombre={hizo.quien ?? '·'} personaId={hizo.personaId} tamano={34} />
      <span className="text-[0.9375rem] font-bold tabular-nums text-[#6fdca4]">{hizo.hora}</span>
      {hizo.porSubir === true && (
        <span className="text-[0.75rem] font-bold text-[#ffc27a]">Por subir</span>
      )}
    </span>
  );
}

/** Una columna del día, con la línea que une sus pasos. */
export function ColumnaDelDia({
  icono,
  titulo,
  pasos,
}: {
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly pasos: readonly {
    readonly clave: string;
    readonly como: ComoVaElPaso;
    readonly dentro: ReactNode;
  }[];
}) {
  return (
    <section className="flex min-w-0 flex-col gap-[14px]">
      <h2 className="flex items-center gap-[10px] text-[1.25rem] font-extrabold">
        {icono}
        {titulo}
      </h2>
      <ol className="flex flex-col gap-[14px] pl-[28px]">
        {pasos.map((p, i) => (
          <li
            key={p.clave}
            className="relative flex min-h-[112px] md:min-h-[clamp(112px,20vh,176px)]"
          >
            <span
              aria-hidden
              className={clases(
                'absolute left-[-20px] w-[4px]',
                pasos.length === 1
                  ? 'inset-y-[12%] rounded-redondo'
                  : i === 0
                    ? 'bottom-[-7px] top-[12%] rounded-t-redondo'
                    : i === pasos.length - 1
                      ? 'bottom-[12%] top-[-7px] rounded-b-redondo'
                      : 'inset-y-[-7px]',
                p.como === 'hecho' ? 'bg-[#1f9a5e]' : 'bg-[#c9cbc6]',
              )}
            />
            <span
              className={clases(
                'absolute left-[-29px] top-1/2 grid size-[22px] -translate-y-1/2 place-items-center rounded-redondo',
                p.como === 'hecho' && 'bg-[#1f9a5e] text-white',
                p.como === 'falta' && 'bg-[#c4372b] text-white',
                p.como === 'ahora' &&
                  'border-4 border-naranja bg-white shadow-[0_0_0_5px_rgb(255_122_0/0.25)]',
                p.como === 'luego' && 'border-4 border-[#c9cbc6] bg-white',
              )}
            >
              <span className="sr-only">
                {p.como === 'hecho' ? 'Hecho' : p.como === 'ahora' ? 'Toca ahora' : 'Por hacer'}
              </span>
              {p.como === 'hecho' && <IconoHecho size={14} />}
              {p.como === 'falta' && <IconoCerrar size={13} />}
            </span>
            {p.dentro}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Lo que es igual en todas: la hora, por dónde se vuelve y quién apunta. */
export interface LoDeArriba {
  readonly hora: string;
  readonly alVolver: () => void;
  readonly quien: { readonly personaId: string; readonly nombre: string } | null;
  readonly alCambiarQuien: () => void;
}

export function LoQueFalla({ error }: { readonly error: ErrorDeLaApi }) {
  return (
    <p
      role="alert"
      className="rounded-[18px] border border-[#e2685a] bg-[#371917] px-[16px] py-[12px] text-[1rem]"
    >
      <b>{error.quePasa}</b> {error.queSePuedeHacer}
    </p>
  );
}

/** Lo de arriba: por dónde se vuelve, qué se está haciendo, quién y la hora. */
export function CabeceraDeLaTablet({
  titulo,
  hora,
  alVolver,
  volverA = 'Atrás',
  marca,
  cuenta,
  quien,
  alCambiarQuien,
  children,
}: {
  readonly titulo: string;
  readonly hora: string;
  readonly alVolver?: (() => void) | undefined;
  readonly volverA?: string;
  readonly marca?: ReactNode;
  /** «3 de 5». */
  readonly cuenta?: string;
  readonly quien?: { readonly personaId: string; readonly nombre: string } | null;
  readonly alCambiarQuien?: () => void;
  readonly children?: ReactNode;
}) {
  return (
    <header
      className="sticky top-0 z-10 flex min-h-[76px] shrink-0 flex-wrap items-center gap-x-[16px] gap-y-[8px] border-b border-[#243237] px-[20px] max-[479px]:gap-x-[10px] max-[479px]:px-[14px] py-[10px] pt-[calc(10px+env(safe-area-inset-top))]"
      style={{ background: FONDO_DE_LA_TABLET }}
    >
      {alVolver !== undefined ? (
        <button
          type="button"
          onClick={alVolver}
          aria-label={volverA}
          className="grid size-[56px] shrink-0 place-items-center rounded-redondo bg-[#24333a] hover:brightness-110"
        >
          <IconoFlechaIzquierda size={24} />
        </button>
      ) : (
        marca
      )}
      <h1
        className={clases(
          'min-w-0 flex-1 text-[1.375rem] font-extrabold leading-tight max-[479px]:text-[1.1875rem]',
          // En una pantalla estrecha, el título en su fila y quién apunta en la de abajo.
          quien != null && 'max-[479px]:basis-[calc(100%-80px)]',
        )}
      >
        {titulo}
      </h1>
      {children}
      {cuenta !== undefined && (
        <span className="rounded-redondo bg-[#d9f0ee] px-[13px] py-[6px] text-[0.875rem] font-bold text-[#0a5a5c]">
          {cuenta}
        </span>
      )}
      {quien != null && (
        <button
          type="button"
          onClick={alCambiarQuien}
          aria-label={`Apunta ${quien.nombre}. Cambiar`}
          className="flex min-h-toque items-center gap-[9px] rounded-redondo pr-[4px] text-[1rem] font-bold"
        >
          <CaraDe nombre={quien.nombre} personaId={quien.personaId} tamano={36} />
          {quien.nombre.split(' ')[0]}
        </button>
      )}
      <span className="ml-auto text-[1.375rem] font-extrabold tabular-nums max-[479px]:text-[1.125rem]">
        {hora}
      </span>
    </header>
  );
}

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function TecladoGrande({
  nombre,
  conComa = true,
  alPulsar,
  className,
}: {
  readonly nombre: string;
  readonly conComa?: boolean;
  readonly alPulsar: (tecla: string) => void;
  readonly className?: string;
}) {
  const una = (tecla: string, dentro: ReactNode, comoSeLlama: string) => (
    <button
      key={tecla}
      type="button"
      aria-label={comoSeLlama}
      onClick={() => {
        alPulsar(tecla);
      }}
      className="grid min-h-[64px] place-items-center rounded-[20px] border border-[#2f4249] bg-[#24333a] text-[1.75rem] font-bold hover:brightness-110 active:brightness-125"
    >
      {dentro}
    </button>
  );
  return (
    <div
      role="group"
      aria-label={nombre}
      className={clases('grid grid-cols-3 gap-[11px]', className)}
    >
      {TECLAS.map((t) => una(t, t, t))}
      {conComa ? una(',', ',', 'Coma') : <span aria-hidden />}
      {una('0', '0', '0')}
      {una('borrar', <IconoBorrarCifra size={28} />, 'Borrar')}
    </div>
  );
}
