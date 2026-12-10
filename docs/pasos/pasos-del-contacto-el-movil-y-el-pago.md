# Pasos del contacto, la web en el móvil y el pago (0176)

> **Para qué es esto:** poner en producción el formulario de Contacto con Formspree, la web sin temblar
> en el móvil y el arreglo del pago
> ([0176](../decisiones/0176-el-contacto-con-formspree-la-web-quieta-en-el-movil-y-el-pago.md)), y
> mirarlo. **No hay migración.** **Sí hay que desplegar la API**, que es donde estaba el fallo del pago.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR «El contacto con Formspree, la web quieta en el móvil y el pago (0176)».
- **Qué debe salir antes:** las comprobaciones obligatorias en verde.
- **Qué pasa al fusionar:** GitHub publica la web sola en unos minutos.

## 2 · Desplegar la API

- **Dónde:** en GitHub, pestaña **Actions** → **Desplegar la API** → **Run workflow**. En la casilla,
  escribe `desplegar` → **Run workflow**.
- **Qué debe salir:** en verde en un par de minutos.

## 3 · Mirar el pago

- **Dónde:** estook.com → **Crear cuenta** con una cuenta de prueba nueva, o entra con la que te falló.
- **Qué hacer:** en «Elige tu plan», **Pro** → pagar.
- **Qué debe salir:** la página de pago de Stripe (antes salía «No hemos podido hablar con el sistema
  de pago»). Paga con la tarjeta de prueba `4242 4242 4242 4242`, cualquier fecha futura y cualquier
  CVC. Vuelves a Estook con la cuenta en marcha.
- **Si tarda unos segundos la primera vez:** es normal. Ese primer pago crea en Stripe los catorce
  precios; los siguientes ya los encuentran.

## 4 · Mirar el formulario de Contacto

- **Dónde:** estook.com/contacto/, en el móvil o en el ordenador.
- **Qué hacer:** rellénalo (nombre, tu correo, un mensaje), marca la casilla de privacidad → **Enviar**.
- **Qué debe salir:** el botón dice «Enviando…» y luego «Mensaje enviado» debajo. El mensaje llega a
  info@estook.com con el asunto «Contacto desde la web». Si le das a **Responder**, contesta al correo
  que pusiste.
- **La primera vez:** Formspree puede mandarte antes un correo para confirmar el formulario. Ábrelo y
  confirma; desde ahí llegan solos.
- **Si sale «No se ha podido enviar»:** mira en formspree.com que el formulario esté activo y que no
  tenga el reCAPTCHA obligatorio encendido.

## 5 · Mirar la web en el móvil

- **Dónde:** estook.com en tu móvil.
- **Qué hacer:** pasa la intro deslizando y baja por toda la página, despacio y deprisa.
- **Qué debe salir:** lo que se mueve va pegado al dedo, sin temblar. En el ordenador, igual que antes.
