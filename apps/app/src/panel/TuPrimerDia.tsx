import { useNavigate } from 'react-router-dom';
import { IconoFlechaDerecha, IconoHecho } from '@estook/iconos';
import { clases } from '@estook/ui';
import { Que } from '../ajustes/piezas.tsx';
import { usarElRecorrido } from '../ganchos/usarElRecorrido.ts';
import { usarMiPrimerDia, type PasoDelPrimerDia } from '../ganchos/usarMiPrimerDia.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Qué es cada paso, para qué, y adónde lleva. */
const COMO_ES: Readonly<
  Record<PasoDelPrimerDia, { readonly que: string; readonly para: string; readonly ir: string }>
> = {
  pin: {
    que: 'Ponte tu PIN',
    para: 'Con él fichas y entras en la caja',
    ir: '/ajustes/cuenta#pin',
  },
  horario: { que: 'Mira tu horario', para: 'Tus turnos de esta semana', ir: '/horario' },
  fichas: {
    que: 'Mira las fichas de los platos',
    para: 'Qué lleva cada uno y cómo se hace',
    ir: '/escandallos/fichas',
  },
  fichar: {
    que: 'Ficha al llegar',
    para: 'Desde Fogón, abajo a la derecha',
    ir: '/?hacer=fichar',
  },
};

/**
 * **Tu primer día** (0285): los tres pasos de quien entra a trabajar, según su puesto. Igual que su maqueta, la
 * pantalla 10 de `docs/maquetas/locales-y-planes.html`. Al hacer los tres desaparece, y a las dos semanas también.
 */
export function TuPrimerDia() {
  const navegar = useNavigate();
  const { yo } = usarSesion();
  const { pasos, mirado } = usarMiPrimerDia();
  // De uno en uno (0278): primero, el recorrido.
  const { toca: tocaElRecorrido } = usarElRecorrido();
  const quedan = pasos.filter((p) => !p.hecho);
  if (tocaElRecorrido || quedan.length === 0) return null;
  const conLaCaja = yo?.cuenta?.conEstookTpv !== false;

  return (
    <section aria-label="Tu primer día" className="aj aj-caja">
      <header className="aj-primer-dia">
        <h2>Tu primer día</h2>
        <span aria-label={quedan.length === 1 ? 'Queda uno' : `Quedan ${String(quedan.length)}`}>
          {quedan.length}
        </span>
        <button
          type="button"
          onClick={() => {
            mirado('quitado');
          }}
        >
          Quitar
        </button>
      </header>
      {pasos.map(({ paso, hecho }) => {
        const { que, para, ir } = COMO_ES[paso];
        return (
          <button
            key={paso}
            type="button"
            disabled={hecho}
            className="aj-fila"
            onClick={() => {
              if (paso === 'horario' || paso === 'fichas') mirado(paso);
              void navegar(ir, paso === 'pin' ? { state: { volverA: '/' } } : undefined);
            }}
          >
            <span
              aria-hidden
              className={clases('aj-punto', hecho && 'bien', paso === quedan[0]?.paso && 'ahora')}
            >
              {hecho && <IconoHecho size={18} />}
            </span>
            <Que
              titulo={que}
              debajo={paso === 'pin' && !conLaCaja ? 'Con él fichas en el local' : para}
            />
            {hecho ? (
              <span className="aj-sr">Hecho</span>
            ) : (
              <IconoFlechaDerecha size={18} className="aj-flecha" aria-hidden />
            )}
          </button>
        );
      })}
    </section>
  );
}
