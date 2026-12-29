/**
 * El inicio de estook.com (0174): la intro del fuego, la flor, el pedido con su ticket, los
 * aparatos, la suite, los precios y las preguntas. El orden de los `import` es el orden en que
 * corren: las librerías, el ticket de la mesa 3, el movimiento común y, al final, la intro.
 */
import './web.css';
import './globales.ts';
import './ticket.js';
import './web.js';
import './intro.js';
import { arrancarLaPagina } from './comun.ts';
import { anunciarLaOferta, abrirLosPlanes, llevarLaLlegada, rebajarLosPrecios } from './llegada.ts';

arrancarLaPagina('portada');
llevarLaLlegada();
abrirLosPlanes();
rebajarLosPrecios();
anunciarLaOferta();
