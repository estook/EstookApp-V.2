# 0184 · M29 · Glovo, los pedidos

**Fecha:** 12 de diciembre de 2026
**Estado:** **maqueta aprobada por Richi** el 12-dic («tal cual me gusta»), con sus correcciones (apartado
6). **Glovo · 1 · Los pedidos, hecha** en la rama `m29-glovo-los-pedidos` (migración 0162; lo que decidió
la IA al construirla, en el apartado 8); falta que Glovo dé el acceso para probarla. Glovo va en dos entregas
(apartado 3): **la carta, el cobro y el ticket**, después del IVA de cada plato (Richi, 12-dic).
Va antes que todo lo demás (Richi, 12-dic): **la auditoría de Estook TPV, M29 · 2 (la carta de Uber) y
Pay · 2 quedan en pausa hasta acabar Glovo**. Glovo no ha contestado todavía: se construye con su
documentación, como se hizo con Uber Eats ([0183](0183-m29-1-2-uber-eats-los-pedidos.md)).
**Maqueta:** [`docs/maquetas/m29-glovo-los-pedidos.html`](../maquetas/m29-glovo-los-pedidos.html), con el
mismo aspecto que la de la [0180](0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md) y el amarillo
de Glovo.

## 0 · Just Eat, fuera del tablero (decidido por Richi, 12-dic)

Just Eat exige su tablet para aceptar el pedido ([lo investigado](../legal/lo-investigado.md), F5), así
que **no sale en la pestaña Para llevar**: ni en las plataformas de arriba ni en los logos de «Nuevos»
cuando no hay ninguna conectada. **En Ajustes › Integraciones se queda en «Próximamente»**, como estaba.
Lo mira la e2e de Para llevar (`pruebas/e2e/para-llevar.spec.ts`).

## 1 · Lo leído en la documentación de Glovo, el 12-dic

