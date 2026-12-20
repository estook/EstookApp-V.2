/**
 * De lo escrito en un albarán a un número o una fecha (0199, apartado 18). La IA copia la
 * cifra **como texto, tal cual**; aquí se entiende, y lo que puede ser dos cosas se dice.
 */

/**
 * Los números que puede ser lo escrito, el más probable primero. «1.250» puede ser mil
 * doscientos cincuenta (lo normal aquí) o 1,25 (una báscula que escribe con punto): se
 * devuelven los dos, y **lo decide la cuenta de la línea**, no un supuesto.
 */
export function losNumerosDe(escrito: string): readonly number[] {
  const limpio = escrito.replace(/[^\d.,-]/g, '');
  const signo = /^-|-$/.test(limpio) ? -1 : 1;
  const solo = limpio.replace(/-/g, '').replace(/[.,]+$/, '');
  if (!/\d/.test(solo)) return [];
  const dar = (texto: string): readonly number[] => {
    const n = Number(texto);
    return Number.isFinite(n) ? [n === 0 ? 0 : signo * n] : [];
  };
  const coma = solo.lastIndexOf(',');
  const punto = solo.lastIndexOf('.');
  if (coma >= 0 && punto >= 0) {
    const decimal = coma > punto ? ',' : '.';
    const miles = decimal === ',' ? '.' : ',';
    return dar(solo.split(miles).join('').replace(decimal, '.'));
  }
  if (coma >= 0) {
    const trozos = solo.split(',');
    return dar(trozos.join(trozos.length === 2 ? '.' : ''));
  }
  if (punto < 0) return dar(solo);
  const trozos = solo.split('.');
  if (trozos.length > 2) return dar(trozos.join(''));
  const enteros = trozos[0] ?? '';
  const decimales = trozos[1] ?? '';
  if (decimales.length === 3 && /^[1-9]\d{0,2}$/.test(enteros)) {
    return [...dar(enteros + decimales), ...dar(`${enteros}.${decimales}`)];
  }
  return dar(`${enteros === '' ? '0' : enteros}.${decimales}`);
}

/** El número más probable, o nulo. */
export function elNumero(escrito: string): number | null {
  return losNumerosDe(escrito)[0] ?? null;
}

function unDia(ano: number, mes: number, dia: number): string | null {
  const fecha = new Date(Date.UTC(ano < 100 ? 2000 + ano : ano, mes - 1, dia));
  if (fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return null;
  return fecha.toISOString().slice(0, 10);
}

/**
 * Una fecha como se escribe aquí, el día primero («02/11/26», «2-11-2026»), en AAAA-MM-DD.
 * «11/2026» en un envase vale hasta el último día de ese mes. Nulo si no se entiende.
 */
export function laFechaDe(escrito: string): string | null {
  const t = escrito.trim();
  const alReves = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (alReves !== null) return unDia(Number(alReves[1]), Number(alReves[2]), Number(alReves[3]));
  const entera = /^(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4}|\d{2})$/.exec(t);
  if (entera !== null) return unDia(Number(entera[3]), Number(entera[2]), Number(entera[1]));
  const mes = /^(\d{1,2})\s*[/.-]\s*(\d{4})$/.exec(t);
  if (mes === null) return null;
  const cual = Number(mes[1]);
  if (cual < 1 || cual > 12) return null;
  return new Date(Date.UTC(Number(mes[2]), cual, 0)).toISOString().slice(0, 10);
}
