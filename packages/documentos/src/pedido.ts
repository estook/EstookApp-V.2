import {
  colorSeguro,
  conDebajo,
  escapar,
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
  /**
   * Dónde se entrega: la calle, y el código postal con la población. La del local que pide,
   * nunca la de la empresa. Vacía si no está puesta, y entonces el recuadro no sale.
   */
  readonly entregarEn: readonly string[];
  readonly notas: string | null;
  readonly lineas: readonly {
    readonly producto: string;
    /** «3 × Caja de 5 kg». Ya escrita. */
    readonly cantidad: string;
    readonly nota: string | null;
  }[];
}

/** Lo primero que busca quien lleva el reparto: en su recuadro y en grande. */
function dondeVa(datos: DatosDelPedido): string {
  if (datos.entregarEn.length === 0) return '';
  const lineas = datos.entregarEn.map((l) => `<div>${escapar(l)}</div>`).join('');
  return `<section class="entrega"><div class="que">Entregar en</div><div class="local">${escapar(datos.marca.nombreDelLocal)}</div>${lineas}</section>`;
}

export function documentoDelPedido(datos: DatosDelPedido): string {
  return paginaDelDocumento({
    titulo: `Pedido ${String(datos.numero)}`,
    subtitulo: `Para ${datos.proveedor}${datos.llega === null ? '' : ` · entrega: ${datos.llega}`}`,
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    estilo: `
  .entrega { border: 1.5px solid ${colorSeguro(datos.marca.color)}; border-radius: 12px; padding: 11px 14px; margin: 16px 0 14px;
             font-size: 12pt; line-height: 1.4; break-inside: avoid; }
  .entrega .que { color: ${colorSeguro(datos.marca.color)}; font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; }
  .entrega .local { font-weight: 700; }`,
    cuerpo: `${dondeVa(datos)}${unaTabla(
      [{ titulo: 'Producto' }, { titulo: 'Cantidad', numero: true }],
      datos.lineas.map((l) => [conDebajo(l.producto, l.nota), l.cantidad]),
    )}${datos.notas === null || datos.notas.trim() === '' ? '' : `${unTitulo('Nota')}${unParrafo(datos.notas)}`}`,
  });
}
