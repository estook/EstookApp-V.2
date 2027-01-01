const HORA = new Intl.DateTimeFormat('es-ES', { hour: 'numeric', minute: '2-digit' });
const DIA = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' });

/** «hoy a las 21:40», «ayer a las 21:40», «el 3 de enero»: detrás de «Desde». Solo para leerlo. */
export function desdeCuando(iso: string | null, ahora = new Date(Date.now())): string | null {
  if (iso === null) return null;
  const fecha = new Date(iso);
  const ayer = new Date(ahora);
  ayer.setDate(ayer.getDate() - 1);
  if (fecha.toDateString() === ahora.toDateString()) return `hoy a las ${HORA.format(fecha)}`;
  if (fecha.toDateString() === ayer.toDateString()) return `ayer a las ${HORA.format(fecha)}`;
  return `el ${DIA.format(fecha)}`;
}
