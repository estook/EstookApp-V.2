import {
  centimos,
  conSimbolo,
  duranteEnLetra,
  elPrecioConOferta,
  elPrimerPago,
  laCuota,
  laCuotaLlevaIva,
  laParadaAlPagar,
  loQueDescuentaElCobro,
  plural,
  type Plan,
} from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  LosDatosDeLaFactura,
  SinTicketsAhi,
  useLosDatosDeLaFactura,
  type DatosDeLaFactura,
} from './LosDatosDeLaFactura.tsx';
import type { DatosFiscales } from './contrato.ts';
import type { LoQueSeLleva } from './susOfertas.ts';

const euros = (importe: number) => conSimbolo(centimos(importe));

/**
 * **Pagar** (0232, lámina 2): cuánto, cada cuánto y la factura, antes de ir a la página de Stripe. El NIF,
 * opcional en Gestión y obligatorio en los demás.
 */
export function Pagar({
  plan,
  anual,
  locales,
  lleva,
  ficha,
  deLosLocales,
  yendo,
  error,
  alPagar,
}: {
  readonly plan: Plan;
  readonly anual: boolean;
  readonly locales: number;
  /** La oferta con la que paga, si lleva (0247). */
  readonly lleva: LoQueSeLleva;
  /** Lo que ya se sabe de su empresa (0281): sale puesto. */
  readonly ficha: DatosFiscales | null;
  /** Los códigos postales de sus locales, los que se sepan. */
  readonly deLosLocales: readonly string[];
  readonly yendo: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alPagar: (factura: DatosDeLaFactura | null) => void;
}) {
  const factura = useLosDatosDeLaFactura(plan.codigo !== 'gestion', ficha);
  const { codigoPostal } = factura;
  // En Canarias, Ceuta y Melilla, sin IVA (0281): se sabe al escribir el código postal.
  const suyo = factura.abierta ? codigoPostal : (ficha?.codigoPostal ?? null);
  const llevaIva = suyo === null || laCuotaLlevaIva(suyo, deLosLocales);
  const sinTickets =
    factura.obligatoria &&
    codigoPostal !== null &&
    laParadaAlPagar(codigoPostal, deLosLocales)?.seguro === true;
  const cada = anual ? 'cada año' : 'cada mes';
  const intervalo = anual ? 'ano' : 'mes';
  const cuota = laCuota(plan.codigo, intervalo, locales) ?? 0;
  const { escalones, dias } = lleva;
  const primero = elPrimerPago(
    cuota,
    loQueDescuentaElCobro(escalones, { plan: plan.codigo, intervalo }, 1),
    llevaIva,
  );
  const conOferta = elPrecioConOferta(escalones, plan.codigo, intervalo, cuota);
  const despues = conOferta.despues.map((neto) => euros(elPrimerPago(neto, null, llevaIva).total));
  const durante = duranteEnLetra(conOferta.meses, intervalo);

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        if (yendo || sinTickets || !factura.revisar()) return;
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
            <dt>
              {lleva.oferta?.codigo == null ? 'La oferta de ahora' : `Con ${lleva.oferta.codigo}`},{' '}
              {durante}
            </dt>
            <dd className="bien">−{euros(primero.descuento)}</dd>
          </div>
        )}
        <div className="suave">
          <dt>{llevaIva ? 'IVA, 21 %' : 'Sin IVA, por dónde está tu empresa'}</dt>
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
          {despues[0] === undefined
            ? `Y lo mismo ${cada}.`
            : `Eso, ${durante}. Después, ${despues[0]} ${cada}${
                despues.length > 1 ? `, y al final, ${despues.at(-1) ?? ''}` : ''
              }.`}{' '}
          Cancelas cuando quieras, desde Ajustes
          {anual ? ', y el año pagado no se devuelve' : ''}.
        </p>
      </dl>

      <LosDatosDeLaFactura de={factura} />
      {factura.obligatoria && (
        <SinTicketsAhi codigoPostal={codigoPostal} deLosLocales={deLosLocales} />
      )}

      {error !== null && <ErrorEnCristiano error={error} />}

      <button type="submit" className="cc-boton principal ancho" disabled={yendo || sinTickets}>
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
