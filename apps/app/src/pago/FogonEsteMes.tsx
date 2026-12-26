import type { FogonYYo } from '../fogon/contrato.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import './planes.css';

/** Las fotos y las preguntas del mes (0232, lámina 11). Sin local puesto o sin Fogón, no sale. */
export function FogonEsteMes() {
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {});
  const cupo = fogon.data?.habla === true ? fogon.data.queda.gestion : undefined;
  if (cupo === undefined) return null;
  return (
    <section className="cc-tarjeta pl-fogon" aria-label="Fogón, este mes">
      <h2>Fogón, este mes</h2>
      <div className="dos">
        {[
          { que: 'Fotos leídas', ...cupo.fotos },
          { que: 'Preguntas', ...cupo.preguntas },
        ].map(({ que, usadas, de }) => (
          <div key={que}>
            <p>
              <span>{que}</span>
              <b>
                {usadas} de {de}
              </b>
            </p>
            <div className="carril" aria-hidden>
              <span style={{ width: `${String(Math.min(100, (usadas / de) * 100))}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="pie">
        Vuelven a empezar el día 1 de cada mes. Si se acaban, todo se puede apuntar a mano.
      </p>
    </section>
  );
}
