# 0180 · M29 · Uber Eats antes de la auditoría, y «Para llevar» para los pedidos de reparto

**Fecha:** 11 de diciembre de 2026
**Estado:** propuesta, con su maqueta, **a falta del visto bueno de Richi** y de sus cuatro
respuestas (apartado 7). No se construye nada hasta entonces (Plan, A1: la maqueta aprobada va
antes del código).
**Sale de:** Richi, 11-dic, con dos capturas de su panel de Uber.
**Maqueta:** [`docs/maquetas/m29-para-llevar-y-uber-eats.html`](../maquetas/m29-para-llevar-y-uber-eats.html), publicada en
https://claude.ai/artifact/MTU9bfRDw72Ksr5tcWWQ7L.
**Lo de antes:** [Plan, M29](../maestros/Estook-Plan-de-Desarrollo.md) · [Arquitectura, «Los pedidos
de reparto»](../maestros/Estook-Arquitectura.md) · [Anexo, 10.8](../maestros/Estook-Anexo-TPV-y-Facturacion.md)
· [0054](0054-estook-tpv-y-uber-eats-comprobado.md) (lo comprobado el 27-sep).

## 1 · Lo que pidió Richi (11-dic)

- **Adelantar Uber Eats a la auditoría**: «mejor quitarnos esto antes», con el orden cambiado en los
  documentos y todo documentado.
- **«Para llevar» tiene que servir para algo**: hoy copia la venta rápida. Lo quiere para los
  pedidos de Uber Eats y otras plataformas (Glovo y Just Eat, más adelante), **separados por
  colores**, con los nuevos para **aceptar o rechazar con un sonido fuerte que se repite hasta
  decidir**, y **tres columnas: Nuevos, En curso y Acabados**, cada una con su scroll, para que el
  personal vea el camino de izquierda a derecha.
- **En Ajustes, «Integraciones»**: vincular y desvincular cada cuenta, con **los logos de verdad**.
  Si no hay ninguna, Para llevar explica **por pasos** cómo se conecta y lleva a Ajustes con un botón.
  Lo conectado sale **disponible**; lo que no, **sin conexión, en rojo**.
- **En Para llevar, dos números**: los que se están haciendo y los que entran, **que late hasta
  aceptar o rechazar**. Y los tickets **en naranja o rojo según lo que se tarde**, con los colores
  configurables en Integraciones.
- «La forma más óptima posible, basándome en cómo lo hacen los mejores, mejorándolo si hay margen».

## 2 · El orden: M29 va antes de la auditoría de Estook TPV

**Antes** (0172): la caja 1.10.0 → la auditoría de Estook TPV → Estook Pay · 2 → T8 · Android →
Auditoría 2 → M29.

