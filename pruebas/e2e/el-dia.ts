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

/** La hora a la que corta la jornada un local que no ha dicho otra, como en las cuentas de las pruebas. */
const CORTE = 5;

/**
 * **La jornada de hoy**, o la de dentro (o hace) unas cuantas: hasta las 5:00 sigue siendo la de ayer.
 *
 * Es lo que Estook llama «hoy» en lo que se ficha y se cobra, y de ahí sale el mes de la nómina. Lo que se
 * compare con eso va con esta; lo que lleva la fecha de un papel (una compra, una factura), con `elDia`. Si
 * se cambian, la prueba falla de madrugada (lección 445).
 */
export function laJornada(desdeHoy = 0, ahora: Date = new Date(Date.now())): string {
  const hora = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(ahora),
  );
  return elDia(hora < CORTE ? desdeHoy - 1 : desdeHoy, ahora);
}
