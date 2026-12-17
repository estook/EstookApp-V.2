import {
  NOMBRE_DEL_ALERGENO,
  esAlergeno,
  type CambioEnLaPlataforma,
  type LaReglaDelPrecio,
} from '@estook/dominio';
import { usarLectura } from '../ganchos/usarLectura.ts';

/**
 * **Lo que devuelve el servidor de la carta en Uber Eats** (M29 · 2, la 0192): `la_carta_en_uber` y
 * `la_carta_que_hay_en_uber`. Las mismas formas que `servidor/aplicacion/comandos/la-carta-en-uber.ts`.
 */

export type ComoEstaEnUber = 'subido' | 'sin_subir' | 'agotado' | 'fuera' | 'sin_precio';

export interface PlatoEnUber {
  readonly id: string;
  readonly nombre: string;
  readonly version: number;
  readonly seccionId: string | null;
  readonly precioSala: number | null;
  readonly precioAMano: number | null;
  readonly precio: number | null;
  readonly aMano: boolean;
  readonly teQueda: number | null;
  readonly iva: number | null;
  readonly categoria: string;
  readonly va: boolean;
  readonly como: ComoEstaEnUber;
  readonly miniatura: string | null;
  readonly conFoto: boolean;
  /** La foto grande, firmada; opcional: una API de antes no la manda. */
  readonly foto?: string | null;
  readonly alergenos: readonly string[];
  readonly opciones: number;
  readonly alcohol: boolean;
  readonly agotado: string | null;
}

export interface SeccionEnUber {
  readonly id: string;
  readonly nombre: string;
  readonly platos: readonly PlatoEnUber[];
}

export interface LaCartaEnUber {
  readonly conectada: boolean;
  readonly tienda: { readonly nombre: string; readonly conectadaEn: string } | null;
  readonly empezada: boolean;
  readonly regla: LaReglaDelPrecio;
  readonly comision: number | null;
  /** El envase de Uber, en céntimos; opcional: una API de antes no lo manda. */
  readonly envase?: number | null;
  readonly horario: { readonly deGoogle: boolean; readonly enCorto: readonly string[] } | null;
  readonly subida: { readonly en: string; readonly por: string | null } | null;
  readonly secciones: readonly SeccionEnUber[];
  readonly cambios: readonly CambioEnLaPlataforma[];
}

export interface LaCartaQueHayEnUber {
  readonly platos: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly seccion: string | null;
    readonly precio: number | null;
    readonly platoId: string | null;
    readonly como: 'igual' | 'dudoso' | 'nuevo';
  }[];
  readonly deEstook: readonly { readonly id: string; readonly nombre: string }[];
}

/** «hoy», o «el 9 de diciembre». */
export function elDia(iso: string, ahora: Date): string {
  const fecha = new Date(iso);
  if (fecha.toDateString() === ahora.toDateString()) return 'hoy';
  return `el ${fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`;
}

/** «hoy a las 12:40». */
export function elMomento(iso: string, ahora: Date): string {
  const hora = new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `${elDia(iso, ahora)} a las ${hora}`;
}

/** Los alérgenos, como se leen: «Gluten, leche». */
export function losAlergenosEnCorto(alergenos: readonly string[]): string {
  const nombres = alergenos.filter(esAlergeno).map((a) => NOMBRE_DEL_ALERGENO[a].toLowerCase());
  const texto = nombres.join(', ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Lo que dice cada plato bajo su nombre, y en qué tono. */
/**
 * **Uber pide fotos de 320 px como mínimo** («de 320 a 6 000 px», lo investigado, F7) y la que no llega
 * no la enseña: las croquetas de IKATZ (480 × 269) salían sin foto en Uber (17-dic). La 0190 ya decía
 * que una foto pequeña avisa, pero no frena.
 */
export const LADO_MINIMO_EN_UBER = 320;

export function esPequenaParaUber(ancho: number, alto: number): boolean {
  return ancho > 0 && alto > 0 && Math.min(ancho, alto) < LADO_MINIMO_EN_UBER;
}

export function loQueDiceElPlato(
  plato: PlatoEnUber,
  fotoPequena = false,
): {
  readonly texto: string;
  readonly tono: 'normal' | 'atencion' | 'mal';
} {
  if (plato.como === 'fuera') return { texto: 'Fuera de Uber', tono: 'normal' };
  if (plato.como === 'agotado') return { texto: 'Agotado, también en Uber', tono: 'mal' };
  if (plato.como === 'sin_precio') {
    return { texto: 'Sin precio: escríbelo en «En Uber»', tono: 'atencion' };
  }
  if (!plato.conFoto) return { texto: 'Falta la foto: Uber la pide de 320 px', tono: 'atencion' };
  if (fotoPequena) {
    return { texto: 'Foto pequeña: Uber la pide de 320 px y no la enseña', tono: 'atencion' };
  }
  if (plato.alcohol) return { texto: 'Se sube marcada con alcohol', tono: 'normal' };
  const partes = ['Con foto'];
  if (plato.opciones > 0) {
    partes.push(plato.opciones === 1 ? '1 opción' : `${String(plato.opciones)} opciones`);
  } else if (plato.alergenos.length > 0) {
    partes.push(losAlergenosEnCorto(plato.alergenos));
  }
  return { texto: partes.join(' · '), tono: 'normal' };
}

export const LO_QUE_SE_VE_DEL_ESTADO: Readonly<
  Record<ComoEstaEnUber, { readonly texto: string; readonly tono: string }>
> = {
  subido: { texto: 'Subido', tono: 'bg-bien-suave text-bien' },
  sin_subir: { texto: 'Sin subir', tono: 'bg-naranja-suave text-naranja' },
  agotado: { texto: 'Agotado', tono: 'bg-mal-suave text-mal' },
  fuera: { texto: 'Fuera', tono: 'bg-fondo text-texto-suave' },
  sin_precio: { texto: 'Sin precio', tono: 'bg-atencion-suave text-atencion' },
};

/** «3 cambios sin subir». */
export function losCambiosEnUnaFrase(cuantos: number): string {
  return cuantos === 1 ? '1 cambio sin subir' : `${String(cuantos)} cambios sin subir`;
}

/** Para Carta online: la carta en Uber (la pestaña sale solo con la tienda conectada). */
export function usarLaCartaEnUber(activa: boolean) {
  return usarLectura<LaCartaEnUber>('la_carta_en_uber', {}, activa);
}
