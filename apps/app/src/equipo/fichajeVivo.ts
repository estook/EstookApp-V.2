import { TURNO_SOSPECHOSO_DESDE } from '@estook/dominio';
import type { MiFichaje, QuienEstaTrabajando } from './contrato.ts';

/**
 * **El fichaje en vivo** (0171; Richi, 8-dic: «tiene que ser live, todo el rato, tanto la app como
 * el TPV»). La API dice lo que llevaba cada uno al leer; mientras el turno sigue abierto (y no está en
 * una pausa que no cuenta), cada minuto que pasa **se suma en el segundo en que se cumple**, contado
 * desde la hora de entrada. Antes «Hoy llevas 3 h 12» no se movía hasta otra lectura.
 *
 * Solo se pinta: lo que vale (la jornada, las horas del mes) lo cuenta el servidor.
 */

const UN_MINUTO = 60_000;

/**
 * Los minutos enteros que se han cumplido desde `desde` entre `leidoEn` y `ahora`. **A las doce horas se
 * para** (0213), como en el servidor: se fue sin fichar la salida.
 */
function losQueSeHanCumplido(desde: string, ahora: number, leidoEn: number): number {
  const entro = Date.parse(desde);
  if (Number.isNaN(entro)) return 0;
  const tope = entro + TURNO_SOSPECHOSO_DESDE * UN_MINUTO;
  return Math.max(
    0,
    Math.floor((Math.min(ahora, tope) - entro) / UN_MINUTO) -
      Math.floor((leidoEn - entro) / UN_MINUTO),
  );
}

export function elFichajeAhora(mio: MiFichaje, ahora: number, leidoEn: number): MiFichaje {
  if (mio.abierto === null) return mio;
  const enPausa = mio.enPausaDesde !== null && mio.enPausaDesde !== undefined;
  if (enPausa && mio.pausaCuentaComoTrabajo !== true) return mio;
  const mas = losQueSeHanCumplido(mio.abierto.entroEn, ahora, leidoEn);
  if (mas === 0) return mio;
  return {
    ...mio,
    abierto: { ...mio.abierto, minutos: mio.abierto.minutos + mas },
    minutosDeHoy: mio.minutosDeHoy + mas,
    minutosDeLaSemana: mio.minutosDeLaSemana + mas,
  };
}

/** Quien está dentro, con sus minutos al momento. */
export function quienEstaDentroAhora(
  persona: QuienEstaTrabajando,
  ahora: number,
  leidoEn: number,
): QuienEstaTrabajando {
  if (!persona.dentro || persona.desde === null) return persona;
  const mas = losQueSeHanCumplido(persona.desde, ahora, leidoEn);
  if (mas === 0) return persona;
  return {
    ...persona,
    minutos: persona.minutos === null ? null : persona.minutos + mas,
    minutosDeHoy: persona.minutosDeHoy + mas,
  };
}
