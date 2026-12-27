import {
  ALERGENOS,
  COLOR_DEL_ALERGENO,
  NOMBRE_CORTO_DEL_ALERGENO,
  NOMBRE_DEL_ALERGENO,
  type Alergeno,
} from '@estook/dominio';
import { renderSVG } from 'uqr';
import { escapar, paginaDelDocumento, unaNota, type MarcaDelDocumento } from './base.ts';
import { DIBUJO_DEL_ALERGENO } from './dibujos-de-los-alergenos.ts';

/**
 * Los dos papeles de los alérgenos (0236, lámina 8): **el cartel**, que dice que la información está y se
 * puede pedir, y **la hoja**, que es esa información por escrito (Real Decreto 126/2015, artículo 6).
 */

const circulo = (a: Alergeno, lado: string, clase = '') =>
  `<span class="al ${clase}" style="width:${lado};height:${lado};${
    clase === 'traza'
      ? `color:${COLOR_DEL_ALERGENO[a]};border:0.35mm dashed ${COLOR_DEL_ALERGENO[a]}`
      : `background:${COLOR_DEL_ALERGENO[a]}`
  }"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${DIBUJO_DEL_ALERGENO[a]}</svg></span>`;

const ESTILO_DE_LOS_CIRCULOS = `
  .al { display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; color: #fff; }
  .al svg { width: 62%; height: 62%; }
`;

export interface DatosDelCartelDeAlergenos {
  readonly marca: MarcaDelDocumento;
  readonly hechoEl: string;
  /** La carta del local en internet, si enseña los alérgenos. */
  readonly carta: string | null;
}

export function cartelDeAlergenos(datos: DatosDelCartelDeAlergenos): string {
  const cuerpo = `
<main class="cartel">
  <div class="arriba"><h1>¿Tienes alguna alergia o intolerancia?</h1></div>
  <div class="abajo">
    <p class="pide">Pide la información de alérgenos de nuestros platos a cualquier persona del equipo. La tenemos por escrito.</p>
    <div class="catorce">${ALERGENOS.map((a) => circulo(a, '19mm')).join('')}</div>
    <div class="pie-del-cartel">${
      datos.carta === null
        ? ''
        : `<div class="qr">${renderSVG(datos.carta, { ecc: 'Q', border: 0 })}</div>`
    }<p><b>${datos.carta === null ? escapar(datos.marca.nombreDelLocal) : 'La carta, con sus alérgenos'}</b>${
      datos.carta === null ? '' : `<br>${escapar(datos.marca.nombreDelLocal)}`
    }</p></div>
  </div>
</main>`;
  return paginaDelDocumento({
    titulo: 'Cartel de alérgenos',
    subtitulo: 'Para la sala',
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    cuerpo,
    estilo: `${ESTILO_DE_LOS_CIRCULOS}
  @page { margin: 0; }
  .cabecera { display: none; }
  .cartel { height: 296mm; display: flex; flex-direction: column; }
  .arriba { background: linear-gradient(135deg, #138b8d, #0b4a55); color: #fff; padding: 26mm 18mm 22mm; }
  .arriba h1 { margin: 0; font-size: 46pt; line-height: 1.08; font-weight: 800; letter-spacing: -0.02em; }
  .abajo { flex: 1; display: flex; flex-direction: column; padding: 16mm 18mm; }
  .pide { font-size: 23pt; line-height: 1.35; font-weight: 600; margin: 0; }
  .catorce { display: grid; grid-template-columns: repeat(7, 19mm); justify-content: space-between; gap: 6mm 0; margin: 14mm 0; }
  .pie-del-cartel { margin-top: auto; border-top: 0.5mm solid #d9d5cb; padding-top: 10mm; display: flex; align-items: center; gap: 9mm; font-size: 16pt; }
  .pie-del-cartel p { margin: 0; }
  .qr { width: 42mm; height: 42mm; }
  .qr svg { width: 100%; height: 100%; display: block; }`,
  });
}

export interface PlatoDeLaHojaDeAlergenos {
  readonly nombre: string;
  readonly seccion: string | null;
  readonly alergenos: readonly string[];
  readonly trazas: readonly string[];
  /** Falta revisarlo desde que cambió, o no se ha revisado nunca. */
  readonly sinRevisar: boolean;
}

export interface DatosDeLaHojaDeAlergenos {
  readonly marca: MarcaDelDocumento;
  readonly hechoEl: string;
  /** «Revisado por Nuria el 14 de diciembre, a las 17:20», o nulo si no se ha revisado. */
  readonly revisado: string | null;
  readonly platos: readonly PlatoDeLaHojaDeAlergenos[];
}

export function hojaDeAlergenos(datos: DatosDeLaHojaDeAlergenos): string {
  const secciones = [...new Set(datos.platos.map((p) => p.seccion))];
  const filaDe = (p: PlatoDeLaHojaDeAlergenos) =>
    `<tr><td class="plato">${escapar(p.nombre)}${p.sinRevisar ? ' <span class="marca">Sin revisar</span>' : ''}</td>${ALERGENOS.map(
      (a) =>
        `<td class="c">${p.alergenos.includes(a) ? circulo(a, '5.4mm') : p.trazas.includes(a) ? circulo(a, '5.4mm', 'traza') : ''}</td>`,
    ).join('')}</tr>`;
  const cuerpo = `
<div class="leyenda">${circulo('gluten', '5.4mm')} Lo lleva ${circulo('gluten', '5.4mm', 'traza')} Puede contener trazas</div>
<table class="matriz">
  <thead><tr><th>Plato</th>${ALERGENOS.map(
    (a) =>
      `<th class="c"><span title="${escapar(NOMBRE_DEL_ALERGENO[a])}">${escapar(NOMBRE_CORTO_DEL_ALERGENO[a])}</span></th>`,
  ).join('')}</tr></thead>
  <tbody>${secciones
    .map(
      (s) =>
        `${s === null ? '' : `<tr class="seccion"><td colspan="15">${escapar(s)}</td></tr>`}${datos.platos
          .filter((p) => p.seccion === s)
          .map(filaDe)
          .join('')}`,
    )
    .join('')}</tbody>
</table>
${unaNota('Los alérgenos salen de las fichas y de la carta del local. Que un plato no tenga marca de trazas no asegura que no las haya.')}`;
  return paginaDelDocumento({
    titulo: 'Alérgenos de la carta',
    subtitulo: datos.revisado ?? 'Sin revisar',
    marca: datos.marca,
    hechoEl: datos.hechoEl,
    cuerpo,
    apaisado: true,
    estilo: `${ESTILO_DE_LOS_CIRCULOS}
  .leyenda { display: flex; align-items: center; gap: 2mm; margin: 5mm 0 3mm; }
  .leyenda .traza { margin-left: 5mm; }
  .matriz td, .matriz th { padding: 1.3mm 1mm; vertical-align: middle; }
  .matriz .c { text-align: center; width: 5.2%; font-size: 6pt; letter-spacing: 0; text-transform: none; }
  .matriz .plato { font-weight: 600; }
  .matriz .seccion td { background: #f0eee9; font-weight: 700; font-size: 8pt; }`,
  });
}
