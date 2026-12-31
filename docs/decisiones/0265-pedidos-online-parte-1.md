# 0265 · Los pedidos online, parte 1: todo menos pagar online

**31 de diciembre de 2026.** La construcción de [la 0262](0262-pedir-online-lo-decidido-y-donde-encaja.md), con [su maqueta](../maquetas/pedidos-online.html) («me flipa, ahora sí») y [la de la caja](../maquetas/pedidos-online-en-la-caja.html) («me gusta»), las dos aprobadas por Richi. Pidió hacerlo en las menos partes posibles: son **dos**. Esta es la 1, para recoger **y a domicilio**, pagando en el local o en la puerta. La 2, pagar online, espera a Tapaya. Lleva la **migración 0215** y la **API**. Es del plan Pro.

## 1 · Qué hay

| Dónde                                     | Qué se ve                                                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Carta › Carta online › Pedidos online** | Lo que se vende y a cuánto, tocando el precio; la entrega, con sus códigos postales y su horario; el envase; y cómo se paga. La primera vez se elige con qué platos se empieza |
| **Elegir platos**                         | Una fila por plato y una marca por sitio: Pedidos online y Uber Eats. También por secciones enteras. **Un plato nuevo no sale a la venta en ninguno hasta que se marca**       |
| **Integrar en tu web**                    | El color, la portada y dónde se pone: su web (un botón, o la tienda dentro), su enlace, Google y un QR. El código se copia o se manda a quien lleva la web                     |
| **La tienda**, `estook.com/pedir/<local>` | Con su logo, su color y su diseño. Se elige, se ve la cuenta entera antes de pedir, y se sigue el pedido. En castellano e inglés                                               |
| **Estook TPV › Para llevar**              | Suena, sale en «Nuevos» con «ONLINE», a dónde va, cómo paga y cuánto queda para aceptarlo. Aceptado, es un pedido más: cocina, almacén, envase, envío, reparto y ticket        |
| **Tus tiendas**, ahí mismo                | Un solo botón con los tres logos. Dentro, cada canal con su interruptor (apartado 2)                                                                                           |
| **Ajustes › Reparto**, en la caja         | Desde cuánto es gratis el envío y hasta dónde se llega                                                                                                                         |
| **El envase**                             | Vale para todo lo de llevar, también lo que se apunta en el local: por pedido o por plato, y sale en su línea del ticket                                                       |

## 2 · Parar un canal, y que vuelva solo o no

Lo pidió Richi al ver la maqueta: «te falla el repartidor y quitas el online, tienes demasiado trabajo y pausas el Uber o Glovo; que se active solo o pausar hasta que lo actives».

- **Cada canal tiene su interruptor**. Al apagarlo se pregunta «¿Hasta cuándo?»: 15 minutos, 30, una hora, mañana o **«Hasta que la abra yo»**. Sin contestar, no se para nada.
- **Lo que está parado se ve sin abrir nada**: el botón de arriba se pone en rojo y dice cuál y hasta cuándo.
- **«A domicilio» se quita por su cuenta**, sin cerrar la tienda: se sigue pidiendo para recoger. A quien estaba pidiendo a casa se le dice, y no pierde lo que ha escrito.
- **«Pausar todas»** y **«Abrir todas»**, de una vez. Si una plataforma falla, las demás se paran igual y se dice cuál no.
- **Uber Eats y Glovo piden siempre una hora de vuelta.** Para «hasta que la abra yo» se les manda 24 horas, y el reloj de Estook la alarga cuando quedan menos de 6. Si no lo consigue, la tienda sale abierta en la caja, que es la verdad.

## 3 · Lo que no deja que pase

- **Nadie pide si nadie lo va a ver**: la tienda abre y cierra con la caja, y si la caja deja de dar señales dos minutos, se cierra.
- **El precio lo pone el servidor.** Si cambió mientras el cliente elegía, no se pide y se le enseña el bueno.
- **Un pedido entra una vez**, aunque se toque dos veces o se pierda la respuesta; y dos cajas que lo aceptan a la vez hacen **una** cuenta.
- **Sin aceptar en 10 minutos, se anula solo**, y a los 2 avisa al móvil del gerente. El cliente lo ve en su página.
- **Al cerrar la caja con pedidos online a medias**, avisa, enseña cuáles son y deja seguir.
- **Topes contra bromas**: 3 pedidos sin contestar por teléfono, 60 por local y 30 a la hora desde un mismo sitio.
- **Solo ve un pedido quien lo hizo**, con una llave que nace en su móvil. Sus datos se borran a los ocho meses.
- **Sin cookies ni cuentas**, y la página dice quién vende: el restaurante.

## 4 · Lo que se aparta de las maquetas

