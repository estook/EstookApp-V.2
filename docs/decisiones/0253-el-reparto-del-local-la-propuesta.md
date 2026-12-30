# 0253 · El reparto del local: la propuesta

**30 de diciembre de 2026.** Lo pidió Richi, y con prioridad: que el envío a domicilio se vea bien, que al tocar un pedido salga una ventana con todo, y un aparato para el repartidor. **Richi aprobó la maqueta el 30-dic** («por mí puedes comenzar»), y con ella los apartados 3 y 3 bis. **Construidas la 1** ([0254](0254-para-llevar-claro-y-en-orden.md)) **y la 2** ([0255](0255-quien-lo-lleva-y-su-dinero.md)), cada una en su pull request, y las dos en producción desde el 30-dic. **Lo que hay que saber para la 3, la 4 y la 5, en el apartado 13.**

La maqueta: [`el-reparto-del-local.html`](../maquetas/el-reparto-del-local.html), nueve pantallas, en claro y oscuro. Se toca: lo que hace el móvil de quien reparte se ve a la vez en la caja, también sin cobertura. **Auditada el mismo día** de la llamada al cajón, contra el código que ya funciona (apartado 5).

**Solo es para lo que reparte el local con su gente.** Uber Eats y Glovo siguen con todo lo que tienen hoy: abrir, pausar o cerrar la tienda, avisar de retraso, y aceptar o rechazar.

## 1 · Lo que falla hoy, mirado en el código

| Qué                                    | Cómo está hoy                                                                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **La dirección en el tablero**         | Letra pequeña y cortada si es larga. En «Acabados», justo cuando sale el repartidor, **no sale ni la calle, ni el piso, ni el teléfono** |
| **Corregir una dirección**             | No se puede: una vez mandado, no hay forma de cambiar la calle, el teléfono ni la nota                                                   |
| **El ticket en la bolsa**              | El ticket solo sale al cobrar. Para meterlo en la bolsa hay que cobrar **antes de que el cliente pague**                                 |
| **Los papeles**                        | Ni la comanda ni el ticket llevan la dirección                                                                                           |
| **Distinguir las bolsas**              | Un pedido del local no tiene número                                                                                                      |
| **Distinguir los tipos**               | Todo lo del local va en el mismo naranja, y lo de Rápida sale como «Lo recoge»                                                           |
| **La hora**                            | Lo programado para las 21:00 **sale** a las 21:00: a casa del cliente llega tarde                                                        |
| **El envío y el pedido mínimo**        | Están en la carta online, pero en el TPV no se suman ni avisan                                                                           |
| **Quién lo lleva y con cuánto cambio** | No se sabe, y lo cobrado en la calle no es de nadie hasta que vuelve                                                                     |

## 2 · El método: de la llamada al cajón

| Paso                        | Dónde               | Qué pasa                                                                                                                                                                                                                                    |
| --------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1 · Llaman por teléfono** | La caja             | Se apunta la calle, lo que quiere y cómo va a pagar. **No se cobra nada: el cliente está en su casa**                                                                                                                                       |
| **2 · Se prepara**          | La cocina           | Como cualquier otro pedido. «Pedido listo»                                                                                                                                                                                                  |
| **3 · Alguien lo coge**     | El local            | El repartidor o un camarero lo coge con su móvil, o la caja se lo da con «¿Quién lo lleva?». Si alguno paga en efectivo, **se le pregunta con cuánto cambio sale**. **Sale el ticket, con la calle, y va en la bolsa.** Aún no está cobrado |
| **4 · Paga en su puerta**   | En casa del cliente | En efectivo, con tarjeta o por Bizum. Quien lo lleva pulsa «Cobrado y entregado»                                                                                                                                                            |
| **5 · Trae el efectivo**    | La caja             | «Está bien, 91,50 €»: entra en el cajón y **ahí quedan cobrados esos pedidos**. Lo de tarjeta y Bizum ya se apuntó en la puerta                                                                                                             |

### Dónde paga cada cliente

| Pedido                       | Dónde está el cliente         | Dónde paga                  | Su botón al estar listo |
| ---------------------------- | ----------------------------- | --------------------------- | ----------------------- |
| **Rápida**                   | Delante: viene, pide y se va  | En la caja, al pedir (0187) | «Pedido entregado»      |
| **Para llevar, lo recoge**   | Llama antes y pasa a por ello | En la caja, al recogerlo    | «Cobrar»                |
| **Para llevar, a domicilio** | En su casa                    | **En su puerta**            | «¿Quién lo lleva?»      |
| **Uber Eats y Glovo**        | En su casa                    | En su app                   | Como hoy                |

**A domicilio no hay «Ya pagado».** El pedido pagado antes solo existirá cuando entren pedidos de una tienda online (apartado 12). Si alguien lo hubiera cobrado abriendo la cuenta, como se puede hoy, el móvil lo dice y no se cobra dos veces.

### Lo demás

1. **Cada pedido del local tiene su número del día**, el mismo en la caja, en la bolsa y en el móvil.
2. **La tarjeta**: la calle en grande y sin cortar, y debajo el piso y quién. La nota para el repartidor, en su móvil, en el ticket y en la ventana.
3. **La ventana del pedido**, al tocarlo: por dónde va, dónde es, el teléfono, lo que lleva y cómo paga. Desde ahí se cambian los datos.
4. **La calle se busca sola** mientras se escribe. Si no sale, tarda o no hay internet, se escribe a mano: nunca obliga a elegir.
5. **Un solo papel**, al coger el pedido: arriba, el número, la calle y lo que hay que cobrar; debajo, el ticket del cliente.
6. **Si no se entrega**: qué ha pasado, y «Lo intento luego» o «Lo llevo de vuelta». La caja lo vuelve a enviar o lo anula.
7. **Ajustes › Reparto**, cuatro cosas: «Apuntar quién lleva cada pedido» (**apagado de fábrica: los pasos de Para llevar son los de hoy**), lo que se tarda en llegar, el envío y el pedido mínimo.

