import { escapar, paginaDelDocumento, type MarcaDelDocumento } from './base.ts';

/**
 * Los papeles del APPCC para Sanidad (0236, láminas 9 y 11; 0239): el documento con su portada y su índice, y
 * la hoja de un lote o de un producto retirado.
 *
 * El color es el del APPCC y no el del local: es un documento de control, y en papel tiene que verse igual en
 * todos. **El índice lleva el número del apartado, con su enlace, y no el de la página**: el número de página
 * solo lo sabe el motor cuando ya lo ha hecho.
 */

export interface FilaEnPapel {
  readonly cuando: string | null;
  readonly hora: string | null;
  readonly titulo: string;
  readonly debajo: string | null;
  readonly dato: string | null;
  readonly como: 'bien' | 'tarde' | 'mal' | 'falta' | null;
  readonly estado: string | null;
  readonly quien: string | null;
  readonly partes: readonly { readonly que: string; readonly texto: string }[];
}

export interface BloqueEnPapel {
  readonly titulo: string;
  readonly debajo: string | null;
  readonly grafica: {
    readonly limite: number;
    readonly puntos: readonly { readonly dia: string; readonly grados: number }[];
  } | null;
  readonly filas: readonly FilaEnPapel[];
  readonly vacio: string;
}

export interface ApartadoEnPapel {
  readonly titulo: string;
  readonly bloques: readonly BloqueEnPapel[];
}

export interface DatosParaSanidad {
  readonly marca: MarcaDelDocumento;
  readonly hechoEl: string;
  readonly periodo: string;
  readonly apartados: readonly ApartadoEnPapel[];
}

const VERDE = '#0e7f83';
const ROJO = '#b3261e';

const ESTILO = `
  .cabecera { display: none; }
  .portada { height: 266mm; display: flex; flex-direction: column; break-after: page; }
  .franja { margin: 0; border-radius: 6mm; background: linear-gradient(135deg, #138b8d, #0b4a55); color: #fff; padding: 14mm 12mm; }
  .franja small { display: block; font-size: 10.5pt; font-weight: 600; }
  .franja h1 { margin: 2mm 0 1.5mm; font-size: 28pt; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; }
  .franja p { margin: 0; font-size: 11pt; }
  .indice { list-style: none; margin: 10mm 2mm 0; padding: 0; font-size: 11pt; }
  .indice li { border-bottom: 0.3mm solid #d9dedf; }
  .indice a { display: flex; gap: 6mm; padding: 3.2mm 0; color: inherit; text-decoration: none; font-weight: 500; }
  .indice b { width: 8mm; color: ${VERDE}; font-weight: 700; }
  .abajo { margin: auto 2mm 0; font-size: 8pt; color: #5b686c; }
  .apartado { break-before: page; }
  .portada + .apartado { break-before: auto; }
  .apartado > h1 { margin: 0 0 5mm; padding-bottom: 2.5mm; border-bottom: 0.7mm solid ${VERDE}; font-size: 15pt; font-weight: 700; letter-spacing: -0.01em; }
  .bloque { margin: 0 0 6mm; }
  .bloque > h2 { margin: 0 0 1mm; color: #111c1f; font-size: 10.5pt; text-transform: none; letter-spacing: 0; break-after: avoid; }
  .bloque > .de { margin: 0 0 2mm; color: #5b686c; font-size: 8.5pt; break-after: avoid; }
  .vacio { margin: 0; color: #5b686c; }
  .registros th { background: #e2f2f1; color: #0b4a55; border: 0; text-transform: none; letter-spacing: 0; font-size: 8pt; }
  .registros td { border: 0; padding: 1.3mm 2mm; font-size: 8.5pt; }
  .registros tr:nth-child(even) td { background: #f6f5f0; }
  .registros .estrecha { white-space: nowrap; }
  .falta { color: ${ROJO}; font-weight: 700; }
  .grafica { margin: 0 0 3mm; break-inside: avoid; }
  .grafica svg { display: block; width: 100%; height: auto; }
  .problema { position: relative; border: 0.3mm solid #d9dedf; border-left: 1.4mm solid ${ROJO}; border-radius: 3mm; padding: 3mm 4mm; margin: 0 0 3.5mm; break-inside: avoid; }
  .problema p { margin: 0 0 1mm; }
  .problema .arriba, .problema .fin { display: flex; justify-content: space-between; gap: 6mm; }
  .problema .arriba b { font-size: 10.5pt; }
  .problema .arriba span { white-space: nowrap; font-size: 8.5pt; }
  .problema .fin { font-weight: 600; font-size: 8.5pt; margin-top: 1.5mm; }
  .datos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; margin: 0 0 6mm; }
  .datos div { background: #f4f6f7; border-radius: 2.5mm; padding: 2.5mm 3.5mm; }
  .datos small { display: block; color: #5b686c; font-size: 8pt; }
  .datos b { font-size: 10pt; }
  .texto { white-space: pre-wrap; border: 0.3mm solid #d9dedf; border-radius: 3mm; padding: 4mm; font: inherit; margin: 0; }
`;

