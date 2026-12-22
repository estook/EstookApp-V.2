import { useSearchParams } from 'react-router-dom';
import { HorasDelMes } from './HorasDelMes.tsx';
import { Incidencias } from './Incidencias.tsx';
import { ResumenDelEquipo } from './ResumenDelEquipo.tsx';

/**
 * Equipo › Fichajes (0204): las horas del equipo y, dentro, **las incidencias** y **las horas del mes**.
 *
 * Incidencias fue un destino de Equipo desde la 0081. Con Nóminas eran cinco, y las incidencias son de
 * los fichajes: quien mira unas mira los otros. Lo de dentro va en la dirección (`?ver=incidencias`),
 * para que se pueda compartir y el botón de atrás vuelva a Fichajes.
 */
export function Fichajes() {
  const [parametros] = useSearchParams();
  const ver = parametros.get('ver');
  if (ver === 'incidencias') return <Incidencias />;
  if (ver === 'horas') return <HorasDelMes />;
  return <ResumenDelEquipo />;
}
