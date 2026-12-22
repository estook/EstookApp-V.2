import { Etiqueta } from '@estook/ui';
import { comoSeLeenMinutos } from './contrato.ts';

/** «+3 h 14 min»: de más, en su sitio o de menos, frente a lo que pide su contrato. */
export function FrenteAlContrato({ minutos }: { readonly minutos: number | null }) {
  if (minutos === null) return <Etiqueta>Sin contrato puesto</Etiqueta>;
  // Con una hora de margen: nadie ficha al minuto.
  const tono = minutos > 60 ? 'atencion' : minutos < -60 ? 'neutro' : 'bien';
  return (
    <Etiqueta tono={tono}>
      <span className="tabular-nums">
        {minutos > 0 ? '+' : minutos < 0 ? '−' : ''}
        {comoSeLeenMinutos(Math.abs(minutos))}
      </span>
    </Etiqueta>
  );
}
