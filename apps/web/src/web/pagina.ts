/**
 * Precios, Descargas y Contacto (0174): el marco común, el movimiento y lo de cada visita.
 * El orden de los `import` es el orden en que corren: primero las librerías, luego `web.js`.
 */
import './web.css';
import './globales.ts';
import './web.js';
import { arrancarLaPagina } from './comun.ts';
import { abrirLosPlanes, llevarLaLlegada, rebajarLosPrecios } from './llegada.ts';

arrancarLaPagina(document.body.dataset['pagina'] ?? 'web');
llevarLaLlegada();
abrirLosPlanes();
rebajarLosPrecios();
