import {
  conDebajo,
  paginaDelDocumento,
  unaTabla,
  unParrafo,
  unTitulo,
  type MarcaDelDocumento,
} from './base.ts';

/**
 * El pedido a un proveedor, en papel (0199, 24): lo que se le manda a quien no tiene WhatsApp
 * ni correo, o lo que se le da al comercial cuando pasa.
 *
 * **Sin un precio**, como el mensaje: los precios de compra no salen del local. Aquí no entran
 * ni para no enseñarlos.
 */
export interface DatosDelPedido {
  readonly marca: MarcaDelDocumento;
  readonly hechoEl: string;
  readonly numero: number;
  readonly proveedor: string;
  /** «martes 22 de diciembre de 2026», o nulo si no se ha dicho el día. */
  readonly llega: string | null;
  readonly notas: string | null;
  readonly lineas: readonly {
    readonly producto: string;
    /** «3 × Caja de 5 kg». Ya escrita. */
    readonly cantidad: string;
    readonly nota: string | null;
  }[];
}

export function documentoDelPedido(datos: DatosDelPedido): string {
  return paginaDelDocumento({
    titulo: `Pedido ${String(datos.numero)}`,
    subtitulo: `Para ${datos.proveedor}${datos.llega === null ? '' : ` · entrega: ${datos.llega}`}`,
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    cuerpo: `${unaTabla(
      [{ titulo: 'Producto' }, { titulo: 'Cantidad', numero: true }],
      datos.lineas.map((l) => [conDebajo(l.producto, l.nota), l.cantidad]),
    )}${datos.notas === null || datos.notas.trim() === '' ? '' : `${unTitulo('Nota')}${unParrafo(datos.notas)}`}`,
  });
}
