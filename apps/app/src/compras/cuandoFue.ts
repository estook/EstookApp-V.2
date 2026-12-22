import { cuandoCae, diasEntre, fechaOperativa } from '@estook/dominio';
import { comoSeLeeLaFecha } from '../almacen/contrato.ts';

/** «Hoy», «Ayer», «Jueves», «12 dic». Como se habla de una compra de hace poco. */
export function cuandoFue(fecha: string, hoy: string): string {
  const dias = diasEntre(fechaOperativa(fecha), fechaOperativa(hoy));
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (dias > 1 && dias < 7) {
    const dia = new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', {
      weekday: 'long',
      timeZone: 'UTC',
    });
    return dia.charAt(0).toUpperCase() + dia.slice(1);
  }
  return comoSeLeeLaFecha(fecha);
}

/** «Hoy a las 10:52», «Ayer a las 9:05». En la hora de este aparato, que es donde se dejó. */
export function cuandoSeDejo(en: string, ahora = new Date(Date.now())): string {
  const antes = new Date(en);
  const dia = (d: Date) =>
    `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hora = `${String(antes.getHours())}:${String(antes.getMinutes()).padStart(2, '0')}`;
  return `${cuandoFue(dia(antes), dia(ahora))} a las ${hora}`;
}

/**
 * Un día de entrega, en corto: «Mañana · martes 22», «Jueves · 24 de diciembre».
 * `frase` es como se dice dentro de una frase: «llega mañana», «llega el jueves».
 */
export function diaEnCorto(
  fecha: string,
  hoy: string,
): {
  readonly dia: string;
  readonly resto: string;
  readonly restoCorto: string;
  readonly entero: string;
  readonly frase: string;
} {
  const como = (opciones: Intl.DateTimeFormatOptions) =>
    new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', { ...opciones, timeZone: 'UTC' });
  const semana = como({ weekday: 'long' });
  const numero = como({ day: 'numeric' });
  const frase = cuandoCae(fechaOperativa(fecha), fechaOperativa(hoy));
  const entero = `${semana} ${como({ day: 'numeric', month: 'long' })}`;
  const cerca = frase === 'hoy' || frase === 'mañana' || frase === 'ayer';
  return cerca
    ? {
        dia: frase.charAt(0).toUpperCase() + frase.slice(1),
        resto: `${semana} ${numero}`,
        restoCorto: `${semana} ${numero}`,
        entero,
        frase,
      }
    : {
        dia: semana.charAt(0).toUpperCase() + semana.slice(1),
        resto: como({ day: 'numeric', month: 'long' }),
        restoCorto: como({ day: 'numeric', month: 'short' }),
        entero,
        frase,
      };
}
