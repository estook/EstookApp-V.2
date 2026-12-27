import { inicialesDelRestaurante } from './iniciales.ts';

/**
 * Un restaurante de un vistazo (0230): sus iniciales en su color. **Su nombre va siempre al lado**, así que
 * para el lector de pantalla no está: lo leería dos veces.
 */
export function MarcaDelRestaurante({
  nombre,
  color,
  tamano = 34,
}: {
  readonly nombre: string;
  readonly color: string;
  readonly tamano?: number;
}) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center font-bold text-white"
      style={{
        width: tamano,
        height: tamano,
        borderRadius: Math.trunc(tamano * 0.3),
        background: color,
        fontSize: Math.trunc(tamano * 0.36),
      }}
    >
      {inicialesDelRestaurante(nombre)}
    </span>
  );
}