### El cambio: se pregunta, no se fija

Richi, 30-dic: «no siempre saldran con lo mismo». No hay cantidad fija ni ajuste. **«¿Con cuánto cambio sales?»**, a quien sale:

- **Solo si hace falta**: con algún pedido en efectivo, y si lo que ya lleva encima no le llega. En los viajes siguientes ya lleva lo cobrado, así que casi nunca vuelve a preguntar.
- **Suma el de todos los que se lleva, y enseña la cuenta**: «14 · Paga 41,50 € con 50 €: 8,50 €», «17 · Paga 35,00 € con 40 €: 5,00 €», «Cambio para los 2: 13,50 €», y debajo quién no lo necesita, porque paga con tarjeta o Bizum. Richi, 30-dic, vio solo el total y dudó de que estuviera sumado: si él duda, dudará quien reparte.
- **Un toque**: «Justo, 13,50 €», las tres cantidades redondas que vienen después, «Otra cantidad» o «Sin cambio». **Nunca se ofrece menos de lo que hace falta.** Si ya lleva dinero encima, se resta.
- **La caja lo ve**: «Dale 20,00 € de cambio», y un toque abre el cajón. Si no había tanto, «Corregir el cambio».
- **Si necesita más**, «Coger más cambio» en su móvil.
- Si el pedido lo da la caja, la misma pregunta sale en la caja.

### El orden de Para llevar

**Tres fases, siempre**: Nuevos, En curso y Acabados. Dentro manda la hora: **arriba, lo que antes hay que entregar**. Cada pedido dice la suya, en ámbar si queda poco y en rojo si ya pasó.

| Fase         | Grupos, de arriba abajo                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Nuevos**   | Lo de Uber Eats y Glovo por aceptar, y lo programado. Como hoy                                                                                                                       |
| **En curso** | Por hora de salida. Lo de a domicilio sale antes, porque hay que llegar. **Con más de cinco: «Ahora», los tres primeros en grande, y «Después», el resto en una línea** con su botón |
| **Acabados** | **Por recoger**: Rápida, lo que se recoge y las plataformas, que tienen a alguien en el mostrador. **Para repartir**: no entregados, en rojo; lo que nadie ha cogido; y en reparto   |

Al final de «Acabados», **Entregados**: una sola lista para los dos, plegada; al abrirla, el último arriba, y «Ver los 13 de hoy».

En la cabecera de «Acabados», **solo quien tiene pedidos en la calle o dinero de la caja**. Al tocarlo, sus pedidos con «Entregado» y lo que tiene que traer: así cierra la caja lo de quien va sin móvil, en una sola ventana. En el PC se ve siempre; en el móvil, en «Repartir», y **también en «Recoger» si trae dinero o hay que darle cambio**: la caja no puede no verlo.

### Cada tipo, su color, y recoger y repartir, separados

Richi, 30-dic: Rápida y a domicilio «son casi iguales». Hoy todo lo del local va en el mismo naranja ([0180](0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md)); **eso cambia**:

| Tipo                 | Color               | Icono             |
| -------------------- | ------------------- | ----------------- |
| **Rápida**           | Violeta             | El rayo           |
| **Lo recoge**        | Azul                | La bolsa          |
| **A domicilio**      | Naranja             | La moto           |
| **Uber Eats, Glovo** | Los suyos, como hoy | Su logo, como hoy |

**Y no era solo el color**: mirado en el código, el tablero **no sabe cuáles vienen de Rápida** y les pone «Lo recoge» (`como: entrega?.como ?? 'recoge'`). No basta con mirar si falta su ficha de entrega: «Pedido listo» se la crea. Hace falta un dato que lo diga (apartado 7).

El color va en el **talón** de cada pedido, con el número y el icono, y la palabra al lado donde cabe. **Nunca solo el color**: el icono está siempre, para quien no los distingue.

**«Acabados» lleva dentro dos pestañas: «Por recoger» y «Para repartir».** Lo pidió Richi el 30-dic: «así no tienes que deslizar hacia abajo para verlo todo que se puede perder». La IA lo entendió mal primero e hizo una cuarta columna; él lo corrigió: «conservamos las 3 fases». **Sustituye al filtro**, que escondía pedidos y había que acordarse de quitarlo.

| Lo que hay en «Acabados» | PC y tablet tumbada                       | Móvil y tablet de pie                |
| ------------------------ | ----------------------------------------- | ------------------------------------ |
| **Solo para recoger**    | Su nombre, sin pestañas                   | Nuevos, En curso, Recoger            |
| **Solo para repartir**   | Su nombre, sin pestañas                   | Nuevos, En curso, Repartir           |
| **De las dos cosas**     | Dos pestañas dentro de la tercera columna | Nuevos, En curso, Recoger y Repartir |
| **Nada**                 | «Nada esperando»                          | Nuevos, En curso, Acabados           |

1. **Los pedidos no se mueven cuando aparece la segunda pestaña**: el nombre solo ocupa el mismo alto que las dos.
2. **La que se vacía mientras se mira no se va** hasta que se toca la otra: no cambia la pantalla bajo el dedo.
3. **«Por recoger» siempre a la izquierda**, y cada una con su número: en rojo si dentro hay algo que ya va tarde. Quien pidió en Rápida y aún no ha venido no cuenta: no se le ha pasado ninguna hora.
4. **Si la lista se acaba de mover, el toque de los 0,4 segundos siguientes no cuenta.** Un pedido que entra justo entonces no puede hacer que se entregue otro. Solo en la app: en la maqueta no está.

