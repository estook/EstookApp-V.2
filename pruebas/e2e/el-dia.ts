/**
 * El día de hoy en España, o el de dentro (o hace) unos cuantos.
 *
 * **Se cuentan días, no horas.** Sumar 24 horas por día se salta uno al cruzar el cambio de hora: el
 * 23-dic, entre las 23:00 y las 24:00, unas vacaciones de siete días salían de ocho (lección 373). Por
 * eso se suma desde el mediodía, que ningún cambio de hora saca de su día.
 */
export function elDia(desdeHoy = 0, ahora: Date = new Date(Date.now())): string {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(ahora);
  return new Date(Date.parse(`${hoy}T12:00:00Z`) + desdeHoy * 86_400_000)
    .toISOString()
    .slice(0, 10);
}
