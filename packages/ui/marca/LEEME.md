# Marca

Los dos colores, para que no se inventen: **negro** (las letras y el símbolo) y
**naranja `#FF7A00`**. El resto de la interfaz usa el charcoal `#111C1F` de las
fichas de B1 ([`estilos/fichas.css`](../estilos/fichas.css)); aquí solo están las
formas.

## Los originales

Desde el **3-dic-2026** la marca son los **vectoriales originales de Richi**
(antes había PNG y un símbolo vectorizado a mano). Son los únicos dueños de la forma:

| Fichero                     | Qué es                                       | Dónde se usa                                 |
| --------------------------- | -------------------------------------------- | -------------------------------------------- |
| `estook-logo.svg`           | El logo horizontal (símbolo + ESTOOK), negro | Fondos claros: la barra, la puerta, la web   |
| `estook-logo-oscuro.svg`    | El mismo, con las letras en blanco           | Fondos oscuros: el menú, el tema oscuro, TPV |
| `estook-simbolo.svg`        | El símbolo solo, negro                       | De él salen el favicon y los iconos          |
| `estook-simbolo-blanco.svg` | El símbolo solo, blanco                      | Sobre fondos oscuros                         |
| `Fogonicono.png`            | Fogón, la mascota · el original · 1,2 MB     | Fuente de `fogon.png`                        |

**En la app va el logo horizontal sin texto debajo.** El que lleva «tu cocina, bajo
control» se queda para el marketing (Richi, 3-dic): no está en el repositorio.

## Lo que se genera, y no se edita a mano

[`herramientas/iconos-de-marca.mjs`](../../../herramientas/iconos-de-marca.mjs) saca
del símbolo todo lo demás y lo reparte a las cinco aplicaciones y a la caja de Windows:

| Fichero                                | Qué es                                                               |
| -------------------------------------- | -------------------------------------------------------------------- |
| `favicon.svg`                          | El símbolo en cuadrado, con margen; **blanco en una pestaña oscura** |
| `apple-touch-icon.png`                 | 180 px, sin transparencia (la pantalla de inicio del iPhone)         |
| `pwa-192.png` · `pwa-512.png`          | La app instalable                                                    |
| `pwa-512-recortable.png`               | La misma con más margen: Android la recorta en círculo               |
| `insignia-96.png`                      | Blanca y sin fondo: la insignia de los avisos al móvil               |
| `apps/caja-windows/recursos/icono.png` | El icono de la caja de Windows                                       |

Los PNG solo existen porque iOS, Android y Windows los exigen; los pinta el Chromium
de las pruebas de pantalla a partir del SVG, así que no pueden separarse de él.
`fogon.png` (128 px, 13 KB) lo reduce
[`herramientas/reducir-marca.mjs`](../../../herramientas/reducir-marca.mjs).

## Los logos de las plataformas

Los de Uber Eats y Glovo son **de ellas**: van tal cual, sin cambiarles el dibujo ni el color ([0264](../../../docs/decisiones/0264-los-logos-de-uber-eats-y-glovo.md)). Los originales, `uber-eats-original.webp` y `glovo-original.png`, los dio Richi el 31-dic-2026. De ellos salen `uber-eats.webp` y `glovo.webp` (192 px) con [`herramientas/logos-de-las-plataformas.mjs`](../../../herramientas/logos-de-las-plataformas.mjs), que los reparte a la app y a la caja. En pantalla los pinta `LogoDePlataforma`, y nadie más.

## Si cambia la marca

1. Se sustituyen los SVG de esta carpeta, con los mismos nombres.
2. `node herramientas/iconos-de-marca.mjs`
3. Se sube todo lo que haya cambiado.
