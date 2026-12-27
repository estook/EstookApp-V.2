import type { EtiquetaEscrita } from '@estook/dominio';

/**
 * Las etiquetas, en una hoja A4 de pegatinas (0236, lámina 5, «Sin impresora»): las tres medidas que se venden
 * en cualquier papelería. Se abre en su ventana, con la impresora de siempre del ordenador.
 */
export const HOJAS_DE_PEGATINAS = [
  { id: '24', nombre: '24 por hoja', anchoMm: 70, altoMm: 37, columnas: 3, filas: 8 },
  { id: '21', nombre: '21 por hoja', anchoMm: 70, altoMm: 42.4, columnas: 3, filas: 7 },
  { id: '10', nombre: '10 por hoja', anchoMm: 105, altoMm: 57, columnas: 2, filas: 5 },
] as const;
export type HojaDePegatinas = (typeof HOJAS_DE_PEGATINAS)[number];

const ESTILO = (h: HojaDePegatinas) => `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; color: #000; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
.hoja { width: 210mm; height: 296.5mm; display: grid; align-content: center;
  grid-template-columns: repeat(${String(h.columnas)}, ${String(h.anchoMm)}mm);
  grid-auto-rows: ${String(h.altoMm)}mm; break-after: page; }
.hoja:last-child { break-after: auto; }
.una { overflow: hidden; padding: 2.5mm 4mm; font-size: ${h.columnas === 2 ? '3.4mm' : '2.7mm'}; line-height: 1.2; }
.tipo { display: flex; justify-content: space-between; gap: 2mm; font-weight: 800; border-bottom: .4mm solid #000; padding-bottom: .6mm; }
.tipo b { text-transform: uppercase; }
h1 { margin: 1mm 0 .6mm; font-size: 1.55em; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fila { display: flex; justify-content: space-between; align-items: baseline; gap: 2mm; }
.fila b.grande { font-size: 1.55em; }
.pie { border-top: .3mm solid #000; margin-top: .8mm; padding-top: .6mm; font-weight: 600; font-size: .92em; }
`;

/** Falso si el navegador no ha dejado abrir la ventana. */
export function imprimirEnHojas(
  escrita: EtiquetaEscrita,
  cuantas: number,
  hoja: HojaDePegatinas,
): boolean {
  const ventana = window.open('', '_blank');
  if (ventana === null) return false;
  const d = ventana.document;
  d.title = `Etiquetas · ${escrita.nombre}`;
  const estilo = d.createElement('style');
  estilo.textContent = ESTILO(hoja);
  d.head.append(estilo);
  const pon = (en: HTMLElement, que: string, texto: string, clase = '') => {
    const e = d.createElement(que);
    e.textContent = texto;
    if (clase !== '') e.className = clase;
    en.append(e);
    return e;
  };
  const porHoja = hoja.columnas * hoja.filas;
  for (let i = 0; i < cuantas; i += porHoja) {
    const pagina = pon(d.body, 'div', '', 'hoja');
    for (let n = 0; n < Math.min(porHoja, cuantas - i); n += 1) {
      const una = pon(pagina, 'div', '', 'una');
      const tipo = pon(una, 'div', '', 'tipo');
      pon(tipo, 'b', escrita.tipo);
      pon(tipo, 'span', escrita.local);
      pon(una, 'h1', escrita.nombre);
      for (const f of escrita.filas) {
        const fila = pon(una, 'div', '', 'fila');
        pon(fila, 'span', f.que);
        pon(fila, 'b', f.valor, f.grande ? 'grande' : '');
      }
      pon(una, 'div', escrita.pie.join(' · '), 'pie');
    }
  }
  ventana.focus();
  ventana.print();
  return true;
}
