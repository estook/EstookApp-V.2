import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  IconoAtencion,
  IconoEsperando,
  IconoFlechaDerecha,
  IconoAbrirFuera,
  IconoHecho,
  type Icono,
} from '@estook/iconos';
import { Interruptor, LogoDePlataforma, clases } from '@estook/ui';
import { laSeccion, type Ajuste, type IdDeSeccion } from '../pantallas/lasSeccionesDeAjustes.ts';
import type { Estado } from './comoVanLosAjustes.ts';
import { conMedida } from './medidas.ts';
import { SitioDelPie } from './sitioDelPie.ts';
import './ajustes.css';

/** Las piezas de Ajustes (0272). Las medidas, en `ajustes.css`, que son las de la maqueta aprobada. */

/** El icono en su cuadrado de color. Suave, en las filas; entero, en las secciones. */
export function Ficha({
  icono: ElIcono,
  color,
  lado = 34,
  suave = false,
}: {
  readonly icono: Icono;
  readonly color: string;
  readonly lado?: number;
  readonly suave?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={clases('aj-ficha', suave && 'suave')}
      style={conMedida({ color, ficha: lado })}
    >
      <ElIcono size={lado * 0.53} />
    </span>
  );
}

export function FichaDeLaSeccion({
  id,
  lado = 34,
}: {
  readonly id: IdDeSeccion;
  readonly lado?: number;
}) {
  const { icono, color } = laSeccion(id);
  return <Ficha icono={icono} color={color} lado={lado} />;
}

/** La de un ajuste: su logo, o su icono con el color de su sección. */
export function FichaDelAjuste({
  ajuste,
  lado = 34,
}: {
  readonly ajuste: Ajuste;
  readonly lado?: number;
}) {
  if (ajuste.plataforma !== undefined)
    return <LogoDePlataforma id={ajuste.plataforma} tam={lado} />;
  return (
    <Ficha
      icono={ajuste.icono}
      color={ajuste.color ?? laSeccion(ajuste.seccion).color}
      lado={lado}
      suave
    />
  );
}

/** Cómo está una cosa, en una palabra. */
export function Chip({ estado }: { readonly estado: Estado }) {
  switch (estado) {
    case 'bien':
      return (
        <span className="aj-chip bien">
          <span className="aj-sr">Listo</span>
          <IconoHecho size={18} aria-hidden />
        </span>
      );
    case 'falta':
      return <span className="aj-chip falta">Falta</span>;
    case 'marcha':
      return (
        <span className="aj-chip marcha">
          <IconoEsperando size={14} aria-hidden />
          <span className="aj-largo">En marcha</span>
        </span>
      );
    case 'mal':
      return (
        <span className="aj-chip mal">
          <IconoAtencion size={14} aria-hidden />
          <span className="aj-largo">Revisar</span>
        </span>
      );
    case 'espera':
      return <span className="aj-chip espera">Después</span>;
  }
}

export function Caja({ children }: { readonly children: ReactNode }) {
  return <div className="aj-caja">{children}</div>;
}

/** Qué es y qué hay puesto: las dos líneas de cada fila. */
export function Que({
  titulo,
  debajo,
}: {
  readonly titulo: ReactNode;
  readonly debajo?: ReactNode;
}) {
  return (
    <span className="aj-que">
      <b>{titulo}</b>
      {debajo === undefined || debajo === null || debajo === '' ? null : <span>{debajo}</span>}
    </span>
  );
}