### Uber Eats y Glovo, arriba y con todo

Como en la app de hoy, al lado del título y con el mismo menú. La maqueta anterior los había metido en «Nuevos» sin sus mandos: **estaba mal**, y Richi lo vio.

| Qué se puede hacer    | Uber Eats                                   | Glovo                                                    |
| --------------------- | ------------------------------------------- | -------------------------------------------------------- |
| **Cerrar un rato**    | «Pausar»: 15 min, 30 min, 1 h, hasta mañana | «Cerrar»: 15 min, 30 min, 1 h, hasta mañana              |
| **Avisar de retraso** | +10, +20 o +30 min durante una hora         | No tiene                                                 |
| **Volver a abrir**    | Sí                                          | Sí, y sigue su horario, que se cambia en la web de Glovo |
| **En cada pedido**    | Rechazar, o aceptar con su hora             | Cancelar o aceptar; y «+5 min» una vez en curso          |

**En el móvil y en la tablet de pie van dentro de «Nuevos»**, para no quitar sitio a los pedidos. **Si una está pausada, cerrada o con retraso, se ve en todas las pestañas**: una tienda cerrada que nadie recuerda son ventas perdidas.

### Lo nuevo avisa, y hasta cuándo

Richi, 30-dic: «los pedidos nuevos palpitan o te avisan de alguna forma tanto en la barra de arriba como en el pedido, busca de que forma y hasta cuando». **Solo late lo nuevo.** Lo que va tarde es rojo, pero quieto: si todo se mueve, nada avisa.

| Qué ha entrado                                                                                                                                    | Cómo avisa                                                                                                       | Hasta cuándo                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **Uber Eats o Glovo, por aceptar**                                                                                                                | Late el número de «Para llevar» arriba, en rojo, estés donde estés; late el de «Nuevos»; late el pedido; y suena | **Hasta que alguien lo acepta o lo rechaza**, en cualquier aparato |
| **Uno que no hay que decidir**: aceptado solo, apuntado en otro aparato, un programado que pasa a cocina, o uno listo que llega a la otra pestaña | El número, en naranja, y el pedido laten tres veces. El pedido dice «Nuevo»                                      | El número, hasta que se ve en ese aparato. «Nuevo», **un minuto**  |

