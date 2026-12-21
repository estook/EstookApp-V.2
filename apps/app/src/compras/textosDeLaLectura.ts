import { centimos, conSimbolo, type DudaDeLaLinea, type DudaDelPapel } from '@estook/dominio';

/**
 * Lo que se dice de cada duda de lo leído (0199, apartados 18 y 21), en un solo sitio: lo usan la
 * revisión de lo que llega con pedido y la de la compra fila a fila.
 */

export const POR_QUE: Readonly<Partial<Record<DudaDeLaLinea, string>>> = {
  no_se_lee: 'No se lee bien.',
  cuenta: 'Cantidad por precio no da el importe del papel.',
  sin_comprobar: 'El papel no trae con qué comprobarlo.',
  precio_raro: 'El precio no se parece al de siempre: mira la cantidad y la unidad.',
  cantidad_rara: 'Es mucho más de lo que suele llegar.',
  unidad: 'No salen cajas enteras.',
  iva: 'No se sabe su IVA: el precio no se coge del papel.',
  sin_cargo: 'Viene sin cargo: se apunta sin precio.',
  caducidad: 'La caducidad no se entiende o ya ha pasado: ponla tú en la lista.',
};

export const DEL_PAPEL: Readonly<Record<Exclude<DudaDelPapel, 'suma'>, string>> = {
  sin_importes: 'El papel no trae importes: no se puede comprobar solo.',
  sin_total: 'No sale el total: puede faltar alguna línea.',
  faltan_hojas: 'El papel tiene más hojas: falta lo que traen.',
  iva: 'No se sabe si los precios llevan el IVA: no se cogen del papel.',
  no_es_un_albaran: 'No parece un albarán.',
  dos_papeles: 'Las hojas son de dos papeles distintos: súbelos por separado.',
};

export function loQueDiceLaSuma(diferencia: number | null | undefined): string {
  if (diferencia === null || diferencia === undefined || diferencia === 0) {
    return 'Lo leído no suma lo mismo que el papel.';
  }
  const cuanto = conSimbolo(centimos(Math.abs(diferencia)));
  return `Lo leído suma ${cuanto} ${diferencia > 0 ? 'menos' : 'más'} que el papel.`;
}
