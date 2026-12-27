import { centimos, conSimbolo } from './dinero.ts';
import { plural } from './textos.ts';

/**
 * **Qué mirar hoy**, del plan de gestión (0232): lo que cambia lo que se gana y no necesita saber qué se ha
 * vendido. Lo del día a día (lo que caduca, lo que falta por llegar) es de `loDeHoy`, y no se repite aquí.
 *
 * Aquí no se lee nada: el servidor trae los números y esto decide si se dicen, y con qué palabras.
 */

/** Desde cuántos días sin contar el almacén se recuerda. */
export const DIAS_SIN_CONTAR = 10;

/** Un plato que deja unos céntimos menos no es una noticia: desde 20, y si es un 3 % o más de lo que dejaba. */
const DEJA_MENOS_DESDE = 20;
const PARTE_DE_LO_QUE_DEJABA = 0.03;

export interface LoQueSeSabeParaMirar {
  /** Lo que más ha subido, si algo ha subido. Nulo si no se ve lo que cuestan las compras. */
  readonly precios: {
    readonly cuantos: number;
    /** «Pulpo». */
    readonly producto: string;
    /** «14,20 → 17,90 €/kg». */
    readonly dePrecioAPrecio: string;
    /** Cuántos platos de la carta lo llevan. */
    readonly platos: number;
  } | null;
  /** El plato que más ha dejado de ganar en un mes, en céntimos y sin IVA. */
  readonly plato: {
    readonly id: string;
    readonly nombre: string;
    readonly deja: number;
    readonly antes: number;
    /** El tipo de IVA de la restauración, en fracción: para decir cuánto habría que subirlo. */
    readonly iva: number;
  } | null;
  /** Los días desde el último recuento. Nulo si no se ha contado nunca, o no le toca a quien mira. */
  readonly diasSinContar: number | null;
}

export interface CosaQueMirar {
  readonly id: 'precios' | 'plato' | 'contar';
  readonly titulo: string;
  readonly detalle: string;
  readonly boton: string;
  readonly ir: string;
}

const euros = (c: number) => conSimbolo(centimos(c));

/** «14,20 → 17,90 €/kg», dicho en una frase: «de 14,20 a 17,90 €/kg». */
export const deCuantoACuanto = (dePrecioAPrecio: string): string =>
  `de ${dePrecioAPrecio.replace(' → ', ' a ')}`;

export function queMirarHoy(sabe: LoQueSeSabeParaMirar): readonly CosaQueMirar[] {
  const salida: CosaQueMirar[] = [];
  const { precios, plato, diasSinContar } = sabe;

  if (precios !== null && precios.cuantos > 0) {
    salida.push({
      id: 'precios',
      titulo:
        precios.cuantos === 1
          ? 'Ha subido 1 precio'
          : `Han subido ${String(precios.cuantos)} precios`,
      detalle: [
        `${precios.producto}, ${deCuantoACuanto(precios.dePrecioAPrecio)}.`,
        precios.platos === 0
          ? null
          : `Lo ${precios.platos === 1 ? 'lleva' : 'llevan'} ${plural(precios.platos, 'plato', 'platos')} de tu carta.`,
      ]
        .filter((f): f is string => f !== null)
        .join(' '),
      boton: 'Ver',
      ir: '/almacen/compras/precios',
    });
  }

  if (plato !== null) {
    const menos = plato.antes - plato.deja;
    if (menos >= DEJA_MENOS_DESDE && menos >= plato.antes * PARTE_DE_LO_QUE_DEJABA) {
      salida.push({
        id: 'plato',
        titulo:
          plato.deja < 0
            ? `${plato.nombre}: ahora pierde ${euros(-plato.deja)}`
            : `${plato.nombre}: ya solo deja ${euros(plato.deja)}`,
        // Hacia arriba: con un céntimo menos no dejaría lo mismo.
        detalle: `Antes, ${euros(plato.antes)}. Para dejar lo mismo tendría que costar ${euros(
          Math.ceil(menos * (1 + plato.iva) - 1e-6),
        )} más.`,
        boton: 'Ver el plato',
        ir: `/escandallos/escandallos/carta?ficha=plato.${plato.id}`,
      });
    }
  }

  if (diasSinContar !== null && diasSinContar >= DIAS_SIN_CONTAR) {
    salida.push({
      id: 'contar',
      titulo: `Hace ${String(diasSinContar)} días que no se cuenta el almacén`,
      detalle: 'Sin contar no se sabe cuánto se ha gastado de verdad.',
      boton: 'Contar',
      ir: '/almacen/movimientos/inventario',
    });
  }
  return salida;
}
