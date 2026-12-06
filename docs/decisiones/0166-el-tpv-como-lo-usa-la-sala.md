# 0166 · El TPV como lo usa la sala

**Fecha:** 6 de diciembre de 2026
**Estado:** hecho en `el-tpv-como-lo-usa-la-sala`. El modelo de los aparatos (0164, sección 4), por
contestar.
**Sale de:** Richi, tras la #247, con capturas y un boceto de la mesa: el buscador del móvil, el
efectivo pendiente, «Cobrar» apagado con platos sin mandar, los iconos girados, la campana de la mesa
10, «damos demasiada prioridad al dinero de la mesa», Agotados y Monta tus bebidas; y sus respuestas a
las cuatro propuestas de la 0165.

## 1 · Lo que dijo Richi y cómo queda

1. **El buscador del móvil** (Rápida y la mesa). La lupa iba a la izquierda y al tocarla el campo salía
   arriba y empujaba todo hacia abajo. Ahora **la lupa va a la derecha**, junto a los tamaños, y al
   tocarla el campo ocupa el hueco de su izquierda, en la misma fila: no se mueve nada. Con la «X» se
   cierra.
2. **El efectivo pendiente lo cobra cualquiera.** Ya era así: en la caja o en otro comandero, quien pone
   su PIN lo cobra y el cobro queda a su nombre. Lo que confundía era el texto, «Cobrar efectivo ·
   Ricardo», que parecía decir que solo podía Ricardo. Ahora «Cobrar el efectivo · lo dejó Ricardo», y
   el botón, «Cobrarlo con tu PIN». En «Ahora», «Efectivo por cobrar · 22,00 € · lo dejó Ricardo».
3. **«Cobrar» con platos sin mandar.** Estaba apagado hasta mandarlos. Ahora se pulsa: **manda lo que
   falta a cocina y a barra y abre el cobro**, en un toque. Si el envío falla, no abre el cobro y dice
   por qué. Se buscaron más botones así (apagados con algo que se podía hacer solo) y no hay otro: el
   único, «Primero cobra la venta a medias», pide de verdad una decisión.
4. **Los iconos, siempre rectos.** Lo de dentro de una mesa girada ya iba derecho, pero lo de sus
   esquinas giraba con ella: la pastilla de quién la lleva, la exclamación y la campana. Ahora van
   siempre derechos, en las esquinas de la mesa tal como se ve (una mesa tumbada cambia el ancho por el
   alto). Gira solo la forma de la mesa, con sus sillas.
5. **La campana de la mesa 10.** Quiere decir **«la cocina acaba de sacar algo»** para esa mesa: sale
   cuando la cocina tacha un plato y **dura 3 minutos** (los que diga el local en Ajustes del TPV ›
   Cocina y barra, 0152). Por eso apareció y se fue. Ahora va en una esquina, recta.
6. **La mesa, como el boceto de Richi.** Lo primero es **cómo va**, no el dinero: el número grande; el
   estado con su icono y en grande («M/P · 1/2», «P1 · 0/2», «Todo listo», «Sin pedir»); debajo, **una
   barra de lo que lleva hecho la cocina** (los platos hechos de los pases en marcha); **los minutos**,
   con su reloj y «min» («6 min», «1 h 05»); y, en pequeño y juntos, **las personas y el importe**. En
   una mesa pequeña se quitan primero el importe y las personas, luego los minutos. Sustituye a la
   propuesta 1 de la 0165 (Richi: «lo hacemos como te indiqué en el número 5»).
7. **Agotados**, rehecha. Cada sección con **su icono y su color** (los de la botonera), cuántos tiene
   y cuántos agotados; los platos en **baldosas cortas** con su foto o su inicial, no en tiras de lado
   a lado; un buscador; y arriba, **«Agotados hoy»**, que se devuelven de un toque. Lo agotado, en rojo,
   tachado y con «Agotado hoy». Hace lo mismo que antes: deja de salir en la sala hasta que acabe la
   jornada.
8. **Monta tus bebidas** (bebidas, copas y cafés). Lo que ya estaba en el TPV no se podía cambiar ni
   quitar, y no se entendía. Ahora:
   - **Lo que ya está en el TPV** sale en verde con su precio; al tocarlo se abre **la misma hoja que en
     Productos**: cambiar el precio, sus opciones, quién lo prepara, el color o **«Quitar del TPV»**.
   - **Lo quitado del TPV que sigue en la carta** sale como «en tu carta», con **«Ponerlo en el TPV»**.
   - Las pestañas, con su icono; cada sección, con su icono y color; elegir, con un «+» que pasa a ✓
     naranja; y abajo, siempre a la vista, lo que falta y el botón («Poner 3 en el TPV», o «Elige qué
     poner» si no hay nada elegido).
   - «Solo lo que falta» empieza **apagado**, para ver también lo que ya está.
   - Para saber qué ración es qué botón, la API dice ahora el plato de cada una (`platoId` en
     `las_bebidas_para_montar`). **Hace falta desplegar la API.** Con la de antes, la pantalla sigue
     funcionando como antes.

## 2 · Las respuestas de Richi a la 0165

- **Propuesta 1** («M/P · 0/2 · 18'»): no; va como el boceto (punto 6).
- **Propuesta 2** (la cocina y la barra, de cristal): por ahora se ven bien. **El sonido, sí**: sonaba muy
  bajo. Ahora son **cuatro pitidos muy cortos y seguidos, «como de toda la vida»**: más agudos (2.600 Hz),
  con una onda que corta más y más fuerte. El plato nuevo y la marcha, cuatro pitidos; que llamen al
  camarero, cuatro y otros cuatro. Es el mismo sonido en la cocina, la barra y los avisos de la sala.
- **Propuesta 3** (los errores): un error que no es de rellenar ya no sale con el título «Falta algo por
  rellenar». Sale **«No se ha podido hacer.»** y debajo el porqué de verdad («La caja ya está abierta»).
  Y si es un fallo nuestro, inesperado, sale además **«Si vuelve a pasar, da este código a Estook:
  3f9a1c2e»**: los ocho primeros caracteres de la referencia de esa petición, la misma que guarda
  Sentry (`correlacion_id`), para encontrarlo.
- **Propuesta 4** (el modelo de los aparatos): no se entendía. Se le explica entero en el chat: sigue
  por contestar.

## 3 · Comprobado

En el navegador con una sala de prueba: mesas en cada estado, dos giradas (90° y 45°) con todo recto;
«Cobrar» en una mesa con dos bebidas sin mandar (las mandó a barra y abrió el cobro); Agotados
(marcar, «Agotados hoy», devolver); Monta tus bebidas (quitar un café del TPV, «Ponerlo en el TPV» y
vuelta al verde); el buscador del móvil en Rápida. Las pruebas de la sala, la caja, la cocina, la barra,
Rápida, opciones, botonera, Monta tus bebidas y avisos, en el PC y en el móvil pequeño.
