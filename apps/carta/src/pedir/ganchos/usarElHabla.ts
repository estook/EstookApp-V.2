import { createContext, useContext } from 'react';
import { laFrase, type FraseDeLaTienda, type LenguaDeLaCarta } from '@estook/dominio';

export type Decir = (
  frase: FraseDeLaTienda,
  datos?: Readonly<Record<string, string | number>>,
) => string;

/** El idioma en que se lee la tienda, y cómo se dice cada cosa en él. */
export interface ElHabla {
  readonly lengua: LenguaDeLaCarta;
  readonly di: Decir;
}
export function elHabla(lengua: LenguaDeLaCarta, local: string): ElHabla {
  return { lengua, di: (frase, datos) => laFrase(lengua, frase, { local, ...datos }) };
}
export const Habla = createContext<ElHabla>(elHabla('es', ''));
export const usarElHabla = () => useContext(Habla);
