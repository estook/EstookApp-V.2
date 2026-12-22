import {
  conDebajo,
  escapar,
  paginaDelDocumento,
  unaNota,
  unaTabla,
  unParrafo,
  unTitulo,
  type MarcaDelDocumento,
} from './base.ts';

/**
 * Una compra registrada, en papel (0199, 25): lo que se apuntó, con sus importes sin IVA.
 *
 * **No es el papel del proveedor** y lo dice: son los datos que tiene Estook, para buscarlos o
 * mandárselos a la gestoría cuando la foto del albarán ya no está.
 */
export interface DatosDeLaCompra {
  readonly marca: MarcaDelDocumento;
  readonly hechoEl: string;
  /** «Albarán 8812», «Tique». */
  readonly titulo: string;
  readonly proveedor: string;
  readonly fecha: string;
  readonly datos: readonly { readonly que: string; readonly cual: string }[];
  readonly lineas: readonly {
    readonly producto: string;
    readonly detalle: string | null;
    readonly cantidad: string;
    readonly importe: string;
  }[];
  readonly suma: string;
  readonly notas: string | null;
}

export function documentoDeLaCompra(datos: DatosDeLaCompra): string {
  const arriba = datos.datos
    .map((d) => `<span>${escapar(d.que)} <b>${escapar(d.cual)}</b></span>`)
    .join('');
  return paginaDelDocumento({
    titulo: datos.titulo,
    subtitulo: `${datos.proveedor} · ${datos.fecha}`,
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    estilo: `
  .de-la-compra { display: flex; flex-wrap: wrap; gap: 4px 22px; margin: 12px 0; }
  .suma { display: flex; justify-content: space-between; padding: 9px 6px 0; font-size: 12pt; font-weight: 700; break-inside: avoid; }`,
    cuerpo: `${arriba === '' ? '' : `<div class="de-la-compra">${arriba}</div>`}${unaTabla(
      [
        { titulo: 'Producto' },
        { titulo: 'Cantidad', numero: true },
        { titulo: 'Importe, sin IVA', numero: true },
      ],
      datos.lineas.map((l) => [conDebajo(l.producto, l.detalle), l.cantidad, l.importe]),
    )}<div class="suma"><span>Suma, sin IVA</span><span>${escapar(datos.suma)}</span></div>${
      datos.notas === null || datos.notas.trim() === ''
        ? ''
        : `${unTitulo('Nota')}${unParrafo(datos.notas)}`
    }${unaNota('Son los datos que se registraron en Estook. No sustituyen al papel del proveedor.')}`,
  });
}
