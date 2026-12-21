import {
  centimos,
  cuantoTrae,
  entreFactor,
  porCantidad,
  type Centimos,
  nombreDeLaUnidad,
  type CuantoTrae,
  type DudaDeLaLinea,
} from '@estook/dominio';
import type { ProductoEnLista } from '../almacen/contrato.ts';
import type { AlbaranLeido, LineaLeidaDelAlbaran, ProductoLeido } from '../fogon/contrato.ts';
import { enLetra } from './albaranDeFogon.ts';

/**
 * Cada línea del papel, en su fila (0199, apartado 21; la maqueta aprobada
 * `docs/maquetas/compras-revisar-fila-a-fila.html`).
 *
 * **La IA copia, Estook calcula y una persona confirma.** Aquí están las cuentas de una fila, sin
 * pantalla, para probarlas una a una:
 *
 *   · **Qué entra**: un número y su unidad. La unidad se puede cambiar: la del almacén (kg, l,
 *     ud), la de su formato («caja de 5 kg») o la del papel («malla (2 kg)»). La leche que se
 *     guarda en packs de 12 y llega en bricks sueltos entra en litros.
 *   · **El precio**, por esa unidad y editable: una IA puede leer un 7 donde pone un 1. Si el
 *     papel trae el importe de la línea, **la cuenta se comprueba**: cuánto × precio tiene que
 *     dar el importe. Si no da, la fila se pone en naranja y no está lista hasta que una persona
 *     usa el que cuadra o escribe el suyo.
 *   · **Lista** solo con su producto, confirmada, con cuánto entra y sin nada por contestar.
 */

/** Un producto de Estook al que puede ir la línea. */
export interface ProductoDeLaFila extends ProductoLeido {
  readonly hay?: number;
  readonly precioCentimos?: number | null;
}

/** Una unidad en que se puede decir cuánto llega, y cuánto es en la unidad de uso. */
export interface UnidadDeLaFila {
  readonly nombre: string;
  readonly factor: number;
}

export interface FilaDelAlbaran {
  readonly clave: string;
  /** Lo que pone el papel. No se toca. */
  readonly texto: string;
  /** Cuánto pone el papel y en qué: «3 CJ». */
  readonly cantidadDelPapel: number | null;
  readonly unidadDelPapel: string;
  /** Cuánto trae cada unidad del papel, en la unidad de uso del producto leído. */
  readonly porUnidad: number | null;
  readonly puedeTraer: readonly number[];
  /** Lo que cobra la línea según el papel, sin IVA. Solo si se puede fiar de él. */
  readonly importeDelPapel: number | null;
  /** Lo que cuesta cada unidad del papel, sin IVA. */
  readonly precioDelPapel: number | null;
  readonly nombrePropuesto: string | null;
  readonly dudas: readonly DudaDeLaLinea[];
  readonly lote: string | null;
  readonly caducaEl: string | null;
  /** Lo vio Estook claro: se puede dar por buena con las demás correctas. */
  readonly segura: boolean;

  // ── Lo que decide la persona ──
  readonly producto: ProductoDeLaFila | null;
  /** Creado aquí mismo, desde esta fila. */
  readonly nuevo: boolean;
  /** Ha dicho «Es correcto», o ha elegido el producto ella. */
  readonly confirmada: boolean;
  readonly quitada: boolean;
  readonly unidades: readonly UnidadDeLaFila[];
  readonly unidad: UnidadDeLaFila | null;
  /** Cuánto llega, en la unidad elegida. */
  readonly cuanto: number | null;
  /** Céntimos por la unidad elegida, sin IVA. */
  readonly precio: number | null;
  /** Lo ha escrito una persona: manda sobre la cuenta. */
  readonly precioAMano: boolean;
  /** Se ha puesto el que cuadra con el papel, con «Usar…». */
  readonly precioUsado?: boolean;
  /** Falta saber cuánto trae cada unidad del papel: «¿Cuántos kg trae cada malla?». */
  readonly faltaCuantoTrae: boolean;
}

