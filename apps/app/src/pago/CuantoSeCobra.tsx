import type { UseQueryResult } from '@tanstack/react-query';
import { centimos, conSimbolo } from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import type { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import type { CuantoSeCobra } from './contrato.ts';
import { elDia } from './elDia.ts';

const euros = (importe: number) => conSimbolo(centimos(importe));

/**
 * Lo que pasa con el dinero, dicho **antes de confirmar** (0227): lo que se cobra hoy, qué día entra el
 * cambio, cuánto se paga después y lo que deja sin efecto.
 */
export function LoQueSeCobraHoy({
  de,
  tarjeta,
}: {
  readonly de: UseQueryResult<CuantoSeCobra | null, FalloDeLaApi>;
  readonly tarjeta: string | null;
}) {
  if (de.error !== null) return <ErrorEnCristiano error={de.error.error} />;
  if (de.data === undefined) return <Cargando que="lo que se cobra hoy" lineas={2} />;
  if (de.data === null) return null;
  const { cuando, hoy, siguiente, cada, quita } = de.data;
  const incluido = de.data.llevaIva === false ? '' : ', IVA incluido';
  const dia = siguiente === null || siguiente.dia === null ? null : elDia(siguiente.dia);
  const despues =
    siguiente === null || siguiente.importe <= 0
      ? null
      : `${euros(siguiente.importe)}${cada === undefined ? '' : cada === 'ano' ? ' al año' : ' al mes'}${incluido}`;
  return (
    <span className="flex flex-col gap-e2">
      {cuando === 'al_acabar' ? (
        <>
          <span>
            <strong className="text-texto">Hoy no se cobra nada.</strong> Sigues con todo lo de
            ahora hasta el {dia ?? 'final de lo pagado'}.
          </span>
          {despues !== null && (
            <span>
              Ese día entra el cambio y pagas <strong className="text-texto">{despues}</strong>.
              Hasta entonces lo puedes quitar.
            </span>
          )}
        </>
      ) : (
        <>
          <span>
            {hoy > 0 ? (
              <>
                Hoy se cobran <strong className="text-texto">{euros(hoy)}</strong>
                {incluido}
                {tarjeta === null ? '' : `, en tu ${tarjeta}`}. Lo que ya habías pagado y no has
                usado está descontado.
              </>
            ) : (
              <strong className="text-texto">Hoy no se cobra nada.</strong>
            )}
          </span>
          {despues !== null && (
            <span>
              {dia === null ? 'Después' : `Desde el ${dia}`}, {despues}.
            </span>
          )}
        </>
      )}
      {quita === 'lo_pedido' && <span>El cambio que tenías pedido se queda sin efecto.</span>}
      {quita === 'la_baja' && (
        <span>Tu suscripción deja de estar cancelada y se renueva sola.</span>
      )}
    </span>
  );
}
