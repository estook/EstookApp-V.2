# 0187 · Cobrar primero, entregar sin marcar y la auditoría

**Fecha:** 14 de diciembre de 2026
**Estado:** hecha, en `main` (#276). **Sin migración**: la API, Estook
TPV y la web de Estook.
**Sale de:** Richi, 14-dic, con siete capturas y una petición: «haz una auditoría de todo esto», «no dejes ni
un cabo suelto», «como lo hacen los tops», y que se reste todo del almacén, que no se dupliquen los tickets y
que funcione con varios restaurantes.
**Cambia:** la [0186](0186-tres-fallos-ocultos-y-el-efecto-rebote.md) (la venta rápida se mandaba al pedir;
ahora va a la cocina al quedar pagada, y «Entregado» no pregunta por las bebidas), la
[0181](0181-m29-1-1-para-llevar-del-local.md) (tocar un pedido del tablero abría su cuenta; ahora enseña su
comanda), la [0183](0183-m29-1-2-uber-eats-los-pedidos.md) (de dónde salen las tiendas del dueño) y la
[0185](0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md) (el alta por pasos, «Por unidades»).

## 1 · Lo que vio Richi

1. **La venta rápida iba a la cocina antes de pagarla**, en el local y para llevar: si el cobro se cancelaba,
   la cocina ya lo tenía. «Imagina que se ponen a cocinarlo y el cliente no tiene dinero».
2. **Para llevar**: cobrado, a la cocina, en «En curso»; listo, a «Acabados»; y de ahí, «Entregado».
3. **La rápida del local, cobrada**, salía en «Ahora» con «0,00 €» y, al abrirla, con «Liberar», como una
   mesa. Tiene que ser «Entregado»: el cliente se lo lleva.
4. **«Pedido entregado» no dejaba entregar**: «Para llevar tiene cosas por servir: 2 bebidas sin servir.
   ¿Seguro que quieres liberarla?», y no había dónde marcarlas. «Un camarero no tiene que marcar las cosas»:
   toca la tarjeta, ve la comanda, lo mete en la bolsa y ya está. Si la cocina no lo ha tachado, que pregunte
   para no equivocarse de un toque. Y una captura de «Cobrar» en un pedido de «Acabados».
5. **El almacén**: en el alta, «Por unidades» y «Suelta» pedía gramos, kilos, mililitros o litros.
6. **Uber Eats**: «Tu cuenta de Uber Eats no tiene ninguna tienda», sin poder cerrar la ventana ni pulsar
   «Conectar esta tienda».
7. **Auditarlo todo**: unidades, pesos, precios, la venta rápida, Uber, que se reste todo del almacén (las
   bebidas también), que no se dupliquen los tickets y que funcione con varios restaurantes.

## 2 · Por qué pasaba

1. **«Cobrar» abría la cuenta, la pedía y la mandaba** (`mandar_a_cocina`), y después abría el cobro: la
   cocina la tenía aunque no se cobrara.
2. **«Pedido entregado» y «Entregado» usaban `liberar_mesa`**, que es de la sala: pregunta por lo que queda
   por servir, bebidas incluidas, y en una bolsa nadie las marca como servidas.
3. **La ventana de la venta pagada era la de una mesa** («Liberar»), y en «Ahora» la cifra era lo que
   quedaba por cobrar: «0,00 €».
4. **El tablero, al tocar un pedido, abría su cuenta**: para ver qué llevaba había que entrar en ella.
5. **En el alta del almacén, «Por unidades» ponía siempre la cifra y la medida** al lado de cómo viene cada
   una, también con «Suelta».
6. **Uber: las tiendas se pedían solo a `GET /v1/delivery/stores`**, que con la tienda de prueba volvió
   vacía. Y **la ventana se abría otra vez cada vez que se releían los ajustes** (cada segundo): la «X» no la
   cerraba, y «Conectar esta tienda» se quedaba sin tienda que conectar.

## 3 · Lo que se hace

1. **Primero se cobra, después la cocina** (en el local y para llevar):
   - **«Cobrar» abre la cuenta y la pide, sin mandarla.** El cobro, al quedar pagada entera, la manda en la
     misma orden (`cobrar` y `dejar_el_cobro_en_la_caja`). Si se paga por partes, va con lo último.
   - **Volver del cobro sin cobrar la deshace** (`volver_sin_cobrar`): sus líneas fuera, la cuenta anulada
     con su motivo (Ventas no la cuenta como anulada) y lo pedido, otra vez en el ticket. «Sin cobrar: vuelve
     al ticket. La cocina no lo ha visto.» Con algo ya cobrado o en la cocina, no se deshace.
   - **Sin internet**: el cobro se guarda como siempre y, detrás, la orden de mandarla; la comanda sale por la
     caja de centro. Al volver internet, la cuenta se cierra o sigue en «En curso» según lo que tenga la
     cocina.
   - **Dentro de la cuenta** (barra o para llevar), «Cobrar» pide lo nuevo sin mandarlo.
   - **«Dejarla sin cobrar»** la aparca sin mandar: en «Sin cobrar» dice «Va a cocina al cobrarla.».
2. **«Entregado», sin marcar nada** (`entregar_el_pedido`, nuevo): en el tablero, en «Ahora», en la ventana
   de la venta y dentro de la cuenta. Solo la venta rápida (barra y para llevar), **pagada entera**, sin
   efectivo esperando en la caja y con todo mandado. Las bebidas van en la bolsa: no se preguntan. **Si la
   cocina tiene algo sin tachar**, pregunta «La cocina no lo ha marcado como listo», con la lista y «¿Seguro?
   Se quitará de la pantalla de cocina.»; confirmado, lo da por salido.
3. **«Pedido listo» hace la misma pregunta** si la cocina no lo ha tachado (también lo de Uber y Glovo).
4. **Tocar un pedido del tablero enseña su comanda ahí mismo**, bebidas incluidas, y debajo «Abrir la
   cuenta».
5. **En «Ahora», la rápida pagada dice «Pagado»**, no «0,00 €»; y su ventana, **«Entregado»** en vez de
   «Liberar».
6. **El alta del almacén, «Por unidades» como las de peso y litros**: «Sueltas | En caja»; en caja, cuántas
   trae cada una; «Cómo viene cada una» (Unidad suelta, Lata, Tarro…); y lo que trae cada una (250 g, 33 cl)
   **solo se pregunta de entrada si es un envase**. Con «Unidad suelta» o «Pieza» va plegado: «+ Peso de cada
   una · opcional». Se guarda lo mismo que antes.
7. **Uber, las tiendas del dueño**: primero `GET /v1/eats/stores`, la de la guía del alta (por páginas), que
   son las que se activan con `POST /v1/eats/stores/{id}/pos_data`; si no trae ninguna,
   `GET /v1/delivery/stores`. **Sin tiendas, dice qué hacer** («Entra con la cuenta que lleva la tienda en Uber
   Eats Manager: la del dueño o la de un administrador») **y el botón es «Entrar con otra cuenta»**, nunca uno
   muerto. Si Uber lo rechaza, lo dice, en vez de «no ha contestado». **La ventana se abre una vez** al volver
   de Uber, y la «X» la cierra.

## 4 · La auditoría

| Qué se miró                     | Cómo está                                                                                                                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Cobrar dos veces**            | No se puede: el cobro bloquea la cuenta y, cobrada entera, dice «Esta cuenta ya está cobrada entera»; el mismo cobro repetido (sin internet, o un doble toque) lleva su id y no se repite. Prueba nueva: cobrada, va a la cocina, **un solo cobro y un ticket**    |
| **«Cobrar» en lo pagado**       | El tablero solo lo pone si el pedido no está pagado. «Para llevar del local» sí lo lleva: se cobra al recogerlo                                                                                                                                                    |
| **Lo vendido baja del almacén** | Al cobrar, no al mandar: con cobrar primero, igual. Una bebida baja si tiene escandallo o está como «Almacén · tal cual»; si no, sale en «Vendidos sin escandallo» para enlazarla (0095)                                                                           |
| **Uber y Glovo**                | **No bajan del almacén**: entran con el nombre del plato de la plataforma, sin el de Estook. Lo arregla M29 · 2, la carta subida desde Estook con sus platos enlazados ([0180](0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md)). Se propone adelantarlo |
| **Varios restaurantes**         | Los dos comandos nuevos, con el local del servicio: lo de otro local, «no existe» (prueba nueva). La conexión de Uber es de cada local                                                                                                                             |
| **Unidades y pesos**            | Lo que se guarda no cambia (`presentacionDe`): ni el libro del almacén ni las recetas                                                                                                                                                                              |
| **Precios**                     | El cobro sale de lo que dice el servidor (la carta y lo que queda), no de la pantalla: no cambia                                                                                                                                                                   |

## 5 · Lo que se miró por efecto rebote

| Se tocó                           | Se miró                                                                                                                                                                                      |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El cobro manda a la cocina        | El cobro sin internet y su justificante, la caja de centro (la comanda en papel), lo vendido que baja, el aviso a la cocina, «Sin cobrar», el cobro en partes, el efectivo dejado en la caja |
| `volver_sin_cobrar` anula         | Ventas (no cuenta como anulada), el plano, el tablero (no sale), lo de otro local                                                                                                            |
| `entregar_el_pedido`              | La cocina (lo quita de su pantalla), la entrega del pedido («Entregados»), «Ahora», la ventana, dentro de la cuenta, el efectivo esperando, la mesa (no la entrega)                          |
| El tablero (comanda, `sinTachar`) | La consulta de Para llevar, Uber y Glovo («Pedido listo»), la venta a medio cobrar (no sale)                                                                                                 |
| «Pagado» y «Entregado» en «Ahora» | La rápida que la cocina aún hace, la mesa pagada («Liberar mesa», igual)                                                                                                                     |
| «Por unidades»                    | La ficha del producto (misma pieza), lo que se guarda, las dos pruebas de pantalla del alta                                                                                                  |
| Las tiendas de Uber y su ventana  | La tienda propuesta por la dirección, el Uber de mentira de las pruebas, volver de Uber con o sin tiendas                                                                                    |

## 6 · Lo que decidió la IA

1. **«Para llevar del local» (el encargo por teléfono) sigue igual**: «Mandar a cocina» y se cobra al
   recogerlo. **Richi, 14-dic: así se queda.** «Los cambios eran solo para la venta rápida»: el encargo
   que se recoge se paga en «Acabados»; el que se lleva a casa, en la puerta, con el TPV, el Sunmi, el
   aparato de cobro o en efectivo, como hoy. Son dos maneras que no se juntan, y Uber y Glovo siguen su
   documentación. Lo que hace el sector, comprobado, en [lo investigado](../legal/lo-investigado.md) (F6).
   Comprobado en el código el 15-dic: el cobro manda a la cocina solo la venta rápida
   (`cobrar` y `dejar_el_cobro_en_la_caja`, tras «Cobrar» en la venta rápida), y «Mandar a cocina» de
   «Para llevar del local» la manda al abrirla, sin cobrar.
2. **«Dejarla sin cobrar» no la manda**: va a la cocina al cobrarla.
3. **Por partes, a la cocina con lo último**: hasta entonces no está pagada.
4. **La pregunta de la cocina, solo con algo de cocina sin tachar**: las bebidas nunca preguntan.
5. **«Entregado» no deja entregar lo que no está pagado**, ni con su efectivo esperando en la caja.
6. **Uber: primero la ruta de la guía del alta** (`/v1/eats/stores`), y la otra si no trae ninguna.
7. **El peso de cada una, de entrada solo en los envases** (lata, tarro, bandeja…); en la unidad suelta y la
   pieza, plegado.
8. **Un caso raro, dicho**: si internet se corta justo mientras sube un cobro que sí llegó, la comanda puede
   salir dos veces en papel en la caja de centro. El cobro y el ticket no se duplican.
