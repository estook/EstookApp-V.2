import { centimos, conSimbolo, elPrimerPago, laCuota, plural, type Plan } from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { MiSuscripcion } from './contrato.ts';
import {
  LosDatosDeLaFactura,
  usarLosDatosDeLaFactura,
  type DatosDeLaFactura,
} from './LosDatosDeLaFactura.tsx';

const euros = (importe: number) => conSimbolo(centimos(importe));

/**
 * **Pagar** (0232, lámina 2): cuánto, cada cuánto y la factura, antes de ir a la página de Stripe. El NIF,
 * opcional en Gestión y obligatorio en los demás.
 */
export function Pagar({
  plan,
  anual,
  locales,
  suscripcion,
  yendo,
  error,
  alPagar,
}: {
  readonly plan: Plan;
  readonly anual: boolean;
  readonly locales: number;
  readonly suscripcion: MiSuscripcion;
  readonly yendo: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alPagar: (factura: DatosDeLaFactura | null) => void;
}) {
  const factura = usarLosDatosDeLaFactura(plan.codigo !== 'gestion');
  const cada = anual ? 'cada año' : 'cada mes';
  const cuota = laCuota(plan.codigo, anual ? 'ano' : 'mes', locales) ?? 0;
  // El código con que llegó va en el primer pago, y solo en el mensual (0076).
  const descuento = anual ? null : (suscripcion.descuento?.porcentaje ?? null);
  const primero = elPrimerPago(cuota, descuento);
  const siempre = elPrimerPago(cuota, null).total;
  const dias = suscripcion.diasDePrueba;

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        if (yendo || !factura.revisar()) return;
        alPagar(factura.listos);
      }}
    >
      <dl className="cc-tarjeta pl-desglose">
        <div>
          <dt>
            {plan.nombre}, {plural(locales, 'local', 'locales')}
          </dt>
          <dd>{euros(primero.cuota)}</dd>
        </div>
        {primero.descuento > 0 && (
          <div>
            <dt>Con {suscripcion.descuento?.codigo}, el primer mes</dt>
            <dd className="bien">−{euros(primero.descuento)}</dd>
          </div>
        )}
        <div className="suave">
          <dt>IVA, 21 %</dt>
          <dd>{euros(primero.iva)}</dd>
        </div>
        <div className="total">
          <dt>{dias === null ? 'Hoy pagas' : `En ${plural(dias, 'día', 'días')}`}</dt>
          <dd>{euros(primero.total)}</dd>
        </div>
        <p>
          {dias === null
            ? ''
            : `Hoy no se cobra nada: el primer cobro es al acabar tus ${String(dias)} días gratis. `}
          {siempre === primero.total
            ? `Y lo mismo ${cada}.`
            : `Después, ${euros(siempre)} ${cada}.`}{' '}
          Cancelas cuando quieras, desde Ajustes
          {anual ? ', y el año pagado no se devuelve' : ''}.
        </p>
      </dl>

      <LosDatosDeLaFactura de={factura} />

      {error !== null && <ErrorEnCristiano error={error} />}

      <button type="submit" className="cc-boton principal ancho" disabled={yendo}>
        {yendo
          ? 'Abriendo el pago'
          : dias === null
            ? `Pagar ${euros(primero.total)}`
            : 'Poner la tarjeta y empezar'}
      </button>
      <p className="pl-pie">Pagas con tarjeta en la página segura de Stripe.</p>
    </form>
  );
}
