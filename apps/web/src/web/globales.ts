import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

/**
 * Las tres librerías del movimiento de la web (0174), en `window`.
 *
 * El movimiento es el de la maqueta aprobada (`web.js`, `intro.js`), que las busca en
 * `window.gsap`, `window.ScrollTrigger` y `window.Lenis`, como cuando venían de un CDN. Aquí
 * llegan empaquetadas con la web, porque la política de seguridad solo deja ejecutar lo que
 * sale de estook.com. Se importa **antes** que esos ficheros, y por eso ya están al empezar.
 *
 * - **GSAP y ScrollTrigger** (3.13): el movimiento atado al desplazamiento. Gratis del todo,
 *   también para uso comercial, desde abril de 2025.
 * - **Lenis** (1.3): el desplazamiento suave con la rueda. En el móvil se deja el del sistema.
 */
gsap.registerPlugin(ScrollTrigger);
Object.assign(window, { gsap, ScrollTrigger, Lenis });
