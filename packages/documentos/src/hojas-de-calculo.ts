import type { Casilla, UnaHoja } from '@estook/dominio';

/**
 * Hojas de cálculo de verdad: `.xlsx` (Excel) y `.ods` (Calc, que es como las lee Contasol), sin ninguna librería.
 *
 * Los dos son un ZIP con unos cuantos XML. Se guardan sin comprimir, que cualquiera los abre igual: un trimestre
 * ocupa poco y no hace falta que el servidor lleve un compresor. Los importes son números y las fechas, fechas:
 * quien lo abre puede sumar sin tocar nada.
 */

// ── El ZIP ───────────────────────────────────────────────────────────────────

const TABLA_DEL_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function elCrc(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = (TABLA_DEL_CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface UnFichero {
  readonly nombre: string;
  readonly contenido: Uint8Array;
}

/** El 1 de enero de 2020, la fecha de todo lo de dentro: el mismo trimestre da siempre los mismos bytes. */
const LA_FECHA = ((2020 - 1980) << 9) | (1 << 5) | 1;
/** Los nombres van en UTF-8. */
const EN_UTF8 = 0x0800;

/** Junta varios ficheros en un ZIP, en su orden y sin comprimir. */
export function unZip(ficheros: readonly UnFichero[]): Uint8Array {
  const letras = new TextEncoder();
  const trozos: Uint8Array[] = [];
  const indice: Uint8Array[] = [];
  let donde = 0;
  for (const f of ficheros) {
    const nombre = letras.encode(f.nombre);
    const crc = elCrc(f.contenido);
    const largo = f.contenido.length;
    const cabecera = new DataView(new ArrayBuffer(30));
    cabecera.setUint32(0, 0x04034b50, true);
    cabecera.setUint16(4, 20, true);
    cabecera.setUint16(6, EN_UTF8, true);
    cabecera.setUint16(12, LA_FECHA, true);
    cabecera.setUint32(14, crc, true);
    cabecera.setUint32(18, largo, true);
    cabecera.setUint32(22, largo, true);
    cabecera.setUint16(26, nombre.length, true);
    trozos.push(new Uint8Array(cabecera.buffer), nombre, f.contenido);

    const ficha = new DataView(new ArrayBuffer(46));
    ficha.setUint32(0, 0x02014b50, true);
    ficha.setUint16(4, 20, true);
    ficha.setUint16(6, 20, true);
    ficha.setUint16(8, EN_UTF8, true);
    ficha.setUint16(14, LA_FECHA, true);
    ficha.setUint32(16, crc, true);
    ficha.setUint32(20, largo, true);
    ficha.setUint32(24, largo, true);
    ficha.setUint16(28, nombre.length, true);
    ficha.setUint32(42, donde, true);
    indice.push(new Uint8Array(ficha.buffer), nombre);
    donde += 30 + nombre.length + largo;
  }
  const delIndice = indice.reduce((s, x) => s + x.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, ficheros.length, true);
  fin.setUint16(10, ficheros.length, true);
  fin.setUint32(12, delIndice, true);
  fin.setUint32(16, donde, true);
  const todo = [...trozos, ...indice, new Uint8Array(fin.buffer)];
  const junto = new Uint8Array(todo.reduce((s, x) => s + x.length, 0));
  let i = 0;
  for (const x of todo) {
    junto.set(x, i);
    i += x.length;
  }
  return junto;
}

// ── Lo común ─────────────────────────────────────────────────────────────────

const enXml = (texto: string) =>
  Array.from(texto)
    // XML no admite las letras de control; una sola deja la hoja sin abrir.
    .filter((l) => l >= ' ' || l === '\n' || l === '\t')
    .join('')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const enEurosSinSigno = (c: number) => (c / 100).toFixed(2);
const CABECERA_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function fichero(nombre: string, xml: string): UnFichero {
  return { nombre, contenido: new TextEncoder().encode(xml) };
}

const esImporte = (c: Casilla): c is { readonly centimos: number } =>
  c !== null && typeof c === 'object' && 'centimos' in c;

/** Un nombre de hoja que admite Excel: hasta 31 letras y sin las que prohíbe. */
const nombreDeHoja = (texto: string) => texto.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);

// ── Excel ────────────────────────────────────────────────────────────────────

function letraDeColumna(n: number): string {
  let texto = '';
  for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26)) {
    texto = String.fromCharCode(65 + ((i - 1) % 26)) + texto;
  }
  return texto;
}