**Ahora**: la caja 1.10.0 (hecha, #263) → **M29 · 1 · Los pedidos** → **la auditoría de Estook TPV,
que mira también M29 · 1** → M29 · 2 · La carta y lo agotado en Uber → Estook Pay · 2 → T8 →
Auditoría 2.

**Por qué tiene sentido.** El Plan (E3, regla 7) dejaba M29 para el final porque «una integración
sobre un dominio a medio cerrar se rehace entera». Lo que M29 toca —la cuenta de tipo `reparto`, la
cocina, las ventas con su canal, el almacén y la carta con sus canales— **ya está cerrado** (T2 a T7,
M10, M20). Lo que queda de Estook TPV no lo toca: **Pay · 2** es cobrar con tarjeta y un pedido de
reparto no pasa por el cobro; **T8** es la app de Android, que monta encima lo mismo. Además **Uber
tarda**: la verificación de punta a punta y el piloto de tres días al 98 % van por su calendario, y
empezar antes adelanta todo. Y la auditoría, hecha después, mira M29 en la misma pasada.

**Lo que cuesta, dicho claro.** El Plan (E5) pide **no pasar de cuatro entregas de código sin una
auditoría**. Desde la Auditoría 3 (27-nov) ya van más (Estook Pay · 1 y 2 · 1, el rediseño del TPV,
los descuentos, la web y la caja 1.10.0): la auditoría ya iba tarde, y M29 · 1 la retrasa una entrega
más. Por eso **M29 se parte en dos** y **la auditoría va justo después de la primera, sin nada en
medio**.

## 3 · Lo comprobado de Uber el 11-dic, en su documentación oficial

Leído en developer.uber.com (guías de autenticación, avisos, alta de tiendas, pedidos, tienda,
pruebas y salir a producción, y la referencia de la API de pedidos). Lo que **cambia o añade** a lo
del 27-sep (Arquitectura, «Los pedidos de reparto»), que se actualiza con esto:

- **El panel de Richi, el 11-dic**: la app de pruebas «Estook», con la suite **Eats Marketplace**,
  **creada, con la organización enlazada, los acuerdos firmados y el acceso a pruebas concedido**.
  Faltan la verificación de la integración («Verify Integration», al final) y la app de producción.
- **La API de pedidos que se usa es la nueva**, la _Order Fulfillment API_ (1.0.0), con los avisos en
  la versión «1.0». Sus rutas, leídas en la referencia: `GET /v1/delivery/order/{order_id}` · `GET
/v1/delivery/store/{store_id}/orders` · `POST …/order/{order_id}/accept` (con
  `ready_for_pickup_time`, `external_reference_id`, `accepted_by` y `order_pickup_instructions`) ·
  `POST …/deny` (con `deny_reason`: `info`, `type`, `client_error_code`) · `POST …/cancel` (con
  `cancellation_reason`) · **`POST …/ready`** (marcar listo, sin cuerpo) · **`POST
…/update-ready-time`** (solo con el pedido aceptado, **antes** de marcarlo listo y antes de que el
  repartidor vaya de camino) · `POST …/adjust-price` · resolver un plato que falta.
- **Los estados del pedido**: `OFFERED`, `ACCEPTED`, `HANDED_OFF` (entregado al repartidor),
  `SUCCEEDED`, `FAILED`; la preparación (`PREPARING`, `READY_TO_HANDOFF`); y el tipo de entrega
  (`DELIVERY_BY_UBER`, que reparta el local o que recoja el cliente). El pedido trae **un código corto**
  (`display_id`), los clientes, las entregas, el carrito, el pago, las instrucciones para la tienda y
  los tiempos.
- **Los avisos**: una sola dirección en el panel; firma `X-Uber-Signature` (HMAC-SHA256 del cuerpo
  con el secreto del cliente, en hexadecimal y minúsculas); contestar `200` vacío; aceptar o rechazar
  **en 11 minutos y medio**, y **a los 90 segundos Uber llama por teléfono** al local si lo tiene
  encendido; reintentos a los 10 s y después a 30, 60, 120… hasta siete. **Con la versión nueva, la
  cancelación llega como `orders.failure`** (`orders.cancel` es de las tiendas en la versión vieja).
- **La tienda**: abrir y pausar con `POST /v1/delivery/store/{store_id}/update-store-status`
  (`OFFLINE` lleva siempre hasta cuándo, `is_offline_until`); **«vamos con retraso»** con
  `update-store-prep-time` (`BUSY` o `VERY_BUSY`), que alarga los tiempos sin cerrar la tienda.
- **Activar una tienda**: `POST /v1/eats/stores/{store_id}/pos_data`, con `integration_enabled`;
  **el último que se activa como _order manager_ se queda con la tienda** (`is_order_manager`).
  Emparejar por la ubicación, nunca solo por el identificador externo.
- **Entrar**: credenciales de cliente para todo (el token dura 30 días; no más de 100 peticiones de
  token por hora) y código de autorización solo para dar de alta la tienda (`eats.pos_provisioning`).
  En pruebas, otros dominios (`test-api.uber.com`). El panel ofrece también **«Asymmetric Key»**,
  que la documentación leída no explica: **se empieza con el secreto**, que sí está documentado, y la
  clave asimétrica se mira antes de producción.
- **Pruebas**: las tiendas de prueba se piden a su soporte de integraciones; un pedido de prueba se
  hace en la app de Uber Eats con la cuenta de pruebas y la dirección de la tienda.
- **Producción**: una petición de soporte para la verificación de punta a punta, la app de producción
  con una cuenta de producción, y el piloto de tres días con un 98 % o más de pedidos entrados bien.
- **[VERIFICAR al construir]**, porque la documentación leída no lo dice entero: la lista de tipos de
  `deny_reason.type`, el nombre exacto de cada campo del cliente y de la entrega, qué crea «Test
  Entities» del panel, y el dominio de entrada en pruebas (dos guías dan dos distintos).

## 4 · Lo que se propone (la maqueta)

**4.1 · Para llevar, el tablero.** Todo lo que sale del local en un sitio: **los pedidos de las
plataformas y los del local para llevar**. Tres columnas con su scroll:

| Columna      | Qué hay                                                                                                                                                                                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nuevos**   | En grande y con un aro que late: los platos con sus notas, **la cuenta atrás de los 90 s** («Acepta en 0:48 o Uber llama al local»), los minutos con − y + (los de Ajustes, 15 de fábrica), **Rechazar** (cuatro motivos de un toque) y **Aceptar**, el botón grande |
| **En curso** | Por la hora a la que tiene que salir, con lo que queda; **+5 min** (sin salir de ahí) y **Listo**. **Ámbar** cuando quedan 5 min (ajustable) y **rojo** si se pasa                                                                                                   |
| **Acabados** | **«Esperan a que los recojan»** (el repartidor llegando, si Uber lo dice) y **«Recogidos»**, los últimos y «Ver los N de hoy»                                                                                                                                        |

**El aviso suena fuerte y se repite** hasta aceptar o rechazar. Arriba, **la tienda de Uber con su
estado**: tocándola, **pausar** (15 min, 30, 1 hora o hasta mañana) o **«Vamos con retraso»** (+10 min
a lo que entre, una hora). Glovo y Just Eat, **«Sin conexión» en rojo**. Y **«Para llevar del
local»**, que abre la venta rápida con «Para llevar» encendido.

**Los dos números** en «Para llevar», arriba (y abajo en el móvil): **los nuevos en rojo, latiendo**,
y **los que se hacen, quietos**. **En el móvil**, las tres columnas son tres pestañas con su número.

**Cada plataforma, su color**: su logo y un tono suave arriba de la tarjeta (Uber verde, Glovo
amarillo, Just Eat naranja, lo del local con el naranja de Estook). **En el código van los logos
oficiales** de cada marca, de su kit para socios; la maqueta los imita.

**4.2 · Sin conectar.** Tres pasos («Abre Ajustes › Integraciones», «Entra con tu cuenta de Uber
Eats», «Elige tu tienda») y un botón, **«Conectar Uber Eats»**. Debajo, cada plataforma con su estado.

**4.3 · Ajustes del TPV › Integraciones**, en «El servicio». Las tres plataformas con su logo y su
estado (conectada, sin conectar o próximamente). **Uber Eats**: la tienda emparejada, **aceptar
solos** (apagado de fábrica), el tiempo de preparación y **desconectar**. **Para todos los pedidos**:
el aviso (con «Probar»), **dónde suena** (todos los aparatos o solo la caja), **imprimir al aceptar** y
**los minutos del color**. La misma pantalla, en Estook › Ajustes › Conexiones, para conectarlo desde
casa.

**4.4 · Conectar Uber Eats, en tres pasos.** (1) Antes de nada: lo hace quien lleva la cuenta de Uber
Eats Manager, y **solo un programa acepta los pedidos de la tienda**: si hoy lo hace otro, deja de
hacerlo. (2) Entrar en Uber y aceptar. (3) Elegir la tienda, **ya marcada por la dirección del
local**. Hecho: «Los pedidos de IKATZ sonarán en Para llevar».

**4.5 · La cocina**, como ya dice el Anexo (10.8): el pedido aceptado entra como una comanda más, con
la etiqueta de su plataforma y el nombre; **marcarlo listo en la cocina lo marca listo aquí y en Uber**.

## 5 · Lo que mejora la idea de Richi, y por qué

1. **Lo del local para llevar, también aquí** (pregunta 2): una sola pantalla para todo lo que sale,
   como Toast o Square; y Para llevar no se queda vacía para quien no usa plataformas.
2. **«Acabados» en dos partes**: lo que importa cuando llega la moto es qué está esperando, no lo que
   ya se fue.
3. **El color por la hora prometida**, no por minutos fijos (pregunta 3): un pedido de 25 minutos no
   puede estar en rojo a los 15.
4. **La cuenta atrás de los 90 segundos**: casi nadie sabe que Uber llama al local, y es lo que más
   molesta en pleno servicio.
5. **Pausar y «Vamos con retraso» desde el tablero**, sin entrar en Ajustes ni en la tablet de Uber.
6. **+5 min sin salir** de la tarjeta, que Uber le dice al cliente y al repartidor.
7. **Aceptar solos**, apagado de fábrica, para quien lo quiera.
8. **Suena en todos los aparatos o solo en la caja**, para que no pite el comandero en la terraza.

## 6 · Lo que cambia de lo que ya hay

Hoy «Para llevar» enseña **las cuentas sin mesa**: las de llevar y **las de barra** (quien toma algo
de pie con la cuenta abierta), con «+ En barra o para llevar». Con lo de aquí, **las de llevar se
quedan en Para llevar** (en «En curso», con «Por cobrar» si no se ha cobrado) y **las de barra
necesitan otro sitio**: la propuesta es **la Sala, como una zona más, «Barra»** (pregunta 1). Nada se
quita: se cambia de sitio.

## 7 · Lo que se le pregunta a Richi

1. **Las cuentas de barra** (las de quien toma algo de pie, con la cuenta abierta): ¿pasan a la Sala
   como una zona «Barra»? Recomendado: sí.
2. **Lo del local para llevar** (lo que se pide en la venta rápida con «Para llevar»): ¿sale también en
   el tablero, con su color? Recomendado: sí.
3. **Los colores**: ¿por lo que falta para la hora prometida (ámbar a 5 min, rojo si se pasa) o por
   minutos fijos desde que se acepta? Recomendado: por la hora prometida.
4. **M29 en dos entregas**: la 1, los pedidos (conectar, recibir, aceptar, cocina, listo, pausar,
   ventas y almacén); la 2, la carta del canal subida a Uber y lo agotado en Estook que se agota en
   Uber, después de la auditoría. Recomendado: sí.

## 8 · Lo que Richi hace en el panel de Uber, y lo que no

Ahora, en la app de pruebas «Estook» (Setup): **Redirect URIs** → `https://efgtzujwjztihyiwgpwg.supabase.co/functions/v1/api/uber/vuelta`
· **Privacy Policy URL** → `https://estook.com/privacidad/` · **Public Display Name** → `Estook` ·
**Public Description** (menos de 200 letras) · **Tech Support Email** → `info@estook.com` · **Save**.
La autenticación, **con «Client Secret»**, como está. **Todavía no**: «Verify Integration» (es el
final), los Webhooks (cuando la API de M29 esté desplegada) y pedir las tiendas de prueba (al empezar
a construir). **El secreto nunca por el chat**: va a los secretos de Supabase cuando toque, y aquí
solo su nombre ([`config/claves.md`](../../config/claves.md)).
