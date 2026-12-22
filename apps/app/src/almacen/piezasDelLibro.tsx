import type { ReactNode } from 'react';
import { NOMBRE_DEL_MOTIVO_DE_MERMA } from '@estook/dominio';
import {
  IconoBorrar,
  IconoDeshacer,
  IconoEditar,
  IconoHecho,
  IconoDinero,
  IconoReparto,
  IconoSalir,
} from '@estook/iconos';
import { clases, FotoDeProducto, fondoDegradado, type NombreDeDegradado } from '@estook/ui';
import { nombreEn } from '../datos/nombreEn.ts';
import { conUnidadDeUso, type MovimientoDelLibro } from './contrato.ts';
import { laHora } from './elLibro.ts';

/** Lo que comparten Movimientos y Ventas, las dos pestañas que leen el libro (0203). */

/** Una pastilla que se toca: la elegida, en oscuro. */
export function Pastilla({
  puesta,
  icono,
  alPulsar,
  children,
}: {
  readonly puesta: boolean;
  readonly icono?: ReactNode;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesta}
      onClick={alPulsar}
      className={clases(
        'inline-flex min-h-toque shrink-0 items-center gap-[7px] whitespace-nowrap rounded-redondo border px-[14px] text-secundario font-semibold transition-colors duration-[--rapido] max-lg:px-e3',
        puesta
          ? 'border-transparent bg-texto text-superficie'
          : 'border-borde-fuerte/60 bg-superficie text-texto hover:border-borde-fuerte',
      )}
    >
      {icono}
      {children}
    </button>
  );
}

interface ComoSeVe {
  readonly icono: typeof IconoReparto;
  readonly degradado: NombreDeDegradado;
  readonly nombre: string;
}

/** Cada tipo, con su dibujo, su color y su nombre: se distingue sin leer. */
function comoSeVe(m: MovimientoDelLibro): ComoSeVe {
  if (m.esAnulacion === true) {
    return { icono: IconoDeshacer, degradado: 'vacaciones', nombre: 'Anulación' };
  }
  if (m.motivoDeMerma !== undefined || m.tipo === 'merma') {
    return { icono: IconoBorrar, degradado: 'incidencias', nombre: 'Merma' };
  }
  switch (m.tipo) {
    case 'entrada':
      return { icono: IconoReparto, degradado: 'contrato', nombre: 'Entrada' };
    case 'ajuste':
      return { icono: IconoEditar, degradado: 'fechas', nombre: 'Ajuste' };
    case 'recuento':
      return { icono: IconoHecho, degradado: 'historial', nombre: 'Inventario' };
    case 'revalorado':
      return { icono: IconoDinero, degradado: 'fechas', nombre: 'Revalorado a lo pagado' };
    default:
      return { icono: IconoSalir, degradado: 'horas', nombre: 'Salida' };
  }
}

/** Por qué: el motivo de la merma o lo que se escribió. Nulo si no dice nada. */
function porQue(m: MovimientoDelLibro): string | null {
  const merma =
    m.motivoDeMerma === undefined
      ? null
      : nombreEn(NOMBRE_DEL_MOTIVO_DE_MERMA, m.motivoDeMerma, m.motivoDeMerma);
  const escrito = m.motivo === null || m.motivo.trim() === '' ? null : m.motivo.trim();
  // «Caducado» viene de los dos sitios si la merma se apuntó desde una salida: se dice una vez.
  if (merma === null || escrito?.startsWith(merma) === true) return escrito;
  return escrito === null ? merma : `${merma} · ${escrito}`;
}

/** «+12 kg», con su signo: el color lo acompaña, y no lo dice solo (B8). */
function ConSuSigno({ movimiento: m }: { readonly movimiento: MovimientoDelLibro }) {
  return (
    <b
      className={clases(
        'whitespace-nowrap text-[0.9375rem] font-bold tabular-nums',
        m.cantidad > 0 ? 'text-bien' : 'text-mal',
        m.anulado === true && 'line-through',
      )}
    >
      {m.cantidad > 0 ? '+' : '−'}
      {conUnidadDeUso(Math.abs(m.cantidad), m.unidadDeUso)}
    </b>
  );
}

/** Una línea del libro: qué producto, qué pasó y por qué, cuánto y cuánto quedó. */
export function LineaDelLibro({
  movimiento: m,
  alAbrir,
}: {
  readonly movimiento: MovimientoDelLibro;
  readonly alAbrir: () => void;
}) {
  const { icono: Icono, degradado, nombre } = comoSeVe(m);
  const motivo = porQue(m);
  const quien = [m.quien, laHora(m.ocurrioEn)].filter((x) => x !== null).join(' · ');
  return (
    <button
      type="button"
      onClick={alAbrir}
      className="-mx-e2 flex w-[calc(100%+var(--spacing-e2)*2)] items-center gap-e3 rounded-[14px] px-e2 py-[10px] text-left hover:bg-fondo"
    >
      <span className="relative shrink-0">
        <FotoDeProducto
          nombre={m.producto}
          categoria={m.categoria ?? null}
          enlace={m.miniatura}
          lado={46}
        />
        <span
          aria-hidden
          className="absolute -bottom-[6px] -right-[7px] grid size-6 place-items-center rounded-[8px] text-white shadow-[0_0_0_2.5px_var(--color-superficie)]"
          style={fondoDegradado(degradado)}
        >
          <Icono size={13} />
        </span>
      </span>
      <span className="min-w-0 flex-1 pl-e1">
        <b className="block text-[0.9375rem] font-semibold leading-snug">
          {m.producto}
          {m.esEjemplo && <span className="font-normal text-texto-tenue"> · ejemplo</span>}
        </b>
        <small className="block text-secundario leading-snug text-texto-suave [overflow-wrap:anywhere]">
          {/* En el móvil, el tipo lo dicen el dibujo y el color; aquí se queda para quien no los ve. */}
          <span className={motivo === null ? undefined : 'max-lg:sr-only'}>
            {nombre}
            {motivo === null ? '' : ' · '}
          </span>
          {motivo}
          {m.lote !== null && ` · lote ${m.lote}`}
          {m.anulado === true && ' · anulado'}
        </small>
        <small className="block text-secundario leading-snug text-texto-tenue lg:hidden">
          {quien}
        </small>
      </span>
      <span className="w-[10rem] shrink-0 text-secundario text-texto-suave max-lg:hidden">
        {quien}
      </span>
      <span className="shrink-0 text-right lg:min-w-[7.5rem]">
        {m.cantidad !== 0 && <ConSuSigno movimiento={m} />}
        <small className="block whitespace-nowrap text-secundario leading-snug tabular-nums text-texto-suave">
          quedaron {conUnidadDeUso(m.cantidadDespues, m.unidadDeUso)}
        </small>
      </span>
    </button>
  );
}
