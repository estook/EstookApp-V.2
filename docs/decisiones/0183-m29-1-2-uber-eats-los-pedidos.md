# 0183 · M29 · 1 · 2 · Uber Eats, los pedidos

**Fecha:** 12 de diciembre de 2026
**Estado:** **construida** en la rama `m29-1-2-uber-eats` (migración 0161), a falta de probarla con la
tienda de prueba que Uber tiene que dar. Sale de la
[0180](0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md) (aprobada con su maqueta) y sigue a la
[0181](0181-m29-1-1-para-llevar-del-local.md) (Para llevar del local, en producción).
**Maqueta:** [`docs/maquetas/m29-para-llevar-y-uber-eats.html`](../maquetas/m29-para-llevar-y-uber-eats.html), la misma:
esta entrega no cambia nada de lo aprobado.

## 1 · Lo que la 0180 dejó por comprobar, comprobado el 12-dic

Leído en la documentación oficial de Uber para desarrolladores (las referencias de la _Order Fulfillment
API_ 1.0.0, de la _Store API_ 1.0.0 y de la _Integration Activation & Configuration API_ 1.0.0, y las
guías de pruebas y de alta de tiendas) y en las condiciones de Uber Eats para comerciantes en España.

**Quién hace la factura de un pedido de Uber: Uber, en nombre del restaurante.** Las «Condiciones de
Uber Eats para comerciantes» de España (Condiciones Generales Complementarias, cláusula 6, «Facturas»;
última modificación, 25-ago-2026) dicen que, por cada pedido hecho en la app de Uber Eats, **Uber emite
la factura o el recibo al cliente en nombre y por cuenta del comerciante** («Facturas del usuario»),
siempre que el comerciante haya rellenado sus datos de facturación, y que **el establecimiento se
compromete a no emitir ninguna factura** por esos importes. Por eso:

- **Un pedido de Uber no saca ticket ni factura de Estook**, nunca: lo haría dos veces. Lo que el Anexo
  (10.8) ponía «hasta saberlo» pasa a ser la regla, con su fuente.
- **Entra en Ventas con su canal** («Uber Eats»), por su importe con IVA, para contar lo vendido, sin
  documento fiscal y sin pasar por la caja (el cliente ya pagó a Uber).
- **Lo que Uber cobra al local** (su comisión) lo factura Uber al local aparte: Estook no lo inventa.
  Se apunta solo si viene en el pedido; si no, queda para M20 con su informe.

**Las rutas, una a una** (todas con `/v1/delivery`, salvo el alta):

| Para qué                     | Ruta                                                    | Lo que lleva                                                                                                                                                         |
| ---------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Traer el pedido              | `GET /order/{order_id}?expand=carts,deliveries,payment` | Sin `expand`, el pedido llega sin platos, entregas ni pago                                                                                                           |
| Aceptar                      | `POST /order/{order_id}/accept`                         | Nada obligatorio. Se manda `external_reference_id` (la cuenta de Estook) y `accepted_by`; **sin `ready_for_pickup_time`**, que lo pone el tiempo de la tienda        |
| Rechazar                     | `POST /order/{order_id}/deny`                           | `deny_reason`: `type`, `info`                                                                                                                                        |
| Listo                        | `POST /order/{order_id}/ready`                          | Cuerpo vacío                                                                                                                                                         |
| La tienda, pausar o abrir    | `POST /store/{store_id}/update-store-status`            | `status` `ONLINE` u `OFFLINE`; con `OFFLINE`, **siempre** `is_offline_until`                                                                                         |
| El tiempo de preparación     | `POST /store/{store_id}/update-store-prep-time`         | `default_prep_time` en segundos (hasta 10 800)                                                                                                                       |
| «Vamos con retraso»          | la misma                                                | `delay_config`: `delay_until` y `delay_duration` (segundos, **hasta 1 800**). La tienda sigue abierta                                                                |
| Las tiendas del dueño        | `GET /v1/delivery/stores`, con el token del dueño       | «Las tiendas de este token», con su nombre y su dirección (`location`), para proponer la del local. La guía del alta, más vieja, nombra `GET /v1/eats/stores`        |
| Activar Estook en una tienda | `POST /v1/eats/stores/{store_id}/pos_data`              | `is_order_manager: true`, `integrator_store_id` (el local), `require_manual_acceptance: false` y `webhooks_config.webhooks_version: "1.0.0"`, con el token del dueño |
| Desconectar                  | `DELETE /v1/eats/stores/{store_id}/pos_data`            |                                                                                                                                                                      |

