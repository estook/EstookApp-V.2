import { diasEntre, fechaOperativa } from '@estook/dominio';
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
