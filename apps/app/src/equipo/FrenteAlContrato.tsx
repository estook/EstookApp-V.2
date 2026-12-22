import { Etiqueta, type TonoDeEtiqueta } from '@estook/ui';
import { comoSeLeenMinutos } from './contrato.ts';

/** Con una hora de margen: nadie ficha al minuto. */
const MARGEN = 60;

function elTono(minutos: number): TonoDeEtiqueta {
  if (Math.abs(minutos) <= MARGEN) return 'bien';
  return minutos < 0 ? 'neutro' : 'atencion';
}

/** «+3 h 14 min»: de más, en su sitio o de menos, frente a lo que pide su contrato. */
export function FrenteAlContrato({ minutos }: { readonly minutos: number | null }) {
  if (minutos === null) return <Etiqueta>Sin contrato puesto</Etiqueta>;
  return (
    <Etiqueta tono={elTono(minutos)}>
      <span className="tabular-nums">
        {minutos > 0 ? '+' : minutos < 0 ? '−' : ''}
        {comoSeLeenMinutos(Math.abs(minutos))}
      </span>
    </Etiqueta>
  );
}
