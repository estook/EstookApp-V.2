import { Aviso, Cargando, ErrorEnCristiano } from '@estook/ui';
import { FalloDeLaSala } from '../ganchos/usarLaSala.ts';

/**
 * **Lo que se ve mientras no hay datos** (0216): «Cargando» si están en camino, y si han fallado, por qué.
 * Una pantalla que solo mira si hay datos se queda cargando para siempre cuando la lectura falla, y quien
 * está delante no sabe si esperar.
 */
export function CargandoOFallo({
  que,
  error,
  forma,
  lineas,
}: {
  readonly que: string;
  readonly error: unknown;
  readonly forma?: 'lista';
  readonly lineas?: number;
}) {
  if (error instanceof FalloDeLaSala) return <ErrorEnCristiano error={error.error} />;
  if (error !== null && error !== undefined) {
    return (
      <Aviso tono="mal" titulo={`No se puede leer ${que}`}>
        Puede ser la conexión. Prueba otra vez en un momento.
      </Aviso>
    );
  }
  return (
    <Cargando
      que={que}
      {...(forma === undefined ? {} : { forma })}
      {...(lineas === undefined ? {} : { lineas })}
    />
  );
}