/** «Caja de 5 kg» → «caja de 5 kg»; «Malla» → «malla (2 kg)». */
function nombreDelFormato(formato: string, factor: number, uso: string): string {
  const empieza = formato.charAt(0).toLowerCase() + formato.slice(1);
  return /\d/.test(formato) ? empieza : `${empieza} (${enLetra(factor)} ${uso})`;
}

/** La unidad del papel con lo que trae: «malla (2 kg)». */
export function unidadDelPapel(unidad: string, porUnidad: number, uso: string): UnidadDeLaFila {
  const nombre = nombreDeLaUnidad(unidad) ?? (unidad.trim().toLowerCase() || 'unidad');
  return { nombre: `${nombre} (${enLetra(porUnidad)} ${uso})`, factor: porUnidad };
}

/** En qué se puede decir cuánto llega de ese producto: la de uso, su formato y la del papel. */
export function lasUnidades(
  producto: ProductoLeido,
  papel: { readonly unidad: string; readonly porUnidad: number | null },
): UnidadDeLaFila[] {
  const uso = producto.unidadDeUso;
  const todas: UnidadDeLaFila[] = [{ nombre: uso, factor: 1 }];
  if (producto.factor !== 1) {
    todas.push({
      nombre: nombreDelFormato(producto.formato ?? 'Formato', producto.factor, uso),
      factor: producto.factor,
    });
  }
  if (papel.porUnidad !== null && !todas.some((u) => u.factor === papel.porUnidad)) {
    todas.push(unidadDelPapel(papel.unidad, papel.porUnidad, uso));
  }
  return todas;
}

/** Dos números de céntimos que deberían ser el mismo, con lo que redondea cada precio. */
function margen(cuanto: number): number {
  return Math.max(1, Math.ceil(cuanto / 2));
}

/**
 * Lo que vale el producto por su unidad de uso, según el papel. Nulo si el papel no lo dice.
 *
 * **Primero el precio que pone el papel**, y no el que sale del importe: así, si la IA lo ha leído
 * mal, la cuenta no cuadra con el importe y la fila lo dice. Sacarlo del importe lo taparía.
 */
function porUnidadDeUso(f: {
  readonly importeDelPapel: number | null;
  readonly precioDelPapel: number | null;
  readonly porUnidad: number | null;
  readonly cantidadDeUso: number | null;
}): { readonly cobra: Centimos; readonly entre: number } | null {
  if (f.precioDelPapel !== null && f.porUnidad !== null && f.porUnidad > 0) {
    return { cobra: centimos(f.precioDelPapel), entre: f.porUnidad };
  }
  if (f.importeDelPapel !== null && f.cantidadDeUso !== null && f.cantidadDeUso > 0) {
    return { cobra: centimos(f.importeDelPapel), entre: f.cantidadDeUso };
  }
  return null;
}

/** Lo que trae cada unidad del papel para ese producto: la misma cuenta que hace la API al leer. */
function loQueTrae(f: FilaDelAlbaran, producto: ProductoDeLaFila): CuantoTrae {
  return cuantoTrae(
    { texto: f.texto, unidad: f.unidadDelPapel, bultos: '' },
    { ...producto, precioCentimos: producto.precioCentimos ?? null },
    f.cantidadDelPapel,
    f.precioDelPapel,
  );
}

