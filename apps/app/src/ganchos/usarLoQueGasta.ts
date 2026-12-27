import { loQueGastaEnPalabras, type QueSeLePide } from '@estook/dominio';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Lo que gasta pedirle algo a Fogón, como lo cuenta su plan: créditos, o fotos y preguntas (0232). */
export function usarLoQueGasta(): (que: QueSeLePide, fotos?: number) => string {
  const { yo } = usarSesion();
  const enGestion = yo?.cuenta?.enGestion === true;
  return (que, fotos = 1) => loQueGastaEnPalabras(que, enGestion, fotos);
}
