# 0175 · Entrar y Crear cuenta, con el aspecto de la web

**Fecha:** 10 de diciembre de 2026
**Estado:** en `entrar-y-crear-cuenta`, en su PR. Sin migración y sin tocar la API.
**Sale de:** la [0174](0174-la-web-nueva.md), que dejó Entrar y Crear cuenta en la app para «la
entrega siguiente, con el aspecto nuevo y haciendo lo mismo que hoy», y de Richi, 10-dic: «¿con qué
podemos continuar?», con la web ya publicada.
**Cambia:** solo cómo se ven las pantallas de la puerta de la app (`apps/app/src/sesion`). Lo que
hacen es lo de siempre (rediseñar no es cambiar lo que hace).

## 1 · Lo que hay

Las pantallas de la maqueta aprobada ([`entrar.html`](../maquetas/la-web/entrar.html) y
[`crear-cuenta.html`](../maquetas/la-web/crear-cuenta.html)), llevadas a la app:

- **La escena viva** a un lado: tarjetas de lo que pasa en un restaurante con Estook que suben sin
  fin, brasas detrás y el lema. En Entrar, «Tu restaurante, en marcha.» y lo que pasa mientras entras;
  en Crear cuenta, «Monta tu negocio en minutos.» y lo que tendrás montado. En el móvil va arriba.
- **El formulario** al otro: «← Volver» a la web y el otro lado de la puerta («¿No tienes cuenta?
  Crear cuenta» o «¿Ya tienes cuenta? Entrar») arriba; Google en blanco; las casillas oscuras con el
  ojo para ver la contraseña; el botón naranja; las líneas entran una a una.
- **Crear cuenta** lleva los tres pasos arriba (la cuenta, el código y el plan) y **el código del
  correo, en seis cajas**: por debajo es una sola casilla, así que pegarlo o el que ofrece el móvil
  funciona igual.
- **«¿La has olvidado?»** usa el mismo marco.

Es **oscura siempre**, con cualquier tema, como la web. Lleva `.zona-oscura`, así que los avisos y
los errores de `@estook/ui` salen en oscuro sin tocarlos. Con «menos movimiento» en el aparato no se
mueve nada.

## 2 · Lo que no cambia

Todo lo que hacía: entrar con Google o con el correo y la contraseña, «¿La has olvidado o no tienes
una?», la nota del PIN, la demostración, el código de vendedor (abierto si se llega por su enlace),
la oferta de prueba, las condiciones antes de Google, el código por correo con su cuenta atrás y
«Cambiar el correo». Los nombres que leen el lector de pantalla y las pruebas son los mismos.

## 3 · Lo que decidí, y por qué

1. **«Continuar con Google»**, no el «Entrar con Google» ni el «Seguir con Google» de la maqueta: es
   la frase de la guía de marca de Google, la que revisan al aprobar la app, y la que la gente
   reconoce sin leer.
2. **El código de vendedor, plegado y al final**, como en la maqueta (antes iba bajo el nombre del
   negocio). Si se llega por el enlace de un vendedor, sale abierto y escrito.
3. **La nota del PIN, con el texto de la maqueta**, más corto: «¿Te dieron de alta sin correo? Tú
   entras en los aparatos del local, con tu PIN.»
4. **«Elige tu plan» se queda como estaba**: es después de entrar, con los planes en tarjetas, y
   rehacerlo es otro paso. Conserva su marco claro (`MarcoDelPlan`).
5. **Las animaciones, con CSS y un `canvas`**, sin GSAP: la app no lo lleva, y para esto no hace
   falta.
6. **La Montserrat, con todo su grosor en la puerta**: la de la app se declara hasta el 700 y los
   títulos de la web van en 800. Es el mismo fichero de letra, que se descarga una vez; el contador
   de tamaño (`pnpm tamano`) lo contaba dos veces y ahora cuenta cada fichero una sola.

## 4 · Quien entra sin pagar

Richi preguntó (10-dic) qué pasa si alguien entra desde estook.com sin haber pagado. **Ya está
cerrado**, desde la [0048](0048-el-pago-con-stripe.md): quien crea la cuenta, o entra con una prueba
vieja que acabó, solo ve «Elige tu plan», y **el servidor no contesta a nada más** (cada comando que
se puede usar sin pagar lo dice con `sinPagar`; el resto devuelve `pendiente_de_pago`). Pagado, sigue
al alta, que ofrece Estook TPV para Windows; después, en Ajustes. Es lo que hacen Shopify (la tienda,
congelada hasta elegir plan) y Toast (se paga antes de tener la cuenta). Square y Lightspeed dejan
probar sin tarjeta porque tienen un plan gratis al que volver, y Estook no lo tiene.

## 5 · Cómo está hecha

| Fichero                                                    | Qué lleva                                                                   |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| `apps/app/src/sesion/puerta.css`                           | Los estilos de la maqueta, todos bajo `.puerta`                             |
| `apps/app/src/sesion/LaEscena.tsx`                         | La escena viva: las tarjetas de cada lado, las brasas y el lema             |
| `apps/app/src/sesion/Formas.tsx`                           | El marco, el campo, el botón, el enlace, Google y el separador de la puerta |
| `Entrar.tsx`, `CrearCuenta.tsx` y `OlvideLaContrasena.tsx` | Las mismas pantallas, con las piezas nuevas                                 |

El texto tenue va al 55 % y no al 45 % de la maqueta: lo pequeño tiene que llegar al mínimo de
contraste (4,5), y la prueba de contraste lo mide letra a letra. El botón naranja lleva el naranja
también de color de fondo, debajo del degradado.

El separador «o con tu correo» es solo para la vista: con nombre, «Tu correo» dejaba de ser una
sola casilla al buscarla por su etiqueta.
