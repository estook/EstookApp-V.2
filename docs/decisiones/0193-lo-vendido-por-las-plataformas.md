# 0193 · Lo vendido por las plataformas: que cuente entero, que baje del almacén y el pedido cancelado

**Fecha:** 17 de diciembre de 2026
**Estado:** **en su rama** (`m29-2-3-lo-vendido-por-las-plataformas`, migración 0169): la base y la API,
hechas (4.5). La maqueta,
[`m29-2-3-lo-vendido-por-las-plataformas.html`](../maquetas/m29-2-3-lo-vendido-por-las-plataformas.html),
**aprobada el 18-dic** (versión 3, apartado 7): las pantallas, en marcha.
**Sale de:** la parte 3 de la [0192](0192-m29-2-uber-eats-en-carta-online.md) y lo que Richi llamó
«IMPORTANTÍSIMO» el 17-dic: lo vendido por Uber Eats y Glovo no se puede perder ni un dato.
**Cambia el orden** de la [0190](0190-la-carta-en-su-sitio-y-a-domicilio.md) (apartado 6): ver el 6.

## 1 · Lo que pasaba (mirado el 17-dic)

1. **El total del día no contaba las plataformas.** Al cerrar la caja, `cerrarElDia` suma lo de cada
   cajón (efectivo, tarjeta, Bizum y cheques). Un pedido de Uber o de Glovo se cierra sin cobro
   («Pedido recogido»), así que no entraba en `cierre_de_caja` ni en todo lo que sale de él: la
   Jornada, Negocio › Ventas, el Panel, el food cost, el coste de personal y lo que prevé Fogón.
   `las_lineas_vendidas` sí lo cuenta desde la 0161 (Servicio › Información).
2. **Lo que se lleva cada plataforma no se guardaba.** La comisión y el envase de Ajustes solo servían
   para «te quedan» en la carta.
3. **El almacén no bajaba.** Lo vendido baja al cobrar (0149), y un pedido de plataforma no se cobra.
   Además, sus platos entraban solo con el nombre, sin unirse al plato de la carta.
4. **Un pedido cancelado después de aceptarlo** desaparecía de la cocina a «Acabados», sin más.

## 2 · Lo que respondió Richi (17-dic)

1. **El almacén baja al aceptar el pedido** (la A). Si la plataforma lo cancela: la cocina **no deja de
   verlo**, sale **en rojo, «Pedido cancelado»**, con un botón de **OK**; al pulsarlo se va («si no se
   pueden volver locos pensando que había una comanda y de repente no está»). Y se elige **qué se llegó a
   hacer**: lo hecho, a merma; lo demás, vuelve. «El gris suele ser la solución»: ni todo vuelve ni todo
   se pierde.
2. **Todas las ventas cuentan los canales** (es una app para llevar el control), **separados siempre**. Y
   **las comisiones de Uber y Glovo, aparte, como gasto**, «para no confundir con ganancias: esto es muy
   importante».
3. **La comisión se cambia en Ajustes**, y cada pedido se queda con la de su día: «si te bajan la comisión
   un día, a partir de ese día es otra, pero los días de antes no cambian».
4. **El total del pedido**: como lo hacen los que lo hacen bien.

## 3 · Lo investigado en la documentación oficial de Uber (17-dic)

