import { centimos, porCantidad } from '@estook/dominio';
import type { LineaLeidaDelAlbaran } from '../fogon/contrato.ts';
import type { PorRevisar } from './porRevisar.ts';

/** Una línea en la puerta: lo que se pidió y lo que se está apuntando que llega. */
export interface LineaAlRecibir {
  readonly clave: string;
  readonly lineaDePedidoId: string | null;
  readonly productoId: string;
  readonly producto: string;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly pesoVariable: boolean;
  /** En formatos. Nulo si no estaba en el pedido. */
  readonly pedida: number | null;
  readonly formatos: number;
  /** Para lo que va medido: lo que dice la báscula o el papel, escrito. */
  readonly kilos: string;
  /**
   * El papel lo da en kilos o en litros y no son cajas enteras: 12,5 kg de algo que viene en
   * cajas de 6. Se apunta medido, como lo que va a peso.
   */
  readonly medida?: boolean;
  /** Por formato, sin impuestos. */
  readonly precio: number | null;
  /** Lo que cobra la línea entera: en lo que va a peso, o leído del papel. */
  readonly importe: number | null;
  /** Viene a cero en el papel: sin precio, aunque el pedido lo tuviera. */
  readonly sinCargo?: boolean;
  readonly rechazada: boolean;
  readonly lote: string;
  readonly caducaEl: string;
  readonly nota: string;
  readonly conDetalle: boolean;
  /** Si la ha leído Fogón: lo que ponía, para compararlo y para no volver a preguntarlo. */
  readonly leido?: {
    readonly texto: string;
    readonly unidad: string;
    readonly delPapel: number | null;
    readonly porUnidad: number | null;
  };
}

/** Lo que se apunta medido, y no contado en cajas. */
export const vaMedida = (l: Pick<LineaAlRecibir, 'pesoVariable' | 'medida'>): boolean =>
  l.pesoVariable || l.medida === true;

/** «1,5» para el peso: como se escribe en la caja. */
export function enLetra(n: number): string {
  return String(Number(n.toFixed(3))).replace('.', ',');
}

/**
 * Una línea leída y clara, puesta en las de la puerta (0098 y 0199, apartado 18).
 *
 *   · **Lo que estaba en el pedido** se rellena con lo que dice el papel: cuántos, lo que
 *     cobra (solo a quien edita precios), el lote y la caducidad.
 *   · **Lo que no estaba** se añade como línea nueva.
 *
 * Nada de esto se apunta: la persona lo mira y pulsa «Apuntar lo que ha llegado».
 */
export function conLaLeida(
  antes: readonly LineaAlRecibir[],
  yaPuestas: ReadonlySet<string>,
  l: LineaLeidaDelAlbaran & { readonly sinCargo?: boolean },
  clave: string,
  editaPrecios: boolean,
): { readonly lineas: LineaAlRecibir[]; readonly puesta: string } | null {
  const producto = l.producto;
  if (producto === null || l.formatos === null) return null;
  const cantidad = l.cantidad ?? l.formatos * producto.factor;
  const importe = editaPrecios ? (l.importeCentimos ?? null) : null;
  const precio =
    importe !== null && l.formatos > 0 ? porCantidad(centimos(importe), 1 / l.formatos) : null;
  const medida = !producto.pesoVariable && !Number.isInteger(Number(l.formatos.toFixed(4)));
  const sinCargo = l.sinCargo === true;
  const lote = l.lote ?? '';
  const caducaEl = l.caducaEl ?? '';
  const leido =
    l.unidad === undefined || l.texto.trim() === ''
      ? {}
      : {
          leido: {
            texto: l.texto.trim(),
            unidad: l.unidad,
            delPapel: l.cantidadDelPapel ?? null,
            porUnidad: l.porUnidad ?? null,
          },
        };

  const lineas = [...antes];
  const donde = lineas.findIndex((x) => x.productoId === producto.id && !yaPuestas.has(x.clave));
  const ya = lineas[donde];
  if (ya !== undefined) {
    lineas[donde] = {
      ...ya,
      ...leido,
      medida,
      formatos: l.formatos,
      kilos: enLetra(cantidad),
      sinCargo,
      precio: sinCargo ? null : (precio ?? ya.precio),
      importe: importe ?? ya.importe,
      lote: lote === '' ? ya.lote : lote,
      caducaEl: caducaEl === '' ? ya.caducaEl : caducaEl,
      conDetalle: ya.conDetalle || lote !== '' || caducaEl !== '',
    };
    return { lineas, puesta: ya.clave };
  }
  lineas.push({
    clave,
    ...leido,
    lineaDePedidoId: null,
    productoId: producto.id,
    producto: producto.nombre,
    formato: producto.formato,
    factor: producto.factor,
    unidadDeUso: producto.unidadDeUso,
    pesoVariable: producto.pesoVariable,
    medida,
    pedida: null,
    formatos: l.formatos,
    kilos: enLetra(cantidad),
    sinCargo,
    precio,
    importe,
    rechazada: false,
    lote,
    caducaEl,
    nota: '',
    conDetalle: lote !== '' || caducaEl !== '',
  });
  return { lineas, puesta: clave };
}

/**
 * Lo del pedido que no sale en el papel: **se marca y no se toca**. Puede que la foto no
 * llegue a todo, y quitarlo sin decir nada sería apuntar de menos.
 */
export function lasQueNoSalen(
  lineas: readonly LineaAlRecibir[],
  deFogon: ReadonlySet<string>,
  porRevisar: readonly PorRevisar[],
): ReadonlySet<string> {
  // Si no ha casado nada, no se marca nada: la foto no era de esto.
  if (deFogon.size === 0) return new Set();
  const pendientes = new Set(porRevisar.map((p) => p.producto?.id));
  return new Set(
    lineas
      .filter(
        (l) => l.lineaDePedidoId !== null && !deFogon.has(l.clave) && !pendientes.has(l.productoId),
      )
      .map((l) => l.clave),
  );
}

/** Lo que se toca a mano ya no es lo que ponía el papel: ni su importe ni lo que se aprende. */
export function tocada(l: LineaAlRecibir, que: Partial<LineaAlRecibir>): LineaAlRecibir {
  const nueva = { ...l, ...que };
  const otraCantidad = 'formatos' in que || 'kilos' in que;
  return {
    ...nueva,
    importe: !vaMedida(l) && (otraCantidad || 'precio' in que) ? null : nueva.importe,
    ...(otraCantidad && l.leido !== undefined ? { leido: { ...l.leido, porUnidad: null } } : {}),
  };
}
