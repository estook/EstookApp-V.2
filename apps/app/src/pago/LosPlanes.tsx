import type { ReactNode } from 'react';
import {
  LO_QUE_CAMBIA,
  PRONTO,
  elPrecioConOferta,
  elPrecioPorLocal,
  laNotaDelPrecio,
  loQueSaleAlMes,
  type EscalonDeOferta,
  type Plan,
} from '@estook/dominio';
import { IconoHecho, IconoReloj } from '@estook/iconos';
import { clases } from '@estook/ui';
import { elColorDe, laCifra } from './comoSeVeElPlan.ts';

/**
 * **Los cuatro planes, iguales y a la vista** (0235; maqueta `docs/maquetas/elegir-plan.html`). Los textos
 * son los del dominio, los mismos que lee la web. Aquí, solo cómo se ven.
 */
/** El punto de color y qué suma: une a los cuatro. */
function Paso({ plan }: { readonly plan: Plan }) {
  return (
    <div className="paso">
      <i aria-hidden />
      <span>{plan.enCorto}</span>
    </div>
  );
}

export function UnPlan({
  plan,
  visto,
  anual,
  locales,
  seContrata,
  boton,
  apagado,
  escalones = [],
  dias = null,
  alElegir,
}: {
  readonly plan: Plan;
  /** En el móvil se ve uno cada vez. */
  readonly visto: boolean;
  readonly anual: boolean;
  readonly locales: number;
  /** Lo dice la API (0232). */
  readonly seContrata: boolean;
  readonly boton: string;
  readonly apagado: boolean;
  /** Lo que descuenta la oferta con la que se paga, y sus días gratis (0247). */
  readonly escalones?: readonly EscalonDeOferta[];
  readonly dias?: number | null;
  readonly alElegir: () => void;
}) {
  const alAno = anual && plan.alAnoPorLocal !== null;
  const normal = alAno ? plan.alAnoPorLocal : plan.alMesPorLocal;
  const intervalo = alAno ? 'ano' : 'mes';
  const deGrupo = elPrecioPorLocal(normal, locales);
  const conOferta = elPrecioConOferta(escalones, plan.codigo, intervalo, deGrupo);
  const { precio } = conOferta;
  const total = elPrecioConOferta(escalones, plan.codigo, intervalo, deGrupo * locales).precio;
  // Los días gratis ya los dice el título; aquí, lo que dura el descuento y lo que viene después.
  const nota = laNotaDelPrecio(conOferta, intervalo, conOferta.antes === null ? null : dias);
  const cada = alAno ? 'al año' : 'al mes';
  const recomendado = plan.codigo === 'pro';
  return (
    <li className={clases(`plan ${plan.codigo}`, visto && 'visto')} style={elColorDe(plan.codigo)}>
      <Paso plan={plan} />
      <h2>
        {plan.nombre}
        {recomendado && <em>Recomendado</em>}
      </h2>
      <p className="para">{plan.paraQuien}</p>
      <p className="precio">
        <b>{laCifra(precio)}</b> <span>€ {cada}</span>{' '}
        {precio !== normal && <s>{laCifra(normal)} €</s>}
      </p>
      <p className={clases('nota', nota !== '' && 'oferta')}>
        {nota !== '' && (
          <>
            {nota}
            {locales > 1 && <br />}
          </>
        )}
        {locales > 1 ? (
          <>
            Tus {locales} locales: <b>{laCifra(total)} €</b> {cada}
          </>
        ) : nota !== '' ? null : alAno ? (
          `Sale a ${laCifra(loQueSaleAlMes(normal))} € al mes`
        ) : (
          'Por local, más IVA'
        )}
      </p>
      {seContrata ? (
        <button
          type="button"
          className={clases('bt', recomendado ? 'fuego' : 'claro')}
          disabled={apagado}
          onClick={alElegir}
        >
          {boton}
        </button>
      ) : (
        <p className="bt pronto">
          <IconoReloj size={17} />
          {PRONTO}
        </p>
      )}
      <p className="tit">
        {plan.todoLoDe === undefined
          ? `Lo que haces con ${plan.nombre}`
          : `Todo lo de ${plan.todoLoDe}, y además`}
      </p>
      <ul className="lleva">
        {plan.loQueLleva.map((cosa) => (
          <li key={cosa}>
            <IconoHecho size={17} />
            <span>{cosa}</span>
          </li>
        ))}
        {(plan.prontoLleva ?? []).map((cosa) => (
          <li key={cosa} className="luego">
            <IconoReloj size={17} />
            <span>
              {cosa} <em>{PRONTO}</em>
            </span>
          </li>
        ))}
      </ul>
      <div className="cobra">
        <b>Los cobros</b>
        <p>{plan.comoSeCobra}</p>
      </div>
    </li>
  );
}

/** Mientras se leen: los mismos cuatro, sin sus cifras. */
export function UnPlanCargando({ plan, visto }: { readonly plan: Plan; readonly visto: boolean }) {
  return (
    <li className={clases(`plan ${plan.codigo}`, visto && 'visto')} style={elColorDe(plan.codigo)}>
      <Paso plan={plan} />
      <h2>{plan.nombre}</h2>
      <p className="hueso" style={{ width: '92%' }} />
      <p className="hueso" style={{ width: '60%' }} />
      <p className="hueso alto" />
      <p className="hueso btn" />
      <div>
        {[88, 74, 92, 66, 80].map((ancho) => (
          <p key={ancho} className="hueso" style={{ width: `${String(ancho)}%` }} />
        ))}
      </div>
    </li>
  );
}

/** Qué lleva uno que no lleva el otro. */
export function QueCambia({ planes }: { readonly planes: readonly Plan[] }) {
  const celda = (valor: boolean | string): ReactNode =>
    valor === true ? (
      <>
        <IconoHecho size={20} />
        <span className="sr-only">Sí</span>
      </>
    ) : valor === false ? (
      <>
        <i aria-hidden className="raya" />
        <span className="sr-only">No</span>
      </>
    ) : (
      <span className={valor === 'Pronto' ? 'luego' : undefined}>{valor}</span>
    );
  return (
    <section className="cmp" aria-labelledby="que-cambia">
      <h2 id="que-cambia">Qué cambia de un plan a otro</h2>
      <div role="table" aria-labelledby="que-cambia">
        <div role="row" className="fl cb">
          <span role="columnheader">
            <span className="sr-only">Qué</span>
          </span>
          {planes.map((plan) => (
            <b key={plan.codigo} role="columnheader" style={elColorDe(plan.codigo)}>
              {plan.nombre}
            </b>
          ))}
        </div>
        {LO_QUE_CAMBIA.map((fila) => (
          <div key={fila.que} role="row" className="fl">
            <span role="rowheader">
              {fila.que}
              {fila.nota !== undefined && <small>{fila.nota}</small>}
            </span>
            {planes.map((plan) => (
              <div
                key={plan.codigo}
                role="cell"
                className={clases('cel', plan.codigo)}
                style={elColorDe(plan.codigo)}
              >
                {plan.codigo !== 'pausa' && celda(fila.en[plan.codigo])}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
