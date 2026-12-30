# 0255 · Quién lo lleva y su dinero

**30 de diciembre de 2026.** La entrega 2 de [la propuesta del reparto](0253-el-reparto-del-local-la-propuesta.md), aprobada por Richi con [su maqueta](../maquetas/el-reparto-del-local.html), y con ella que el ticket vaya en la bolsa antes de cobrarse y que la caja vea lo que tiene que traer cada uno (0253, apartados 3 y 3 bis). Lleva la migración 0212 y la API. **Viene apagada**: se enciende en cada local, en Ajustes › Reparto.

## 1 · Qué cambia, con el interruptor encendido

| Paso               | En la caja                                                                                                    | En el móvil de quien reparte                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Se coge**        | «¿Quién lo lleva?», con los que han fichado                                                                   | «Lo llevo yo», en el comandero. Marca los que se lleva y «Salir con 2 pedidos»                               |
| **El cambio**      | «Dale 30,00 €», arriba, a su nombre. Un toque abre el cajón y sale apuntado como «Cambio · Iker»              | «¿Con cuánto cambio sales?», solo si alguno paga en efectivo y no lleva bastante, con la cuenta a la vista   |
| **El ticket**      | Sale por la impresora al coger el pedido, con el número, la calle y lo que hay que cobrar. **Va en la bolsa** | No hace nada                                                                                                 |
| **En la calle**    | «En reparto»: cada pedido, una línea, con quién lo lleva y desde cuándo                                       | Una entrega cada vez: la calle, «Ir», «Llamar», cuánto cobrar y cuánto devolver                              |
| **En la puerta**   | Cuando no lleva móvil, «Entregado» desde su nombre                                                            | «Cobrado y entregado», con «Deshacer» seis segundos. «Paga de otra forma» si cambia de idea                  |
| **No se entrega**  | Arriba y en rojo: «Volver a enviarlo», con el mismo ticket, o «Anular»                                        | «No se ha podido entregar»: qué ha pasado, y «Lo intento luego» o «Lo llevo de vuelta»                       |
| **Trae el dinero** | «Trae 51,00 €» → «Está bien, 51,00 €». Se abre el cajón y **ahí quedan cobrados** los pedidos en efectivo     | «Llevas 51,00 € de la caja». Al recibirlo la caja, «Reparto acabado», y vuelve a ser el comandero de siempre |

**Sin encenderlo, Para llevar es el de la [0254](0254-para-llevar-claro-y-en-orden.md)**: «Cobrar» en la caja.

## 2 · Cómo está hecho

- **El almacén baja como siempre: al cobrar.** Lo de tarjeta y Bizum, en la puerta; lo de efectivo, cuando la caja lo recibe. Lo que vuelve y se tira, a merma.
- **La cuenta de la caja no se ha tocado.** El cambio es una salida del cajón de las de hoy, y vuelve como una entrada. El efectivo es el mismo que un camarero deja hoy pendiente a su nombre (0145), y al recibirlo se hace el cobro de siempre, de todos a la vez.
- **Un solo ticket por pedido, siempre.** Nace al coger el pedido, y el cobro se le une después. Volver a enviarlo o cambiar de persona usa el mismo. Desde que sale, ese pedido no se cambia, no se parte y no se cobra por partes: tiene que valer lo que dice su papel.
- **Si no se entrega y se anula**, su ticket no se toca: se corrige con una factura rectificativa (R5). Lo hecho va a merma, y del cajón no sale nada, porque nunca se cobró.
- **La llave del reparto.** Al salir, el móvil recibe una que solo sirve para lo suyo: ni la sala, ni la caja, ni los tickets. Aguanta que se cierre el navegador, que es lo que hace el mapa. Muere al entregar el dinero, a las 16 horas o al desvincular el aparato.
- **Sin cobertura** se sigue repartiendo: lo hecho se guarda en el móvil y se manda en su orden, una sola vez y con la hora a la que pasó.
- **Con la API puesta y sin la migración**, Para llevar funciona como antes, sin el interruptor.
- **Uber Eats y Glovo, igual**: esto es solo para lo que reparte la gente del local.

## 3 · Lo que dice la ley, leído en el BOE y en la AEAT