/** Pone el producto en la fila: sus unidades, cuánto llega y a cuánto, con lo que dice el papel. */
function conElProducto(
  f: FilaDelAlbaran,
  producto: ProductoDeLaFila,
  cantidadDeUso: number | null,
  trae: CuantoTrae,
): FilaDelAlbaran {
  const porUnidad = trae.porUnidad;
  const unidades = lasUnidades(producto, { unidad: f.unidadDelPapel, porUnidad });
  const delPapel = porUnidad === null ? undefined : unidades.find((u) => u.factor === porUnidad);
  // No se sabe cuánto trae cada una («3 mallas»): se pregunta, con lo que podría traer.
  const faltaCuantoTrae =
    porUnidad === null &&
    cantidadDeUso === null &&
    f.cantidadDelPapel !== null &&
    trae.puedeTraer.length > 0;

  let unidad: UnidadDeLaFila | null = unidades[0] ?? null;
  let cuanto: number | null = cantidadDeUso;
  if (delPapel !== undefined && f.cantidadDelPapel !== null) {
    unidad = delPapel;
    cuanto = f.cantidadDelPapel;
  } else if (faltaCuantoTrae) {
    cuanto = f.cantidadDelPapel;
  }
  const deUso =
    faltaCuantoTrae || cuanto === null || unidad === null ? null : cuanto * unidad.factor;
  const precioDeUso = faltaCuantoTrae
    ? null
    : porUnidadDeUso({
        importeDelPapel: f.importeDelPapel,
        precioDelPapel: f.precioDelPapel,
        porUnidad,
        cantidadDeUso: deUso,
      });
  return {
    ...f,
    producto,
    porUnidad,
    puedeTraer: trae.puedeTraer,
    unidades,
    unidad,
    cuanto,
    precio:
      precioDeUso === null || unidad === null
        ? null
        : entreFactor(precioDeUso.cobra, precioDeUso.entre / unidad.factor),
    precioAMano: false,
    faltaCuantoTrae,
  };
}

/** Una línea leída, en su fila. */
export function laFila(
  l: LineaLeidaDelAlbaran,
  clave: string,
  laSumaCuadra: boolean,
): FilaDelAlbaran {
  const dudas = l.dudas ?? [];
  const producto = l.producto ?? l.quiza ?? null;
  // Si la cuenta no sale y el papel tampoco suma, el importe puede ser el que está mal leído.
  const importeSeguro = laSumaCuadra || !(dudas.includes('cuenta') || dudas.includes('no_se_lee'));
  const sinCargo = dudas.includes('sin_cargo');
  const base: FilaDelAlbaran = {
    clave,
    texto: l.texto.trim(),
    cantidadDelPapel: l.cantidadDelPapel ?? null,
    unidadDelPapel: l.unidad ?? '',
    porUnidad: l.porUnidad ?? null,
    puedeTraer: l.puedeTraer ?? [],
    importeDelPapel: sinCargo ? 0 : importeSeguro ? (l.importeCentimos ?? null) : null,
    precioDelPapel: sinCargo ? 0 : (l.precioDelPapelCentimos ?? null),
    nombrePropuesto: l.nombrePropuesto ?? null,
    dudas,
    lote: l.lote,
    caducaEl: l.caducaEl,
    segura: l.producto !== null && dudas.length === 0,
    producto: null,
    nuevo: false,
    confirmada: false,
    // Una devolución no entra en el almacén: se enseña tachada, y se puede deshacer.
    quitada: dudas.includes('devolucion'),
    unidades: [],
    unidad: null,
    cuanto: null,
    precio: null,
    precioAMano: false,
    faltaCuantoTrae: false,
  };
  if (producto === null) return base;
  const deUso = l.cantidad ?? (l.formatos === null ? null : l.formatos * producto.factor);
  return conElProducto(base, producto, deUso, {
    porUnidad: base.porUnidad,
    puedeTraer: base.puedeTraer,
  });
}

/** Otro producto, elegido o creado por la persona: queda confirmado. */
export function conOtroProducto(
  f: FilaDelAlbaran,
  producto: ProductoDeLaFila,
  nuevo = false,
): FilaDelAlbaran {
  if (f.producto?.id === producto.id && !nuevo) return { ...f, confirmada: true, quitada: false };
  const conEse = { ...f, nuevo };
  return {
    ...conElProducto(conEse, producto, null, loQueTrae(conEse, producto)),
    confirmada: true,
    quitada: false,
    segura: false,
  };
}

