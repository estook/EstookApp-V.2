import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn, usarLosMios } from '../ganchos/usarElCentro.ts';
import { FilaDeRestaurante, Hueco } from './Piezas.tsx';

/** Mientras llegan las cifras (lámina 8): los nombres salen al momento, y ya se puede entrar en uno. */
export function Cargando() {
  const enMovil = usarElAncho() === 'movil';
  const mios = usarLosMios();
  const entrarEn = usarEntrarEn();
  const cifras = enMovil ? 2 : 4;
  return (
    <>
      <p role="status" className="sr-only">
        Cargando las cifras de tus restaurantes
      </p>
      <div aria-hidden className={`cc-tarjeta cc-cifras${enMovil ? '' : ' cuatro'}`}>
        {Array.from({ length: cifras }, (_, i) => (
          <div key={i} className="cc-cifra flex flex-col gap-[10px]">
            <Hueco ancho={enMovil ? 90 : 120} alto={12} />
            <Hueco ancho={enMovil ? 110 : 150} alto={enMovil ? 24 : 30} />
            <Hueco ancho={enMovil ? 120 : 180} alto={12} />
          </div>
        ))}
      </div>
      {!enMovil && mios.length > 2 && (
        <div aria-hidden className="cc-tarjeta">
          <header>
            <Hueco ancho={190} alto={18} />
          </header>
          {[0, 1, 2].map((i) => (
            <div key={i} className="cc-fila">
              <Hueco ancho={42} alto={42} />
              <span className="cuerpo flex flex-col gap-[9px]">
                <Hueco ancho={110} alto={12} />
                <Hueco ancho={420} alto={15} />
              </span>
              <Hueco ancho={92} alto={44} />
            </div>
          ))}
        </div>
      )}
      <section aria-label="Todos los restaurantes" className="cc-tarjeta">
        <header>
          <h2>Todos los restaurantes</h2>
        </header>
        {mios.map((r) => (
          <FilaDeRestaurante
            key={r.id}
            id={r.id}
            nombre={r.nombre}
            tamano={enMovil ? 38 : 34}
            cifra={
              <span aria-hidden className="flex gap-e4">
                {(enMovil ? [70] : [90, 150, 70, 70]).map((ancho, i) => (
                  <Hueco key={i} ancho={ancho} alto={14} />
                ))}
              </span>
            }
            alPulsar={() => {
              void entrarEn(r.id);
            }}
          />
        ))}
      </section>
    </>
  );
}