[Order Fulfillment API](https://developer.uber.com/docs/eats/references/api/order_suite), «GetOrder»
(`GET /v1/delivery/order/{order_id}`), leída entera en el navegador (la página se pinta con JavaScript):

- `payment.payment_detail` trae `order_total` («The total of all the items, fees, taxes, promotions on
  the order», con `net` sin impuestos, `tax` y `gross` con ellos), `item_charges`, `fees`
  («merchant_fee_summary», con `details[]`: por ejemplo `SMALL_ORDER_FEE`), `tips`, `promotions`,
  `adjustment` y `cash_amount_due`.
- **No trae ni la comisión ni lo que Uber le paga al local.** Eso solo sale en la
  [guía de informes](https://developer.uber.com/docs/eats/guides/reporting) («Merchant payout
  reconciliation», el «Payment Details Report», en CSV y no en directo); su referencia da 404.
  **[VERIFICAR]**: no se programa. **Se usa la comisión de Ajustes**, como pidió Richi.
- Cada plato del carrito trae su `id` («An external identifier, provided by the Partner») y su
  `external_data`: el id del plato de Estook, que es lo que sube la 0192. Las opciones elegidas, lo mismo.
- **El precio de cada plato no viene en el plato**: va en `item_charges.price_breakdown[]`, por
  `cart_item_id`, con un `price_type` cuyos valores no se documentan. **[VERIFICAR]**: no se usa.
- Glovo tampoco da la comisión (lo investigado, F5): su total, el de los productos con IVA.

## 4 · Cómo queda

### 4.1 · Cada pedido guarda su dinero

Al aceptarlo, el pedido de Uber o de Glovo guarda **su total** (el de siempre: `order_total.gross` en
Uber; los productos en Glovo), **su comisión** (el % y los euros) y **su envase**, con los de Ajustes de
ese momento. **Lo que le queda al local** es el total menos los dos. Uber da además el total **sin IVA**
(`order_total.net`), que se guarda; Glovo no, y se quita como en Negocio. Los pedidos aceptados antes de
la 0169 se rellenan con lo de Ajustes de hoy (antes no se guardaba nada).

### 4.2 · Lo vendido del día, por canal

Una función de la base, `estook.lo_de_las_plataformas`, da cada jornada y cada plataforma: pedidos,
vendido, sin IVA, comisión y envase. **Sale de los pedidos, no del cierre**: un pedido recogido después de
cerrar la caja también cuenta, y el cierre y el arqueo no cambian (el dinero lo cobran ellas). La lee
quien ve las ventas, como el cierre.

**«Vendido» = la caja + las plataformas** en todo lo que es ventas: la Jornada, Negocio › Ventas, el
Panel, los indicadores, el food cost, el coste de personal y Fogón. **El ticket medio sigue siendo de la
caja** (son los tickets de sala). **Las comisiones y los envases, aparte, como gasto.**

### 4.3 · El plato baja del almacén al aceptar

Cada plato del pedido de Uber se une a su plato de Estook por su `id` (y sus opciones, por el suyo), y al
aceptarlo **baja lo de su escandallo**, por la misma cola de la 0149, sin cobro: la cola y lo que bajó
cada plato (`linea_bajada`) llevan la cuenta. Lo que bajó cada plato lleva su parte del total del pedido,
repartido por el precio de cada plato en Uber: así «Por producto» suma lo mismo que el total.
**Glovo, cuando Glovo · 2 suba la carta** con los ids de Estook: hoy sus platos traen los de Glovo.

### 4.4 · El pedido cancelado

- **La cocina**: la comanda se queda en su sitio, tachada, con **«✕ Pedido cancelado · Uber Eats»** en
  rojo y un botón, **«OK, visto»**. Al pulsarlo pasa a «Acabados» como hoy. Lo que la cocina ya sacó sale
  en verde.
- **La caja**: un aviso en la campana, **«Pedido cancelado · Uber Eats #4F2C1 · ¿Se llegó a hacer
  algo?»**, abre una hoja con cada plato y dos botones: **Hecho** o **No se empezó**. Sale marcado como
  «Hecho» lo que la cocina ya sacó. **Guardar**: lo hecho, **a merma, «Pedido cancelado»** (lo de su
  escandallo, como «Cambio del cliente» de la 0132); lo demás **vuelve al almacén**.
- **Nada se para**: si nadie la guarda, se guarda sola tal como está marcada **al cerrar la caja** (si la
  caja se queda abierta varios días, al cerrarla, como todo lo de la 0170). Marcado como hecho, lo que la
  cocina ya sacó.
- **Las ventas**: un pedido cancelado no es venta (su cuenta está anulada) ni en el total ni en «Por
  producto».

### 4.5 · Lo que hace esta entrega y lo que espera a la maqueta

**Hecho, sin tocar ninguna pantalla** (la migración 0169 y la API):

- Cada pedido guarda su comisión y su envase al aceptarlo (Uber y Glovo); Uber, también su total sin IVA.
- El plato de Uber baja del almacén al aceptarlo, con su parte del total.
- El pedido cancelado se apunta (`cancelacion_de_reparto`): si no bajó nada, queda guardado solo; si
  bajó algo, espera a la hoja de la caja o al cierre, donde todo vuelve y lo hecho sale a merma.
- **Las cuentas ya llevan las plataformas**, cada una aparte y con lo que se lleva:
  - la Jornada (cada día, y el día con pedidos y sin caja también sale);
  - Negocio › Ventas (`mis_cierres` y `un_cierre`: lo de cada día, lo del periodo y **los gastos de las
    plataformas, aparte**);
  - los indicadores de ventas y de food cost (el ticket medio, no);
  - el historial del Panel (la semana y el objetivo);
  - la previsión del horario y los días fuertes de Fogón;
  - el food cost de la desviación.
- «Por producto» y la desviación no cuentan lo de un pedido cancelado.

**Espera a que Richi apruebe la maqueta** (`docs/maquetas/m29-2-3-lo-vendido-por-las-plataformas.html`):
lo que se ve en la Jornada y en Negocio › Ventas, la tarjeta roja de la cocina con su «OK, visto» y la
hoja de la caja con «Hecho / No se empezó». Hasta entonces, las pantallas siguen como hoy: los datos ya
están, y la 0191 los usará.

## 5 · Lo que decidió la IA, para que Richi lo mire

1. **El total sin IVA de Uber, el que da Uber** (`net`); el de Glovo, quitado con el IVA del día, como
   los cierres en Negocio.
2. **La comisión, la de Integraciones**; conectada sin ponerla, **la habitual (30 %)**, lo mismo que ya
   enseñaba Integraciones (0185, 5.5). Sin comisión puesta a propósito: se guarda sin comisión y lo dice.
3. **El envase, uno por pedido** (0086: «el coste del envase por pedido»).
4. **Un motivo de merma nuevo, «Pedido cancelado»**, en la partida de pérdida: suma aparte, y no se
   elige a mano (como «Cambio del cliente»).
5. **Lo vendido del día sale de los pedidos y no se congela en el cierre**: así no se pierde lo recogido
   después de cerrar.
6. **El plato del pedido va a la cocina como hoy** (todo a cocina): unirlo a su plato no cambia a qué
   pantalla va.
7. **Sin la migración 0169, nada se rompe** (lección 225): las ventas salen como hoy y el pedido se acepta
   como hoy.
8. **El plato del pedido cuenta el día que se aceptó** (en «Por producto» y en el almacén), aunque se
   recoja pasada la hora de corte: es cuando salió de la cámara.
9. **El food cost, sobre todo lo vendido**: lo que sale para Uber también baja del almacén, y contarlo
   solo contra la caja lo subiría sin motivo.
10. **Glovo dice si paga los platos al cancelar** (`payment_strategy`: `PAY_PRODUCTS`); se guardaba ya
    (migración 0162). Cuando Glovo · 2 haga bajar sus platos, la hoja lo enseñará («Glovo te paga lo hecho»).
11. **Un fallo que ya estaba, para la 0191**: «Lo que se vende» enseña «Pedido de Uber Eats · #X» como
    si fuera un plato, uno por pedido. Se arregla al rehacer Negocio, con «Por producto».

## 6 · El orden nuevo (cambia el de la 0190, apartado 6)

Richi (17-dic): rehacer **Servicio y Negocio** ([0191](0191-servicio-y-negocio-por-rehacer.md)) **va antes
de la auditoría de Estook TPV**. Queda así:

1. M29 · 2 · 3, esta (lo de las plataformas). La parte 4 de la 0192 (las ofertas), cuando Uber conteste.
2. La carta online (la entrega 3 de la 0185).
3. La 1 · 4 y Glovo · 2.
4. **Servicio y Negocio (0191)**: el análisis, las maquetas y su construcción, por fases.
5. La auditoría de Estook TPV; Pay · 2, T8 y la Auditoría 2.

## 7 · Lo que dijo Richi de la maqueta, y la versión 2 (17-dic)

Richi, al ver la primera versión: le gusta (la cocina y la caja del pedido cancelado, aprobadas tal
cual), pero **le falta detalle y profesionalidad**, y pidió:

1. **Textos claros.** «Es un gasto, no una venta. Cada pedido lleva la comisión de Ajustes del día en que
   llegó» no se entendía. Ahora: «Se calculan con la comisión y el envase de cada plataforma en
   **Ajustes**», con «Ajustes» subrayado y que lleva a Estook TPV › Ajustes › Integraciones.
2. **El cuadre de la caja, entero y en su sitio**: en Servicio › Jornada › Cierres de caja, que es la
   lista de hoy. **Sin pestañas ni sub-pestañas nuevas.**
3. **Cada cierre de Negocio lleva a su día**, con la hora de abrir y de cerrar, quién, y todo detallado.
4. **Sin franjas de color** encima de las tarjetas (parecen hechas por una IA); **barras con vida** (se
   llenan y una luz las recorre de vez en cuando); **el día a día con su detalle al pasar el ratón**, y
   al tocarlo, su cierre.
5. Sus seis reglas: claridad en los datos y los textos; que se entienda sin pensar; datos completos y
   vivos; profesionalidad; mucho cuidado con el dinero; y **adelantarse**, con lo que ya se sabe.

**La versión 2** (la misma maqueta): el día entero (cuándo abrió y cerró, lo vendido con la comparación
con el mismo día de la semana anterior, de dónde sale, el cuadre línea a línea, los gastos de las
plataformas y **cada pedido de las plataformas con lo que se lleva**, el cancelado tachado); la lista de
siempre con la hora de abrir y cerrar de cada día y **la previsión al cierre** de hoy (la del Panel); y
Negocio › Ventas con **la previsión del mes**, lo que se llevan de cada 100 €, el gráfico con su detalle y
«Cada cierre» que abre su día. Medida sin desbordes a 1.440, 1.024, 768 y 390 px; las filas de la lista,
alineadas. **Es solo lo de esta entrega**: el resto de Servicio y Negocio se rehace en la 0191, con estas
mismas piezas.

**Lo que pedirá a la API, con las pantallas** (los datos ya están en la base): los pedidos de las
plataformas de un día, uno a uno; la hora de abrir de cada día en la lista de cierres; la comparación con
el mismo día de la semana anterior; y la previsión del mes (lo que llevas entre los días que van, por los
del mes). **Un fallo de fechas corregido**: la primera versión ponía «miércoles, 17 de diciembre», y el
17-dic-2026 es jueves.

**La versión 3, aprobada por Richi el 18-dic** con dos cosas más:

1. **Las listas largas se cargan por partes.** Un local que hace 200 pedidos al día, con muchos locales
   en Estook, no puede bajarse la lista entera al abrir un día. Los pedidos de las plataformas de un día
   llegan **de 25 en 25** («Ver X pedidos más»), y la lista de cierres y «Cada cierre», **de 30 en 30
   días** («Ver más días», «Ver más cierres»). Las cifras de arriba y el total del día **siempre son del
   día o del periodo entero**: los cuenta la base, no la pantalla sumando lo que se ve. Así abre igual de
   rápido con 8 pedidos que con 200.
2. **Relieve y color con sentido**, como un diseñador: la cifra que manda (lo vendido en Servicio, lo
   facturado en Negocio), en el degradado del color de su app; cada canal, en el degradado del suyo
   (caja azul, Uber Eats verde, Glovo amarillo); el gasto, blanco con un fondo granate muy suave; y las
   tarjetas, con una luz arriba y su sombra, para que se despeguen del fondo. Nada más lleva color.
