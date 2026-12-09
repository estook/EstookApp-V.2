import {
  TITULO_DE_LA_DECLARACION,
  elAnexoDeLaDeclaracion,
  lasFilasDeLaDeclaracion,
  type DatosDeLaDeclaracion,
} from '@estook/dominio';
import { escapar, paginaDelDocumento, unTitulo } from './base.ts';

/**
 * La declaración responsable de Estook, en papel (T6 · 1, decisión 0126; Anexo 4.14; **0173**).
 *
 * **En el orden que manda el artículo 15 de la Orden HAC/1177/2024**: el título de la ley arriba,
 * las letras a) a l) con su texto delante y, a modo de anexo, lo recomendado. Las filas salen de
 * `@estook/dominio`, las mismas que pinta la pantalla. Sin los datos de quien la firma, sale con
 * «BORRADOR» encima, sin una fecha ni un lugar que no sean verdad.
 */

export type DeclaracionResponsable = DatosDeLaDeclaracion & { readonly variosObligados: true };

const ESTILO = `
  .borrador { border: 2px solid #C62828; color: #C62828; font-weight: 700; letter-spacing: 0.12em;
              text-align: center; padding: 6px; border-radius: 8px; margin: 10px 0 4px; }
  h2.ley { font-size: 12.5pt; letter-spacing: 0.04em; text-align: center; margin: 12px 0 10px; }
  dl.dr { display: grid; grid-template-columns: 42% 1fr; gap: 8px 14px; margin: 10px 0; font-size: 10pt; }
  dl.dr dt { color: #6B6560; }
  dl.dr dt b { color: #2B2622; margin-right: 4px; }
  dl.dr dd { margin: 0; font-weight: 600; }
  dl.dr dd p { margin: 0 0 4px; font-weight: 500; }
  ul.componentes { margin: 4px 0 0; padding-left: 16px; font-weight: 500; }
  ul.componentes li { margin-bottom: 4px; }
  ul.anexo { margin: 4px 0 0; padding-left: 16px; font-size: 10pt; }
  ul.anexo li { margin-bottom: 3px; }
`;

/** La página de la declaración, lista para el motor de los PDF. */
export function documentoDeLaDeclaracion(datos: DeclaracionResponsable, hechoEl: string): string {
  const filas = lasFilasDeLaDeclaracion(datos)
    .map((f) => {
      const valor =
        f.valor.tipo === 'texto'
          ? escapar(f.valor.texto)
          : `${f.valor.descripcion === null ? '' : `<p>${escapar(f.valor.descripcion)}</p>`}<ul class="componentes">${f.valor.lista
              .map((c) => `<li><strong>${escapar(c.nombre)}</strong>: ${escapar(c.queHace)}</li>`)
              .join('')}</ul>`;
      return `<dt><b>${f.letra})</b>${escapar(f.que)}</dt><dd>${valor}</dd>`;
    })
    .join('');

  const anexo = elAnexoDeLaDeclaracion(datos)
    .map(
      (a) =>
        `<dt>${escapar(a.que)}</dt><dd><ul class="anexo">${a.lineas
          .map((l) => `<li>${escapar(l)}</li>`)
          .join('')}</ul></dd>`,
    )
    .join('');

  const cuerpo = [
    datos.borrador
      ? '<div class="borrador">BORRADOR · SIN VALIDEZ HASTA QUE LO FIRME EL PRODUCTOR</div>'
      : '',
    `<h2 class="ley">${escapar(TITULO_DE_LA_DECLARACION)}</h2>`,
    `<dl class="dr">${filas}</dl>`,
    unTitulo('Anexo · Información adicional'),
    `<dl class="dr">${anexo}</dl>`,
  ].join('');

  return paginaDelDocumento({
    titulo: 'Declaración responsable',
    subtitulo: `${datos.sistema.nombre} · versión ${datos.sistema.version}`,
    marca: { nombreDelLocal: 'Estook', color: null, logo: null },
    hechoEl,
    cuerpo,
    estilo: ESTILO,
  });
}
