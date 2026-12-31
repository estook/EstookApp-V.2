import {
  COLOR_DE_LA_TIENDA_DE_SERIE,
  elTextoSobreElColor,
  conSimbolo,
  laFrase,
  type Centimos,
  type FraseDeLaTienda,
  type LenguaDeLaCarta,
} from '@estook/dominio';
import type { CorreoParaMandar } from '../infraestructura/correo.ts';

/**
 * Los correos de un pedido online (0262 y 0265), **solo a quien escribió el suyo**: recibido, aceptado, listo
 * y no se pudo. En el idioma en el que pidió, con el nombre y el color del local, que es a quien compra. El
 * recibido y el aceptado llevan el pedido entero, con su total y quién lo vende: es la confirmación del
 * contrato que pide la ley (LGDCU, arts. 98.7 y 97).
 */

export const CORREOS_DEL_PEDIDO = ['nuevo', 'aceptado', 'listo', 'no', 'cancelado'] as const;
export type CorreoDelPedido = (typeof CORREOS_DEL_PEDIDO)[number];

export interface LoDelCorreoDelPedido {
  readonly para: string;
  readonly que: CorreoDelPedido;
  readonly lengua: LenguaDeLaCarta;
  readonly local: string;
  readonly color: string | null;
  readonly nombre: string;
  readonly numero: number | null;
  readonly como: 'recoge' | 'domicilio';
  /** «21:15», en la hora del local. Nula mientras no la diga nadie. */
  readonly hora: string | null;
  readonly platos: readonly {
    readonly nombre: string;
    readonly cantidad: number;
    readonly opciones: readonly string[];
    readonly importeCentimos: number;
  }[];
  readonly envaseCentimos: number;
  readonly envioCentimos: number;
  readonly totalCentimos: number;
  /** Si pagó con tarjeta al pedir (0267): entonces ni paga en el local, ni se le ha cobrado si es que no. */
  readonly pagoAlPedir: boolean;
  /** Por qué no: la frase de su motivo. */
  readonly porque: FraseDeLaTienda | null;
  /** «Lola Bar SL · B12345678 · Calle Mayor 1, 48001 Bilbao · 944 000 000». */
  readonly quienVende: string;
  readonly enlace: string;
}

function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ASUNTO: Readonly<Record<CorreoDelPedido, FraseDeLaTienda>> = {
  nuevo: 'asunto_nuevo',
  aceptado: 'asunto_aceptado',
  listo: 'asunto_listo',
  no: 'asunto_no',
  cancelado: 'asunto_cancelado',
};