La única fuente es la [Glovo Partners API](https://api-docs.glovoapp.com/partners/index.html), leída en su
especificación ([`definition.yaml`](https://api-docs.glovoapp.com/partners/definition.yaml), OpenAPI 3.0,
con sus notas de versión hasta el 9-dic-2026): la introducción, _Authentication_, _Order Lifecycle_,
_Orders_, _Notifications_, el modelo del pedido, _Scheduling_, _Rate-limit_, _Retry-guidance_,
_Versioning_ y las preguntas frecuentes. Lo que está en [lo investigado](../legal/lo-investigado.md) (F2)
no se repite; aquí van los nombres exactos que hacen falta para construir.

**La clave.** Una sola y fija para toda la integración (una de pruebas y otra de producción), que Glovo
manda cifrada. Va **tal cual en la cabecera `Authorization`** de cada llamada («`Authorization: token`»,
sin `Bearer`), y **Glovo manda la misma en sus avisos**: así se sabe que vienen de Glovo (no hay firma ni
IP fija). Se compara en tiempo constante.

**Los avisos**, por `POST`, con estas direcciones (las que se le dieron a Glovo):

| Aviso de Glovo                                     | Dirección de Estook         | Lo que trae                                                                          |
| -------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------ |
| Pedido enviado al local (_Order Dispatched_), fijo | `POST /api/glovo/pedido`    | **El pedido entero** (`Order`): no hay que ir a buscarlo, y no existe ruta para ello |
| Recogido por el repartidor (_Order Picked Up_)     | `POST /api/glovo/recogido`  | El mismo pedido entero, «para cerrar el pedido en tu lado»                           |
| Cancelado (_Order Cancelled_)                      | `POST /api/glovo/cancelado` | `order_id`, `store_id`, `cancel_reason` y `payment_strategy`                         |

Glovo espera un **2xx en menos de 10 segundos**; si no llega, **reintenta**. Por eso cada aviso se apunta
**una sola vez por su `order_id`** y se contesta al momento. Y **no se valida el JSON a rajatabla**
(_Versioning_): Glovo puede añadir campos sin avisar. Del cancelado dice que «no se espera respuesta», y
que **solo llega si el pedido se aceptó antes**.

**Cada local.** Glovo tiene una «tienda» por ciudad y una «dirección» por local. **El identificador de
cada dirección lo pone el integrador** (el _external id_): llega como `store_id` en los avisos, en la ruta
`/webhook/stores/{storeId}/…` y en la cabecera `Glovo-Store-Address-External-Id` de
`/api/v0` y `/api/v1/integrations/…`. Tiene que ser único en toda la integración. El alta de cada local se
hace con los equipos de Glovo del país; en el sector, **el local se lo pide a su gestor de Glovo y le da el
identificador de su programa** (así lo cuenta [Deliverect](https://help.deliverect.com/en/articles/7979360-glovo-integration-overview)).

**Las rutas** (todas `PUT`, con la clave; las de `/api` llevan además la cabecera del local):

| Para qué                   | Ruta                                                            | Lo que dice su documentación                                                                                                                        |
| -------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aceptar                    | `/api/v0/integrations/orders/{orderId}/accept`                  | `committedPreparationTime` opcional. **204**, o **202** si el pedido lo reparte Glovo. «Si no lo aceptas, seguimos adelante con el pedido»          |
| Listo para recoger         | `/api/v0/integrations/orders/{orderId}/ready_for_pickup`        | Solo con repartidor de Glovo                                                                                                                        |
| Pedir más tiempo           | `/api/v1/integrations/orders/{orderId}/adjust_preparation_time` | `expectedPickupAt` (UTC). Solo con repartidor de Glovo, **antes de que un repartidor lo acepte** (si no, 409); cada llamada sustituye a la anterior |
| Cancelar                   | `/api/v1/integrations/orders/{orderId}/cancel`                  | `reason` opcional; **definitivo**. Avisa por el cancelado                                                                                           |
| Recogido por el cliente    | `/api/v0/integrations/orders/{orderId}/customer_picked_up`      | Solo si lo recoge el cliente                                                                                                                        |
| Entregado (reparto propio) | `/api/v1/integrations/orders/{orderId}/delivered`               | Solo _marketplace_ (el local reparte); repetirlo da 204                                                                                             |
| Cerrar la tienda un rato   | `/webhook/stores/{storeId}/closing`                             | `until`, fecha y hora con su zona. `GET` lo lee y `DELETE` vuelve a abrir. **El horario de siempre, en la web de Glovo, no por la API**             |

Hay otra ruta vieja para lo mismo (`PUT /webhook/stores/{storeId}/orders/{orderId}/status`, con
`ACCEPTED`, `READY_FOR_PICKUP`…), que es la que citan sus preguntas frecuentes; **se usan las nuevas**,
que son las de _Order Lifecycle_ y las que tienen sus notas de versión.

**Los motivos de cancelar** (lista cerrada; otro da 400). Con repartidor de Glovo o recogida del cliente,
**todos solo antes de aceptar**: `ITEM_UNAVAILABLE`, `CLOSED` (puede cerrar la tienda un rato),
`TOO_BUSY`, `MENU_ACCOUNT_SETTINGS`, `NO_PICKER` y `WILL_NOT_WORK_WITH_PLATFORM`. Los de reparto propio:
`BAD_WEATHER`, `NO_COURIER`, `OUTSIDE_DELIVERY_AREA`, `LATE_DELIVERY` y `WRONG_ORDER_ITEMS_DELIVERED`. Sin
motivo también vale. Si la culpa es del local, **sus condiciones le cobran 5 € + IVA** por pedido (lo
investigado, F2).

**El pedido** (`Order`), con sus nombres: `order_id`, `store_id`, `order_code` (el de soporte y el de la
factura), **`pick_up_code`** (tres cifras, «debe verse en un sitio visible»), `order_time` y
**`estimated_pickup_time`** (hora local del local, `yyyy-MM-dd HH:mm:ss`, con `utc_offset_minutes`),
`payment_method` (`CASH`: el repartidor le paga el pedido al local al recogerlo, en efectivo o con
tarjeta; `DELAYED`: lo paga Glovo en su liquidación; **en pruebas, siempre `DELAYED`**), `currency`,
**`allergy_info`** (nunca nulo: `""` si no hay), `estimated_total_price` (céntimos, con el IVA de los
productos y sin el envío), `partner_discounts_products` y `partner_discounted_products_total` (lo que
descuenta el local y lo que queda), `delivery_fee`, `courier`, `customer` (`name`: **iniciales** si
reparte Glovo; `phone_number`: «N/A» salvo DPA y NDA; `invoicing_details`: empresa, dirección y NIF si
pide factura), `products[]` (`id`, `name`, `quantity`, `price` por unidad, `attributes[]` con los suyos,
`sub_products[]` si es un combo), `is_picked_up_by_customer`, `cutlery_requested`, `delivery_address` (solo
reparto propio), `bundled_orders` y `preparation_time_adjustments` (`min_preparation_time` y
`max_preparation_time`: entre qué horas se puede aceptar con hora o pedir más tiempo; no siempre viene).

**Los límites.** 120 llamadas por minuto por local (429). Con un 4xx no se repite igual; con 500 o 503,
unas pocas veces y cada vez más espaciado (un 503 también puede ser que la ruta esté apagada para ese
local).

## 2 · Lo que cambia respecto a Uber, en la maqueta

El tablero, el aviso que suena hasta decidir, «Aceptar solos», imprimir al aceptar y la cuenta de reparto
que va a cocina **son los de Uber**. Lo que cambia es lo que da Glovo:

1. **El código de recogida, bien grande**, en el amarillo de Glovo: en Nuevos y en Acabados, grande; en
   curso, pequeño, junto a la hora de recogida. Lo dice el repartidor (o el cliente) al llegar.
2. **Sin cuenta atrás**: Glovo manda el pedido cuando toca empezarlo y sigue con él aunque no se acepte.
   En su lugar, **cuándo llega el repartidor** (`estimated_pickup_time`), que es también su hora de salida
   en En curso («Recogida 21:36»).
3. **La alergia del pedido, siempre a la vista**, en rojo, como las de siempre. Y «Con cubiertos» si los
   pide.
4. **«Cancelar» en vez de «Rechazar»**, solo en Nuevos, con cuatro motivos («Falta algún plato»,
   «Cocina a tope», «Vamos a cerrar» u «Otro motivo», sin motivo) y el aviso de que **no se deshace y
   Glovo puede cobrar 5 € + IVA**.
5. **«+5» en En curso**: le pide a Glovo cinco minutos más, mientras ningún repartidor lo haya cogido y
   dentro de lo que Glovo deja.
6. **Sale solo de Acabados** cuando Glovo avisa de que se recogió; **«Pedido recogido»** se queda por si
   no avisa. Si lo recoge el cliente, «Pedido recogido» se lo dice a Glovo. Si lo paga el repartidor, en su
   lugar sale **«Cobrar»** (apartado 6, respuesta 2).
7. **Lo que cancela Glovo o el cliente** se tacha en Nuevos y dice **si Glovo te lo paga** o no
   (`payment_strategy`).
8. **La tienda, arriba**: «Cerrar en Glovo un rato» (15 min, 30, 1 hora o hasta mañana) y «Volver a
   abrir». **Sin «vamos con retraso»**: Glovo no lo tiene para la tienda.
9. **Conectar Glovo, en dos pasos**: Estook da **el código del local** («EST-7K2QX9»); el dueño se lo da
   a su gestor de Glovo; Integraciones dice «Esperando a Glovo» en ámbar y **se pone en verde solo con el
   primer pedido** que llegue con ese código. Desconectar avisa de que los pedidos siguen en la web de
   Glovo.

## 3 · Lo que se construye, en dos entregas

**Glovo · 1 · Los pedidos (esta rama).**

- **El conector** (`servidor/infraestructura/glovo.ts`), como el de Uber: la clave comparada en tiempo
  constante, los tres avisos leídos sin validar a rajatabla, el pedido traducido y las llamadas con sus
  reintentos. **Un Glovo de mentira** para la API de pruebas y las e2e.
- **La migración**: la conexión de cada local con su código y su estado, y los avisos apuntados una vez
  por `order_id`. **La API va antes que la migración** (lección 225): sin la tabla, todo lo de siempre
  sigue igual y Glovo sale en «Próximamente».
- **Los comandos y las consultas** del tablero y de Integraciones; los permisos y el plan, como los de
  Uber: lo que el plan no lleva, lo niegan el servidor y la base.
- **Las pantallas**, igual que la maqueta, con su e2e en `pruebas/e2e/para-llevar.spec.ts`. **Los textos
  nuevos del tablero valen también para Uber y para los pedidos del local** (apartado 6): es el mismo
  tablero.
- **Las claves**, por su nombre en [`config/claves.md`](../../config/claves.md): `GLOVO_TOKEN` y
  `GLOVO_ENTORNO` (`pruebas`, de fábrica, o `real`). Sin la clave, Glovo sale en «Próximamente» en vez de
  romperse.
- El pedido entra en Ventas con su canal «Glovo», como el de Uber, todavía **sin documento fiscal**. Un
  pedido que paga el repartidor sale con su aviso, **«Pago en la recogida»**, y su importe.

**Glovo · 2 · La carta, el cobro y el ticket (la siguiente).** Van juntos porque se necesitan (apartado
7): la carta de Estook subida a Glovo, con lo agotado; **«Cobrar»** cuando paga el repartidor; y **el
ticket** de cada pedido. Ningún local usa Glovo con Estook antes de las dos: Glovo todavía no ha dado el
acceso.

## 4 · Lo que decidió la IA

1. **Se usan las rutas nuevas** (_Order Lifecycle_, `/api/v0` y `/api/v1/integrations`) y no la vieja
   de `status`: son las que tienen notas de versión y donde Glovo añade lo nuevo.
2. **Se acepta siempre por la API**, también con repartidor de Glovo, aunque su nota diga que «solo
   admite» el reparto propio: sus preguntas frecuentes piden que se le diga al aceptar, y si no, ponen la
   tienda en aceptación automática. Con repartidor de Glovo contesta 202, que vale como aceptado.
3. **Sin hora prometida al aceptar** (`committedPreparationTime`), como con Uber: la hora es la que da
   Glovo. Para ajustarla está «+5».
4. **«+5» de cinco en cinco** y solo cuando Glovo da su ventana (`preparation_time_adjustments`); sin
   ventana, no sale. Un toque, sin menú: en servicio no hay tiempo para elegir.
5. **Lo que vende el local**: `partner_discounted_products_total` (lo de los productos y sus extras menos
   lo que descuenta el propio local; lo que paga Glovo de sus promociones sí es del local). Los platos,
   con su nombre tal como lo manda Glovo hasta Glovo · 2.
6. **El código del local para Glovo** lo crea Estook (corto y fácil de dictar, único en todo Estook), y no
   es el identificador interno del local.
7. **El nombre del cliente, tal como lo manda Glovo** (con repartidor de Glovo, sus iniciales: «A M»).
8. **Un pedido de reparto propio** (Glovo lo llama _marketplace_) sale como uno a domicilio del local, con
   su dirección, y **«Pedido entregado» se lo dice a Glovo**. No hace falta pantalla nueva.
9. **Para que nada se salga en ningún ancho** (lo pidió Richi): el botón principal de cada tarjeta va **a lo
   ancho**, como «Aceptar»; en En curso, el código pequeño baja a la fila de la hora; y «Aceptar» ya no
   repite la hora de recogida, que la tarjeta dice justo encima. Medido a 1.100 y 1.920 px, en el móvil y
   en claro: ningún texto se sale de su sitio.

## 5 · Lo que se comprueba con Glovo [VERIFICAR]

Lo que la documentación no deja claro **no se programa** hasta verlo:

- Si **«Pedido listo»** se le puede decir a Glovo cuando **lo recoge el cliente** (la ruta dice «por un
  repartidor o el cliente» y, a la vez, «solo con repartidor de Glovo»). Hasta verlo, con el cliente no
  se dice.
- **Cuánto paga el repartidor** en un pedido `CASH`. Se entiende que lo del local, `partner_discounted_products_total`
  (INTERPRETACIÓN); en pruebas siempre llega `DELAYED`, así que se mira con el primer pedido de verdad.
- **En reparto propio que paga el cliente en la puerta**, si lo que se cobra (`total_customer_to_pay`)
  lleva dentro la tarifa de servicio de Glovo (`service_fee`) y cómo la liquida Glovo. Se pregunta a Glovo
  cuando conteste.

**Resuelto leyendo**: `partner_discounted_products_total` **sí cuenta los extras**. Sale de
`estimated_total_price`, que es «de los productos y sus atributos», menos lo que descuenta el local: en el
ejemplo de Glovo, 3.080 − 1.550 = 1.530.

## 6 · Lo que contestó Richi (12-dic)

1. **La maqueta, «tal cual me gusta»**, con dos correcciones:
   - **Los textos dicen qué es**, como las empresas serias: «Ya lo recogió» (¿quién?) pasa a **«Pedido
     recogido»**, y lo mismo con el resto: «Pedido listo», «Pedido entregado», «Esperando al
     repartidor», «Esperando al cliente», «Por recoger», «Entregados», «Pago en la recogida» y «Código
     enviado».
   - **Nada se sale de su sitio**: en su captura, «Espera al repartidor» y «Ya lo recogió» se salían de la
     tarjeta. Arreglado como dice el apartado 4, punto 9.
2. **El pedido que paga el repartidor**: que se sepa y se cobre como un pago normal, y que entre en la
   caja. Se puede saber en cada pedido, pero **con un matiz que cambia el botón**: lo que manda Glovo
   (`payment_method`) **no dice cómo pagó el cliente, dice cómo te paga Glovo** (sus preguntas
   frecuentes). Con `CASH`, **su repartidor te paga el pedido al recogerlo, en efectivo o con tarjeta**;
   con `DELAYED`, te lo paga Glovo en su liquidación. Por eso no es «Cobrado en efectivo» o «Entregado»:
   - `DELAYED`: **«Pedido recogido»**, y sale solo cuando Glovo avisa.
   - `CASH`: **«Cobrar 19,90 €»**, que abre **el cobro de siempre**: el efectivo entra en el cajón y la
     tarjeta va por el datáfono o por el aparato que cobra con tarjeta (Tapaya en el Sunmi o en el
     teléfono). Si Glovo avisa de que ya se recogió y no se ha cobrado, el pedido **no desaparece**: se
     queda en rojo, «Sin cobrar», hasta cobrarlo.
   - **Reparto propio**: el repartidor del local cobra en la puerta con el teléfono o el Sunmi que cobra
     con tarjeta, o en efectivo, y después «Pedido entregado». Es lo que ya hace un pedido a domicilio del
     local.
3. **El ticket**: «No esperes al asesor, lee la ley», y si el motor de tickets vale, se usa. Lo leído, en el
   apartado 7.

## 7 · El ticket de un pedido de Glovo

**Quién lo hace: el restaurante.** Las condiciones de Uber Eats dicen que Uber hace la factura «en nombre y
por cuenta» del restaurante ([0183](0183-m29-1-2-uber-eats-los-pedidos.md)). Las de Glovo para partners en
España, no: Glovo cobra **«en nombre del PARTNER»**, como su «agente de cobro» (3.3), y cuando reparte el
local, el partner debe **«facturar directamente a los usuarios»** (4.2, c) ([lo
investigado](../legal/lo-investigado.md), F1). La ley ([RD 1619/2012](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696),
texto consolidado a 31-mar-2026): quien vende **está obligado a expedir factura** (art. 2.1); otro puede
hacerla por él solo si se le encarga (art. 5.1 y 5.3), y Glovo no lo hace.

**Qué tiene que llevar, y si vale el de Estook.** El ticket de Estook (Anexo 4.6) ya lleva lo que pide la
ley a una factura simplificada (art. 7.1): número y serie, fecha, NIF y nombre del local, qué se vende, el
tipo de IVA y el total, con su QR. **Vale el mismo motor y el mismo ticket**, con tres cosas más:

1. **El IVA de lo que se lleva** ([lo investigado](../legal/lo-investigado.md), A11): a domicilio, la comida
   va al 10 % y **el alcohol y los refrescos con azúcar, al 21 %**. El motor fiscal ya tiene esas reglas,
   pero **el cobro de hoy pone a todas las líneas el tipo de restauración** (el 10 %). Para un pedido de
   Glovo, **cada plato tiene que saber qué es** en la carta de Estook, y eso lo da subir la carta a Glovo
   desde Estook: cada producto de Glovo llega con el suyo. Por eso el ticket va con la carta, en Glovo · 2.
2. **La forma de pago**: con `DELAYED`, **«Glovo»**, que no entra en el cajón y en el cierre sale aparte
   para cuadrarla con la liquidación de Glovo, como hacen los TPV del sector. Con `CASH`, la del cobro:
   efectivo o tarjeta.
3. **Cuándo sale**: con `DELAYED`, **al aceptar**, porque el cliente ya pagó a Glovo en nombre del local:
   sale con la comanda, para meterlo en la bolsa. Con `CASH`, **al cobrar**, como cualquier cobro. Lo que
   se cancela después **se corrige con otro documento**, nunca se toca.

**Si el cliente pide factura**, Glovo manda sus datos (`invoicing_details`: empresa, dirección y NIF). Con
ellos sale la **factura completa**, por el mismo motor.

El límite del ticket es el mismo, **3.000 €**: la ley lo sube también para las «ventas o servicios a
domicilio del consumidor» (art. 4.2, c; lo investigado, A6). Y, como todo lo de facturar, con **las once
condiciones del Anexo** (capítulo 9).

## 8 · Lo que decidió la IA al construir Glovo · 1

1. **Aceptar no espera a Glovo.** El pedido se acepta en Estook (cuenta de reparto, comanda a cocina) y
   después se le dice a Glovo. Si Glovo no contesta (500 o 503), **la cocina no se para** (regla 8): el
   reloj se lo repite cada minuto hasta que contesta. Si Glovo dice que no (un 4xx), no se repite: se
   apunta. Cancelar, en cambio, sí espera: si Glovo no lo cancela, el pedido sigue en Nuevos.
2. **«Pedido listo» se le dice a Glovo según quién lo lleva**: con su repartidor, «listo para recoger»
   (`ready_for_pickup`); con el repartidor del local, **«sale a repartir»** (`out_for_delivery`), y
   «Pedido entregado» es `delivered`; con el cliente, nada al estar listo (apartado 5, [VERIFICAR]) y
   **«Pedido recogido» es `customer_picked_up`**.
3. **El código del local no se cambia** al desconectar y volver a conectar: es el que tiene apuntado el
   gestor de Glovo. Conectar dos veces da el mismo.
4. **Lo que manda Glovo se guarda solo hasta atenderlo** (segundos): después se borra y queda el número
   del pedido, para no atenderlo dos veces ([conservación de datos](../legal/conservacion-de-datos.md)).
5. **En curso, la hora del pedido es la de Glovo**: sale cuando llega su repartidor, y «+5» la mueve.
6. **Lo que cancela Glovo dice quién**: «Lo ha cancelado el cliente» si Glovo da `USER_ERROR`; si no, «Lo
   ha cancelado Glovo».
7. **Un solo aviso para Uber y Glovo**: una campana que suena hasta decidir, y «Aceptar solos» de cada
   plataforma lo hace la caja encendida.
8. **«Imprimir» no sale como chip** en la hoja del pedido: la maqueta lo ponía, pero imprimir al aceptar
   ya se pone en Ajustes › Integraciones y un chip que no hace nada confunde. Si Richi lo quiere como
   botón de reimprimir, va con el ticket, en Glovo · 2.
9. **«Cobrar» del pedido que paga el repartidor** va en Glovo · 2 (apartado 3): en Glovo · 1 sale «Pago en
   la recogida» con su importe y «Pedido recogido».
