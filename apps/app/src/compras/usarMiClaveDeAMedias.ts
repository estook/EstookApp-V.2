import { usarSesion } from '../sesion/Sesion.tsx';
import { claveDeAMedias } from './aMedias.ts';

/** Dónde se guardan mis compras a medias en este local. Nulo mientras no se sabe quién soy. */
export function usarMiClaveDeAMedias(): string | null {
  const { yo } = usarSesion();
  const personaId = yo?.personaId ?? null;
  const localId = yo?.local?.id ?? null;
  return personaId === null || localId === null ? null : claveDeAMedias(localId, personaId);
}
