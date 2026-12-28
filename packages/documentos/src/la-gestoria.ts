import type { Casilla, UnaHoja } from '@estook/dominio';
import {
  lasFrases,
  paginaDelDocumento,
  unaNota,
  unaTabla,
  unParrafo,
  unTitulo,
  type MarcaDelDocumento,
} from './base.ts';

/**
 * El trimestre para la gestoría, en papel (0243). **Las mismas hojas que el Excel**, una detrás de otra: así el
 * PDF y la hoja de cálculo no pueden decir cosas distintas.
 */
export interface DatosDeLaGestoria {
  readonly marca: MarcaDelDocumento;
  /** «4.º trimestre de 2026». */
  readonly trimestre: string;
  /** «Del 1 de octubre al 31 de diciembre · B12345678». */
  readonly debajo: string;
  readonly hechoEl: string;
  readonly hojas: readonly UnaHoja[];
  /** Lo que conviene mirar antes de presentar nada. */
  readonly avisos: readonly string[];
}

const NUMERO = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  // De mil en adelante, con su punto: «1.250,00», también con cuatro cifras.
  useGrouping: 'always',
} as Intl.NumberFormatOptions);

function comoSeLee(c: Casilla | undefined): string {
  if (c === null || c === undefined) return '';
  // «10 %» no se parte en dos líneas.
  if (typeof c === 'string') return c.replace(/(\d) %/g, '$1\u00a0%');
  if (typeof c === 'number') return String(c).replace('.', ',');
  return 'centimos' in c ? NUMERO.format(c.centimos / 100) : c.fecha.split('-').reverse().join('/');
}

export function documentoDeLaGestoria(datos: DatosDeLaGestoria): string {
  const hojas = datos.hojas.map((h) => {
    const [cabecera = [], ...filas] = h.filas;
    const esNumero = (i: number) =>
      filas.some((f) => {
        const c = f[i];
        return typeof c === 'number' || (c !== null && typeof c === 'object' && 'centimos' in c);
      });
    const columnas = cabecera.map((c, i) => ({ titulo: comoSeLee(c), numero: esNumero(i) }));
    return `${unTitulo(h.nombre)}${
      filas.length === 0
        ? unParrafo('Nada en este trimestre.', 'suave')
        : unaTabla(
            columnas,
            filas.map((f) => columnas.map((_, i) => comoSeLee(f[i]))),
          )
    }`;
  });
  return paginaDelDocumento({
    marca: datos.marca,
    titulo: datos.trimestre,
    subtitulo: datos.debajo,
    hechoEl: datos.hechoEl,
    cuerpo: `${lasFrases(datos.avisos)}${hojas.join('')}${unaNota(
      'Estook prepara los datos. Los impuestos los presenta tu gestoría.',
    )}`,
  });
}