**Los motivos de rechazo** (`deny_reason.type`), la lista cerrada de Uber: `ITEM_ISSUE`,
`KITCHEN_CLOSED`, `CUSTOMER_CALLED_TO_CANCEL`, `RESTAURANT_TOO_BUSY`, `ORDER_VALIDATION`, `STORE_CLOSED`,
`TECHNICAL_FAILURE`, `POS_NOT_READY`, `POS_OFFLINE`, `CAPACITY`, `ADDRESS`, `SPECIAL_INSTRUCTIONS`,
`PRICING`, `UNKNOWN` y `OTHER`. Los cuatro de la maqueta: «Falta algún plato» → `ITEM_ISSUE`, «Cocina
a tope» → `RESTAURANT_TOO_BUSY`, «Vamos a cerrar» → `KITCHEN_CLOSED` y «Otro motivo» → `OTHER`.

**El pedido, con sus nombres** (el ejemplo de la referencia): `id`, `display_id` (el código corto que se
canta), `state` (`OFFERED`, `ACCEPTED`, `HANDED_OFF`, `SUCCEEDED`, `FAILED`), `status` (`SCHEDULED`,
`ACTIVE`, `COMPLETED`), `preparation_status`, `fulfillment_type`, `scheduled_order_target_delivery_time_range`,
`customers[]` (`name.display_name`, `contact.phone.number` y `pin_code`, `is_primary_customer`),
`deliveries[]` (`delivery_partner.name.display_name`, `status`, `estimated_pick_up_time`, `instructions`),
`carts[].items[]` (`title`, `quantity.amount`, `customer_request.special_instructions`,
`customer_request.allergy`, `selected_modifier_groups[].selected_items[]`), `carts[].special_instructions`,
`store_instructions`, `preparation_time.ready_for_pickup_time`, `payment.payment_detail.order_total.gross`
(`amount_e5`: el importe por 100 000) y `failure_info.reason`. **Los platos llegan con su nombre, tal como
los manda Uber**, hasta M29 · 2.

**Los avisos** (versión «1.0.0»): `event_id`, `event_type`, `event_time`, `resource_href` y
`meta.resource_id` (el pedido). Los que se usan: `orders.notification` (uno nuevo),
`orders.scheduled.notification` (uno programado), `orders.failure` (cancelado o fallido) y
`store.provisioned` / `store.deprovisioned`. **Un programado se acepta dos veces**: al llegar su aviso
de programado y otra vez al llegar su `orders.notification`, cada vez en diez minutos.

**Pausar no es lo mismo que el retraso** (la guía de tiendas): pausar cierra la tienda hasta una hora;
el retraso la deja abierta y alarga los tiempos un rato. Para volver a lo normal, `ONLINE` y «quitar el
retraso con la misma ruta del tiempo». **[VERIFICAR con la tienda de prueba] el cuerpo exacto de quitar el
retraso**: la referencia no lo da. Hasta probarlo, «Quitar el retraso» no se programa; el retraso se
acaba solo a su hora.

**Las pruebas**: Uber pide `sandbox-login.uber.com` para el token y `test-api.uber.com` para la API, y
los dos tienen que ir a juego. **Las tiendas de prueba no se pueden crear desde el panel** («Test
Entities» contesta `PERMISSION_DENIED` a una app de Eats Marketplace): Richi las pidió a su soporte el
12-dic («Set up test stores»: un restaurante en España, con reparto de Uber, y una cuenta de cliente de
pruebas).

