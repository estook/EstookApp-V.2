# 0183 · M29 · 1 · 2 · Uber Eats, los pedidos

**Fecha:** 12 de diciembre de 2026
**Estado:** **en construcción** en la rama `m29-1-2-uber-eats`. Sale de la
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
   El token del dueño **se usa y se tira**: no se guarda. Desconectar quita la tienda.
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
   min durante una hora), con «Quitar el retraso»; **el tiempo de preparación de Ajustes se le manda a
   Uber** al conectar y al cambiarlo.
6. **Las ventas**, con su canal y sin documento fiscal (apartado 1).

**Las claves**: `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET` en los secretos de Supabase (Richi, 12-dic), y
`UBER_ENTORNO` (`pruebas`, de fábrica, o `real`). Sin ellas, Integraciones dice que Uber Eats todavía no
está abierto, en vez de romperse.

## 3 · Lo que decidió la IA

_Se completa al cerrar la entrega._

1. **El pedido se trae nada más acusar recibo, no con el reloj**: el reloj pasa cada minuto y Uber
   llama al local a los 90 segundos. El reloj se queda para lo que falle.
2. **«Otro motivo» como cuarto motivo de rechazo**, con el `OTHER` de Uber.
