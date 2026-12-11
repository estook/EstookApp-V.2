# 0180 · M29 · Uber Eats antes de la auditoría, y «Para llevar» para los pedidos de reparto

**Fecha:** 11 de diciembre de 2026
**Estado:** **aprobada** por Richi el 11-dic, con la maqueta rehecha tal cual y **sí a la 7.2**
(«1- visto me gusta 2- si me parece bien. listo. hazlo.»). M29 · 1 va en dos PR: **M29 · 1 · 1 ·
Para llevar del local**, hecha ([0181](0181-m29-1-1-para-llevar-del-local.md)), y **M29 · 1 · 2 · Uber Eats, los pedidos**, la siguiente.
**Sale de:** Richi, 11-dic, con capturas de su panel de Uber.
**Maqueta:** [`docs/maquetas/m29-para-llevar-y-uber-eats.html`](../maquetas/m29-para-llevar-y-uber-eats.html), publicada en
https://claude.ai/artifact/MTU9bfRDw72Ksr5tcWWQ7L.
**Lo de antes:** [Plan, M29](../maestros/Estook-Plan-de-Desarrollo.md) · [Arquitectura, «Los pedidos
de reparto»](../maestros/Estook-Arquitectura.md) · [Anexo, 10.8](../maestros/Estook-Anexo-TPV-y-Facturacion.md)
· [0054](0054-estook-tpv-y-uber-eats-comprobado.md) (lo comprobado el 27-sep) ·
[0121](0121-la-pausa-del-tpv.md) (lo de llevar, programado).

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

**Y al ver la primera maqueta** (11-dic, tarde): «mejorar no solo es agregar cosas, es hacerlo más
práctico, rápido y funcional». **Fuera los minutos al aceptar**: solo Aceptar y Rechazar, con el
tiempo medio de Ajustes. «Vamos con retraso», solo si sirve de verdad. Sus respuestas a las cuatro
preguntas, en el apartado 7.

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

Leído en developer.uber.com (guías de autenticación, avisos, alta de tiendas, tienda, carta,
pedidos, pruebas y salir a producción, y las referencias de las API de pedidos y de tienda). Lo que
**cambia o añade** a lo del 27-sep (Arquitectura, «Los pedidos de reparto»), que se actualiza con
esto:

- **El panel de Richi, el 11-dic**: la app de pruebas «Estook», con la suite **Eats Marketplace**,
  **creada, con la organización enlazada, los acuerdos firmados y el acceso a pruebas concedido**.
  **Ya rellenos** (su captura de la tarde): la dirección de vuelta, la de privacidad, el nombre, la
  descripción y el correo de soporte. Faltan la verificación de la integración («Verify
  Integration», al final) y la app de producción.
- **La API de pedidos que se usa es la nueva**, la _Order Fulfillment API_ (1.0.0), con los avisos en
  la versión «1.0». Sus rutas, leídas en la referencia: `GET /v1/delivery/order/{order_id}` · `GET
/v1/delivery/store/{store_id}/orders` · `POST …/order/{order_id}/accept` (con
  `ready_for_pickup_time`, `external_reference_id`, `accepted_by` y `order_pickup_instructions`) ·
  `POST …/deny` (con `deny_reason`: `info`, `type`, `client_error_code`) · `POST …/cancel` (con
  `cancellation_reason`) · **`POST …/ready`** (marcar listo, sin cuerpo) · **`POST
…/update-ready-time`** (solo con el pedido aceptado, **antes** de marcarlo listo y antes de que el
  repartidor vaya de camino) · `POST …/adjust-price` · resolver un plato que falta.
- **Aceptar sin tocar minutos.** En `accept`, la hora de listo (`ready_for_pickup_time`) **es
  opcional**: «si se pasa», dice cuánto tarda. Sin ella vale **el tiempo de preparación de la
  tienda**, que se pone con `POST /v1/delivery/store/{store_id}/update-store-prep-time` y
  `default_prep_time` (en segundos, hasta 3 horas). Así que **el tiempo de Ajustes se le manda a
  Uber** y aceptar es un toque.