- **El ticket a domicilio llega a 3.000 €**, como en la sala (Real Decreto 1619/2012, artículo 4.2.c). Se quita la duda de los 400 €, que seguía escrita en tres sitios.
- **Si no se entrega, se corrige con una R5** (Ley 37/1992, artículo 80.Dos, y Real Decreto 1619/2012, artículo 15.2).
- **El matiz: el ticket sale unos minutos antes de cobrarse.** La ley pide expedirlo «en el momento de realizarse la operación» (artículo 11.1). No da un margen ni prohíbe adelantarlo, pero tampoco lo prevé. Estook lo hace el mismo día y por el mismo importe, para que el papel llegue con la comida, que es a lo que tiene derecho el cliente. **Es una interpretación**, y queda en [lo investigado](../legal/lo-investigado.md), F6. Si un asesor dijera otra cosa, el cambio es que el ticket salga al cobrar en la puerta.

## 4 · Los fallos de antes que han salido al hacerlo

- **Un camarero no podía decir «Listo» ni «Entregado» en Para llevar** si la cocina va en pantalla: la base lo tomaba por tachar un plato, que es de la cocina. Ahora puede, y queda a su nombre. Tachar plato a plato sigue siendo de la cocina.
- **La hoja de un pedido cancelado de Uber Eats o Glovo no se abría** si alguno de sus platos tenía coste: hacía dos veces la cuenta de los céntimos. Arreglado, y una prueba lo busca en todo el TPV (lección 429).
- **El efectivo del reparto salía en la campana y en la pantalla del PIN** como «Efectivo por cobrar», cuando aún viene de camino. Lo vio la prueba de pantalla antes de entregar: ahora solo sale junto a su nombre.

## 5 · Lo que decidió la IA, y se puede cambiar

1. **Quien lo lleva es quien ha fichado.** Debajo, «Alguien que no ha fichado», por si acaso.
2. **Un reparto por persona**, aunque salga tres veces: el dinero se entrega cuando quiera, y el siguiente viaje usa lo que ya lleva encima.
3. **«No cuadra»** pide lo que hay de verdad: el cajón se queda con eso, y la diferencia sale en la caja como «Falta · Iker» o «Sobra · Iker». No para a nadie.
4. **La propina es de quien reparte**: no se apunta ni se cuenta.
5. **Anular lo que no se entregó** lo hace un encargado: hay que corregir su ticket, y eso ya pedía ese permiso.
6. **Si se cierra la caja con alguien en la calle**, avisa de cuánto falta por traer y deja cerrar. Ese dinero entra en la caja que esté abierta cuando vuelva.
7. **La letra del móvil de quien reparte no baja de 12 píxeles**, aunque el aparato la tenga en «Pequeña».

## 6 · El efecto rebote, mirado

- **El cuadre**: con entregados, vueltos y anulados, lo emitido es justo lo cobrado, y ningún cobro se queda sin ticket. Hay una prueba que suma las dos cosas al final de la noche.
- **La gestoría** va por la fecha del ticket, y el ticket y su rectificativa se restan solos. **Las ventas, el Panel y el cierre** van por los cobros: el efectivo que aún no ha vuelto no cuenta, y la caja dice al lado cuánto falta por traer.
- **El almacén y lo que se gasta de verdad**: un pedido en la calle a medianoche tiene su ticket en un día y su cobro en el mismo turno; al recibirlo, casan.
- **Tickets**: el de un pedido en la calle no se devuelve desde ahí hasta que se entrega.
- **La mesa y el plano, partir la cuenta, anular, quitar un plato y pasar a una mesa**: con el pedido fuera, dicen que no y por qué.
- **El borrado de los datos del cliente**: no se guarda ninguno nuevo. La calle y el teléfono siguen donde estaban y se borran cuando hasta hoy. Al entregar, desaparecen del móvil.
- **No se sigue a nadie por GPS**: solo cuándo salió y cuándo entregó. «Ir» manda al mapa la calle, sin nombre ni teléfono.

**Medido** en 320, 360, 390 y 430 píxeles el móvil, y en 1.024, 1.180, 1.280, 1.366 y 1.920 la caja, en claro y en oscuro: nada se sale ni se corta.

## 7 · Lo que no está

El aparato que solo reparte (la 3), la calle que se busca sola, el envío y el pedido mínimo (la 4), y cobrar la tarjeta con el propio móvil (la 5). **Hasta entonces, la tarjeta se cobra con el datáfono del local**, y Estook se lo recuerda al salir.