## 2 · Lo que se construye

Lo de la 0180 (4.1 a 4.7) que faltaba, sin cambiar la maqueta:

1. **Conectar** (Ajustes del TPV › Integraciones, y Estook › Ajustes › Conexiones): el aviso de que solo
   un programa acepta los pedidos de la tienda, entrar en Uber (código de autorización con
   `eats.pos_provisioning`), elegir la tienda —**ya marcada por la dirección del local**— y activarla.
   El token del dueño **se guarda como mucho 15 minutos** y se borra al conectar (apartado 3, punto 3).
   Desconectar quita la tienda.
2. **Recibir**: el aviso firmado (`X-Uber-Signature`, HMAC-SHA256 del cuerpo con el secreto del cliente)
   se apunta una vez por `event_id` y se contesta `200` vacío **al momento**; el pedido se trae
   justo después, sin esperar al reloj, y el reloj de cada minuto repasa lo que se quedó sin traer.
3. **El pedido es una cuenta de tipo `reparto`** (Anexo, 7.1), con su código, el nombre del cliente y
   sus platos con sus notas: en **Nuevos**, con el aviso que suena hasta decidir y la cuenta atrás de
   los 90 s; **Aceptar** la abre y la manda a cocina; **Rechazar** pide uno de los cuatro motivos.
   **Aceptar solos**, si el local lo enciende.
4. **Listo** (en el tablero o en la cocina) se le dice a Uber. Lo que cancela el cliente
   (`orders.failure`) suena una vez, se tacha y avisa a la cocina.
5. **La tienda**: pausar (15 min, 30, 1 hora o hasta mañana) y «vamos con retraso» (+10, +20 o +30
   min durante una hora); **el tiempo de preparación de Ajustes se le manda a Uber** al conectar y al
   cambiarlo. «Quitar el retraso» **no se programa**: su llamada está sin comprobar (apartado 3, punto 8).
6. **Las ventas**, con su canal y sin documento fiscal (apartado 1).

**Las claves**: `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET` en los secretos de Supabase (Richi, 12-dic), y
`UBER_ENTORNO` (`pruebas`, de fábrica, o `real`). Sin ellas, Integraciones dice que Uber Eats todavía no
está abierto, en vez de romperse.

## 3 · Lo que decidió la IA

Lo que no decía la 0180 ni la maqueta, decidido al construir. **Los puntos 6 y 8 cambian algo de la
maqueta**, porque Uber no da lo que hacía falta: se le cuentan a Richi al entregar.

1. **El pedido se trae nada más acusar recibo, no con el reloj**: el reloj pasa cada minuto y Uber
   llama al local a los 90 segundos. El reloj se queda para lo que falle.
2. **«Otro motivo» como cuarto motivo de rechazo**, con el `OTHER` de Uber.
3. **El token del dueño se guarda como mucho 15 minutos**, no «se usa y se tira»: entre volver de Uber y
   pulsar «Conectar esta tienda» pasa un rato, y activar la tienda lo necesita. Se borra al conectar, y el
   reloj borra lo que pase de 15 minutos (`docs/legal/conservacion-de-datos.md`).