- **«Vamos con retraso» existe y sirve**: el mismo `update-store-prep-time`, con `delay_config`
  (`delay_until` y `delay_duration`, **hasta 30 minutos**). **La tienda sigue abierta** y Uber
  **alarga los tiempos** mientras dura: el cliente que pide ve **una hora de entrega más tarde** (no
  un aviso de «retraso», por eso Richi no lo vio como cliente) y el repartidor se manda más tarde,
  así que ni la comida espera fría ni el repartidor espera en la puerta. «No sustituye a pausar la
  tienda», dice la referencia.
- **Pausar**: `POST /v1/delivery/store/{store_id}/update-store-status`, `ONLINE` u `OFFLINE`, y
  `OFFLINE` lleva siempre hasta cuándo (`is_offline_until`). **No depende de la carta**: pide el
  alcance `eats.store` y nada más (el Plan decía que sí; corregido).
- **La carta**: hoy **la hace cada restaurante en Uber Eats Manager** (su «Menu Maker»), como pensaba
  Richi. Por la API, un programa **puede subirla entera** (`PUT /eats/stores/{store_id}/menus`, que
  **sustituye** la que haya), y entonces **no se toca en Uber**: lo que se cambie allí se pisa en la
  siguiente subida. **Agotar un plato desde fuera** (`POST …/menus/items/{item_id}`) **solo funciona
  si la carta se subió por la API**. Uber copia a la tienda de pruebas la carta de una tienda real
  si se le pide.
- **Los estados del pedido**: `OFFERED`, `ACCEPTED`, `HANDED_OFF` (entregado al repartidor),
  `SUCCEEDED`, `FAILED`; la preparación (`PREPARING`, `READY_TO_HANDOFF`); y el tipo de entrega
  (`DELIVERY_BY_UBER`, que reparta el local o que recoja el cliente). El pedido trae **un código corto**
  (`display_id`), los clientes, las entregas, el carrito, el pago, las instrucciones para la tienda y
  los tiempos. **Los programados** llegan con su propio aviso (`orders.scheduled.notification`).
- **Los avisos**: una sola dirección en el panel; firma `X-Uber-Signature` (HMAC-SHA256 del cuerpo
  con el secreto del cliente, en hexadecimal y minúsculas); contestar `200` vacío; aceptar o rechazar
  **en 11 minutos y medio**, y **a los 90 segundos Uber llama por teléfono** al local si lo tiene
  encendido; reintentos a los 10 s y después a 30, 60, 120… hasta siete. **Con la versión nueva, la
  cancelación llega como `orders.failure`** (`orders.cancel` es de las tiendas en la versión vieja).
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
- **[VERIFICAR antes de las ventas de M29 · 1] Quién hace la factura de un pedido de Uber Eats**: el
  restaurante o Uber en su nombre. La documentación de Uber para desarrolladores no lo dice, y la
  búsqueda del 11-dic no dio una fuente oficial. Se busca en las páginas de Uber Eats para
  restaurantes en España y en la AEAT antes de construir esa parte; **hasta saberlo, un pedido de
  reparto no saca ticket de Estook** (Anexo, 10.8).

## 4 · Lo que se propone (la maqueta, rehecha)

**4.1 · Para llevar, el tablero.** Todo lo que sale del local en un sitio: **los pedidos de las
plataformas y los del local**. Tres columnas con su scroll:

| Columna      | Qué hay                                                                                                                                                                                                                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nuevos**   | En grande y con un aro que late: los platos con sus notas, **la cuenta atrás de los 90 s** («Acepta en 0:48 o Uber llama al local») y **dos botones: Rechazar** (cuatro motivos de un toque) y **Aceptar**, el grande, que ya dice a qué hora estará listo. Debajo, **Programados**: esperan su hora |
| **En curso** | Por la hora a la que tiene que salir, con lo que queda y **Listo**. **Ámbar** cuando quedan 5 min (ajustable) y **rojo** si se pasa                                                                                                                                                                  |
| **Acabados** | **«Esperan a que los recojan»** (el repartidor de Uber llegando; lo del local, con **Cobrar**) y **«Ya salieron»**, los últimos y «Ver los N de hoy»                                                                                                                                                 |

**El aviso suena fuerte y se repite** hasta aceptar o rechazar. **La hora sale sola**: la de
aceptar más el tiempo de preparación de Ajustes. Arriba, **la tienda de Uber con su estado**:
tocándola, **pausar** (15 min, 30, 1 hora o hasta mañana) o **«Vamos con retraso»: +10, +20 o +30
min durante una hora**, y «Quitar el retraso». Glovo y Just Eat, **«Sin conexión» en rojo**. Y el
botón **«Para llevar del local»**.

**Los dos números** en «Para llevar», arriba (y abajo en el móvil): **los nuevos en rojo, latiendo**,
y **los que se hacen, quietos**. **En el móvil**, las tres columnas son tres pestañas con su número.

**Cada plataforma, su color**: su logo y un tono suave arriba de la tarjeta (Uber verde, Glovo
amarillo, Just Eat naranja). **Lo del local, en el naranja de Estook, con la moto si se lleva a
domicilio y la bolsa si lo recogen.** En el código van **los logos oficiales** de cada marca, de su
kit para socios; la maqueta los imita.

**4.2 · Para llevar del local** (la idea de Richi, 7.1 · 2). El botón abre una hoja **encima de la
venta rápida**, con el cliente primero:

1. **¿Cómo se lo lleva?** «Lo recoge» o «A domicilio».
2. **Teléfono y nombre.** Si ese teléfono ya pidió, se propone **su nombre y su dirección de la
   última vez**, con «Usar» (pregunta 7.2).
3. **La dirección**, solo a domicilio: calle y número, piso y puerta, y una nota para el repartidor.
4. **¿Para cuándo?** «Lo antes posible» (con la hora: la de ahora más el tiempo de Ajustes) o
   «Programar» (los cuartos de las horas siguientes u «Otra hora», como ya hace la 0121).
5. **¿Cómo paga?** Efectivo o tarjeta (y Bizum, si el local lo usa); en efectivo, **«¿Con cuánto
   paga?»** (justo, 20, 50 o 100 €), para que el repartidor lleve el cambio.

«Seguir con el pedido» deja **la venta rápida a su nombre**: arriba, quién es, dónde y cuándo, con
«Cambiar»; se tica como siempre y abajo hay **un solo botón, «Mandar a cocina»**. Sale en **En
curso**, por su hora, o en **Programados** si es para luego, que **pasa solo a cocina** cuando le
toca. **Se cobra al final**: «Listo» lo pasa a Acabados con **«Cobrar»**, al recogerlo o cuando
vuelve el repartidor, con el cobro de siempre (0144).

**4.3 · La venta rápida, sin «Para llevar»** (Richi, 7.1 · 2). Lo de llevar ya tiene su sitio, así que
el botón se quita: quedan **«Nombre o número»** y **«Pasar a una mesa»**. **La venta mandada y sin
cobrar** (la que hoy se deja «en Para llevar», 0153) se queda **en la propia rápida**, arriba del
pedido, en **«2 sin cobrar»**, con su nombre o número, desde cuándo y lo que debe.

**4.4 · Sin conectar.** Tres pasos («Abre Ajustes › Integraciones», «Entra con tu cuenta de Uber
Eats», «Elige tu tienda») y un botón, **«Conectar Uber Eats»**. Debajo, cada plataforma con su estado.
«Para llevar del local» funciona igual, haya o no plataformas.

