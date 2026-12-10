# 0178 · La web clara: sin tirones, textos profesionales y la foto del cierre

**Fecha:** 10 de diciembre de 2026
**Estado:** en `la-web-clara`, en su PR. Sin migración y sin tocar la API.
**Sale de:** Richi, 10-dic, con la [0177](0177-la-web-en-el-movil.md) ya publicada. Pidió que se
entienda de verdad qué es Estook y qué ofrece, y que se diga con seriedad: «quién es Ane?».
**Cambia:** la web de la [0174](0174-la-web-nueva.md) y la [0177](0177-la-web-en-el-movil.md).

## 1 · Sin tirones al deslizar (Android)

**La causa, medida.** Sin un Android a mano, se emuló uno con el procesador cuatro veces más lento
(como un móvil medio) y se deslizó con el dedo, midiendo fotograma a fotograma:

- **Antes:** en la navaja, en «Y además» y en Precios, uno de cada tres fotogramas llegaba tarde, con
  tirones de hasta 133 ms. En Android el desplazamiento lo lleva Lenis (0176), así que cada fotograma
  tarde se nota como un tirón: el «vibra» de Richi.
- **Lo que más pesaba:**
  - **La luz de fondo** cambiaba una variable en la raíz de la página durante 1,2 s en cada parte, y
    eso recalcula los estilos de toda la página en cada fotograma. Ahora se escribe solo en el fondo
    y en el eje de la navaja (también la del ratón en el ordenador).
  - **El grano del fondo**, que se movía sin parar: la mitad de cada fotograma en Precios, incluso con
    la página quieta. En las pantallas táctiles, quieto.
  - **El desenfoque de cristal** de las tarjetas: en las pantallas táctiles, sin desenfoque y con
    fondo más opaco. Sobre un fondo oscuro y liso apenas se nota. La cabecera y el menú lo conservan.
- **Después:** 18 a 22 ms por fotograma de media, y el peor tirón baja a 33–50 ms.

No se ha probado en un Android de verdad: lo comprueba Richi (pasos).

## 2 · La intro, sin saltos por la barra lateral

En el ordenador, arrastrar la barra de desplazamiento daba un salto grande y eso cerraba la intro.
Ahora, mientras dura, la página no tiene barra (y su hueco se guarda para que nada salte al
terminar). El tabulador y los enlaces siguen pudiendo bajar.

## 3 · Precios

- **El nombre de fondo** («Esencial», «Pro», «Pay»), relleno con un degradado y sin contorno. El
  contorno dibujaba por dentro las piezas de cada letra y se veían rayas cortadas.
- **Cabe siempre**: se encoge hasta caber en el ancho. En el móvil va encima de la tarjeta, para que
  se lea.
- **Las flechas funcionan**: la tarjeta de al lado las tapaba y se comía el clic. Ahora van por
  encima.
- **Las teclas ← → pasan de plan** con el carrusel a la vista, sin pulsarlo antes. Tocar la tarjeta
  de al lado la trae.

## 4 · El cierre, con la foto de Richi

- **«Enciende tu restaurante hoy»**, en el inicio y en Precios, lleva de fondo la foto de un camarero
  con Estook en la tablet. Va a oscuras, y **el ratón la ilumina como una linterna**. En el móvil, la
  luz se queda quieta sobre la tablet.
- **En el ordenador**: la foto ancha, el texto a la izquierda. **En el móvil**: la foto cuadrada, el
  texto en medio.
- **La foto, tratada para que no parezca hecha con IA**: algo menos de color, un tono cálido, un pelo
  de suavidad, grano de película y viñeta. Se difumina arriba y abajo para entrar en la página sin
  borde. Las dos fotos pesan 42 y 51 KB.
- **La llama ya no tiene la luz cortada**: su brillo del suelo era un círculo que se salía del lienzo
  y se cortaba en una raya recta. Ahora es una elipse que se apaga antes del borde.

## 5 · Los textos, como los dice el sector

Se dice qué hace cada cosa, con su nombre, sin personas inventadas ni frases de relleno:

- **La portada:** «TPV y gestión para hostelería».
- **La navaja:** «TPV y comandero», «Caja y cobro», «Controla tu stock y tus costes», «Equipo»,
  «Informes» y «Tu asistente de gestión».
- **El pedido pasa a «Cómo funciona Estook TPV · Del pedido al cierre de caja, sin papeles»**:
  1. «Comandero en cualquier aparato».
  2. «Pantalla de cocina, al instante».
  3. «Sala inteligente y automatizada».
  4. «Cobro rápido y flexible».
  5. «Tickets directos a Hacienda».
  6. «Cada venta, reflejada en tu app».
- **Fuera «Ane»**: en el fichaje de muestra y en el ticket.
- **Fogón:** «Un asistente que conoce tu negocio».
- **Los planes:**
  - Esencial: «La app de gestión, conectada al TPV que ya tienes».
  - Pro: «Gestión y TPV completos, cobrando con tu propio datáfono».

## 6 · «¿Se cae internet? Sigue trabajando.»

«Donde tú quieras» pasa a **«Sin conexión · ¿Se cae internet? Sigue trabajando.»**: un miedo del
cliente, resuelto de frente. En el móvil vuelve, resumida en cuatro líneas y sin el aparato de
muestra, que no cabía:

1. Cada aparato guarda lo que haces.
2. La caja de Windows cobra, firma e imprime.
3. Las comandas llegan a cocina por la red del local.
4. Todo se sincroniza solo al volver.

## 7 · Descargas, tal cual es

- **Estook, la app de gestión:** Web (con su botón, a `/app/`), Android y Windows.
- **Estook TPV:** Web (con su botón, a `/tpv/`), Android y la caja para Windows.
- **Fuera:**
  - iPhone, iPad y Mac;
  - «El móvil del camarero»: se vincula dentro de la app, en Ajustes › Aparatos.