/** Lo que trae cada unidad del papel, contestado: «2 kg cada malla». */
export function traeCadaUna(f: FilaDelAlbaran, porUnidad: number): FilaDelAlbaran {
  if (f.producto === null) return f;
  return conElProducto(f, f.producto, null, { porUnidad, puedeTraer: [] });
}

/** «Otro peso»: se dice cuánto ha llegado, en la unidad de uso. */
export function cuantoAMano(f: FilaDelAlbaran): FilaDelAlbaran {
  return { ...f, faltaCuantoTrae: false, unidad: f.unidades[0] ?? null, cuanto: null };
}

/**
 * Cuánto ha llegado, escrito por la persona. Si el papel solo dice lo que cobra la línea (lo que
 * pesa la báscula), el precio por unidad es esa cuenta: lo que cobra entre lo que ha llegado.
 */
export function conCuanto(f: FilaDelAlbaran, cuanto: number | null): FilaDelAlbaran {
  const sinPrecio = f.precio === null && !f.precioAMano;
  const precio =
    sinPrecio && f.importeDelPapel !== null && cuanto !== null && cuanto > 0
      ? entreFactor(centimos(f.importeDelPapel), cuanto)
      : f.precio;
  return { ...f, cuanto, precio };
}

/** Otra unidad para el mismo número: el precio sigue siendo el mismo por kilo o por litro. */
export function conOtraUnidad(f: FilaDelAlbaran, unidad: UnidadDeLaFila): FilaDelAlbaran {
  const antes = f.unidad;
  const precio =
    f.precio === null || antes === null
      ? null
      : entreFactor(centimos(f.precio), antes.factor / unidad.factor);
  return { ...f, unidad, precio };
}

/** La siguiente unidad, al tocarla. */
export function laSiguienteUnidad(f: FilaDelAlbaran): FilaDelAlbaran {
  if (f.unidades.length < 2) return f;
  const ahora = f.unidades.findIndex((u) => u.factor === f.unidad?.factor);
  const siguiente = f.unidades[(ahora + 1) % f.unidades.length];
  return siguiente === undefined ? f : conOtraUnidad(f, siguiente);
}

/** Cuánto entra, en la unidad de uso. Nulo si falta saberlo. */
export function cuantoEntra(f: FilaDelAlbaran): number | null {
  if (f.faltaCuantoTrae || f.cuanto === null || f.unidad === null) return null;
  return f.cuanto * f.unidad.factor;
}

/** Lo que cobra la línea, sin IVA. Nulo: sin precio. */
export function loQueCobra(f: FilaDelAlbaran): number | null {
  if (f.precio === null || f.cuanto === null || f.faltaCuantoTrae) return null;
  return porCantidad(centimos(f.precio), f.cuanto);
}

/**
 * El precio que haría cuadrar la línea con el importe del papel, si no cuadra. Nulo: cuadra, o
 * no hay con qué compararlo. Lo mira también con un precio escrito a mano: se avisa igual.
 */
export function elPrecioDelPapel(f: FilaDelAlbaran): number | null {
  if (f.importeDelPapel === null || f.cuanto === null || f.cuanto <= 0) return null;
  if (f.faltaCuantoTrae) return null;
  const cobra = loQueCobra(f);
  if (cobra !== null && Math.abs(cobra - f.importeDelPapel) <= margen(f.cuanto)) return null;
  return entreFactor(centimos(f.importeDelPapel), f.cuanto);
}

/**
 * El que no deja seguir: el leído por la IA que no cuadra con el papel. Si lo ha escrito una
 * persona, manda ella (lo mal leído puede ser el total del papel): se avisa, pero no se frena.
 */
export function elPrecioQueCuadra(f: FilaDelAlbaran): number | null {
  return f.precioAMano ? null : elPrecioDelPapel(f);
}

/** Lista para registrar: con su producto, confirmada, con cuánto entra y la cuenta en orden. */
export function estaLista(f: FilaDelAlbaran): boolean {
  if (f.quitada) return true;
  const entra = cuantoEntra(f);
  return (
    f.producto !== null &&
    f.confirmada &&
    entra !== null &&
    entra > 0 &&
    elPrecioQueCuadra(f) === null
  );
}