**4.5 · Ajustes del TPV › Integraciones**, en «El servicio». Las tres plataformas con su logo y su
estado (conectada, sin conectar o próximamente). **Uber Eats**: la tienda emparejada, **aceptar
solos** (apagado de fábrica) y **desconectar**. **Para todos los pedidos**: **el tiempo de
preparación** (15 min de fábrica; de él sale la hora de cada pedido, se le manda a Uber y con él
empieza la cocina lo programado), el aviso (con «Probar»), **dónde suena** (todos los aparatos o solo
la caja), **imprimir al aceptar** y **los minutos del ámbar**. La misma pantalla, en Estook › Ajustes ›
Conexiones, para conectarlo desde casa.

**4.6 · Conectar Uber Eats, en tres pasos.** (1) Antes de nada: lo hace quien lleva la cuenta de Uber
Eats Manager, y **solo un programa acepta los pedidos de la tienda**: si hoy lo hace otro, deja de
hacerlo. (2) Entrar en Uber y aceptar. (3) Elegir la tienda, **ya marcada por la dirección del
local**. Hecho: «Los pedidos de IKATZ sonarán en Para llevar».

**4.7 · La cocina**, como ya dice el Anexo (10.8): el pedido aceptado entra como una comanda más, con
la etiqueta de su plataforma y el nombre; **marcarlo listo en la cocina lo marca listo aquí y en
Uber**. **Lo programado empieza el tiempo de Ajustes antes de su hora**, y no veinte minutos fijos
como decía la 0121 (punto 3.2), que ya dejaba la puerta abierta a hacerlo ajustable.

## 5 · Lo que mejora la idea de Richi, y por qué

1. **Un solo tiempo, en Ajustes**, que usan la hora de cada pedido, la cocina con lo programado y
   Uber para mandar al repartidor. Aceptar es un toque, sin calcular nada (Richi).
2. **«Vamos con retraso» de verdad**, con lo que Uber permite (+10, +20 o +30 min, una hora): la tienda
   sigue abierta y nadie espera de más. Pausar, para cuando no se puede más.
3. **Lo del local, en el mismo tablero**, como Toast o Square, con su moto o su bolsa: una pantalla
   para todo lo que sale por la puerta.
4. **El teléfono recuerda al cliente** (si Richi dice que sí, 7.2): quien llama cada viernes no dicta
   su dirección cada viernes.
5. **El cambio, apuntado al pedir**: el repartidor sale con él, y nadie vuelve a por monedas.
6. **«Acabados» en dos partes**: cuando llega la moto importa qué está esperando, no lo que ya se fue.
7. **La cuenta atrás de los 90 segundos**: casi nadie sabe que Uber llama al local, y es lo que más
   molesta en pleno servicio.
8. **Aceptar solos**, apagado de fábrica, y **dónde suena**, para que no pite el comandero en la
   terraza.

**Lo que se quitó de la primera maqueta** (Richi: «mejorar no solo es agregar»): los minutos con − y
\+ al aceptar y el «+5 min» de En curso. Si un pedido se retrasa, lo dice el color.

## 6 · Lo que cambia de lo que ya hay

- **La barra se queda en la Sala, como Richi ya la dibuja**: la barra pintada y **sus taburetes como
  mesas** (la forma «taburete» del plano). Cada taburete abre su cuenta como una mesa, y no hace
  falta nada nuevo.
- **«+ En barra o para llevar» desaparece de Para llevar.** «En barra» sin taburete se hace en la
  rápida con «Nombre o número»; lo de llevar, con «Para llevar del local».
- **La venta rápida pierde el botón «Para llevar»**, y lo mandado y sin cobrar se queda en ella, en
  «Sin cobrar» (4.3), en lugar de irse a Para llevar.
- **Lo programado empieza con el tiempo de Ajustes**, no con veinte minutos fijos (4.7).
- Las cuentas sin mesa que estén abiertas el día del cambio salen en «Sin cobrar» (las de barra) o en
  el tablero (las de llevar): nada se pierde.