/** Las fechas de Excel son los días que han pasado desde el 30 de diciembre de 1899. */
const enDiasDeExcel = (fecha: string) =>
  (Date.parse(`${fecha}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;

const NEGRITA = 1;
const IMPORTE = 2;
const FECHA = 3;

function casillaDeExcel(c: Casilla, sitio: string, enNegrita: boolean): string {
  if (c === null || c === '') return '';
  if (typeof c === 'number') return `<c r="${sitio}"><v>${String(c)}</v></c>`;
  if (typeof c === 'string') {
    return `<c r="${sitio}" t="inlineStr"${enNegrita ? ` s="${String(NEGRITA)}"` : ''}><is><t xml:space="preserve">${enXml(c)}</t></is></c>`;
  }
  return esImporte(c)
    ? `<c r="${sitio}" s="${String(IMPORTE)}"><v>${enEurosSinSigno(c.centimos)}</v></c>`
    : `<c r="${sitio}" s="${String(FECHA)}"><v>${String(enDiasDeExcel(c.fecha))}</v></c>`;
}

const LO_ANCHO_COMO_MUCHO = 44;

/** Cuánto ocupa escrita, para que nada salga cortado ni con almohadillas. */
function loQueOcupa(c: Casilla): number {
  if (c === null) return 0;
  if (typeof c === 'object') return esImporte(c) ? 13 : 11;
  return String(c).length;
}

function laHojaDeExcel(hoja: UnaHoja): string {
  const columnas = Math.max(1, ...hoja.filas.map((f) => f.length));
  const anchos = Array.from({ length: columnas }, (_, i) =>
    Math.min(
      LO_ANCHO_COMO_MUCHO,
      Math.max(9, ...hoja.filas.map((f) => loQueOcupa(f[i] ?? null) + 2)),
    ),
  );
  const filas = hoja.filas.map(
    (fila, n) =>
      `<row r="${String(n + 1)}">${fila
        .map((c, i) => casillaDeExcel(c, `${letraDeColumna(i)}${String(n + 1)}`, n === 0))
        .join('')}</row>`,
  );
  return `${CABECERA_XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos
    .map(
      (a, i) =>
        `<col min="${String(i + 1)}" max="${String(i + 1)}" width="${String(a)}" customWidth="1"/>`,
    )
    .join('')}</cols><sheetData>${filas.join('')}</sheetData></worksheet>`;
}

/** Un libro de Excel, con la primera fila de cada hoja en negrita y fija. */
export function unExcel(hojas: readonly UnaHoja[]): Uint8Array {
  const base = 'http://schemas.openxmlformats.org';
  return unZip([
    fichero(
      '[Content_Types].xml',
      `${CABECERA_XML}<Types xmlns="${base}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${String(i + 1)}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join('')}</Types>`,
    ),
    fichero(
      '_rels/.rels',
      `${CABECERA_XML}<Relationships xmlns="${base}/package/2006/relationships"><Relationship Id="rId1" Type="${base}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    fichero(
      'xl/workbook.xml',
      `${CABECERA_XML}<workbook xmlns="${base}/spreadsheetml/2006/main" xmlns:r="${base}/officeDocument/2006/relationships"><sheets>${hojas
        .map(
          (h, i) =>
            `<sheet name="${enXml(nombreDeHoja(h.nombre))}" sheetId="${String(i + 1)}" r:id="rId${String(i + 1)}"/>`,
        )
        .join('')}</sheets></workbook>`,
    ),
    fichero(
      'xl/_rels/workbook.xml.rels',
      `${CABECERA_XML}<Relationships xmlns="${base}/package/2006/relationships">${hojas
        .map(
          (_, i) =>
            `<Relationship Id="rId${String(i + 1)}" Type="${base}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${String(i + 1)}.xml"/>`,
        )
        .join(
          '',
        )}<Relationship Id="rId${String(hojas.length + 1)}" Type="${base}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    fichero(
      'xl/styles.xml',
      // 4 es «#.##0,00» y 14, la fecha corta: los dos, en el idioma de quien lo abre.
      `${CABECERA_XML}<styleSheet xmlns="${base}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    ),
    ...hojas.map((h, i) => fichero(`xl/worksheets/sheet${String(i + 1)}.xml`, laHojaDeExcel(h))),
  ]);
}

// ── Calc ─────────────────────────────────────────────────────────────────────

function casillaDeCalc(c: Casilla): string {
  if (c === null || c === '') return '<table:table-cell/>';
  if (typeof c === 'number') {
    return `<table:table-cell office:value-type="float" office:value="${String(c)}"><text:p>${String(c).replace('.', ',')}</text:p></table:table-cell>`;
  }
  if (typeof c === 'string') {
    return `<table:table-cell office:value-type="string"><text:p>${enXml(c)}</text:p></table:table-cell>`;
  }
  if (esImporte(c)) {
    const cuanto = enEurosSinSigno(c.centimos);
    return `<table:table-cell office:value-type="float" office:value="${cuanto}"><text:p>${cuanto.replace('.', ',')}</text:p></table:table-cell>`;
  }
  return `<table:table-cell table:style-name="fecha" office:value-type="date" office:date-value="${c.fecha}"><text:p>${c.fecha.split('-').reverse().join('/')}</text:p></table:table-cell>`;
}

const TIPO_DE_CALC = 'application/vnd.oasis.opendocument.spreadsheet';

/** Una hoja de Calc, con las fechas en DD/MM/AAAA. */
export function unCalc(hojas: readonly UnaHoja[]): Uint8Array {
  const urn = 'urn:oasis:names:tc:opendocument:xmlns';
  return unZip([
    // El primero y sin comprimir: por aquí se reconoce el fichero.
    fichero('mimetype', TIPO_DE_CALC),
    fichero(
      'META-INF/manifest.xml',
      `${CABECERA_XML}<manifest:manifest xmlns:manifest="${urn}:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${TIPO_DE_CALC}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>`,
    ),
    fichero(
      'content.xml',
      `${CABECERA_XML}<office:document-content xmlns:office="${urn}:office:1.0" xmlns:style="${urn}:style:1.0" xmlns:table="${urn}:table:1.0" xmlns:text="${urn}:text:1.0" xmlns:number="${urn}:datastyle:1.0" office:version="1.2"><office:automatic-styles><number:date-style style:name="dma"><number:day number:style="long"/><number:text>/</number:text><number:month number:style="long"/><number:text>/</number:text><number:year number:style="long"/></number:date-style><style:style style:name="fecha" style:family="table-cell" style:data-style-name="dma"/></office:automatic-styles><office:body><office:spreadsheet>${hojas
        .map(
          (h) =>
            `<table:table table:name="${enXml(nombreDeHoja(h.nombre))}">${h.filas
              .map((f) => `<table:table-row>${f.map(casillaDeCalc).join('')}</table:table-row>`)
              .join('')}</table:table>`,
        )
        .join('')}</office:spreadsheet></office:body></office:document-content>`,
    ),
  ]);
}
