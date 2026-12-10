# 0174 · La web nueva de estook.com, la maqueta aprobada tal cual

**Fecha:** 9 de diciembre de 2026
**Estado:** en `la-web-nueva`, en su PR. Sin migración y sin tocar la API: al fusionar, GitHub publica
la web sola.
**Sale de:** Richi, 9-dic, con la segunda maqueta de la web ([`docs/maquetas/la-web/`](../maquetas/la-web/)):
«todo lo demás está perfecto, me gusta […] que quede exactamente igual, o sube esta directamente».
**Cambia:** la portada básica de la [0042](0042-registro-abierto-google-y-la-oferta.md), que se va
entera, y cierra la parte de W · 1 que se podía hacer sin la compra ([el plan](../web-publica.md)).

## 1 · Lo que dijo Richi (9-dic)

Sobre la maqueta, tres cosas y una más:

1. **La intro empieza a oscuras del todo**: se veía una forma de fondo en el primer fotograma.
2. **Pasada la intro, no se vuelve a ella** al subir, «para que no se rayen o se pierdan»: solo con
   «Ver la intro otra vez».
3. **Lo demás, tal cual**: «perfecta, me gusta […] actualiza docs y todo para que quede constancia».
4. **En el móvil, menos deslizar**: «para no tener que mover 40 veces el dedo».

Las seis preguntas que le hice antes (el reparto de las secciones, las 500 preguntas de Fogón con Pro,
el ticket de Casa Lola, el peso de la intro, cómo se dice lo de sin internet y Descargas) no las
contestó una a una: con «exactamente igual» se quedan **como estaban en la maqueta**. Descargas, todo
«Próximamente», porque solo se anuncia lo que existe.

## 2 · Lo que hay

| Página      | Dirección                 | Qué tiene                                                                                         |
| ----------- | ------------------------- | ------------------------------------------------------------------------------------------------- |
| Inicio      | `estook.com/`             | La intro, muchas apps, la flor, la mesa 3, los aparatos, la suite, precios, preguntas y el cierre |
| Precios     | `estook.com/precios/`     | Los tres planes, al mes o al año, lo que entra en cada uno y sus preguntas                        |
| Descargas   | `estook.com/descargas/`   | Cada aparato, todo «Próximamente»                                                                 |
| Contacto    | `estook.com/contacto/`    | El correo, el teléfono y un formulario que llega a info@estook.com (por Formspree desde la 0176)  |
| Privacidad  | `estook.com/privacidad/`  | El texto de siempre, con el aspecto nuevo                                                         |
| Condiciones | `estook.com/condiciones/` | Lo mismo                                                                                          |

**Entrar** y **Crear cuenta** siguen siendo las de la app (`/app/` y `/app/#/crear-cuenta`): son las
que entran de verdad, con Google, la contraseña y la oferta. Las de la maqueta (`entrar.html` y
`crear-cuenta.html`) se llevan a la app en la entrega siguiente, **con el aspecto nuevo y haciendo lo
mismo que hoy** (rediseñar no es cambiar lo que hace).

## 3 · La intro

- **Arranca negra del todo** (la luz empieza en 0) y se enciende al deslizar.
- **Al terminar se cierra**: la portada queda arriba como una página normal y al subir ya no se vuelve
  al fuego. Lo mismo con «Saltar la intro», que deja el foco en «Crear cuenta».
- **«Ver la intro otra vez»**, bajo los botones, la vuelve a poner.
- **No se repite en la misma visita**: se recuerda en el `sessionStorage` del navegador
  (`estook.web.intro`), que se borra al cerrar la pestaña. Es de los que **no piden consentimiento**:
  sirve para lo que pide quien visita, no rastrea y no sale del navegador (LSSI, art. 22.2, y la guía de
  cookies de la AEPD). Está dicho en Privacidad › Cookies.
- Con «menos movimiento» en el aparato, o si se llega a un apartado (`/#precios`), va directa.

## 4 · El móvil, con menos dedo

Los tramos que se recorren deslizando son más cortos en el móvil (hasta 680 px de ancho): la intro de
460 a 300 pantallas por cien, «muchas apps» de 300 a 190, la flor de 660 a 420 y la mesa 3 de 640 a 400.
La portada entera pasa de unas 40 pantallas a unas 22, y lo que pasa en cada una es lo mismo.

## 5 · Cómo está hecha

- **El movimiento es el de la maqueta, el mismo código**: `apps/web/src/web/web.js`, `intro.js` y
  `ticket.js`, en JavaScript llano. Se cambiaron solo las direcciones, el formulario de contacto, y tres
  arreglos que salieron al empaquetarla (apartado 8).
- **GSAP 3.13 con ScrollTrigger y Lenis 1.3.4**, instalados con `pnpm` (versión exacta) y empaquetados
  con la web: **nada se carga de otro servidor**. La política de seguridad de la página no deja
  scripts de fuera ni fuentes de Google, y así se queda.
- **Las letras, de casa**: Montserrat, la misma de Estook (`packages/ui/fuentes`), y JetBrains Mono para
  el ticket (`apps/web/src/web/fuentes`).
- **Cada página es HTML de verdad** (`vite.config.ts`, seis entradas): Google la lee entera sin
  ejecutar nada. Las preguntas frecuentes están escritas en el HTML, no pintadas después.
- **Las piezas comunes** (cabecera, menú del móvil, pie, fondo vivo) las pinta `web.js` en todas.
  Privacidad y Condiciones siguen en React por su texto legal (`Legal.tsx`, con el titular de siempre).
- **El código del vendedor** (`?ref=`) viaja en todos los enlaces de la web, y la portada sigue
  anunciando la oferta y el descuento del vendedor como antes (`llegada.ts`).
- **Tailwind y los componentes de la app ya no entran en la web**: no los usaba.

## 6 · El SEO

Título y descripción por página, `canonical`, Open Graph, `robots.txt` (fuera `/app/`, `/admin/`,
`/tpv/` y `/factura/`), `sitemap.xml` con las seis páginas, y datos de schema.org: la empresa y el
programa con el precio de Pro en el inicio, y las preguntas y las migas de pan en Precios.

## 7 · Lo que no está, y por qué

- **El formulario de contacto no envía desde la web**: abre el correo de quien escribe con el mensaje
  listo para `info@estook.com`. Para enviar desde la web haría falta un servicio de correo nuevo, y eso
  es una clave que tiene que crear Richi. Se puede añadir cuando quiera.
- **«Declaración responsable» ya no está en el pie**: no hay página pública con ella (se firma en el
  admin, 0173). Si se quiere a la vista, se hace su página.
- **Search Console y la ficha de empresa de Google**, con Richi, tras publicar.

## 8 · Lo que se arregló al llevarla

- **El ticket de la mesa 3 no salía en la web empaquetada**: Vite pone delante el código común y los
  datos del ticket llegaban después. Ahora se pinta en cuanto están, lleguen antes o después.
- **Tres avisos de GSAP en la consola** (animaciones de cosas que no hay en esa pantalla): ahora solo
  anima lo que existe.
- **El pie del ordenador de Fogón asomaba 3 píxeles** por la derecha en el móvil y la página crecía a lo
  ancho. Se corta en el borde de la pantalla: no se ve distinto.

## 9 · La maqueta, guardada

`docs/maquetas/la-web/` queda en el repositorio como la aprobó Richi, con los cambios del apartado 1,
para mirarla con `ver-la-maqueta.cmd`. Los 240 fotogramas del fuego no se guardan dos veces: el
lanzador los copia de `apps/web/public/fuego` si faltan.