1. **«Entrega» lleva también el horario** y las formas de pago en la puerta, en la app. No estaban y hacían falta.
2. **«Online, con tarjeta» no se enseña**: es de la parte 2.
3. **Glovo no sale en «Elegir platos»**: su carta la lleva Glovo · 2, sin hacer.
4. ~~**Catalán, gallego y euskera están escritos y no se ofrecen** hasta que los repase alguien que los hable.~~ Salen desde la [0266](0266-las-cartas-en-catalan-gallego-y-euskera.md).
5. **«Tus tiendas»** tiene el interruptor, el «hasta cuándo» y el domicilio, por lo que pidió Richi. La maqueta ya lo enseña.
6. **Quien pide a domicilio ve su dirección** en «cómo va», para darse cuenta si se equivocó antes de que lo acepten.

## 5 · Lo que decidió la IA, y se puede cambiar

1. **El envase por plato no cuenta las bebidas**, que ya traen el suyo. No va en la venta rápida ni en lo apuntado sin internet, y si alguien lo quita de un pedido no vuelve. Su IVA, el de lo que envuelve ([lo investigado](../legal/lo-investigado.md), J3).
2. **Sin códigos postales no se reparte online.** El pedido mínimo, online, no deja pedir por menos; en el local solo avisa.
3. **Sin horario de Google ni propio, manda la caja.**
4. **La nota del cliente es para quien reparte.** Las alergias se dicen por teléfono: una nota no puede ser la que avise de una alergia.
5. **Lo que se vende al peso no va online**, porque no se sabe su precio hasta pesarlo.
6. **Correos, solo a quien escribe el suyo**: que ha llegado, que está aceptado o no, y que está listo si lo recoge.
7. **Un pedido aceptado ya no lo cancela el cliente**: llama. Ya está en la cocina.
8. **No hay «aceptar solos» online**: alguien tiene que decir que sí.
9. **Dentro de la web del local, la tienda tiene su altura y se mueve por dentro**, para que «Ver pedido» esté siempre a la vista.
10. **Se recuerda el horario del alcohol** (J4) y si a un plato le faltan sus alérgenos. No se bloquea.
11. **«Pedir para llevar» en la carta del QR** lo enciende el local.

## 6 · Que aguante

Medido en este ordenador, con una base que atiende de una en una: es el peor caso.

- **Con 60.000 pedidos guardados** (dos años de un local lleno) nada recorre la tabla entera: todo va por sus índices, y una prueba lo vigila.
- **Cien clientes a la vez**, con una carta de 180 platos: entran los 60 que caben sin contestar, a 0,2 segundos cada uno, ninguno repetido ni perdido. A los otros 40 se les dice.
- **La página abierta** pregunta cada 45 segundos, y cada pregunta cuesta 0,03 segundos. El tablero de la caja con 60 pedidos nuevos, 0,13.
- Con el Supabase de pago se vuelve a medir, que es el paso «Medir y mejorar» del [camino](../MAPA-de-modulos.md).

## 7 · Cómo está hecho

- **La 0215** trae tres tablas (la tienda, el precio y la marca de cada plato, y los pedidos), todas con seguridad por filas, y añade el envase a la cuenta y las pausas sin fin. Se puede deshacer, también con pedidos dentro.
- **La API puede ir antes que la migración**: hasta que llegue, la tienda no existe y lo demás sigue igual (probado).
- **Al aceptar nace una cuenta de Para llevar**: no hay otro sistema de pedidos.
- **El código para su web** es un fichero pequeño, `estook.com/carta/pedir.js`, sin librerías: pone el botón o el marco. Probado en otra dirección, en ordenador y en móvil. Mientras la web siga en GitHub Pages, no se puede decir en qué webs se deja meter; es lo mismo que en las reservas.
- **No necesita otra versión de la caja para Windows**: la pantalla se pone al día sola.

## 8 · El efecto rebote, mirado

- **Uber Eats y Glovo**: aceptar, rechazar, «+5» y pausar hacen lo mismo que antes, desde «Tus tiendas». Sus pruebas, enteras.
- **Uber Eats en Carta online**: las marcas pasan a «Elegir platos». Lo que estaba marcado sigue marcado.
- **Para llevar del local y el reparto**: el envase se suma al total, a lo que cobra quien reparte y al ticket, y sigue ahí al dividir la cuenta.
- **El IVA, el cierre, la gestoría y lo vendido**: el envase es una línea del ticket con su IVA, no un plato: no baja del almacén ni cuenta como vendido.
- **La carta del QR**: igual para quien no use los pedidos online.
- **Sin internet**: la caja sigue como siempre; online no se puede pedir, porque la caja no da señales.
- **La cocina**: recibe el pedido como los demás, sin nada nuevo que tocar.
- **El food cost real** (no es de esta entrega; salió al pasar las pruebas el 31-dic): la madrugada del día 1 enseñaba el mes nuevo, vacío. Ahora usa la jornada, como el almacén y las ventas (lección 438).

## 9 · Lo que falta

- **La parte 2, pagar online**: espera a la reunión con Tapaya, hacia el 8 de enero.
- ~~**Quién repasa** el catalán, el gallego y el euskera (Richi).~~ Decidido el mismo día: los comprueba la IA ([0266](0266-las-cartas-en-catalan-gallego-y-euskera.md)).
- **La foto del local al mandar el enlace por WhatsApp**: hoy sale la de Estook. Necesita que la web esté en otro servidor (la mudanza).
