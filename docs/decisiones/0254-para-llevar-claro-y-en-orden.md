# 0254 · Para llevar, claro y en orden

**30 de diciembre de 2026.** La entrega 1 de [la propuesta del reparto](0253-el-reparto-del-local-la-propuesta.md), que Richi **aprobó con [su maqueta](../maquetas/el-reparto-del-local.html)** el 30-dic («por mí puedes comenzar»). Lleva la migración 0211 y la API. **No toca ni el cobro, ni la caja, ni el almacén**, y sirve a todos los locales.

## 1 · Qué cambia

| Qué                      | Antes                                                    | Ahora                                                                                                                                  |
| ------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **El número del día**    | No había                                                 | Cada pedido del local lleva el suyo, desde el 1 cada jornada: en el tablero, en la cocina y en la comanda («Para llevar 14 · Laura»)   |
| **Cada pedido**          | Una tarjeta grande, todas en naranja                     | Un resguardo con su talón: Rápida en violeta, lo que se recoge en azul, a domicilio en naranja, y Uber Eats y Glovo con lo suyo        |
| **A domicilio**          | La calle, pequeña y cortada                              | La calle en grande y entera; debajo, el piso y quién                                                                                   |
| **Tocar un pedido**      | Desplegaba la tarjeta                                    | Abre su ventana: por dónde va, a dónde, el teléfono, lo que lleva con su precio, cómo paga y el cambio                                 |
| **Un dato mal apuntado** | No se podía corregir                                     | «Cambiar los datos»: el nombre, el teléfono, la calle, cómo paga y la hora. Queda en la auditoría, sin el teléfono ni la calle         |
| **La hora**              | La de salir de la cocina                                 | A domicilio, la de llegar a su casa: se suma lo que se tarda, que se pone en **Ajustes › Reparto** (10 minutos de fábrica)             |
| **Acabados**             | Una sola lista                                           | «Por recoger» y «Para repartir», cada una en su pestaña si hay de las dos. Lo entregado, plegado                                       |
| **En curso, con muchos** | Todas las tarjetas iguales                               | Con más de cinco, «Ahora», los tres primeros, y «Después», el resto en una línea. **Una alergia se ve siempre**                        |
| **Lo que entra**         | Solo avisaba lo que hay que aceptar                      | También lo apuntado en otro aparato, lo programado que pasa a cocina y lo que ya está listo: tres latidos, y «Nuevo» durante un minuto |
| **Los botones**          | «Pedido listo» y «Pedido entregado», los dos en verde    | «Listo», con el gorro de cocina y sin verde; «Entregado» o «Recogido», en verde; «Cobrar», en naranja                                  |
| **En el móvil**          | El «+» junto a las pestañas y las tiendas siempre debajo | «+ Pedido» en la barra de arriba, y las tiendas en «Nuevos». Si una está cerrada, en pausa o con retraso, se ve en todas               |

## 2 · Los fallos que había

- **Un pedido nuevo de Glovo no contaba en la barra de arriba**: sonaba, pero el número de «Para llevar» no subía ni latía.
- **El menú de cada tienda dejaba ver lo de debajo** a través de los botones. Ahora es opaco.
- **La alergia de Glovo salía repetida**, una vez por plato. Ahora, una.
- **«Alérgico» y «alérgica», con tilde, no se leían como una alergia** y su nota salía en ámbar. Ahora, en rojo.

## 3 · Cómo está hecho

- **`cuenta.para_las` sigue siendo la hora de salir**, la que leen la cocina y los papeles. La de llegar va aparte, en `entrega_de_la_cuenta.llega_a_las`: así no hubo que tocar ni la cocina, ni los avisos, ni la comanda.
- **El número lo da el servidor**, con un candado por local y un índice que impide repetirlo. Sin internet no lo hay: sale el nombre y el dibujo.
- **De dónde viene** lo dice `cuenta.de_la_rapida`. Lo de antes, sin ese dato, sigue como «Lo recoge».
- **Lo que se ha visto es de cada aparato**, y no se guarda en ningún sitio: al abrir la pantalla, lo que ya estaba no avisa.
- **Con la API puesta y sin la migración**, Para llevar funciona como hoy: sin número y sin «Ajustes › Reparto».

## 4 · Lo que decidió la IA, y se puede cambiar

1. **En el móvil, con la caja sin abrir, «+ Pedido» se queda en el «+»**: con «Abrir caja» al lado no cabía.
2. **Los números de la barra de abajo, en gris**, y no en naranja: ahora el naranja quiere decir que ha entrado algo. Cambia también en Reservas.
3. **«Ane, listo»**, lo que se acaba de hacer, sale abajo seis segundos: arriba empujaba los pedidos justo al ir a tocarlos.
4. **Lo que tarda en llegar, 10 minutos de fábrica**, y de 0 a 90.
5. **Rápida también lleva número**, aunque ya esté pagada: es lo que se canta en el mostrador.
6. **Al cambiar de Rápida a domicilio, deja de ser Rápida.**

## 5 · El efecto rebote, mirado

- **La cocina, la barra y la comanda** leen el título de la cuenta: sale el número en las cuatro. La hora «PARA LAS», igual que antes.
- **El almacén**, que baja al cobrar, **el cobro y el cuadre de la caja**: sin una línea cambiada, y sus pruebas pasan enteras.
- **Uber Eats y Glovo**: aceptar, rechazar, cancelar, «+5 min», pausar, cerrar y el retraso, con sus pruebas de pantalla en el PC y en el móvil.
- **El Panel, Delivery y Servicio**: leen los mismos datos, que no cambian de sitio.
- **El borrado de los datos del cliente**: la hora de llegar no es un dato suyo, y lo demás se borra donde siempre.
- **Sin internet**: lo apuntado entra en la cola con su hora ya calculada.
- **Pasar un pedido de llevar a una mesa** sigue igual: desde entonces se ve la mesa, y no el número.

**Medido con el local lleno** en 1.920, 1.366, 1.024, 768, 390, 375 y 320 píxeles, en claro y en oscuro: nada se sale ni se pisa.
