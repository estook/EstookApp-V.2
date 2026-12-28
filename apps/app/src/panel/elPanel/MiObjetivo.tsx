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
    <section
      aria-label="Tu objetivo"
      className="syn flex h-full flex-col justify-between gap-e3 rounded-mayor bg-[linear-gradient(130deg,#5b3fb4,#7a5af0)] p-e4 text-white"
    >
      <h3 className="text-cuerpo font-semibold">Tu objetivo</h3>
      {objetivo !== null && (
        <div className="[&_.en-su-movil]:rounded-none [&_.en-su-movil]:bg-none [&_.en-su-movil]:p-0">
          <LoQueLleva
            mio
            hoy={mio.hoy}
            de={{ desde: objetivo.desde, hasta: objetivo.hasta, lleva: mio.lleva }}
            meta={objetivo}
          />
        </div>
      )}
      {platos !== null && (
        <p className="border-t border-white/25 pt-e3 text-secundario">
          <b>
            {platos.lleva.toLocaleString('es-ES')} de {platos.unidades.toLocaleString('es-ES')}
          </b>{' '}
          de {platos.nombre} {platos.periodo === 'mes' ? 'este mes' : 'esta semana'}
        </p>
      )}
    </section>
  );
}