## 7 · Lo que respondió Richi y lo que falta

**7.1 · Sus respuestas (11-dic, tarde).**

1. **La barra**: «ya se puede hacer y pintar en la sala», con taburetes. → Se queda así (apartado 6).
2. **Lo del local para llevar**: sí, con el botón «Para llevar del local», la hoja del cliente
   (nombre, teléfono, calle, programar, efectivo o tarjeta y el cambio), la rápida de fondo a su
   nombre, a cocina como los demás y en En curso con su moto, o en Nuevos si es programado. Y
   **quitar «Para llevar» de la rápida**. → Así queda (4.2 y 4.3), con «Lo recoge» además de «A
   domicilio», porque no todo lo que se lleva se reparte.
3. **Los colores**: con el tiempo medio de Ajustes. → Así (4.5).
4. **M29 en dos entregas**: sí, «y si falta algo más, dilo». → Ver 7.3.

**7.2 · Una pregunta: ¿se recuerda a los clientes por su teléfono?** **Richi, 11-dic: sí** (hecho en la
[0181](0181-m29-1-1-para-llevar-del-local.md)). Para proponer su nombre y su
dirección la próxima vez, Estook guarda **el teléfono, el nombre y la dirección** de quien pide para
llevar, **solo en su local** (nunca se ve desde otro). Son datos personales: se guardan para servir
sus pedidos y se pueden borrar. Recomendado: **sí**, como hacen los TPV de reparto. Si no, la hoja
se rellena entera cada vez.

**7.3 · Lo que va en cada entrega, y lo que faltaba.**

- **M29 · 1 · Los pedidos**, **en dos PR** ([0181](0181-m29-1-1-para-llevar-del-local.md)): **1 · 1 · Para llevar del local**, con la rápida sin
  «Para llevar» y el tiempo de preparación de Ajustes, y **1 · 2 · Uber Eats**, con todo lo demás. Conectar y desconectar, recibir, aceptar y rechazar, la cocina, listo,
  pausar y «vamos con retraso», el tiempo de preparación que se manda a Uber, **«Para llevar del
  local»** y la rápida sin «Para llevar». Las ventas, con su canal. Los platos de Uber entran **con
  su nombre**, tal como los manda Uber.
- **M29 · 2 · La carta y lo agotado en Uber**: **la carta se sube desde Estook** (la del canal, M10),
  y desde ese día **no se toca en Uber**; con ella, cada plato de Uber queda enlazado al suyo, así que
  **lo agotado en Estook se agota en Uber** y **lo vendido en Uber baja del almacén**. Hasta entonces
  la carta se sigue llevando en Uber Eats Manager, como ahora.
- **Lo que faltaba**: **quién factura un pedido de Uber** (apartado 3, último punto), que se resuelve
  antes de construir las ventas de M29 · 1; y **los pedidos que cancela el cliente** (`orders.failure`),
  que suenan una vez, se tachan en la tarjeta y avisan a la cocina.

## 8 · Lo que Richi hace en el panel de Uber, y lo que no

**Hecho el 11-dic** (su captura): Redirect URIs →
`https://efgtzujwjztihyiwgpwg.supabase.co/functions/v1/api/uber/vuelta` · Privacy Policy URL →
`https://estook.com/privacidad/` · Public Display Name → `Estook` · Public Description · Tech Support
Email → `info@estook.com`. Con **Save** pulsado, no queda nada más por ahora. La autenticación, **con
«Client Secret»**, como está. **Todavía no**: «Verify Integration» (es el final), los Webhooks
(cuando la API de M29 esté desplegada) y pedir las tiendas de prueba (al empezar a construir). **El
secreto nunca por el chat**: va a los secretos de Supabase cuando toque, y aquí solo su nombre
([`config/claves.md`](../../config/claves.md)).
