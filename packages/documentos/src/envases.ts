import {
  LIENZO_DEL_CARTEL,
  lasFrasesDelCartel,
  losColoresDelCartel,
  TRAZOS_DEL_CARTEL,
  type TamanoDelCartel,
} from '@estook/dominio';
import { escapar, logoSeguro, paginaDelDocumento, type MarcaDelDocumento } from './base.ts';

/**
 * **El cartel de los envases** (0278; Reglamento (UE) 2025/40, artículo 32), con el logo y el color del local.
 * Las frases y el dibujo son los de la app (`el-cartel-de-envases.ts`). Se mide en anchos de hoja: el A5 es el
 * mismo cartel, más pequeño.
 */
export interface DatosDelCartelDeEnvases {
  readonly marca: MarcaDelDocumento;
  readonly hechoEl: string;
  readonly cobraElEnvase: boolean;
  readonly papel: TamanoDelCartel;
}

const ANCHO_EN_MM: Readonly<Record<TamanoDelCartel, number>> = { A4: 210, A5: 148 };
const ALTO_EN_MM: Readonly<Record<TamanoDelCartel, number>> = { A4: 297, A5: 210 };

export function cartelDeEnvases(datos: DatosDelCartelDeEnvases): string {
  const { marca, papel } = datos;
  const frases = lasFrasesDelCartel(datos.cobraElEnvase);
  const color = losColoresDelCartel(marca.color);
  const logo = logoSeguro(marca.logo);
  /** Tantas centésimas del ancho de la hoja. */
  const w = (n: number) => `${((ANCHO_EN_MM[papel] * n) / 100).toFixed(2)}mm`;
  const cuerpo = `
<main class="cartel">
  <div class="local">${logo === null ? '' : `<img src="${escapar(logo)}" alt="">`}<span>${escapar(marca.nombreDelLocal)}</span></div>
  <svg viewBox="${LIENZO_DEL_CARTEL}" aria-hidden="true"><g stroke="#fff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${TRAZOS_DEL_CARTEL.map(
    (t) => `<path d="${t.d}" fill="${t.relleno}"/>`,
  ).join('')}</g></svg>
  <h1>${escapar(frases.titulo)}</h1>
  <p class="frase">${escapar(frases.frase)}</p>
  <div class="abajo">${escapar(frases.pie)}<br><small>${escapar(frases.ley)}</small></div>
</main>`;
  return paginaDelDocumento({
    titulo: 'Cartel de los envases',
    subtitulo: '',
    marca,
    hechoEl: datos.hechoEl,
    cuerpo,
    ...(papel === 'A5' ? { papel } : {}),
    estilo: `
  @page { margin: 0; }
  .cabecera { display: none; }
  /* Un milímetro menos que la hoja: con la hoja entera, el redondeo sacaba una segunda en blanco. */
  .cartel { height: ${String(ALTO_EN_MM[papel] - 1)}mm; padding: ${w(8)}; display: flex; flex-direction: column; color: #fff; overflow: hidden;
    background: radial-gradient(90% 55% at 88% 4%, ${color.claro}, transparent 70%), linear-gradient(165deg, ${color.medio}, ${color.oscuro}); }
  html { background: ${color.oscuro}; }
  .local { display: flex; align-items: center; gap: ${w(2.5)}; font-weight: 700; font-size: ${w(5.2)}; line-height: 1.15; }
  .local span { min-width: 0; overflow-wrap: anywhere; }
  .local img { flex: none; width: ${w(13)}; height: ${w(13)}; border-radius: ${w(3)}; background: #fff; padding: ${w(1)}; object-fit: contain; }
  .cartel svg { width: ${w(56)}; margin: ${w(4)} auto ${w(3)}; flex: none; }
  .cartel h1 { margin: 0; font-size: ${w(13.6)}; line-height: .98; font-weight: 700; letter-spacing: -0.035em; }
  .frase { margin: ${w(3.5)} 0 0; font-size: ${w(6)}; line-height: 1.22; font-weight: 600; }
  .abajo { margin-top: auto; padding-top: ${w(3)}; border-top: ${w(0.35)} solid rgba(255, 255, 255, .4); font-size: ${w(3.9)}; line-height: 1.35; font-weight: 500; }
  .abajo small { font-size: ${w(3)}; opacity: .85; }`,
  });
}
