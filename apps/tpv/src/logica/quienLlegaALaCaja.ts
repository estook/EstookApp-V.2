import { hablaConLaCaja, puedeSerDeAlguien } from '@estook/dominio';
import type { ComoEstaElCentro } from '@estook/impresion';
import type { UnAparato } from '../datos/tipos.ts';

/**
 * **Quién llega a la caja**, para Ajustes del TPV › Aparatos (T5 · 2 · 2 · 2, decisión 0124;
 * maquetas de T5 · 2, sección 3, y de la caja de centro, secciones 1 a 3): cálculo puro, sin
 * pantalla, para probarlo.
 */

/** Si el local tiene caja de centro: entonces se dice cómo llega cada uno. */
export function hayCentro(aparatos: readonly UnAparato[]): boolean {
  return aparatos.some((a) => a.esElCentro === true);
}

/** Sigue sin internet: el centro, quien llega a él, y el iPhone que guarda lo suyo. */
function sigue(a: UnAparato): boolean {
  if (a.esElCentro === true) return true;
  // Otra caja para Windows, que no es la de centro, cobra e imprime ella sola (0211).
  if (a.pideSerElCentro === true) return true;
  if (a.camino === 'llega') return true;
  // Una pantalla en un iPad no recibe sin internet: la cocina tira del papel.
  return a.camino === 'guarda_lo_suyo' && a.funcion !== 'cocina' && a.funcion !== 'barra';
}

/** «4 de 5 siguen sin internet»: sin contar los que van a lo suyo (fichar, el APPCC y el de reparto). */
export function cuantosSiguen(aparatos: readonly UnAparato[]): string {
  const cuentan = aparatos.filter((a) => hablaConLaCaja(a.funcion) && a.vale);
  return `${String(cuentan.filter(sigue).length)} de ${String(cuentan.length)} siguen sin internet`;
}

function elSistema(a: UnAparato): string | null {
  switch (a.sistema) {
    case 'android':
      return a.funcion === 'cocina' || a.funcion === 'barra' ? 'Tablet Android' : 'Android';
    case 'ios':
      return puedeSerDeAlguien(a.funcion) ? 'iPhone' : 'iPad';
    case 'windows':
      return 'Windows';
    default:
      return null;
  }
}

/** Si es la caja de centro, también apagada: la permitida o, con una API de antes, la que lo dice. */
export function esLaCajaDeCentro(a: UnAparato): boolean {
  return a.esElCentro === true || (a.permisoDelCentro ?? null) !== null;
}

/**
 * **Con qué caja habla este aparato** (0211): la propia caja para Windows, consigo misma y con su clave,
 * aunque la de centro sea otra; con la clave de la otra no se abre lo suyo, y sin internet no cobraría.
 */
export function laCajaConLaQueHabla<C>(porDentro: C | null, laDeCentro: C | null | undefined) {
  return porDentro ?? laDeCentro ?? null;
}

/** «Permitida por Rosa el 23 de diciembre». Sin nombre, ya lo era antes de pedir permiso (0211). */
export function quienLoPermitio(permiso: {
  readonly por: string | null;
  readonly en: string;
}): string {
  if (permiso.por === null) return 'Guarda los PIN del equipo, cifrados';
  const dia = new Date(permiso.en).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  return `Permitida por ${permiso.por} el ${dia}`;
}

/** Lo que se añade a la línea de un aparato: qué es y por qué no llegaría. */
export function comoSeDice(a: UnAparato, loQueEs: string): string {
  if (a.esElCentro === true) {
    const por =
      a.centroPor === 'cable' ? ' · por cable' : a.centroPor === 'wifi' ? ' · por wifi' : '';
    return `${loQueEs}${por}`;
  }
  const partes = [elSistema(a), loQueEs.charAt(0).toLowerCase() + loQueEs.slice(1)].filter(
    (p): p is string => p !== null && p !== '',
  );
  if (a.camino === 'con_datos') partes.push('con datos');
  if (a.camino === 'sin_permiso') partes.push('sin el permiso de Chrome');
  if (a.camino === 'bloqueado') partes.push('Chrome lo bloqueó');
  return partes.join(' · ');
}

/**
 * A la derecha: si llega, o qué le pasa. Nulo si no se sabe, y en la propia caja de centro: se dice si
 * está en línea, y que es el centro lo dice su sello (0211).
 */
export function elEstado(
  a: UnAparato,
): { readonly texto: string; readonly tono: 'bien' | 'atencion' | 'tenue' } | 'como_darlo' | null {
  if (a.esElCentro === true) return null;
  switch (a.camino) {
    case 'llega':
      return { texto: 'Llega a la caja', tono: 'bien' };
    case 'guarda_lo_suyo':
      return a.funcion === 'cocina' || a.funcion === 'barra'
        ? { texto: 'Sin internet, el papel', tono: 'tenue' }
        : { texto: 'Guarda lo suyo', tono: 'tenue' };
    case 'no_llega':
      return { texto: 'No llega a la caja', tono: 'atencion' };
    case 'con_datos':
      return { texto: 'No llegaría a la caja', tono: 'atencion' };
    case 'sin_permiso':
    case 'bloqueado':
      return 'como_darlo';
    default:
      return null;
  }
}

/** Si Windows no deja a esta caja escuchar en la red del local (y no es por la red pública). */
export function windowsNoLaDeja(caja: ComoEstaElCentro | null): boolean {
  const windows = caja?.windows;
  return (
    windows !== undefined && windows.red?.publica !== true && windows.cortafuegos === 'no_deja'
  );
}
