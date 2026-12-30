# 0259 · Un solo cobro, y la venta rápida con su nombre: la propuesta

**30 de diciembre de 2026.** Lo pidió Richi al cobrar en IKATZ: «si pone en efectivo, debería preguntar ya de una cuánto me han dado y calcular el cambio», y «en rápido, confunde porque lo llamas Barra». **Aprobada por Richi ese mismo día** y construida en la [0260](0260-un-solo-cobro-y-la-rapida-con-su-numero.md), que dice qué contestó: el PIN no se quita, un solo contador, y el almacén como estaba.

La maqueta: [`un-solo-cobro-y-las-rapidas.html`](../maquetas/un-solo-cobro-y-las-rapidas.html), en claro y oscuro. Se toca.

## 1 · Lo que falla hoy, mirado en el código

| Qué                            | Cómo está hoy                                                                                                                                                                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dos ventanas de cobro**      | Una para el efectivo que deja un camarero (`CobrarElPendiente`), que es la buena, y otra para todo lo demás (`Cobrar`). Desde «Cobrar» se abre siempre la segunda, que vuelve a preguntar cómo paga                           |
| **Un botón que siempre falla** | Con un efectivo pendiente, esa segunda ventana enseña «Cobrar», y el servidor lo rechaza siempre: «Cóbralo allí, o quítalo antes». En la caja no hay dónde quitarlo, aunque el servidor lo permite; solo está en el comandero |
| **La misma mesa, dos veces**   | En «Ahora» sale en «Cobro» y en «Efectivo por cobrar», y ese «Cobrar» solo abre la mesa                                                                                                                                       |
| **El cambio**                  | En el móvil no se pregunta con cuánto paga: el camarero va a la caja, vuelve con el cambio y nadie se lo ha dicho                                                                                                             |
| **La venta rápida**            | Elegir «Efectivo» abre la ventana con todas las formas otra vez                                                                                                                                                               |
| **«Barra»**                    | Toda venta rápida se llama igual y sin número: dos a la vez no se distinguen. Y sale con mandos de mesa (moverla, «sentados hace»)                                                                                            |
| **Lo de otro día**             | Una rápida sin cobrar del jueves sale la primera, con «137 h de retraso»                                                                                                                                                      |

## 2 · La propuesta

1. **Una sola ventana de cobro**, venga de donde venga, que empieza por lo que ya se sabe. Si ya se dijo que es en efectivo, enseña con cuánto paga y el cambio. **«Paga con tarjeta»** lo cambia de un toque, y quita solo el pendiente.
2. **En el móvil del camarero**, «¿Con cuánto paga?» y el cambio. No obliga: se puede llevar a la caja sin decirlo. En la caja sale ya puesto: «Cobrar y dar 4,80 €».
3. **El servidor resuelve el pendiente al cobrar**, en vez de rechazarlo. Y una regla con su prueba: **ningún botón encendido que se sepa que va a fallar**.
4. **La venta rápida se llama «Rápida 23»**, con el nombre si se pone. El mismo número en «Ahora», en la cocina, en la comanda y en el ticket.
5. **«Ahora», con Todo, Mesas y Rápidas**. Cada cuenta sale una vez, con un botón que hace lo que dice. Al tocarla: la hora, quién la tomó, qué lleva, cómo va cada plato y cómo se pagó.
6. **Lo de otro día, aparte**, en una línea, con Cobrar o Anular.
7. **Lo que es para llevar sigue solo en Para llevar.**

## 3 · Lo que se le preguntó a Richi

| Qué                                         | Hoy                                                                                                                               | Lo que se propone                                                                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **El PIN al cobrar el efectivo de la sala** | Siempre se pide, aunque ya se haya entrado en la caja (la [0145](0145-cobrar-en-la-mesa-y-negocio-ventas.md), decidido por Richi) | Que cobre quien ya está dentro, con su nombre a la vista y «Cobra otra persona». Si la caja está bloqueada, el PIN de siempre      |
| **El número**                               | Lo de llevar lleva el del día; la rápida, ninguno                                                                                 | Un solo contador para los dos: nunca hay dos «23» el mismo día                                                                     |
| **Cuándo baja el almacén**                  | Al cobrar (Richi, 22-dic; la [0199](0199-la-lista-del-19-dic.md), apartado 27)                                                    | Dejarlo. En la rápida se cobra antes de mandarlo, así que ya baja en ese momento, y al cancelar ya se pregunta «¿Ya estaba hecho?» |