4. **Los platos de Uber entran a 0 € y el total del pedido va en una línea aparte**
   («Pedido de Uber Eats · #4F2C1», sin ir a cocina): Uber no da el precio de cada plato de forma
   comprobada, y así las ventas cuadran con lo que pagó el cliente. El IVA de esa línea, el de la casa.
5. **«Aceptar solos» lo hace la caja encendida**, no el servidor: así nunca se acepta un pedido sin nadie
   con Estook TPV abierto que lo vea salir. Si Uber no contesta al aceptar, el pedido suena y se decide a
   mano. Los comanderos suenan mientras tanto, si el aviso es de todos los aparatos.
6. **En Acabados, «Espera al repartidor» y el botón «Ya lo recogió»**, en lugar de «El repartidor está
   llegando» sin botón: Uber no avisa de dónde está el repartidor (no hay un aviso así en su
   documentación), y sin el botón el pedido se quedaría ahí para siempre. «Ya lo recogió» cierra la
   cuenta sin cobro, que ya se cobró en Uber, y las ventas la cuentan en Reparto.
7. **Cómo se sabe de qué local es un pedido**: por `meta.user_id` del aviso, que según la referencia de
   Uber es la tienda; si no viene, por la tienda del propio pedido.
8. **«Quitar el retraso» no se programa**: la llamada que lo quitaría está marcada [VERIFICAR] (su cuerpo
   no está en la documentación). El retraso dura su hora; volver a abrir una tienda pausada lo deja.
9. **El reloj de Uber pasa cada minuto** (`/tareas/uber`, con `pg_cron`): trae lo que no se trajo y le
   dice a Uber lo que la cocina acabó (hasta un minuto después); «Listo» en el tablero se le dice al
   momento. Y cada hora borra lo que ya no se guarda.
10. **Tres fallos nuevos, con su frase**: `uber_sin_abrir` (sin las claves), `uber_no_contesta` y
    `uber_no_acepta`. Si Uber no contesta al aceptar, no queda nada a medias.
11. **Glovo y Just Eat siguen en «Próximamente»** junto a Uber, como en la 1 · 1.
12. **Sin conectar, la vista de «Los pedidos de Uber Eats, aquí» va dentro de Nuevos**, como la de la
    1 · 1, y no tapa el tablero: los pedidos del local siguen a la vista.
13. **El aviso suena en todo el aparato** (no solo en Para llevar), lee lo de llevar en todos los aparatos
    de la sala y repite la campanada cada 2,2 s, como en la maqueta. Leerlo en todos cuesta poco y es lo
    que hace que un pedido no se pierda.
14. **La cuenta atrás tiene su propio reloj de un segundo** (el del tablero va de diez en diez) y nunca
    pasa de 1:30, aunque la hora del aparato vaya algo por detrás.
15. **La vuelta de Uber trae `?uber=…` detrás del `#`**: Estook TPV lo ignora al elegir la pantalla y lo
    quita al llegar, para que «atrás» no vuelva a Uber.
16. **Un Uber de mentira en la API de pruebas**, como el Stripe y el Verifacti de mentira: «entrar en Uber»
    vuelve al momento y cada conexión tiene sus tiendas, para que la e2e haga el camino entero.
17. **`erasableSyntaxOnly` en el servidor**: la API de pruebas corre con Node quitando solo los tipos, y
    un `readonly` en un constructor la tiraba al arrancar. Ahora lo dice `pnpm tipos` (lección 316).

## 4 · Lo que vio Richi al probarla, el 12-dic

Con la PR #266 fusionada, migrada y desplegada (comprobado: la 0161 aplicada, la API con sus 160
consultas y 431 comandos, el reloj `estook-uber` cada minuto, y `/api/uber/aviso` que contesta «La
firma no es de Uber» a quien no lo es), Richi mandó sus capturas. Dos cosas, arregladas en su propia PR:

1. **En Integraciones, «Uber …» y «Sin co…» salían cortados**: el botón «Conectar» iba al lado. Ahora va
   **debajo y a todo lo ancho, como en la maqueta**, que ya lo dibujaba así. La e2e mira que nada se corte.
2. **En el móvil, la cabecera ponía «Para» en vez de «Para llevar»**: el título cambia con la pantalla y
   la barra no cambia de tamaño, así que nadie volvía a medirlo. **Ahora se mide también al cambiar lo que
   hay dentro**, y si en dos líneas una palabra sigue sin caber (con «Abrir caja» al lado queda muy poco
   sitio), **la letra baja un escalón más** (lo decidió la IA: es lo que ya hacía con los dos primeros).
   Y en un iPhone de 320 px, con «Abrir caja» al lado, no le queda ni un píxel: **el título no se pone**,
   como el título junto al símbolo en la tablet; dónde se está ya lo dice la barra de abajo. Lo vio la
   integración continua, en el motor de Safari. Lección 317.