/** La fila de un ajuste: se toca y se abre. Si se ajusta en otra pantalla, dice en cuál. */
export function FilaDeAjuste({
  ajuste,
  pone,
  estado,
  rojo = false,
  alAbrir,
}: {
  readonly ajuste: Ajuste;
  readonly pone?: string | undefined;
  readonly estado?: Estado | undefined;
  readonly rojo?: boolean;
  readonly alAbrir: () => void;
}) {
  const conNumero = ajuste.paso !== undefined;
  return (
    <button
      type="button"
      id={ajuste.id}
      onClick={alAbrir}
      className={clases('aj-fila', rojo && 'rojo')}
    >
      {conNumero ? (
        <span aria-hidden className={clases('aj-numero', estado)}>
          {estado === 'bien' ? <IconoHecho size={18} /> : ajuste.paso}
        </span>
      ) : (
        <FichaDelAjuste ajuste={ajuste} />
      )}
      <Que titulo={ajuste.nombre} debajo={pone} />
      {ajuste.va !== undefined ? (
        <span className="aj-chip va">En {ajuste.va.donde}</span>
      ) : conNumero && estado === 'bien' ? (
        <span className="aj-sr">Listo</span>
      ) : (
        estado !== undefined && <Chip estado={estado} />
      )}
      {ajuste.va === undefined ? (
        <IconoFlechaDerecha size={18} className="aj-flecha" aria-hidden />
      ) : (
        <IconoAbrirFuera size={16} className="aj-flecha" aria-hidden />
      )}
    </button>
  );
}

/** La fila que se toca ahí mismo: un interruptor, sin hoja. */
export function FilaConInterruptor({
  ajuste,
  pone,
  puesto,
  disabled = false,
  alCambiar,
  children,
}: {
  readonly ajuste: Ajuste;
  readonly pone?: string | undefined;
  readonly puesto: boolean;
  readonly disabled?: boolean;
  readonly alCambiar: (puesto: boolean) => void;
  /** Lo que se dice después de tocarlo: un error, o a cuántos les falta. */
  readonly children?: ReactNode;
}) {
  return (
    <div id={ajuste.id}>
      <div className="aj-fila">
        <FichaDelAjuste ajuste={ajuste} />
        <Que titulo={ajuste.nombre} debajo={pone} />
        <Interruptor
          etiquetaOculta
          etiqueta={ajuste.nombre}
          puesto={puesto}
          disabled={disabled}
          alCambiar={alCambiar}
        />
      </div>
      {children}
    </div>
  );
}

export function Banda({
  icono: ElIcono,
  tono = 'info',
  accion,
  children,
}: {
  readonly icono: Icono;
  readonly tono?: 'info' | 'mal';
  readonly accion?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={clases('aj-banda', tono)}>
      <ElIcono size={20} aria-hidden />
      <span>{children}</span>
      {accion}
    </div>
  );
}

/** Las filas que van a salir, mientras se leen. */
export function FilasEnHueso({ que }: { readonly que: string }) {
  return (
    <div className="aj-caja" role="status" aria-label={`Cargando ${que}`}>
      {[58, 44, 66, 50, 38].map((ancho) => (
        <div key={ancho} className="aj-fila">
          <span
            aria-hidden
            className="aj-hueso"
            style={{ width: 34, height: 34, borderRadius: 11 }}
          />
          <span className="aj-que">
            <Hueso ancho={`${String(ancho)}%`} alto={14} />
            <Hueso ancho={`${String(ancho - 16)}%`} alto={11} />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Un hueso de lo que llega: del mismo alto que lo que va a salir, para que nada salte. */
export function Hueso({ ancho, alto }: { readonly ancho: string; readonly alto: number }) {
  return (
    <span aria-hidden className="aj-hueso" style={{ width: ancho, height: `${String(alto)}px` }} />
  );
}

// ── El pie de una hoja ───────────────────────────────────────────────────────

/**
 * **Los botones, al pie de la hoja**, estén donde estén en el formulario. Fuera de una hoja de Ajustes (en el
 * alta, que usa los mismos formularios) se quedan en su sitio.
 */
export function AlPie({
  children,
  fuera,
}: {
  readonly children: ReactNode;
  /** Cómo van fuera de la hoja, si no es igual. */
  readonly fuera?: ReactNode;
}) {
  const sitio = useContext(SitioDelPie);
  if (sitio === null) return <>{fuera ?? children}</>;
  return createPortal(children, sitio);
}
