# 0176 · El contacto con Formspree, la web quieta en el móvil y el pago que no salía

**Fecha:** 10 de diciembre de 2026
**Estado:** en `la-web-formulario-y-movil`, en su PR. Sin migración. **Toca la API** (el arreglo del
pago): hay que desplegarla.
**Sale de:** Richi, 10-dic, con la 0175 ya en `main`: «conecta el formulario a Formspree, todo llega a
info@estook.com»; «en móvil, al hacer scroll, tiembla todo un poco; en PC está perfecto»; y, probando
una cuenta, «no hemos podido hablar con el sistema de pago» al elegir Pro.
**Cambia:** el formulario de Contacto de la web ([0174](0174-la-web-nueva.md)), cómo se desliza la web
en el móvil y cómo prepara la API los precios de Stripe ([0048](0048-el-pago-con-stripe.md),
[0160](0160-estook-pay-1-los-precios-y-tapaya.md)).

## 1 · El formulario de Contacto, con Formspree

Antes abría el programa de correo de quien escribía con el mensaje ya puesto, y la web no mandaba nada.
Ahora **lo manda la web** a Formspree (`https://formspree.io/f/xljngpnv`, la dirección que dio Richi),
y Formspree lo reenvía a info@estook.com.

- Llegan el nombre, el correo, el local, cuántos locales y el mensaje. El asunto dice «Contacto desde
  la web · el local», y **«Responder» contesta a quien escribió**.
- Mientras sale, el botón dice «Enviando…». Si llega, se vacía el formulario y dice «Mensaje enviado».
  Si no, **lo escrito se queda** y dice que se intente otra vez, o que se escriba a info@estook.com o
  se llame al 672 29 62 26.
- Una casilla escondida (`_gotcha`) para los robots: una persona no la ve y la deja vacía.
- La política de seguridad no cambia: `connect-src` ya deja `https:`. El formulario no tiene
  `action`, así que `form-action 'self'` sigue igual.
- La [privacidad](../../apps/web/src/Privacidad.tsx) nombra a Formspree entre los proveedores.
- La dirección de Formspree es pública a propósito: cualquiera la ve al abrir la página, igual que el
  correo. **No es una clave.**

## 2 · La web quieta en el móvil

**Por qué temblaba.** En el móvil la página se desplazaba sola, con la inercia del dedo, y las
animaciones (GSAP y ScrollTrigger) se calculaban un fotograma después, a su ritmo. Además, la barra del
navegador sale y se esconde al deslizar, y cada vez la web lo tomaba por un cambio de tamaño y
recolocaba cosas (el lienzo de la intro se rehacía entero). En el ordenador nada de eso pasa: la rueda
ya iba con Lenis.

**Lo que se hace:**

- **Lenis lleva también el dedo** (`syncTouch`), con la misma suavidad que la rueda. Desplazamiento y
  animaciones van en el mismo fotograma. Lo que se desliza por dentro (la tabla de Precios a lo ancho,
  el mensaje) sigue a su aire (`allowNestedScroll`).
- **En una pantalla táctil, solo se recoloca con un cambio de verdad**: otro ancho (girar el móvil), o
  un alto que cambia más de una cuarta parte. La barra del navegador ya no cuenta. ScrollTrigger ya lo
  hacía por su cuenta (`ignoreMobileResize`).
- En el ordenador no cambia nada.

## 3 · El pago que no salía

**La causa.** Cada precio de Stripe tiene su nombre (`estook-pro-mes-v4`). La primera vez que alguien
paga, la API busca en Stripe los que faltan, y crea los que no encuentra. Con la 0160 todos los precios
estrenaron versión: **faltaban los catorce a la vez**, y Stripe **solo deja buscar diez de golpe**
(`lookup_keys`, «up to 10» en su documentación). Contestaba que no y la pantalla decía «No hemos podido
hablar con el sistema de pago». Las pruebas no lo veían porque usan un Stripe de mentira, que no tiene
ese límite.

**El arreglo.** Se buscan **de diez en diez** (`enTandas`, `CLAVES_POR_BUSQUEDA`). Una prueba simula a
Stripe, con su límite, y comprueba que se buscan todos sin pasar de diez y que se crean los catorce. Con
el código de antes falla.

**Lo que no cambia.** No se ha cobrado nada a nadie: Stripe contestaba que no antes de crear la página
de pago. Una vez desplegada la API, el primer pago prepara los catorce precios en Stripe, en el modo de
prueba, y desde ahí se reutilizan.
