import { IconoNegocio } from '@estook/iconos';
import { LoQueLleva } from '../../negocio/LoQueLleva.tsx';
import { usarMiObjetivo } from '../../ganchos/usarMiObjetivo.ts';

/**
 * **Tu objetivo** (0240 y 0241): lo que lleva vendido quien mira, en su Panel. Solo lo suyo, y solo si el local
 * lo enseña; sin objetivo puesto, no ocupa sitio.
 */
export function MiObjetivo() {
  const { data: mio } = usarMiObjetivo();
  if (mio?.hay !== true) return null;
  const { objetivo, platos } = mio;
  return (
    <section aria-label="Tu objetivo" className="syn mi-objetivo">
      <header>
        <span aria-hidden>
          <IconoNegocio size={17} />
        </span>
        <h2>Tu objetivo</h2>
      </header>
      {objetivo !== null && (
        <LoQueLleva
          mio
          hoy={mio.hoy}
          de={{ desde: objetivo.desde, hasta: objetivo.hasta, lleva: mio.lleva }}
          meta={objetivo}
        />
      )}
      {platos !== null && (
        <p>
          <b>
            {platos.lleva.toLocaleString('es-ES')} de {platos.unidades.toLocaleString('es-ES')}
          </b>{' '}
          de {platos.nombre} {platos.periodo === 'mes' ? 'este mes' : 'esta semana'}
        </p>
      )}
    </section>
  );
}
