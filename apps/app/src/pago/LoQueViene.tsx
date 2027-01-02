import type { ReactNode } from 'react';
import { centimos, conSimbolo, plural } from '@estook/dominio';
import { masIva, type LoPedido, type MiSuscripcion } from './contrato.ts';
import { elDiaCorto, elDiaTrasLaVispera, laVispera } from './elDia.ts';
import { conSuOferta } from './susOfertas.ts';

/** Lo que pasa después: cuándo acaba la prueba, cuándo se renueva o cuándo se cancela. */
export function LoQueViene({ s }: { readonly s: MiSuscripcion }) {
  const prueba = s.pruebaHasta === null ? null : elDiaCorto(s.pruebaHasta);
  const periodo = s.periodoHasta === null ? null : elDiaCorto(s.periodoHasta);
  const cuota = s.suOferta?.cuota ?? s.cuota;
  const cuanto = cuota === null ? null : conSimbolo(centimos(cuota));
  const pide = s.pide ?? null;
  let texto: ReactNode = null;
  if (s.como === 'prueba' && prueba !== null) {
    texto = s.cancelaAlAcabar
      ? `Tu prueba acaba el ${prueba} y no se cobrará nada.`
      : `Tu prueba acaba el ${prueba}. Ese día se cobran ${cuanto ?? 'la cuota'}.`;
  } else if (s.periodoHasta !== null && periodo !== null) {
    texto = s.cancelaAlAcabar
      ? `Se cancela el ${periodo}: hasta entonces, todo igual.`
      : pide === null
        ? `Se renueva el ${periodo}.`
        : pide.soloPorCerrar === true && pide.cuota !== null
          ? loQueSePagaraAlCerrar(pide, conSuOferta(s, pide, pide.cuota), masIva(s))
          : `Pagado hasta el ${periodo}.`;
  }
  if (texto === null) return null;
  return <>{texto}</>;
}

/** «Pagado hasta el 14 de enero. Desde el 15, 262,20 € + IVA al mes por 4 restaurantes.» */
function loQueSePagaraAlCerrar(pide: LoPedido, cuota: number, iva: string): ReactNode {
  return (
    <>
      Pagado hasta el {laVispera(pide.el)}. Desde el {elDiaTrasLaVispera(pide.el)},{' '}
      <strong>
        {`${conSimbolo(centimos(cuota))}${iva}`} {pide.intervalo === 'ano' ? 'al año' : 'al mes'}
      </strong>{' '}
      por {plural(pide.locales, 'restaurante', 'restaurantes')}.
    </>
  );
}
