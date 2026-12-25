/** El día de las reservas: en letra, y el de antes o el siguiente. */

export function masDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

export function elDiaEnLetra(fecha: string, hoy: string): string {
  // Mientras llegan las reservas, aún no se sabe qué día es para el local (0219).
  if (fecha === '') return 'Hoy';
  const texto = new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const dicho = `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
  if (hoy === '') return dicho;
  if (fecha === hoy) return `Hoy, ${texto}`;
  if (fecha === masDias(hoy, 1)) return `Mañana, ${texto}`;
  return dicho;
}
