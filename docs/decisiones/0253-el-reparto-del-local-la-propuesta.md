# 0253 · El reparto del local: la propuesta

**30 de diciembre de 2026.** Lo pidió Richi, y con prioridad: que el envío a domicilio se vea bien, que al tocar un pedido salga una ventana con todo, y un aparato para el repartidor. **Es una propuesta: no se programa nada hasta que apruebe la maqueta.**

La maqueta: [`el-reparto-del-local.html`](../maquetas/el-reparto-del-local.html), nueve pantallas, en claro y oscuro. Se toca: lo que hace el móvil del repartidor se ve a la vez en la caja, también sin cobertura.

**Solo es para lo que reparte el local con su gente.** Uber Eats y Glovo siguen igual.

## 1 · Lo que falla hoy, mirado en el código

| Qué                                    | Cómo está hoy                                                                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **La dirección en el tablero**         | Letra pequeña y cortada si es larga. En «Acabados», justo cuando sale el repartidor, **no sale ni la calle, ni el piso, ni el teléfono** |
| **Corregir una dirección**             | No se puede: una vez mandado, no hay forma de cambiar la calle, el teléfono ni la nota                                                   |
| **Los papeles**                        | Ni la comanda ni el ticket llevan la dirección                                                                                           |
| **Distinguir las bolsas**              | Un pedido del local no tiene número                                                                                                      |
| **La hora**                            | Lo programado para las 21:00 **sale** a las 21:00: a casa del cliente llega tarde                                                        |
| **El envío y el pedido mínimo**        | Están en la carta online, pero en el TPV no se suman ni avisan                                                                           |
| **Quién lo lleva y con cuánto cambio** | No se sabe, y lo cobrado en la calle no es de nadie hasta que vuelve                                                                     |

## 2 · Cómo queda

1. **Cada pedido del local tiene su número del día**, el mismo en la caja, en la bolsa y en el móvil del repartidor.
2. **La tarjeta**: la calle en grande y sin cortar, el piso y la nota debajo, en las tres columnas y también en el comandero.
3. **La ventana del pedido**, al tocarlo: por dónde va, dónde es, el teléfono, lo que lleva, cómo paga y el cambio. Desde ahí se cambian los datos, se reimprime, se abre la cuenta y se le da a un repartidor.
4. **La calle se busca sola** mientras se escribe. Si no sale, tarda o no hay internet, se escribe a mano y se sigue: nunca obliga a elegir.
5. **El papel de la bolsa** sale solo al dar «Pedido listo»: el número enorme, la dirección, lo que lleva, las bebidas aparte, y cuánto cobrar y devolver. No es un ticket.
6. **«Acabados»** se divide en Listos, En reparto y Entregados. Lo no entregado sale arriba y en rojo.
7. **La pantalla de reparto**: se elige qué se lleva y se ve lo que hay que coger (bebidas, cambio, datáfono). En la calle, una entrega cada vez, con «Ir», «Llamar» y un solo botón grande, «Cobrado y entregado». Se puede deshacer.
8. **Si no se entrega**: qué ha pasado, y «Lo intento luego» o «Lo llevo de vuelta». La caja lo ve al momento y lo vuelve a enviar o lo anula.
9. **La caja también manda**: con «¿Quién lo lleva?» da un pedido a quien ha fichado, lo cambia por otro o lo cierra ella. Sirve para quien reparte **sin móvil**, y si a alguien se le acaba la batería.
10. **El dinero**: sale con cambio **solo si algún pedido se paga en efectivo**, y al volver lo entrega todo de una vez. La caja pulsa «Está bien», o escribe lo que trae si no cuadra.
11. **Ajustes › Reparto**: «Apuntar quién lleva cada pedido» (apagado, Para llevar sigue como hasta ahora), lo que se tarda en llegar, el envío, el pedido mínimo, el cambio, el papel y los móviles que solo reparten.

### Quién lo lleva: una persona, no un aparato

Lo preguntó Richi el 30-dic: unas veces va un repartidor y otras un camarero con su comandero. **La pantalla de reparto es la misma para los dos**:

| Quién va              | Qué lleva encima                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Un repartidor**     | Un móvil vinculado como Reparto, que solo sirve para eso                                                                                             |
| **Un camarero**       | **Su comandero.** En Para llevar pulsa «Lo llevo yo» y su pantalla pasa a ser la de reparto. Al acabar vuelve sola, y mientras tanto puede volver él |
| **Alguien sin móvil** | El papel de la bolsa. Sus pedidos se cierran en la caja                                                                                              |

