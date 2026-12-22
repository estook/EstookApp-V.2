import { IconoCalendario } from '@estook/iconos';
import { PastillaQueSeDespliega } from '../piezas/pastillas.tsx';
import type { PeriodoDelEquipo } from './elPeriodo.ts';

const PERIODOS = [
  { valor: 'semana', texto: 'Esta semana' },
  { valor: 'mes', texto: 'Este mes' },
  { valor: '30', texto: '30 días' },
] as const;

export function ElegirElPeriodo({
  periodo,
  ancha = false,
  alElegir,
}: {
  readonly periodo: PeriodoDelEquipo;
  readonly ancha?: boolean;
  readonly alElegir: (periodo: PeriodoDelEquipo) => void;
}) {
  return (
    <PastillaQueSeDespliega
      etiqueta="Periodo"
      icono={<IconoCalendario size={17} />}
      valor={periodo}
      opciones={PERIODOS}
      ancha={ancha}
      alElegir={alElegir}
    />
  );
}