/** Las que se pueden dar por buenas de una vez: las que Estook vio claras y cuadran. */
export function sePuedeDarPorBuena(f: FilaDelAlbaran): boolean {
  return f.segura && !f.confirmada && !f.quitada && estaLista({ ...f, confirmada: true });
}

/** Cómo va el precio frente al último: «Antes 13,90 €» y cuánto ha cambiado. */
export function comoVaElPrecio(f: FilaDelAlbaran): {
  readonly antes: number | null;
  readonly cambio: number | null;
} {
  const p = f.producto;
  if (p === null || f.nuevo || f.precio === null || f.unidad === null) {
    return { antes: null, cambio: null };
  }
  const ultimo = p.precioCentimos ?? null;
  if (ultimo === null || ultimo <= 0 || p.factor <= 0) return { antes: null, cambio: null };
  const antes = entreFactor(centimos(ultimo), p.factor / f.unidad.factor);
  // Un porcentaje entero, para leerlo: «+9 %».
  const cambio = Number((((f.precio - antes) / antes) * 100).toFixed(0));
  return { antes, cambio };
}

/** Lo que se manda a `recibir_albaran` por cada fila que entra. */
export function paraRegistrar(f: FilaDelAlbaran): Record<string, unknown> | null {
  const cantidad = cuantoEntra(f);
  if (f.quitada || f.producto === null || cantidad === null) return null;
  const cobra = loQueCobra(f);
  return {
    producto_id: f.producto.id,
    cantidad: Number(cantidad.toFixed(3)),
    ...(f.producto.pesoVariable
      ? {}
      : { formatos: Number((cantidad / f.producto.factor).toFixed(3)) }),
    // Lo que cobra la línea entera: si cuadra con el papel, el del papel, al céntimo.
    ...(cobra === null
      ? {}
      : {
          importe_centimos:
            !f.precioAMano && f.importeDelPapel !== null && elPrecioQueCuadra(f) === null
              ? f.importeDelPapel
              : cobra,
        }),
    ...(f.lote === null ? {} : { lote: f.lote }),
    ...(f.caducaEl === null ? {} : { caduca_el: f.caducaEl }),
    leido: {
      texto: f.texto.slice(0, 200),
      unidad: f.unidadDelPapel.slice(0, 20),
      // Lo que trae cada unidad del papel, si se ha dicho en esa unidad: se aprende para la próxima.
      por_unidad:
        f.unidad !== null && f.cantidadDelPapel !== null && f.cuanto === f.cantidadDelPapel
          ? f.unidad.factor
          : null,
    },
  };
}

/** Un producto de la lista de Almacén, como lo usa la fila. */
export const comoProductoDeLaFila = (p: ProductoEnLista): ProductoDeLaFila => ({
  id: p.id,
  nombre: p.nombre,
  formato: p.formato,
  factor: p.factor,
  unidadDeUso: p.unidadDeUso,
  pesoVariable: p.pesoVariable,
  hay: p.cantidad,
  precioCentimos: p.precioCentimos ?? null,
});

/** «Pescados Norte · albarán 2231 · 20 de diciembre»: el tique, dicho como tique. */
export function loQueEsElPapel(proveedor: string, leido: AlbaranLeido): string {
  const papel =
    leido.papel === 'tique' ? 'tique' : leido.papel === 'factura' ? 'factura' : 'albarán';
  const fecha =
    leido.fecha === null
      ? null
      : new Date(`${leido.fecha}T12:00:00`).toLocaleDateString('es-ES', {
          day: 'numeric',
          month: 'long',
        });
  return [proveedor, `${papel}${leido.numero === null ? '' : ` ${leido.numero}`}`, fecha]
    .filter((x): x is string => x !== null && x !== '')
    .join(' · ');
}
