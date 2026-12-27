import { Cargando, Hoja } from '@estook/ui';
import { IconoDocumento } from '@estook/iconos';
import type { UnaFactura } from './contrato.ts';
import { EnlaceRedondo } from './piezas.tsx';

/** «Ver la factura»: sus hojas, grandes, y el fichero tal como llegó para abrirlo o guardarlo. */
export function VerLaFactura({
  titulo,
  hojas,
  noSePueden = false,
  originales = [],
  alCerrar,
}: {
  readonly titulo: string;
  /** Nulo mientras se abren. */
  readonly hojas: readonly string[] | null;
  readonly noSePueden?: boolean;
  readonly originales?: UnaFactura['papel'];
  readonly alCerrar: () => void;
}) {
  return (
    <Hoja abierta amplia alCerrar={alCerrar} titulo={titulo}>
      <div className="flex flex-col gap-e3 pt-e3">
        {hojas !== null ? (
          hojas.map((hoja, i) => (
            <img
              key={i}
              src={hoja}
              alt={`Hoja ${String(i + 1)} de la factura`}
              className="w-full rounded-[14px] border border-borde bg-white"
            />
          ))
        ) : noSePueden ? (
          <p className="text-cuerpo text-texto-suave">
            No se ha podido enseñarla aquí. Ábrela con el botón de abajo.
          </p>
        ) : (
          <Cargando que="la factura" lineas={4} />
        )}
        {originales.map((o) => (
          <EnlaceRedondo
            key={o.enlace}
            href={o.enlace}
            target="_blank"
            rel="noreferrer"
            icono={<IconoDocumento size={20} />}
          >
            <span className="min-w-0 truncate">
              {originales.length === 1 ? 'Abrir el original' : `Abrir ${o.nombre}`}
            </span>
          </EnlaceRedondo>
        ))}
      </div>
    </Hoja>
  );
}