Así lo hace Toast: el pedido se le da a un empleado que ha fichado, no a un aparato ([Delivery Mode](https://support.toasttab.com/article/Delivery-Mode-1493048871021), leído el 30-dic).

### Con qué se cobra en la puerta: el sitio para ir con un solo aparato

**Quien reparte ve siempre un solo botón.** Con qué cobra lo sabe Estook, porque se elige una vez al vincular el aparato.

| Cómo paga el cliente      | Qué hace quien reparte                                                                                                     | Cuándo                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **Efectivo**              | Cobra, devuelve lo que dice la pantalla, y lo entrega en la caja al volver. **También el camarero**                        | Entrega 2                         |
| **Bizum o pagado**        | Entrega y listo                                                                                                            | Entrega 2                         |
| **Tarjeta**               | Con el datáfono del local, que Estook le recuerda al salir                                                                 | Entrega 2                         |
| **Tarjeta, sin datáfono** | **Con el mismo móvil, Tap to Pay**: «Cobrar 23,50 €» y se acerca la tarjeta. Vale en el móvil de reparto y en el comandero | Entrega 3, con Estook Pay · 2 · 2 |

- **Es posible, y ya se hace**: los repartidores de Grupo Pascual cobran con el mismo móvil Android en el que llevan los pedidos, sin datáfono ni impresora; antes llevaban hasta cuatro aparatos ([nota de Getnet, septiembre de 2025](https://www.santander.com/es/sala-de-comunicacion/notas-de-prensa/2025/09/getnet-convierte-el-movil-de-los-repartidores-de-grupo-pascual-en-un-tpv-para-aceptar-pagos-con-tarjeta)).
- **Lo que pide**: el plan Pay, la app de Estook TPV para Android (sin construir: por la web no se puede leer una tarjeta), un Android 11 o más con NFC, y cobertura. **En iPhone, no** (0160 y 0161).
- **Lo cobrado con tarjeta no se deshace con un toque**: se devuelve desde la caja.
- **Cambia la [0145](0145-cobrar-en-la-mesa-y-negocio-ventas.md) solo en el reparto**: hoy un comandero no cobra efectivo, lo deja para la caja. En la mesa sigue igual; en la calle sí lo cobra, a su nombre, y lo entrega.

## 3 · El ticket: lo que tiene que decidir Richi

| Opción                                                       | A favor                                                                             | En contra                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **A · Sale al irse el repartidor, y va con la bolsa**        | El cliente recibe su papel. **Funciona sin cobertura.** En la puerta, un solo toque | Si el cliente no lo quiere, hay que rectificarlo (Estook lo hace solo al anular) |
| B · Sale al cobrar en la puerta, y se le enseña un código QR | Solo hay ticket si se ha cobrado                                                    | Sin cobertura no hay ticket, y quien quiera papel no lo tiene                    |

**Recomendada, la A**, por la ley: el consumidor tiene derecho a la factura **en papel**, y la electrónica necesita que lo acepte expresamente (Real Decreto Legislativo 1/2007, artículo 63.3); y se entrega al expedirla (Real Decreto 1619/2012, artículo 18).

Con la A, **si paga de otra forma, el ticket no se toca**: se cambia el pago, que ya existe (0156) y solo mueve la caja.

### 3 bis · Lo que cambia de lo ya aprobado, y también es de Richi

El Anexo (5.5) dice que lo que trae una persona se cuenta **a ciegas**: la caja lo cuenta sin saber cuánto debería haber. **La maqueta enseña la cifra** («Tiene que entregar 91,50 €») y basta un toque.

**Recomendado, enseñarla**: el repartidor ya la ve en su móvil, así que esconderla no sirve de nada, y vuelve varias veces en una noche. **El cierre de la caja sigue igual**, a ciegas de fábrica. Si Richi prefiere contar siempre a ciegas, se hace así.

## 4 · Los fallos posibles, y qué pasa en cada uno

| Qué puede pasar                                      | Qué hace Estook                                                                                                               |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Se queda sin cobertura                               | Sigue repartiendo con lo que tiene en el móvil. Lo hecho se manda solo, en su orden y una sola vez, al volver                 |
| Dos repartidores cogen el mismo a la vez             | Lo lleva el primero. El otro ve «Lo lleva Iker» y sigue con los demás                                                         |
| Se marca entregado por error                         | «Deshacer» unos segundos. Después, desde la caja                                                                              |
| La caja lo cierra y el móvil, sin cobertura, también | Vale el primero que llegó. El segundo no cobra otra vez ni da error                                                           |
| Cambian la dirección con el repartidor en la calle   | Le llega un aviso y lo ve cambiado. Sin cobertura, la caja ve que no le ha llegado y le llama                                 |
| Añaden un plato a un pedido que ya ha salido         | No se puede: su ticket ya existe. Es un pedido nuevo                                                                          |
| Se recarga la página o se apaga el móvil             | Vuelve a sus entregas. **En la calle no se pide el PIN**; con todo entregado, sí                                              |
| Pierde el móvil o le roban                           | Se desvincula desde la caja y deja de ver nada. La caja cierra sus pedidos                                                    |
| Se cierra la caja con alguien en la calle            | Avisa de quién y de cuánto dinero, y deja cerrar. Ese dinero se cuenta en la caja donde lo entregue, y no sale como que falta |
| La caja no tiene internet y el móvil sí              | El móvil no ve lo nuevo. La caja le da los pedidos, como a quien reparte sin móvil, y el papel de la bolsa lo lleva todo      |
| Se va sin entregar el dinero                         | Queda apuntado a su nombre, y se ve en la caja del día siguiente                                                              |

## 5 · Los datos y la plantilla

- **El repartidor ve solo sus pedidos y los que están para salir.** Al entregar, la calle y el teléfono desaparecen de su móvil. Del local no ve ni ventas, ni caja, ni clientes.
- **No se sigue por GPS a nadie.** Se ve cuándo salió y cuándo entregó, nada más.
- «Ir» abre el mapa del móvil **solo con la dirección**: ni el nombre ni el teléfono salen de Estook.
- El buscador de calles recibe lo que se escribe en la casilla de la calle, nada más.

## 6 · La calle, comprobado

- **CartoCiudad**, el buscador oficial del Instituto Geográfico Nacional: probado el 30-dic, funciona sin clave y contesta en 0,3 a 1,3 segundos. Acertó en Madrid, Logroño, Málaga, Barcelona, Santiago y Pamplona, y **falló en Bilbao y San Sebastián** con los nombres en castellano. Por eso se busca solo en el municipio del local y nunca se obliga a elegir.
- **Google Maps**, para «Ir»: sus enlaces no necesitan clave ni cuestan. Si no está instalado, abre el navegador.

**[VERIFICAR] antes de programar cada cosa:** los límites de uso y la licencia exacta de CartoCiudad, y **el tipo de IVA del envío**. La ley mete los portes en la base imponible (Ley 37/1992, artículo 78), pero falta leer en la Dirección General de Tributos si va al 10 %, como la comida, o al 21 %. Candidatas, sin leer: V0264-24, V4630-16 y V3064-16.

## 7 · El efecto rebote: lo que hay que mirar al construirlo

- **La cuenta de la caja** (lo que debería haber en el cajón): la leen la caja, el cierre y su Z, la jornada, el Centro de control y Negocio. Lo que está en la calle se descuenta en un solo sitio y se comprueba en todos.
- **La bolsa del camarero** (Anexo, 5.5, aprobada el 29-sep y sin construir): el dinero del repartidor es lo mismo. Se hace una vez y vale para los dos.
- **El aparato nuevo**: la lista de aparatos en la base, el bloqueo con PIN, el plan (solo con Estook TPV), cerrar un local, desvincular, y Roles.
- **La cocina**: lo programado a domicilio empieza antes, para llegar a su hora.
- **El almacén**, que baja al cobrar: con la opción A, al salir. Lo que vuelve sin entregar, a merma.
- **Servicio y Negocio**, que ya cuentan lo de a domicilio: el envío no puede salir como un plato.
- **El borrado de los datos del cliente** a los ocho meses: también lo de quién lo llevó.
- **Sin internet**: la caja, el comandero y su cola.
- **La API se puede desplegar antes que la migración**: Para llevar no puede fallar sin las tablas nuevas.

## 8 · Las entregas

Cada una sirve sola, con su pull request y sus pasos para probar.

| N.º   | Qué                            | Qué deja hecho                                                                                                                                                  |
| ----- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1** | **El envío se ve bien**        | El número, la tarjeta, la ventana, cambiar los datos, la calle, el envío y el mínimo, la hora de llegada y el papel de la bolsa                                 |
| **2** | **El repartidor y su dinero**  | El aparato Reparto, dar pedidos desde la caja, En reparto, No entregado, el cambio y la entrega del dinero. **Van juntos**: sin el dinero, la caja no cuadraría |
| **3** | **Cobrar con el propio móvil** | Tap to Pay, en Android, cuando esté Estook Pay · 2 · 2. En la maqueta sale como «Próximamente»                                                                  |

## 9 · Lo que decidió la IA, y se puede cambiar

1. **El dinero va en la entrega 2**, no en una tercera: un repartidor que cobra sin que la caja lo sepa haría que el cierre no cuadrara.
2. **Sin código de confirmación del cliente**, como tienen Uber y Glovo: aquí el repartidor es de la casa, y el número ya evita confundir bolsas.
3. **«Reparto», no «Repartidores»**, para el aparato: los demás se llaman por el sitio (Caja, Cocina, Barra).
4. **La propina en efectivo es del repartidor** y no se apunta.
5. **El pedido mínimo avisa y deja seguir**: si es un cliente de siempre, decide el local.
6. **No hay lista de repartidores que mantener**: lo puede llevar cualquiera que haya fichado. En Toast hace falta tener el puesto de repartidor; aquí no, porque en un bar va quien puede.
7. **Quien ya cobró con la tarjeta no ve «Deshacer»**, y el cambio solo sale si hay un pedido en efectivo.

## 10 · Lo que se aparca

Lo decidió Richi el 30-dic: ahora, solo el reparto. Queda apuntado en [el camino](../MAPA-de-modulos.md), apartado 3.

- **Pedir desde la carta online**, y desde la mesa con el móvil. La idea de partida: cada local elige una de tres. **Pagar antes de mandar** (cafeterías, barras), **pagar al final** (restaurantes) o **mesa abierta por un camarero** (bufés: se piden rondas sin pagar cada una). Cuando el camarero cierra la mesa, el código deja de valer.
- **Recibir pedidos de una tienda online ya hecha** (WooCommerce): cuando un cliente la tenga.
