import type { UseQueryResult } from '@tanstack/react-query';
import { centimos, conSimbolo, fechaEnLetra, type FechaOperativa } from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import type { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import type { CuantoSeCobra } from './contrato.ts';

const euros = (importe: number) => conSimbolo(centimos(importe));

/** Lo que se cobra hoy, dicho antes de confirmar. */
export function LoQueSeCobraHoy({
  de,
  tarjeta,
}: {
  readonly de: UseQueryResult<CuantoSeCobra | null, FalloDeLaApi>;
  readonly tarjeta: string | null;
}) {
  if (de.error !== null) return <ErrorEnCristiano error={de.error.error} />;
  if (de.data === undefined) return <Cargando que="lo que se cobra hoy" lineas={1} />;
  if (de.data === null) return null;
  const { hoy, siguiente, aFavor } = de.data;
  const dia = siguiente?.dia ?? null;
  return (
    <span className="block">
      {hoy > 0 ? (
        <>
          Hoy se cobran <strong className="text-texto">{euros(hoy)}</strong>, IVA incluido
          {tarjeta === null ? '' : `, en tu ${tarjeta}`}. Lo que ya habías pagado y no has usado
          está descontado.
        </>
      ) : (
        <>
          <strong className="text-texto">Hoy no se cobra nada.</strong>
          {siguiente !== null && siguiente.importe > 0
            ? ` ${dia === null ? 'En la siguiente factura' : `El ${elDia(dia)}`} se cobran ${euros(siguiente.importe)}, IVA incluido, con el ajuste de este periodo.`
            : ''}
        </>
      )}
      {aFavor > 0
        ? ` Te quedan ${euros(aFavor)} a favor, que se descuentan de tus próximas cuotas.`
        : ''}
    </span>
  );
}

/** «25 de enero de 2027», de una fecha o de un instante. */
function elDia(fecha: string): string {
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(fecha)
    ? fecha
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(fecha));
  return fechaEnLetra(dia as FechaOperativa);
}
