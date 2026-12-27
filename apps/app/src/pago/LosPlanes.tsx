import { centimos, conSimbolo, elPrecioPorLocal, type Plan } from '@estook/dominio';
import { IconoCerrar, IconoHecho } from '@estook/iconos';
import { clases } from '@estook/ui';

/** Un plan que se puede elegir (0232, lámina 1): su precio, lo que lleva y lo que no, y su botón. */
export function TarjetaDePlan({
  plan,
  anual,
  locales,
  boton,
  apagado,
  alElegir,
}: {
  readonly plan: Plan;
  readonly anual: boolean;
  readonly locales: number;
  readonly boton: string;
  readonly apagado: boolean;
  readonly alElegir: () => void;
}) {
  const alAno = anual && plan.alAnoPorLocal !== null;
  const normal = alAno ? plan.alAnoPorLocal : plan.alMesPorLocal;
  const precio = elPrecioPorLocal(normal, locales);
  const cada = alAno ? 'al año' : 'al mes';
  const recomendado = plan.codigo === 'pro';
  return (
    <li className={clases('cc-tarjeta pl-plan', recomendado && 'recomendado')}>
      <div>
        <h2>
          {plan.nombre}
          {recomendado && <span>Recomendado</span>}
        </h2>
        <p className="precio">
          <b>{conSimbolo(centimos(precio))}</b>{' '}
          {precio !== normal && <s>{conSimbolo(centimos(normal))}</s>}+ IVA {cada}, por local
        </p>
        <p className="para">{plan.paraQuien}</p>
        {locales > 1 && (
          <p className="juntos">
            Tus {locales} locales: {conSimbolo(centimos(precio * locales))} + IVA {cada}.
          </p>
        )}
      </div>
      <ul className="pl-lleva">
        {plan.loQueLleva.map((cosa) => (
          <li key={cosa}>
            <IconoHecho size={17} />
            {cosa}
          </li>
        ))}
        {(plan.loQueNoLleva ?? []).map((cosa) => (
          <li key={cosa} className="no">
            <IconoCerrar size={17} />
            {cosa}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={clases('cc-boton', recomendado && 'principal')}
        disabled={apagado}
        onClick={alElegir}
      >
        {boton}
      </button>
    </li>
  );
}

/** Los que se enseñan y todavía no se contratan: una línea cada uno, sin botón que no lleve a nada. */
export function LleganMasAdelante({
  planes,
  anual,
}: {
  readonly planes: readonly Plan[];
  readonly anual: boolean;
}) {
  if (planes.length === 0) return null;
  return (
    <section className="cc-tarjeta pl-luego" aria-label="Llegan más adelante">
      <header>
        <h2>Llegan más adelante</h2>
      </header>
      <ul>
        {planes.map((plan) => (
          <li key={plan.codigo} className="cc-fila">
            <span className="cuerpo">
              <span className="que">{plan.nombre}</span>
              <span className="porque">{plan.paraQuien}</span>
            </span>
            <span className="cifra">
              <b>
                {conSimbolo(
                  centimos(
                    anual && plan.alAnoPorLocal !== null ? plan.alAnoPorLocal : plan.alMesPorLocal,
                  ),
                )}
              </b>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