- **Lo que apuntas tú no se te avisa**, ni lo que ya estaba al abrir la pantalla.
- **Por qué así.** Lo que hay que aceptar tiene un reloj detrás: a los 90 segundos Uber llama al local. Callarse antes sería perderlo. **Lightspeed** ofrece justo eso, repetir el sonido hasta que se acepten todos ([sus avisos](https://resto-support.lightspeedhq.com/hc/en-us/articles/360019630933-Alert-sounds-for-takeout-and-delivery-orders)), y **Toast** pone un punto al lado del pedido nuevo que se va al abrirlo ([Orders Hub](https://support.toasttab.com/en/article/Order-Hub-Overview)).
- **Por qué tres latidos y no más**: son 3,3 segundos. La norma de accesibilidad pide que lo que se mueve solo más de cinco segundos se pueda parar ([W3C, 2.2.2](https://www.w3.org/WAI/WCAG21/Understanding/pause-stop-hide.html)). Lo que late sin fin se para de una forma: decidiendo.
- **El minuto de «Nuevo»** es el mismo que ya usa la cocina ([0218](0218-los-cambios-llegan-a-la-cocina.md)).
- **Con «menos movimiento» en el aparato, nada late**: quedan el color, el número y el sonido.

### La auditoría de diseño: móvil y PC

Richi, 30-dic: «ocupa demasiado», «el contenido esta muy abajo», «los botones son muy genericos», y después: «hazla adaptada a cualquier dispositivo, mi pc es muy ancho pero normalmente los de hosteleria no son tan anchos». **La medida es la caja típica de hostelería, 1366 × 768 y 1024 × 768**, no su monitor. Con el local lleno, 26 pedidos:

| Dónde                 | Pantalla               | Pedidos enteros a la vista                             |
| --------------------- | ---------------------- | ------------------------------------------------------ |
| **Caja**              | 1366 × 768             | **5** en curso, **5** por recoger, **4** para repartir |
| **Tablet tumbada**    | 1024 × 768             | **5** en curso, **5** por recoger, **4** para repartir |
| **Tablet de pie**     | 768 de ancho           | **7**, todos los de su pestaña                         |
| **Caja, en el móvil** | 360 y 390 de ancho     | **6**                                                  |
| **Comandero**         | El móvil de la maqueta | **5**                                                  |

En la primera maqueta cabían dos en cualquiera de ellas.

**Cómo queda:**

1. **Los mandos, fuera del medio.** En el PC, una línea: el título, Uber Eats, Glovo y «Para llevar del local». En el móvil, otra, con las pestañas.
2. **Cada pedido es un resguardo.** El talón de color, con el número grande; al lado, quién o dónde; la hora, siempre arriba a la derecha; y su botón, siempre abajo a la derecha. Así la mano aprende el sitio.
3. **Un botón por pedido**, de 44 px, y ninguno se confunde con otro. **«Listo» es de la cocina: su gorro, y sin verde. «Entregado» es del mostrador: la caja con el visto, y verde.** Naranja lleno solo para «Cobrar», y suave para «¿Quién lo lleva?». Richi, 30-dic: «son ticks y verdes ambos».
4. **Lo que ya no hay que hacer se pliega**: «Entregados» es una línea, y lo que va por la calle, otra cada uno.
5. **Nada flota encima de los pedidos**: el «+ Pedido» va en la barra de arriba. Un botón flotante tapaba el de cada pedido.
6. **Se adapta a cualquier ancho**, de 344 a 2.600 px. Tres columnas desde 1.024, como hoy; por debajo, pestañas; en un monitor muy ancho, dos pedidos por fila. Si la columna es estrecha, se va lo que ya dice el talón. **Un plato nunca se corta, y una alergia nunca se esconde.**
7. **La letra del botón naranja es la oscura de la app**: en blanco, el contraste era 2,5.

**De dónde sale.** Nielsen Norman: lo fijo de arriba, lo más bajo posible, y los botones, de un centímetro ([cabeceras](https://www.nngroup.com/articles/sticky-headers/), [botones](https://www.nngroup.com/articles/touch-target-size/)); primero lo importante y el resto al pedirlo ([a dos niveles](https://www.nngroup.com/articles/progressive-disclosure/)). **Toast** tiene el reparto en su propia pantalla, aparte de lo demás, con tres pasos: sin asignar, en camino y entregado ([su reparto](https://support.toasttab.com/en/article/Delivery-Mode-1493048871021), por el resumen del buscador), y deja los platos y la dirección para cuando se abre el pedido ([Orders Hub](https://doc.toasttab.com/doc/platformguide/platformUsingOrdersHub.html)). De **Just Eat** no se pudo leer su artículo: por el resumen del buscador, subieron arriba lo que tocaba hacer, para no tener que bajar a buscarlo ([su rediseño](https://medium.com/justeatdesign/redesigning-just-eats-restaurant-app-a6cdc23f1679)).

**Cambia de lo aprobado**, y se construye solo si Richi lo aprueba:

- **«Reimprimir» pasa de la tarjeta a la ventana del pedido** ([0185](0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), 7). Se usa poco y ocupaba sitio en todas.
- **«En curso» enseña dos platos, y «y 2 platos más»** si hay más ([0187](0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md)). Todos, al tocar el pedido.
- **Tocar el pedido abre su ventana**, en vez de desplegar la tarjeta (0187).
- **«Acabados» lleva dos pestañas dentro** cuando hay de las dos cosas. Las tres fases y sus nombres, como hoy.
- **En el móvil**, el «+» va en la barra de arriba, y Uber Eats y Glovo solo salen en «Nuevos», o en todas si alguna no está abierta.
- **Avisa también lo que entra sin tener que aceptarlo**, con tres latidos. Hoy solo late lo de Uber Eats y Glovo por aceptar, y eso sigue igual.
- **El botón de la cocina** deja de ser verde, y con más de cinco pedidos los de después van en una línea, sin sus platos. **Una alergia se ve también en la línea.**

### Quién lo lleva: una persona, no un aparato

| Quién va              | Qué lleva encima                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Un repartidor**     | Un móvil vinculado como Reparto, que solo sirve para eso                                                       |
| **Un camarero**       | **Su comandero.** Pulsa «Lo llevo yo» y su pantalla pasa a ser la de reparto. Al acabar vuelve sola            |
| **Alguien sin móvil** | El papel de la bolsa. La caja marca «Entregado» cuando vuelve, y el dinero va a su nombre como el de los demás |

### Con qué paga en la puerta

**Igual para el repartidor y para el camarero.** Lo único que cambia es la tarjeta:

| El cliente paga con        | Sin Tap to Pay (hoy)                                                       | Con Tap to Pay                                                                 |
| -------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Efectivo**               | Dice cuánto cobrar y cuánto devolver → «Cobrado y entregado»               | Igual                                                                          |
| **Bizum**                  | Al Bizum del local → «Cobrado y entregado»                                 | Igual                                                                          |
| **Tarjeta**                | Lleva el datáfono, que Estook le recuerda al salir → «Cobrado y entregado» | «Cobrar 23,50 €» → se acerca la tarjeta → entregado solo. No lleva el datáfono |
| **Tarjeta, sin cobertura** | La que tenga el datáfono                                                   | Lo dice claro, y ofrece «Paga de otra forma»                                   |
| **Cambia de idea**         | «Paga de otra forma», sin PIN: todavía no hay nada cobrado que cambiar     | Igual                                                                          |

- **Tap to Pay pide** el plan Pay, la app de Estook TPV para Android (sin construir), un Android 11 o más con NFC, y cobertura. **En iPhone, no** (0160 y 0161). Hasta entonces sale como «Próximamente» y nadie lo puede elegir.
- **Lo cobrado con Tap to Pay no tiene «Deshacer»**: es dinero de verdad y se devuelve desde la caja.
- **Un comandero que solo tiene wifi** sirve igual en la calle, con lo que se llevó guardado, pero no abre el mapa ni llama.

### Cómo lo hacen otros

Leído el 30-dic. **Qamarero**, un TPV español: quien reparte «registra el cobro y marca la entrega desde su app», cobra la tarjeta con el terminal del restaurante, y tiene su cuenta de efectivo, que es el cambio más lo cobrado menos lo que ingresa en la caja ([repartidores](https://qamarero.com/gestion-repartidores-restaurantes/)). **Toast**: el pedido se da a un empleado que ha fichado ([Delivery Mode](https://support.toasttab.com/article/Delivery-Mode-1493048871021)), y se le puede poner un cambio que vuelve al acabar ([fondo del repartidor](https://doc.toasttab.com/doc/platformguide/adminReimburseDriversAndCashBanks.html)). **Thrive**, un TPV con repartidores propios: el cambio sale de la caja solo si se quiere, deja dinero si lleva mucho, y entrega al volver de cada viaje o al acabar ([el efectivo](https://thrivepos.uservoice.com/knowledgebase/articles/817695-cash-overview)). **Grupo Pascual** cobra la tarjeta con el mismo móvil Android en el que lleva los pedidos ([Getnet](https://www.santander.com/es/sala-de-comunicacion/notas-de-prensa/2025/09/getnet-convierte-el-movil-de-los-repartidores-de-grupo-pascual-en-un-tpv-para-aceptar-pagos-con-tarjeta)). Ninguno explica en qué orden enseña los pedidos: el de arriba es nuestro.

## 3 · El ticket va en la bolsa, sin estar cobrado

- **Sale al coger el pedido** y no al cobrar. El consumidor tiene derecho a la factura **en papel**, y la electrónica necesita que lo acepte expresamente (Real Decreto Legislativo 1/2007, artículo 63.3); y se entrega al expedirla (Real Decreto 1619/2012, artículo 18). Sacarlo en la puerta dejaría sin papel a quien lo quiera, y sin ticket a quien no tenga cobertura.
- **Dice lo que vale, no que esté pagado.** El cobro se le une en la puerta, o en la caja si es en efectivo. Estook **ya une un cobro a un ticket que existía antes**: el que firma la caja sin internet (0159).
- **Si no se entrega**, no hay dinero que devolver, porque no se había cobrado. Solo se corrige el ticket, con los permisos de siempre.

### 3 bis · La caja ve lo que tiene que traer

El Anexo (5.5) dice que lo que trae una persona se cuenta **a ciegas**. La maqueta enseña la cifra («Tiene que entregar 91,50 €»), porque quien reparte ya la ve en su móvil. **El cierre de la caja sigue igual**, a ciegas de fábrica. **Al aprobar la maqueta se aprueban el apartado 3 y este.**

## 4 · Los fallos posibles, y qué pasa en cada uno

| Qué puede pasar                                        | Qué hace Estook                                                                                                                         |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Se queda sin cobertura                                 | Sigue repartiendo con lo que tiene en el móvil. Lo hecho se manda solo, en su orden y una sola vez, al volver                           |
| Dos personas cogen el mismo a la vez                   | Lo lleva la primera, y sale un solo ticket. La otra ve «Lo lleva Iker»                                                                  |
| Se marca entregado por error                           | «Deshacer» unos segundos. Después, desde la caja                                                                                        |
| La caja lo cierra y el móvil, sin cobertura, también   | Vale el primero que llegó. El segundo no cobra otra vez ni da error                                                                     |
| Cambian la dirección con el pedido en la calle         | Se cambia en la caja y se le llama. En su móvil sale cambiada                                                                           |
| Añaden un plato a un pedido que ya ha salido           | No se puede: su ticket ya existe. Es un pedido nuevo                                                                                    |
| **No contesta, no lo quiere o no puede pagar**         | «Lo llevo de vuelta». No hay dinero que deshacer: se vuelve a enviar con el mismo ticket, o se anula y lo hecho va a merma              |
| Paga una parte en efectivo y otra con tarjeta          | Lo dice al volver, y la caja lo cobra con las dos formas en su pantalla de siempre. Raro: sin botón propio en la calle                  |
| No hay tanto cambio en la caja, o le dan otra cantidad | Pone lo que coge. Después, «Corregir el cambio»                                                                                         |
| Trae menos (o más) de lo que toca                      | «No cuadra»: se escribe lo que hay. La diferencia queda a su nombre y el cajón cuadra con lo que tiene dentro                           |
| **Se cierra la caja con alguien en la calle**          | Avisa de cuánto falta por traer y deja cerrar. **Cuadra**: ese dinero no había entrado. Entra en la caja que esté abierta cuando vuelva |
| La caja está cerrada cuando cobra con tarjeta          | Espera a que se abra una, como hoy el efectivo que deja un camarero                                                                     |
| Pide factura con su NIF                                | La hace la caja desde ese ticket, como hoy                                                                                              |
| Se recarga la página, o el mapa cierra el navegador    | Vuelve a sus entregas sin PIN (apartado 6)                                                                                              |
| Pierde el móvil o se queda sin batería                 | La caja cierra sus pedidos, y si hace falta desvincula el móvil                                                                         |
| La caja no tiene internet y el móvil sí                | El móvil no ve lo nuevo. La caja le da los pedidos, y el papel lo lleva todo                                                            |
| Apagan «Apuntar quién lleva cada pedido» a media noche | Lo que está en la calle acaba como empezó. Lo siguiente ya va como siempre                                                              |

## 5 · La auditoría (30-dic)

Richi, al ver «Ya pagado» en un pedido a domicilio: «como vas a pagarlo tu en tu caja si el cliente esta en su casa». **Tenía razón, y ya lo había decidido el 14-dic**: a domicilio se cobra en la puerta o al volver ([lo investigado, F6](../legal/lo-investigado.md)). Se rehízo el método siguiendo dónde está cada persona en cada paso, y salió esto:

| Lo que estaba mal                                                                              | Cómo queda                                                                                            |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Un pedido a domicilio podía estar «Ya pagado», y la caja ofrecía «Cobrarlo antes de que salga» | Fuera. Se paga en la puerta                                                                           |
| **Al salir, la caja lo daba por cobrado**, y se apuntaba una salida del cajón que no existía   | No se cobra nada hasta que el cliente paga. En el cajón solo se escribe lo que de verdad entra o sale |
| «Paga de otra forma» tenía que cambiar un cobro ya hecho, que pide el PIN de un encargado      | No hay nada que cambiar: aún no está cobrado                                                          |
| No entregarlo obligaba a devolver un dinero que nadie había pagado                             | No hay dinero que devolver                                                                            |
| No se podía pagar en dos partes                                                                | Lo cobra la caja al volver, como en una mesa                                                          |
| Rápida, lo que se recoge y a domicilio parecían lo mismo                                       | Cada uno con su nombre y su botón                                                                     |
| Dos papeles: el de la bolsa y el ticket                                                        | Uno                                                                                                   |
| Había que cambiar la regla de que un comandero no cobra efectivo (0145)                        | **No se cambia**: es esa misma regla. El efectivo queda pendiente a su nombre y se cobra en la caja   |

Del repaso anterior, del mismo día, siguen: al volver se cogen más pedidos sin esperar a la caja, y lo lleva quien haya fichado y pueda cobrar, sin permisos nuevos.

### El último repaso: ¿es demasiado complejo?

Lo preguntó Richi el 30-dic. **Lo principal no**: con un pedido, quien reparte toca «Salir» y «Cobrado y entregado», y una vez más si hay que coger cambio. La caja, «Está bien» al recibir el dinero. **Pero sobraban cosas, y se quitan:**

| Lo que sobraba                                                                   | Cómo queda                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Un cambio fijo en Ajustes                                                        | Se pregunta, y solo cuando hace falta                                |
| Preguntar con qué cobra la tarjeta cada móvil, cuando hoy solo hay una respuesta | No sale hasta que exista Tap to Pay                                  |
| Todos los repartidores siempre arriba, aunque no tuvieran nada                   | Solo quien tiene pedidos o dinero                                    |
| Una tarjeta grande para lo que ya va por la calle                                | Una línea                                                            |
| Marcar el pedido cuando solo hay uno                                             | Ya sale marcado                                                      |
| Avisos al fichar la salida y de si el móvil recibió un cambio de calle           | Fuera: la caja ya ve lo que falta por traer, y para lo otro se llama |
| **Lo de Rápida, debajo de tres pedidos a domicilio**                             | Cada uno en su pestaña, dentro de «Acabados»                         |
| Un filtro que había que poner, quitar y recordar                                 | Fuera: ya van separados                                              |

**Comprobado en la maqueta**:

- **Todos los anchos**, de 344 a 2.600 px, vacía, llena, con pedidos por aceptar, con el menú de la tienda abierto y con dinero por traer: 92 anchos y 828 pantallas en las que nada se pisa, se corta ni se sale.
- **Todos los casos**: 24 combinaciones (repartidor o camarero, con y sin Tap to Pay, efectivo, tarjeta o Bizum, con y sin cobertura), el cambio, las tres fases con una pestaña, con dos y con ninguna, los avisos, las tiendas, y la caja entera en la tablet y en el móvil: 255 pantallas, en claro y en oscuro, sin fallos.
- **Que la prueba sirve**: se estropeó a propósito de siete formas y las cazó todas.
- **El contraste** de los nombres sobre su color: 4,6 o más en los dos temas.

**Comprobado el dinero** con la cuenta de hoy (`loQueDeberiaHaber`): cuadra en ocho noches distintas, también cambiando de forma de pago, sin entregar, trayendo de menos, con dos personas a la vez y cerrando la caja con una en la calle.

## 6 · Cómo se construye para que dure

- **El efectivo es lo que ya existe**: `dejar_el_cobro_en_la_caja` (0145), con el que un camarero deja hoy el efectivo de una mesa pendiente a su nombre. En la puerta es lo mismo, y al recibirlo la caja hace el `cobrar` de siempre, de todos sus pedidos a la vez.
- **La cuenta de la caja no se toca.** El cambio es un movimiento de los de hoy, por lo que diga quien sale: sale al darlo y entra al volver. Por eso el cierre, el Z y la caja sin internet cuadran sin cambiarlos.
- **El efectivo cuenta como venta cuando la caja lo recibe**, como hoy lo pendiente. «Cómo va» y el cierre dicen al lado cuánto queda por traer, para que nadie crea que falta.
- **Lo único nuevo con Hacienda**: hacer el ticket sin cobro y unírselo después. Desde que sale, su importe no cambia, y tiene que cobrarse entero contra ese ticket: nunca nace otro.
- **La tarjeta y el Bizum, sin cobertura**: hoy un cobro sin internet lleva un justificante, porque no hay ticket. Aquí ya lo hay, así que no lo lleva.
- **La llave del reparto**: al salir, el servidor da al móvil una llave que **solo** sirve para los pedidos de esa salida. Aguanta que se recargue, y muere al entregar el dinero, a las 16 horas o al desvincularlo. **Todo lo demás del comandero sigue pidiendo su PIN.**
- **El número del día** lo da el servidor. Sin internet, la caja de centro; un aparato que no llega a ella pone el nombre, sin número: nunca dos bolsas con el mismo.
- **Con el interruptor apagado no cambia nada**, y así llega a todos los locales.

## 7 · Los datos y la plantilla

- **El repartidor ve solo sus pedidos y los que están para salir.** Al entregar, la calle y el teléfono desaparecen de su móvil. Del local no ve ni ventas, ni caja, ni clientes.
- **No se sigue por GPS a nadie.** Se ve cuándo salió y cuándo entregó, nada más.
- «Ir» abre el mapa del móvil **solo con la dirección**: ni el nombre ni el teléfono salen de Estook.
- El buscador de calles recibe lo que se escribe en la casilla de la calle, nada más.

**De dónde viene cada pedido**: `entrega_de_la_cuenta` guarda si salió de Rápida o de «Para llevar del local». Va en la entrega 1, con su migración. Los pedidos de antes, sin ese dato, siguen como «Lo recoge». Sin la migración puesta, el tablero sale como hoy.

## 8 · La calle, comprobado

- **CartoCiudad**, el buscador oficial del Instituto Geográfico Nacional: probado el 30-dic, funciona sin clave y contesta en 0,3 a 1,3 segundos. Acertó en Madrid, Logroño, Málaga, Barcelona, Santiago y Pamplona, y **falló en Bilbao y San Sebastián** con los nombres en castellano. Por eso se busca solo en el municipio del local y nunca se obliga a elegir.
- **Google Maps**, para «Ir»: sus enlaces no necesitan clave ni cuestan. Si no está instalado, abre el navegador.

**[VERIFICAR] antes de programar cada cosa:** los límites de uso y la licencia exacta de CartoCiudad, y **el tipo de IVA del envío**. La ley mete los portes en la base imponible (Ley 37/1992, artículo 78), pero falta leer en la Dirección General de Tributos si va al 10 %, como la comida, o al 21 %. Candidatas, sin leer: V0264-24, V4630-16 y V3064-16. **Lo del ticket ya está mirado** (el momento de expedirlo, lo no entregado y el límite de 400 €): en la [0255](0255-quien-lo-lleva-y-su-dinero.md), apartado 3.

## 9 · El efecto rebote: lo que hay que mirar al construirlo

**Dos fallos de la app de hoy, encontrados al mirar esto.** Se arreglan en la entrega 1:

- **Un pedido nuevo de Glovo no avisa en la barra de arriba.** `usarLosSitios.ts` solo cuenta los de Uber Eats (`llevar.data?.uber?.nuevos`): suena y sale en el tablero, pero el número de «Para llevar» ni sube ni late.
- **El menú de la tienda deja ver lo de debajo** a través de los botones, y se lee mal: su fondo, `vidrio-firme`, es translúcido. Pasa a ser opaco.

Y lo demás:

- **Un ticket que aún no está cobrado**: lo leen la gestoría, la desviación del almacén, Tickets y las devoluciones. Cuenta para el IVA el día que sale; para las ventas y el almacén, al cobrarse.
- **El dinero del cajón**: el cambio se tiene que leer como «Cambio · Iker», y no como una compra.
- **El aparato nuevo**: la lista de aparatos en la base, el bloqueo con PIN, el plan (solo con Estook TPV), cerrar un local, desvincular, y Roles.
- **El cuadro naranja de «lo del local»** (`LogoDeLlevar`): sale en más sitios que el tablero, y todos cambian a la vez, para que el azul sea «lo recoge» en todas partes. El violeta es el de la app, no uno nuevo.
- **La cocina**: lo programado a domicilio empieza antes, para llegar a su hora.
- **El almacén**, que baja al cobrar, sigue igual. Lo que vuelve sin entregar, a merma.
- **Servicio y Negocio**, que ya cuentan lo de a domicilio: el envío no puede salir como un plato.
- **El borrado de los datos del cliente** a los ocho meses: también lo de quién lo llevó.
- **Sin internet**: la caja, el comandero y su cola.
- **La API se puede desplegar antes que la migración**: Para llevar no puede fallar sin las tablas nuevas.

## 10 · Las entregas

Cada una sirve sola, con su pull request y sus pasos para probar.

| N.º   | Qué                               | Qué deja hecho                                                                                                                                                                                                                                                                                                                                                   |
| ----- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1** | **Para llevar, claro y en orden** | El número, la calle en grande, la ventana del pedido, cambiar los datos, la hora de llegada, el resguardo con su color, «Por recoger» y «Para repartir» dentro de «Acabados», el aviso de lo nuevo y los dos fallos del apartado 9. Lleva una migración pequeña, para saber qué viene de Rápida. **No toca ni el cobro ni la caja**, y sirve a todos los locales |
| **2** | **Quién lo lleva y su dinero**    | «¿Quién lo lleva?» en la caja y «Lo llevo yo» en el comandero, el ticket en la bolsa, el cambio, cobrar en la puerta, No entregado y recibir el dinero. **Van juntos**: sin el dinero, la caja no cuadraría                                                                                                                                                      |
| **3** | **El móvil que solo reparte**     | La misma pantalla de la 2, en un aparato que no enseña nada más                                                                                                                                                                                                                                                                                                  |
| **4** | **Lo que ahorra teclear**         | La calle que se busca sola, y el envío y el pedido mínimo, solos. Aparte porque dependen de fuera: el buscador de calles y el IVA del envío (apartado 8)                                                                                                                                                                                                         |
| **5** | **Cobrar con el propio móvil**    | Tap to Pay, en Android, cuando esté Estook Pay · 2 · 2                                                                                                                                                                                                                                                                                                           |

## 11 · Lo que decidió la IA, y se puede cambiar

1. **El dinero va con quien lo lleva**, en la misma entrega: un repartidor que cobra sin que la caja lo sepa haría que el cierre no cuadrara.
2. **Sin código de confirmación del cliente**, como tienen Uber y Glovo: aquí el repartidor es de la casa, y el número ya evita confundir bolsas.
3. **«Reparto», no «Repartidores»**, para el aparato: los demás se llaman por el sitio (Caja, Cocina, Barra).
4. **La propina en efectivo es del repartidor** y no se apunta.
5. **El pedido mínimo avisa y deja seguir**: si es un cliente de siempre, decide el local.
6. **No hay lista de repartidores que mantener**: lo puede llevar cualquiera que haya fichado, porque en un bar va quien puede.
7. **Lo que diga quien sale es lo que se apunta**, sin que la caja tenga que confirmarlo: lo debe él, y si no es verdad se ve al contar.
8. **«Entregados», plegado**: lo que ya está hecho no compite con lo que falta.
9. **«Por recoger» siempre a la izquierda**, aunque lo primero del día sea un reparto. Rápida y lo que se recoge van juntos porque se dan en el mismo mostrador: el color ya los distingue.
10. **El interruptor, apagado de fábrica**: a nadie le cambia Para llevar sin pedirlo.
11. **Hasta cuándo avisa lo nuevo**: hasta decidir, si hay que aceptarlo; tres latidos y un minuto de «Nuevo», si no.
12. **«Entregados», una sola lista** para lo recogido y lo repartido: cuando alguien pregunta por un pedido de antes, no se sabe en cuál mirar.

## 12 · Lo que se aparca

Lo decidió Richi el 30-dic: ahora, solo el reparto. Queda apuntado en [el camino](../MAPA-de-modulos.md), apartado 3.

- **Pedir desde la carta online**, y desde la mesa con el móvil. La idea de partida: cada local elige una de tres. **Pagar antes de mandar** (cafeterías, barras), **pagar al final** (restaurantes) o **mesa abierta por un camarero** (bufés: se piden rondas sin pagar cada una). Cuando el camarero cierra la mesa, el código deja de valer.
- **Recibir pedidos de una tienda online ya hecha** (WooCommerce): cuando un cliente la tenga.

## 13 · Para arrancar la 3, la 4 y la 5

Escrito el 30-dic, con la 1 y la 2 en producción, mirando el código. Richi: «haz la 3 y la 4, y deja la 5 preparada y apuntada cuando tengamos cotización de Tapaya». **La 3 y la 4, en dos pull requests seguidos**, la 4 desde la rama de la 3, como la 1 y la 2. No hay maqueta que hacer: están en [la aprobada](../maquetas/el-reparto-del-local.html), en «Vincular» y en «Ajustes».

### La 3 · El móvil que solo reparte

- **Qué es**: en «Añadir un aparato», un quinto tipo, **Reparto**, con «¿De quién es?». Enseña la pantalla que ya hay (`apps/tpv/src/reparto/ElReparto.tsx`) y nada más: ni sala, ni caja, ni tickets, ni clientes.
- **Por dónde**: `packages/dominio/src/aparatos.ts` (las funciones, su nombre, las que se eligen y el bloqueo) · la restricción `terminal_funcion_conocida`, que se rehízo en la 0201 · `enLosAparatos` en `comandos/reparto.ts` y `consultas/reparto.ts`, **solo en lo que usa quien reparte** · la lista ordenada de `comandos/aparatos.ts` · `puerta/LaPuerta.tsx`, que hoy solo abre el reparto en un comandero · `puerta/ElegirQueSera.tsx` y `ajustes/LosAparatos.tsx`.
- **Lo que no puede cambiar**: un camarero sigue repartiendo con su comandero. La llave del reparto, la cola sin cobertura y el dinero son los de la 2.
- **El efecto rebote**: quién cuenta los aparatos (cerrar un local, desvincular, el plan de Gestión, que no los lleva, la caja de centro y Roles), y todo sitio que diga `funcion === 'comandero'`.
- **Cuidado**: el móvil es de una persona y sale a la calle. Si se pierde, se desvincula desde la caja y no queda en él ni una calle ni un teléfono.

### La 4 · Lo que ahorra teclear

- **La calle que se busca sola**, con CartoCiudad, solo en el municipio del local. Si no contesta o no hay internet, se escribe a mano. **Antes de programar**: sus límites de uso y su licencia (apartado 8).
- **El envío y el pedido mínimo, solos**: ya existen en la carta online (`envioCentimos` y `pedidoMinimoCentimos`, en `la-carta-online.ts`). **Son los mismos, no otros**: se leen de ahí y se enseñan en Ajustes › Reparto. El envío se suma solo al pasar a domicilio y se quita al pasar a «Lo recoge». El mínimo avisa y deja seguir.
- **Antes de programar, el IVA del envío**, en la Dirección General de Tributos (candidatas, sin leer: V0264-24, V4630-16 y V3064-16). Si no queda claro, se le pregunta a Richi con sus dos opciones. **Sin eso no se cobra ningún envío**: va en el ticket.
- **El efecto rebote**: el envío no es un plato. No baja del almacén, no va a la cocina ni a su comanda, y no sale en «lo que más se vende», en el food cost ni en las propuestas. Sí está en el ticket, en la gestoría y en las ventas. Y partir la cuenta, los descuentos y devolver.

### La 5 · Cobrar con el propio móvil, preparada

**No se empieza hasta tener tres cosas**: la tarifa de Tapaya cerrada, **Estook Pay · 2 · 2** hecha (la app de Android, que es la que lleva el cobro dentro) y un Android con NFC para probarlo. Lo que hay que saber de Tapaya, en [la investigación del cobro](../estook-tpv-android-y-el-cobro.md), apartado 11.4.

Lo que ya está pensado y no hay que volver a pensar:

1. **Las pantallas están aprobadas** en la maqueta: «¿Con qué cobra la tarjeta?» al vincular, y «Cobrar 23,50 €» en la puerta. Solo se ven en un local con Pay y en un móvil que ya cobra.
2. **El ticket no cambia**: ya salió con la bolsa. El cobro se le une, como el de hoy con el datáfono (`entregar_en_la_puerta`, con la forma «tarjeta»).
3. **Este cobro no va por la cola sin cobertura** (`reparto/elMensajero.ts`). Su documentación dice que sin conexión no se cobra. Sin cobertura se dice claro y se ofrece «Paga de otra forma».
4. **Entregado, solo cuando Tapaya lo confirma**: lo pregunta el servidor, no el móvil. Con la misma clave si se repite, para no cobrar dos veces. Si se corta a la mitad, el pedido se queda en «Comprobando el pago», sin dejar cobrarlo de otra forma hasta saberlo. Ese aviso no está en la maqueta: se le enseña antes a Richi.
5. **Sin «Deshacer»**: es dinero de verdad. Se devuelve desde la caja, con Pay · 2 · 3.
6. **El recordatorio del datáfono** desaparece para ese móvil.
7. **Pide el permiso de ubicación**: lo exige Tapaya para cobrar, no Estook. Hay que decírselo a quien reparte en ese momento, porque Estook promete que no sigue a nadie (apartado 7).
8. **En iPhone, no.** Esos siguen con el datáfono.