const claseDe = (como: FilaEnPapel['como']) =>
  como === 'bien' ? 'bien' : como === 'mal' || como === 'falta' ? 'falta' : '';

/** La temperatura de cada día, con su límite: verde por debajo, rojo por encima, y en rojo lo que se pasó. */
function laGrafica(g: NonNullable<BloqueEnPapel['grafica']>): string {
  const ANCHO = 620;
  const ALTO = 120;
  const IZQUIERDA = 44;
  const grados = [...g.puntos.map((p) => p.grados), g.limite];
  const margen = Math.max(1, (Math.max(...grados) - Math.min(...grados)) * 0.2);
  const alto = Math.max(...grados) + margen;
  const bajo = Math.min(...grados) - margen;
  const y = (v: number) => ((alto - v) / (alto - bajo)) * ALTO;
  const x = (i: number) =>
    IZQUIERDA + (g.puntos.length === 1 ? 0 : (i / (g.puntos.length - 1)) * (ANCHO - IZQUIERDA - 6));
  const uno = (n: number) => n.toFixed(1);
  const raya = y(g.limite);
  const enGrados = (v: number) =>
    `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 }).replace('-', '–')} °C`;
  return `<div class="grafica"><svg viewBox="0 0 ${String(ANCHO)} ${String(ALTO)}">
<rect x="${String(IZQUIERDA)}" y="0" width="${String(ANCHO - IZQUIERDA)}" height="${uno(raya)}" fill="#fbe9e7"/>
<rect x="${String(IZQUIERDA)}" y="${uno(raya)}" width="${String(ANCHO - IZQUIERDA)}" height="${uno(ALTO - raya)}" fill="#e3f4ec"/>
<line x1="${String(IZQUIERDA)}" x2="${String(ANCHO)}" y1="${uno(raya)}" y2="${uno(raya)}" stroke="${ROJO}" stroke-width="1.4" stroke-dasharray="6 4"/>
<text x="0" y="${uno(Math.min(ALTO - 3, Math.max(10, raya + 4)))}" font-size="10.5" font-weight="700" fill="#111c1f">${escapar(enGrados(g.limite))}</text>
<polyline points="${g.puntos.map((p, i) => `${uno(x(i))},${uno(y(p.grados))}`).join(' ')}" fill="none" stroke="${VERDE}" stroke-width="2" stroke-linejoin="round"/>
${g.puntos
  .map((p, i) =>
    p.grados > g.limite
      ? `<circle cx="${uno(x(i))}" cy="${uno(y(p.grados))}" r="4" fill="${ROJO}"/>`
      : '',
  )
  .join('')}</svg></div>`;
}

