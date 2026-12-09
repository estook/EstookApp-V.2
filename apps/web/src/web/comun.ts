import { crearRegistro, resolverEntorno } from '@estook/utiles';
import { arrancarObservabilidad } from '@estook/utiles/observabilidad';

/**
 * Lo que hace cada página de la web al abrir (0042, 0174): los errores a Sentry y una línea
 * en el registro. Escrito una vez, aquí, para las páginas sueltas y para las legales.
 */
export function arrancarLaPagina(pagina: string): void {
  const entorno = resolverEntorno(import.meta.env);

  const sesionId = arrancarObservabilidad({
    dsn: import.meta.env['VITE_SENTRY_DSN'] as string | undefined,
    entorno,
    aplicacion: 'web',
    version: (import.meta.env['VITE_VERSION'] as string | undefined) ?? 'desarrollo',
  });

  crearRegistro({ base: { aplicacion: 'web', entorno, sesion_id: sesionId } }).informacion(
    `${pagina} arrancada`,
  );
}
