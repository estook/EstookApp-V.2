import type { ReactNode } from 'react';
import {
  LO_QUE_GANAS_CON_PRO,
  centimos,
  conSimbolo,
  laCuotaLlevaIva,
  laParadaAlPagar,
} from '@estook/dominio';
import { IconoAtras, IconoHecho } from '@estook/iconos';
import { Cargando, ErrorEnCristiano, clases } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarCuantoSeCobra } from '../ganchos/usarCuantoSeCobra.ts';
import type { MiSuscripcion } from './contrato.ts';
import { LoQueSeCobraHoy } from './CuantoSeCobra.tsx';
import { elDiaSinAno } from './elDia.ts';
import {
  LosDatosDeLaFactura,
  SinTicketsAhi,
  useLosDatosDeLaFactura,
  type DatosDeLaFactura,
} from './LosDatosDeLaFactura.tsx';
import './planes.css';

const SE_QUEDA = [
  'Productos, proveedores y precios',
  'Recetas, carta y QR',
  'Equipo, turnos y fichajes',
  'Los totales de cada día que ya pusiste',
];

const DESDE_HOY = [...LO_QUE_GANAS_CON_PRO, 'Se abren Servicio y Negocio enteros'];

const euros = (importe: number) => conSimbolo(centimos(importe));

/**
 * **Pasar de Gestión a Pro** (0232, lámina 11): lo que se queda, lo que empieza y cuánto se cobra hoy, con
 * la cifra de Stripe. Si pagó con recibo, aquí se pide el NIF, que con Pro se emiten tickets.
 */
export function PasarAPro({
  s,
  ocupado,
  error,
  alPasar,
  alVolver,
}: {
  readonly s: MiSuscripcion;
  readonly ocupado: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alPasar: (momento: number, factura: DatosDeLaFactura | null) => void;
  readonly alVolver: () => void;
}) {
  const ficha = s.datosFiscales ?? null;
  const deLosLocales = s.codigosDeLosLocales ?? [];
  const factura = useLosDatosDeLaFactura(true, ficha);
  const { codigoPostal } = factura;
  // Solo se pregunta otra vez si lo que se escribe quita el IVA o lo pone (0281).
  const cambiaElIva =
    codigoPostal !== null && laCuotaLlevaIva(codigoPostal, deLosLocales) !== (s.llevaIva !== false);
  const costaria = usarCuantoSeCobra({
    que: 'plan',
    plan: 'pro',
    intervalo: s.intervalo ?? 'mes',
    ...(cambiaElIva ? { codigo_postal: codigoPostal } : {}),
  });
  const sinTickets =
    codigoPostal !== null && laParadaAlPagar(codigoPostal, deLosLocales)?.seguro === true;
  const cobra = costaria.data ?? null;
  const pideElNif = cobra?.pideElNif === true;
  const desglose = cobra?.desglose ?? null;
  const siguiente = cobra?.siguiente ?? null;

  return (
    <div className="cc pl-pasar">
      <div className="flex items-center gap-e2">
        <button
          type="button"
          aria-label="Volver a tu suscripción"
          className="-ml-e2 grid size-toque place-items-center rounded-redondo hover:bg-superficie"
          onClick={alVolver}
        >
          <IconoAtras size={20} />
        </button>
        <h2 className="text-seccion font-bold">Pasar a Pro</h2>
      </div>

      <Lista titulo="Se queda todo" cosas={SE_QUEDA} />
      <Lista titulo="Desde hoy" cosas={DESDE_HOY} nuevo />

      {desglose === null || cobra === null ? (
        <div className="cc-tarjeta pl-desglose">
          <LoQueSeCobraHoy de={costaria} tarjeta={s.tarjeta} />
        </div>
      ) : (
        <dl className="cc-tarjeta pl-desglose">
          <div>
            <dt>
              Pro
              {siguiente?.dia == null ? '' : `, de hoy al ${elDiaSinAno(siguiente.dia)}`}
            </dt>
            <dd className="font-normal">{euros(desglose.nuevo)}</dd>
          </div>
          {desglose.descontado > 0 && (
            <div>
              <dt>Lo que ya pagaste de Gestión</dt>
              <dd>−{euros(desglose.descontado)}</dd>
            </div>
          )}
          <div className="suave">
            <dt>{cobra.llevaIva === false ? 'Sin IVA, por dónde está tu empresa' : 'IVA, 21 %'}</dt>
            <dd>{euros(desglose.iva)}</dd>
          </div>
          <div className="total">
            <dt>Hoy pagas</dt>
            <dd>{euros(cobra.hoy)}</dd>
          </div>
          <p>
            {siguiente === null || siguiente.importe <= 0
              ? ''
              : `Después, ${euros(siguiente.importe)} ${cobra.cada === 'ano' ? 'al año' : 'al mes'}${cobra.llevaIva === false ? '' : ', IVA incluido'}.`}
            {s.tarjeta === null ? '' : ` Con tu ${s.tarjeta}.`}
            {cobra.quita === 'la_baja'
              ? ' Tu suscripción deja de estar cancelada y se renueva sola.'
              : cobra.quita === 'lo_pedido'
                ? ' El cambio que tenías pedido se queda sin efecto.'
                : ''}
          </p>
        </dl>
      )}

      {pideElNif && (
        <LosDatosDeLaFactura de={factura} frase="Con Pro emites tickets: Hacienda lo pide." />
      )}
      <SinTicketsAhi codigoPostal={codigoPostal} deLosLocales={deLosLocales} />

      {error !== null && <ErrorEnCristiano error={error} />}

      <button
        type="button"
        className="cc-boton principal ancho"
        disabled={cobra === null || ocupado || sinTickets || costaria.isPlaceholderData}
        onClick={() => {
          if (cobra === null || (pideElNif && !factura.revisar())) return;
          alPasar(cobra.momento, pideElNif ? factura.listos : null);
        }}
      >
        {ocupado
          ? 'Cambiando'
          : cobra === null || cobra.hoy <= 0
            ? 'Pasar a Pro'
            : `Pasar a Pro y pagar ${euros(cobra.hoy)}`}
      </button>
      {costaria.isLoading && <Cargando que="lo que se cobra hoy" lineas={1} />}
    </div>
  );
}

function Lista({
  titulo,
  cosas,
  nuevo = false,
}: {
  readonly titulo: ReactNode;
  readonly cosas: readonly string[];
  readonly nuevo?: boolean;
}) {
  return (
    <section className="cc-tarjeta pl-cambia">
      <h3>{titulo}</h3>
      <ul className={clases('pl-lleva', nuevo && 'nuevo')}>
        {cosas.map((cosa) => (
          <li key={cosa}>
            <IconoHecho size={17} />
            {cosa}
          </li>
        ))}
      </ul>
    </section>
  );
}