const unProblema = (f: FilaEnPapel) => `<div class="problema">
<p class="arriba"><b>${escapar(f.titulo)}</b><span>${escapar([f.cuando, f.hora].filter((t) => t !== null).join(' · '))}</span></p>
${f.debajo === null ? '' : `<p>${escapar(f.debajo)}</p>`}
${f.partes.map((p) => `<p><b>${escapar(p.que)}.</b> ${escapar(p.texto)}</p>`).join('')}
<p class="fin"><span class="${f.como === 'bien' ? 'bien' : 'falta'}">${escapar(f.estado)}</span><span>${escapar(f.quien)}</span></p>
</div>`;

/** La tabla de un bloque, solo con las columnas que tienen algo. */
function losRegistros(filas: readonly FilaEnPapel[]): string {
  const hay = (de: (f: FilaEnPapel) => string | null) => filas.some((f) => (de(f) ?? '') !== '');
  // Si todas las filas dicen lo mismo («Cámara de carne»), ya lo dice el título del bloque.
  const conTitulo =
    new Set(filas.map((f) => f.titulo)).size > 1 || hay((f) => f.debajo) || !hay((f) => f.cuando);
  const columnas: readonly {
    readonly titulo: string;
    readonly va: boolean;
    readonly celda: (f: FilaEnPapel) => string;
    readonly estrecha?: boolean;
  }[] = [
    {
      titulo: 'Día',
      va: hay((f) => f.cuando),
      celda: (f) => escapar(f.cuando ?? '–'),
      estrecha: true,
    },
    {
      titulo: 'Hora',
      va: hay((f) => f.hora),
      celda: (f) => escapar(f.hora ?? '–'),
      estrecha: true,
    },
    {
      titulo: 'Qué',
      va: conTitulo,
      celda: (f) =>
        `${escapar(f.titulo)}${f.debajo === null ? '' : `<small>${escapar(f.debajo)}</small>`}`,
    },
    { titulo: 'Dato', va: hay((f) => f.dato), celda: (f) => escapar(f.dato ?? '–') },
    {
      titulo: 'Quién',
      va: hay((f) => f.quien),
      celda: (f) => escapar(f.quien ?? '–'),
      estrecha: true,
    },
    {
      titulo: 'Cómo está',
      va: hay((f) => f.estado),
      celda: (f) => `<span class="${claseDe(f.como)}">${escapar(f.estado)}</span>`,
    },
  ];
  const van = columnas.filter((c) => c.va);
  return `<table class="registros"><thead><tr>${van.map((c) => `<th>${c.titulo}</th>`).join('')}</tr></thead><tbody>${filas
    .map(
      (f) =>
        `<tr>${van.map((c) => `<td${c.estrecha === true ? ' class="estrecha"' : ''}>${c.celda(f)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table>`;
}

const unBloque = (b: BloqueEnPapel) => `<section class="bloque">
<h2>${escapar(b.titulo)}</h2>
${b.debajo === null ? '' : `<p class="de">${escapar(b.debajo)}</p>`}
${b.grafica === null ? '' : laGrafica(b.grafica)}
${
  b.filas.length === 0
    ? `<p class="vacio">${escapar(b.vacio || 'Nada')}</p>`
    : b.filas.some((f) => f.partes.length > 0)
      ? b.filas.map(unProblema).join('')
      : losRegistros(b.filas)
}
</section>`;

export function documentoParaSanidad(datos: DatosParaSanidad): string {
  const cuerpo = `
<section class="portada">
  <div class="franja"><small>Autocontrol · APPCC</small><h1>${escapar(datos.marca.nombreDelLocal)}</h1><p>${escapar(datos.periodo)}</p></div>
  <ol class="indice">${datos.apartados
    .map(
      (a, i) =>
        `<li><a href="#a${String(i + 1)}"><b>${String(i + 1)}</b><span>${escapar(a.titulo)}</span></a></li>`,
    )
    .join('')}</ol>
  <p class="abajo">${escapar(datos.hechoEl)}, con Estook. Los registros llevan la hora en que se apuntaron; lo de madrugada cuenta en el día de ese servicio. Del equipo, solo las iniciales.</p>
</section>
${datos.apartados
  .map(
    (a, i) =>
      `<section class="apartado" id="a${String(i + 1)}"><h1>${String(i + 1)} · ${escapar(a.titulo)}</h1>${a.bloques.map(unBloque).join('')}</section>`,
  )
  .join('')}`;
  return paginaDelDocumento({
    titulo: 'Autocontrol · APPCC',
    subtitulo: datos.periodo,
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    cuerpo,
    estilo: ESTILO,
  });
}

export interface DatosDeLaHojaDeUnLote {
  readonly marca: MarcaDelDocumento;
  readonly hechoEl: string;
  readonly titulo: string;
  readonly datos: readonly (readonly [string, string])[];
  readonly hecho: readonly {
    readonly nombre: string;
    readonly dia: string;
    readonly codigo: string;
    readonly cantidad: string | null;
  }[];
  readonly platos: readonly { readonly nombre: string; readonly servidos: string | null }[];
  readonly retirada: {
    readonly abierta: string;
    readonly quien: string | null;
    readonly aviso: string;
    readonly pasos: readonly {
      readonly paso: string;
      readonly dice: string;
      readonly quien: string | null;
      readonly cuando: string;
    }[];
    readonly texto: string;
  } | null;
}

export function hojaDeUnLote(datos: DatosDeLaHojaDeUnLote): string {
  const { retirada } = datos;
  const tabla = (titulos: readonly string[], filas: readonly (readonly (string | null)[])[]) =>
    `<table class="registros"><thead><tr>${titulos.map((t) => `<th>${escapar(t)}</th>`).join('')}</tr></thead><tbody>${filas
      .map((f) => `<tr>${f.map((c) => `<td>${escapar(c ?? '–')}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`;
  const cuerpo = `
<div style="height:6mm"></div>
<div class="datos">${datos.datos.map(([que, dice]) => `<div><small>${escapar(que)}</small><b>${escapar(dice)}</b></div>`).join('')}</div>
${
  retirada === null
    ? ''
    : `<section class="bloque"><h2>Qué se ha hecho</h2><p class="de">Abierta el ${escapar(retirada.abierta)}${retirada.quien === null ? '' : `, por ${escapar(retirada.quien)}`}. Aviso: ${escapar(retirada.aviso.toLowerCase())}.</p>${tabla(
        ['Paso', 'Qué se hizo', 'Quién', 'Cuándo'],
        retirada.pasos.map((p) => [p.paso, p.dice, p.quien, p.cuando]),
      )}</section>`
}
${
  datos.hecho.length === 0
    ? ''
    : `<section class="bloque"><h2>Lo que se preparó con él</h2>${tabla(
        ['Qué', 'Día', 'Etiqueta', 'Cantidad'],
        datos.hecho.map((h) => [h.nombre, h.dia, h.codigo, h.cantidad]),
      )}</section>`
}
${
  datos.platos.length === 0
    ? ''
    : `<section class="bloque"><h2>Platos que lo llevan</h2>${tabla(
        datos.platos.some((p) => p.servidos !== null) ? ['Plato', 'Servidos'] : ['Plato'],
        datos.platos.map((p) =>
          datos.platos.some((x) => x.servidos !== null) ? [p.nombre, p.servidos] : [p.nombre],
        ),
      )}<p class="de" style="margin-top:2mm">Los platos se calculan gastando antes lo que antes caduca. Pueden variar.</p></section>`
}
${retirada === null ? '' : `<section class="bloque"><h2>El aviso para Sanidad</h2><p class="texto">${escapar(retirada.texto)}</p></section>`}`;
  return paginaDelDocumento({
    titulo: retirada === null ? 'Trazabilidad' : 'Producto retirado',
    subtitulo: datos.titulo,
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    cuerpo,
    estilo: ESTILO.replace('.cabecera { display: none; }', ''),
  });
}
