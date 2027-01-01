import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './web/web.css';
import './web/globales.ts';
import './web/web.js';
import { arrancarLaPagina } from './web/comun.ts';
import { llevarLaLlegada } from './web/llegada.ts';

/**
 * Arrancar una página legal de la web (0042, 0174): la privacidad, las condiciones y el contrato de datos.
 *
 * El marco (la cabecera, el fondo vivo y el pie) es el de toda la web nueva y lo pone `web.js`
 * en el HTML de cada página; aquí se pintan los textos dentro de `#raiz`. Los errores a Sentry
 * y el registro, como en las demás páginas.
 */
export function arrancar(pagina: string, contenido: ReactNode): void {
  arrancarLaPagina(pagina);
  llevarLaLlegada();

  const raiz = document.getElementById('raiz');
  if (!raiz) throw new Error('Falta el elemento #raiz en el HTML');

  createRoot(raiz).render(<StrictMode>{contenido}</StrictMode>);
}
