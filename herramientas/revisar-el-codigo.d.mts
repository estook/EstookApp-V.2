/** Una parte del repaso de estilo: cómo se llama y qué se le pasa a ESLint. */
export interface ParteDelRepaso {
  readonly nombre: string;
  readonly mira: readonly string[];
}

export const APARTE: readonly string[];
export const PARTES: readonly ParteDelRepaso[];
