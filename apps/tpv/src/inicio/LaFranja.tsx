import type { ComponentType, ReactNode } from 'react';

/**
 * **Una franja de aviso, de cristal** (la auditoría del TPV, 6-dic; Richi: «todo tiene que encajar
 * con el nuevo diseño… avisos, botones, no aparecer en sitios random»). Todas las del aparato
 * (sin internet, la caja de centro, el permiso de Windows y descargar la caja) son iguales: el
 * dibujo en su color a la izquierda, lo que pasa y, a la derecha, sus botones. Van juntas debajo
 * de la barra de arriba (`LasFranjasDelAparato`), en todas las pantallas.
 */
export type TonoDeLaFranja = 'atencion' | 'info' | 'tranquila' | 'bien';

const COLOR_DEL_DIBUJO: Readonly<Record<TonoDeLaFranja, string>> = {
  atencion: 'bg-atencion/15 text-atencion',
  info: 'bg-info/15 text-info',
  tranquila: 'bg-[var(--relieve-fuerte)] text-texto-suave',
  bien: 'bg-bien/15 text-bien',
};

const COLOR_DEL_TITULO: Readonly<Record<TonoDeLaFranja, string>> = {
  atencion: 'text-atencion',
  info: 'text-texto',
  tranquila: 'text-texto',
  bien: 'text-texto',
};

export function LaFranja({
  tono,
  icono: Icono,
  titulo,
  detalle,
  vivo = true,
  children,
}: {
  readonly tono: TonoDeLaFranja;
  readonly icono: ComponentType<{ readonly size?: number; readonly 'aria-hidden'?: boolean }>;
  readonly titulo: string;
  readonly detalle?: string | undefined;
  /** Lo que cambia solo (sin internet, el permiso) se anuncia; una invitación, no. */
  readonly vivo?: boolean;
  /** Los botones de la derecha: uno principal como mucho, y «Ahora no» o «Ver». */
  readonly children?: ReactNode;
}) {
  return (
    <div
      role={vivo ? 'status' : undefined}
      className="vidrio flex items-center gap-[12px] rounded-[18px] py-[8px] pl-[10px] pr-[8px]"
    >
      <span
        aria-hidden
        className={`grid size-[38px] shrink-0 place-items-center rounded-[12px] ${COLOR_DEL_DIBUJO[tono]}`}
      >
        <Icono size={20} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`letra-[14px] font-bold leading-tight ${COLOR_DEL_TITULO[tono]}`}>
          {titulo}
        </span>
        {detalle !== undefined && (
          <span className="letra-[12.5px] leading-snug text-texto-suave">{detalle}</span>
        )}
      </span>
      {children !== undefined && (
        <span className="flex shrink-0 flex-wrap items-center justify-end gap-[6px]">
          {children}
        </span>
      )}
    </div>
  );
}

/** El botón principal de una franja (naranja) y el secundario («Ahora no», «Ver»). */
export function BotonDeLaFranja({
  principal = false,
  onClick,
  href,
  children,
}: {
  readonly principal?: boolean;
  readonly onClick?: () => void;
  readonly href?: string;
  readonly children: ReactNode;
}) {
  const clase = principal
    ? 'boton-naranja inline-flex h-10 items-center rounded-[12px] px-[14px] letra-[13.5px] font-bold'
    : 'inline-flex h-10 items-center rounded-[12px] px-[10px] letra-[13px] font-semibold text-texto-suave hover:text-texto';
  if (href !== undefined) {
    return (
      <a href={href} className={clase}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={clase}>
      {children}
    </button>
  );
}