export function correoDelPedidoOnline(p: LoDelCorreoDelPedido): CorreoParaMandar {
  const di = (frase: FraseDeLaTienda, datos: Readonly<Record<string, string | number>> = {}) =>
    laFrase(p.lengua, frase, { local: p.local, ...datos });
  const euros = (centimos: number) => conSimbolo(centimos as Centimos);
  const asunto = di(ASUNTO[p.que]);
  const conElPedido = p.que === 'nuevo' || p.que === 'aceptado';

  const hora =
    p.hora === null ? [] : [di(p.como === 'domicilio' ? 'llega' : 'recogelo', { hora: p.hora })];
  const noSeCobra = di(p.pagoAlPedir ? 'no_se_ha_cobrado' : 'no_se_cobra');
  const lineas: string[] = {
    nuevo: [di('te_avisamos')],
    aceptado: [
      ...hora,
      di(
        p.pagoAlPedir
          ? 'pagado_con_tarjeta'
          : p.como === 'domicilio'
            ? 'pagas_en_la_puerta'
            : 'pagas_al_recoger',
      ),
    ],
    listo: [di('ya_esta')],
    no: [...(p.porque === null ? [] : [di(p.porque)]), noSeCobra],
    cancelado: [noSeCobra],
  }[p.que];

  const renglones = conElPedido
    ? [
        ...p.platos.map((l) => ({
          que: `${String(l.cantidad)} × ${l.nombre}`,
          mas: l.opciones.join(', '),
          cuanto: euros(l.importeCentimos),
        })),
        ...(p.envaseCentimos > 0
          ? [{ que: di('envase'), mas: '', cuanto: euros(p.envaseCentimos) }]
          : []),
        ...(p.envioCentimos > 0
          ? [{ que: di('envio'), mas: '', cuanto: euros(p.envioCentimos) }]
          : []),
      ]
    : [];
  const total = `${di('total')} (${di('impuestos').toLowerCase()})`;
  const color = p.color ?? COLOR_DE_LA_TIENDA_DE_SERIE;
  const sobre = elTextoSobreElColor(color);

  const tabla =
    renglones.length === 0
      ? ''
      : [
          '<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 16px">',
          ...renglones.map(
            (r) =>
              `<tr><td style="padding:6px 0;border-bottom:1px solid #eee8df">${escapar(r.que)}${
                r.mas === ''
                  ? ''
                  : `<div style="color:#6b7478;font-size:14px">${escapar(r.mas)}</div>`
              }</td><td style="padding:6px 0;border-bottom:1px solid #eee8df;text-align:right;white-space:nowrap;vertical-align:top">${escapar(r.cuanto)}</td></tr>`,
          ),
          `<tr><td style="padding:10px 0;font-weight:800">${escapar(total)}</td><td style="padding:10px 0;font-weight:800;text-align:right;white-space:nowrap">${escapar(euros(p.totalCentimos))}</td></tr>`,
          '</table>',
        ].join('');
  const titulo = p.numero === null ? di('pedido_de') : di('pedido', { numero: String(p.numero) });
  const elBoton = p.que === 'cancelado' ? '' : di('ver_como_va');

  return {
    para: p.para,
    asunto,
    texto: [
      di('hola', { nombre: p.nombre }),
      '',
      asunto,
      ...lineas,
      ...(renglones.length === 0
        ? []
        : [
            '',
            titulo,
            ...renglones.map((r) => `${r.que}${r.mas === '' ? '' : ` (${r.mas})`}  ${r.cuanto}`),
            `${total}  ${euros(p.totalCentimos)}`,
            '',
            di('sin_devolucion'),
          ]),
      ...(elBoton === '' ? [] : ['', `${elBoton}: ${p.enlace}`]),
      '',
      di('vende'),
      p.quienVende,
    ].join('\n'),
    html: [
      `<!doctype html><html lang="${p.lengua}"><head><meta charset="utf-8">`,
      '<meta name="viewport" content="width=device-width,initial-scale=1"></head>',
      '<body style="margin:0;padding:16px;background:#f5f3ef;',
      'font-family:Montserrat,Helvetica,Arial,sans-serif;color:#1d2a2e;font-size:16px;line-height:1.5">',
      '<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">',
      `<div style="background:${color};color:${sobre};padding:18px 24px;font-weight:800;font-size:20px">${escapar(p.local)}</div>`,
      '<div style="padding:24px">',
      `<p style="margin:0 0 12px">${escapar(di('hola', { nombre: p.nombre }))}</p>`,
      `<p style="margin:0 0 12px;font-weight:800;font-size:20px;line-height:1.3">${escapar(asunto)}</p>`,
      ...lineas.map((l) => `<p style="margin:0 0 12px">${escapar(l)}</p>`),
      tabla === ''
        ? ''
        : `<p style="margin:16px 0 4px;font-weight:700">${escapar(titulo)}</p>${tabla}`,
      elBoton === ''
        ? ''
        : `<p style="margin:8px 0 16px"><a href="${escapar(p.enlace)}" style="display:inline-block;padding:12px 20px;border-radius:12px;background:${color};color:${sobre};font-weight:700;text-decoration:none">${escapar(elBoton)}</a></p>`,
      conElPedido
        ? `<p style="margin:0 0 8px;color:#6b7478;font-size:13px">${escapar(di('sin_devolucion'))}</p>`
        : '',
      `<p style="margin:0;color:#6b7478;font-size:13px">${escapar(di('vende'))}<br>${escapar(p.quienVende)}</p>`,
      '</div></div></body></html>',
    ].join(''),
  };
}
