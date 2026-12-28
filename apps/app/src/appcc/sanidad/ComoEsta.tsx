import { PastillaDelAppcc } from '@estook/appcc';
import type { ComoEstaElPapel } from '@estook/dominio';
import { IconoAtencion, IconoHecho, IconoReloj } from '@estook/iconos';

/** Cómo está un papel, en su pastilla: en Papeles y en el Centro de control. */

// eslint-disable-next-line react-refresh/only-export-components -- la frase de su pastilla.
export const enDias = (dias: number) =>
  dias === 0 ? 'menos de un día' : `${String(dias)} ${dias === 1 ? 'día' : 'días'}`;

export const AlDia = () => (
  <PastillaDelAppcc tono="bien" icono={<IconoHecho size={14} />}>
    Al día
  </PastillaDelAppcc>
);

export function ComoEsta({ estado }: { readonly estado: ComoEstaElPapel }) {
  switch (estado.como) {
    case 'al_dia':
      return <AlDia />;
    case 'caduca':
      return (
        <PastillaDelAppcc tono="ojo" icono={<IconoReloj size={14} />}>
          {estado.dias === 0 ? 'Hoy' : enDias(estado.dias)}
        </PastillaDelAppcc>
      );
    case 'caducado':
      return (
        <PastillaDelAppcc tono="mal" icono={<IconoAtencion size={14} />}>
          Caducado
        </PastillaDelAppcc>
      );
    case 'falta':
      return (
        <PastillaDelAppcc tono="mal" icono={<IconoAtencion size={14} />}>
          Falta
        </PastillaDelAppcc>
      );
    case 'sin_poner':
      return <PastillaDelAppcc tono="nada">Sin poner</PastillaDelAppcc>;
  }
}