**La clave de los avisos** (lo decidió la IA al ver el panel, 12-dic): el panel de Uber pide, para el
webhook principal, «Basic HMAC» con una **«Signing Key»** que pone el integrador. La guía de Uber Eats dice
que la firma va con el **Client Secret**; la de otros productos de Uber, que con la clave del webhook, y que
hay quien usa el secreto de la app. **Se pone el mismo Client Secret como «Signing Key»**: la firma cuadra
con cualquiera de las dos lecturas y Estook no cambia. Si un día se cambia el Client Secret, se cambia
también ahí. «oAuth», no: Estook no da claves para recibir avisos.

La hoja «Conectar Uber Eats» está bien: es la hoja en medio de todo el TPV, con su fondo oscurecido.

## 5 · Uber dio la tienda de prueba (13-dic)

Uber contestó a la petición de Richi por su soporte (el caso está en el correo de Richi). **Lo que dice**, en
corto:

- **Ha creado una tienda de prueba**, «Estook Test Restaurant», de tipo restaurante, con reparto de Uber
  («Delivery By Uber»), y **la ha unido al Client ID de Estook** (el que ya está en Supabase).
- **Para entrar en ella da una cuenta y una contraseña**. **No van en el repositorio, que es público, ni en el
  chat**: Richi las guarda en su gestor de contraseñas. Los números de la tienda (Store ID, la organización y
  su ubicación) también se quedan en su correo: Estook los lee solo al conectar (paso 7).
- **No hay cuenta de cliente de prueba**: el pedido de prueba se hace como dice su guía,
  [«Testing orders»](https://developer.uber.com/docs/eats/guides/order-integration#testing-orders). **Antes del
  paso 8 se lee esa página** y los pasos de Richi se ajustan a lo que diga (no se supone cómo se pide).

**Qué cambia**: nada del código. Los pasos 7 a 11 de [sus pasos](../pasos/pasos-de-uber-eats.md) ya se
pueden hacer, **cuando acaben las partes del IVA de cada plato que se están puliendo** (0185, 1 · 3 y 1 · 4):
así lo pidió Richi el 14-dic.

## 6 · Lo que vio Richi el 18-dic, con un pedido de la tienda de prueba

1. **El pedido nuevo no avisaba hasta recargar o entrar en Para llevar.** El aviso ya estaba en todo el
   aparato (apartado 3, punto 13), pero **la caja no se enteraba de que había llegado**: el servidor apuntaba el
   toque al segundo y no lo daba, porque el aviso de Uber no entra por un comando (lección 341). La caja lo veía
   en su repaso de cada minuto: ese pedido se aceptó a los 97 segundos. **Arreglado**: el aviso de Uber, el de
   Glovo, el reloj y los de Stripe, Verifacti y Tapaya dan sus toques al terminar. El cancelado también se ve al
   momento.
2. **«Sale de cocina» y Uber no se enteraba.** Desde el tablero, el «listo» se le decía a Uber al momento; desde
   la cocina se dejaba al reloj de cada minuto, para que la cocina no esperase a Uber (el de ese pedido llegó a
   Uber 48 segundos tarde). **Ahora se le dice nada más guardar, fuera de la transacción**, como el móvil y los
   correos: la cocina sigue sin esperar y, si Uber no contesta, el reloj lo reintenta. Igual con Glovo.
3. **«Pedido recogido» y en Uber el pedido no se acaba.** No es un fallo de Estook: **la guía de Uber no da
   ninguna llamada para que el restaurante diga «recogido» o «entregado»** cuando reparte Uber (lo dice el
   apartado 3, punto 6): eso lo cierra su repartidor. **La guía tampoco dice cómo termina un pedido de la tienda
   de prueba**, que no tiene repartidor de verdad (leída el 18-dic: `order-integration` y `sandbox`): se le
   pregunta a Uber en el caso abierto. «Pedido recogido» cierra el pedido en Estook, como hasta ahora.
