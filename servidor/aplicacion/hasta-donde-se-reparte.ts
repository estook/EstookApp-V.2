import { z } from 'zod';
import { CODIGOS_POSTALES_COMO_MUCHO, esUnCodigoPostal } from '@estook/dominio';

/** **Hasta dónde se reparte lo que se pide online, y desde cuánto es gratis** (0265): Ajustes › Reparto. */
export const entradaDeLosCodigosPostales = z
  .array(z.string().refine(esUnCodigoPostal, { message: 'Un código postal son cinco cifras.' }))
  .max(CODIGOS_POSTALES_COMO_MUCHO);
export const entradaDelEnvioGratis = z.number().int().min(1).max(100_000).nullable();
