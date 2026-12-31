# 0268 · Volver al pedido: sin internet, cerrada la página o pagado y sin volver

**31 de diciembre de 2026.** Richi: «revisa todo… que si piden online y se les cierra internet, poder volver al pedido, que los pagos estén bien… y los detalles que no hemos hablado». Se han repasado de punta a punta la tienda online ([0265](0265-pedidos-online-parte-1.md)), los idiomas ([0266](0266-las-cartas-en-catalan-gallego-y-euskera.md)) y el pago ([0267](0267-pagar-online.md)). **Sin migración y sin API**: todo es de la página del cliente y de la app, que se publican solas al fusionar.

## 1 · Lo que fallaba

| Qué le pasaba al cliente                                             | Antes                                                                                                | Ahora                                                                                             |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Cierra la página**, o se queda sin batería                         | Al entrar otra vez en la tienda, ni rastro de su pedido: solo con el enlace guardado o el del correo | Arriba de la carta, «Tu pedido en Casa Lola», en qué va, y «Ver cómo va»                          |
| **Pide, se corta internet** y recarga                                | No sabía si había entrado, y podía pedirlo dos veces                                                 | La tienda pregunta: si entró, va a su pedido; si no, puede pedir                                  |
| **Se queda sin internet** mirando cómo va                            | La página seguía igual, sin decir que ya no estaba al día                                            | «Sin conexión. Se pondrá al día sola cuando vuelva», y se pone al día en cuanto vuelve            |
| **Paga y no vuelve** de la página de pago                            | El pedido entraba, y él no tenía dónde verlo                                                         | Lo mismo que quien cierra la página                                                               |
| **Vuelve de pagar en otro navegador** (abrió la tienda en Instagram) | La tienda, como si no hubiera pedido: podía pagar dos veces                                          | «Si ya has pagado, tu pedido está hecho: no lo repitas. Para saber cómo va, llama al restaurante» |

**En la app**, al poner un idioma no se decía si ya estaba traducido entero. Ahora, debajo de cada uno: «Traduciendo. Faltan 12 textos», y nada cuando está.

## 2 · Lo que decidió la IA

1. **Se recuerda solo la llave de su pedido**, en su móvil: ni nombre, ni teléfono, ni dirección. Se borra al acabar el pedido, y a las doce horas ya no se usa. La política de privacidad lo dice.
2. **Se guarda antes de mandarlo**, no después: es lo que salva la respuesta que se pierde.
3. **La franja no quita la tienda**: quien quiera pedir algo más, puede.
4. **Quien vuelve sin su llave no ve el pedido.** Enseñárselo solo con la dirección dejaría verlo a cualquiera que la tuviera.
5. **Fogón sigue traduciendo cada hora, y no al guardar cada plato**: junta los cambios de una hora, que cuestan un crédito cada 40 textos. Al abrir Carta online, traduce lo que falte en el momento.

## 3 · Lo que se ha mirado y estaba bien

- **Los idiomas se traducen solos**: al poner uno, al abrir Carta online, y cada hora lo nuevo y lo cambiado. Lo que corrige una persona no se vuelve a tocar.
- **La caja apagada o sin internet**: a los dos minutos la tienda se cierra. Un pedido que nadie contesta caduca a los diez minutos, y lo reservado se suelta.
- **Aceptar dos veces, pedir dos veces o cancelar mientras lo aceptan**: queda uno.
- **El dinero**: cobrar, soltar y devolver, con cortes a mitad y con respuestas perdidas ([0267](0267-pagar-online.md), apartado 2).
- **`estook.com` y `www.estook.com`**: la segunda lleva a la primera, así que se vuelve de pagar a la misma página, con lo guardado.

## 4 · Lo que no hay todavía

**Cobrar con la tarjeta en el móvil del camarero** (Tap to Pay) no está construido: es la primera app de Android de Estook TPV, el 3 del [camino](../MAPA-de-modulos.md). Ahí no hay ninguna dirección de vuelta que configurar: la pantalla de cobro se abre dentro de Estook y vuelve sola.
