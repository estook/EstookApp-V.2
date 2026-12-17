# 0190 · La Carta en su sitio, y a domicilio: Análisis arriba, Uber y Glovo en Carta online

**Fecha:** 16 de diciembre de 2026
**Estado:** **aprobada** (Richi, 16-dic), con los cambios del apartado 8 ya en su maqueta: [`la-carta-en-su-sitio-y-a-domicilio.html`](../maquetas/la-carta-en-su-sitio-y-a-domicilio.html).
**Sale de:** Richi, 16-dic. La Carta de la app sigue igual que antes, aunque el 13-dic aprobó las maquetas
de la 0185 («se supone que la pestaña de carta iba a cambiar… si me pasas maquetas y yo las acepto, hazlo»).
Además:

- Análisis no debe ir en la barra, ni en el ordenador ni en el móvil.
- Pide un sitio para la carta de Uber Eats y de Glovo, con lo agotado.
- En el TPV, «Monta tus bebidas» pone la **Mahou Roja en «Bebidas»**, y es una cerveza.

**Cambia:** la [0185](0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md) (apartado 5.1, dónde va
Análisis) y la [0188](0188-el-orden-del-15-dic.md) (el orden).

## 1 · Por qué la Carta no ha cambiado

La 0185 aprobó **cuatro maquetas** el 13-dic y las repartió en tres entregas:

1. **Qué es cada cosa y su IVA.** En partes: la 1 · 1, la 1 · 2 y la 1 · 3 ya están en producción; **la 1 · 4 falta**.
2. **Las bebidas en su sitio**: la Carta partida, Bebidas por tipos y los tres caminos.
3. **La carta online.**

**La 2 y la 3 no se han empezado.** No se olvidaron: estaban en la cola detrás de M29 · 2, la 1 · 4 y
Glovo · 2 (0188, punto 3). Pero **nada lo decía a la vista**, y Richi pensó, con razón, que lo aprobado no se
iba a hacer. **Arreglo:**

- **Lo aprobado y pendiente va primero** (apartado 6).
- **ESTADO dice siempre cuándo va cada maqueta aprobada** (la lección 335).

## 2 · El fallo de la Mahou Roja

**Qué pasa.** «Monta tus bebidas» decide en qué página del TPV va cada bebida **adivinando por el nombre**
(`laPaginaDeLaBebida`, `packages/dominio/src/bebidas.ts`):

- Si el nombre dice «cerveza», «caña», «lager», «tercio»… va a **Cervezas**.
- Si no dice nada de eso, va a **Bebidas**.

Por eso «Mahou Roja» cae en «Bebidas». Les pasa lo mismo a Estrella, Alhambra, Heineken o San Miguel.

**Por qué ya no hace falta adivinar.** Desde la 1 · 3 (0185, apartado 11), **el almacén ya sabe qué es cada bebida**: su categoría es
Cervezas, Refrescos, Aguas, Vinos y cava… Cada producto tiene la suya.

**Arreglo:**

- **La página sale de la categoría del almacén.** El nombre solo se mira si el producto no tiene categoría.
- **Prueba nueva:** una «Mahou Roja» en Cervezas va a Cervezas. Se ve fallar antes de arreglarlo.
- **Efecto rebote:** se mira todo lo que lee las categorías de bebidas. Son las mismas que se miraron en la 1 · 3: los
  escandallos, «Cafés y copas», la barra y las zonas.
- **Va en la primera entrega** (apartado 6). Con «Las bebidas en su sitio», «Monta tus bebidas» pasa a ser
  la misma pantalla que Carta › Bebidas (0185, 5.3), organizada por **tipos de bebida**.

## 3 · Análisis, arriba (cambia la 0185, 5.1)

- **La Carta tiene cuatro apartados en la barra**: Comida · Bebidas · Menús · Carta online. Son iguales en el ordenador y en el
  móvil. En el móvil caben abajo, junto a Apps, y no hace falta nada arriba (Richi: «no me gusta» un botón
  Apps arriba).
- **Análisis pasa a ser un botón** junto a «Nuevo plato» en **Comida** y en **Bebidas**. Abre **una página
  para toda la carta**, con:
  - lo que hay hoy: **Equilibrio** (Omnes, 0102) y **Tu zona** (0104);
  - un selector para ver **Comida · Bebidas · Todo**;
  - «‹ Comida» para volver adonde estabas.
- Lo que hace Análisis **no cambia**: solo cambia dónde se abre (CLAUDE.md, regla 6: rediseñar no cambia lo que hace).

## 4 · Uber Eats y Glovo, en Carta online

**Dónde.** En **Carta › Carta online**, con tres pestañas arriba:

- **Tu QR y tu web**: la carta online de la maqueta 3 de la 0185, sin cambios.
- **Uber Eats**.
- **Glovo**.

Las de Uber y Glovo **solo salen si la plataforma está conectada** en Estook TPV › Ajustes › Integraciones.

**Por qué ahí y no en Ajustes.** La carta se trabaja con los platos delante. Ajustes es para conectar una vez
y no volver. Así **todo lo que se vende fuera del local está en un solo sitio**, como hacen los programas de
gestión de restaurantes: el QR, Uber y Glovo. Y no hace falta un apartado más en la barra.

**Qué se hace en cada pestaña** (la misma en Uber y en Glovo):

1. **Cada plato de la carta, con un interruptor «va / no va»**. Por ejemplo, el chuletón «no viaja bien».
   Los platos se agrupan por secciones de Comida y por tipos de Bebidas.
2. **El precio en la plataforma.**
   - **Una regla para todos**: el de sala más un tanto por ciento, redondeado a 10 céntimos.
   - **Un precio propio en el plato** que lo necesite, en naranja.
   - Es **el precio por canal que ya guarda cada plato** (0086). No es un precio nuevo.
   - **De serie, el de sala tal cual (+ 0 %)**: lo que sube cada local no se supone.
3. **El IVA, solo, plato a plato**: el de llevar (A11 de lo investigado). La comida, al 10 %; los refrescos
   con azúcar o edulcorante y el alcohol, al 21 %. A Uber se le manda en `tax_info.vat_rate_percentage`.
4. **Lo que sale de la ficha del plato** (no se escribe dos veces): el nombre, la foto, la descripción, los
   alérgenos y las opciones (a Uber, como `modifier_groups`). **El alcohol se marca** como lo pide Uber.
   Una foto que falta o es pequeña **avisa, pero no frena**: Uber la pide de 320 px como mínimo.
5. **Lo agotado, solo y al momento.** Lo que se agota en Estook o en la caja se agota en la plataforma, y
   vuelve al reponerlo. **No hace falta subir la carta.**
   - En Uber: `POST …/menus/items/{id}` con `suspension_info`.
   - En Glovo: `PATCH …/products/{id}` con `available`.
6. **«Subir a Uber Eats», a mano**, con un número: los cambios que faltan por subir.
   - Antes de subir, una hoja dice **qué cambia**: precio a precio y plato a plato.
   - **Los pedidos que están en marcha no se tocan.**
7. **El horario en la plataforma es el del local** (Ajustes › Tu local). Uber calcula el horario de la tienda
   con la carta. Puede ser la causa de que la tienda de prueba no deje pausar, porque no tiene carta subida;
   no está comprobado y se verá al subir la primera.
8. **Un aviso fijo:** Estook sustituye la carta de la plataforma al subir. **No se cambia en su web.** Uber
   lo pide así («should not also make updates via Menu Maker»).

**La primera vez.**

- **En Uber, «Trae tu carta de Uber Eats».** Estook lee la que ya hay (`GET …/menus`) y la junta con la suya
  por el nombre:
  - lo dudoso sale en naranja y lo elige el dueño;
  - lo que no existe en Estook se crea en el mismo paso;
  - **los precios de Uber se quedan** como precio del plato en Uber; los de sala no cambian.
- **En Glovo no se puede**: su API no tiene una llamada para leer la carta. La primera vez, la carta va de
  Estook a Glovo.
- **Glovo deja subir la carta entera 5 veces al día.** Estook las cuenta. Lo agotado y un precio suelto
  no gastan ninguna.

**Lo que gana el local.** Cada plato de un pedido de Uber vuelve con **el código que le puso Estook** (`id` y
`external_data`). Con eso, la venta lleva su plato: **baja del almacén y lleva su IVA**. Hoy no pasa: el
pedido trae solo el nombre del plato (0183).

**Lo que se contestó a Richi** («¿dejan Uber y Glovo editar la carta en su web? Si no, cogemos la suya»):

- **Uber sí deja tocarla en su web.** Pero si se usa la API, pide no tocarla allí.
- **Coger la suya y no tocarla no sirve.** Uber avisa de que cambiar un plato (por ejemplo, agotarlo) puede dar 404 si la carta
  no se subió antes por la API. Así que **lo agotado no llegaría nunca**.
- **Por eso manda Estook.** La primera vez se trae la de Uber, para no perder nada.

## 5 · Lo que decidió la IA, para que Richi lo mire

1. **El nombre: dentro de «Carta online»**, con tres pestañas, y no un apartado nuevo «A domicilio».
   - **Por qué:** cabe en el móvil y junta todo lo de fuera.
   - **La otra opción:** un quinto apartado, «A domicilio», que en el móvil ya no cabe abajo.
2. **De serie, el precio de sala tal cual**. Con la regla del tanto por ciento y el redondeo a 10 céntimos.
3. **La carta se sube a mano**, no a cada cambio. Así un precio a medio escribir no llega a Uber, y Glovo no
   gasta sus 5 subidas.
4. **Juntar por el nombre** la primera vez: primero el nombre exacto, después el parecido. Lo dudoso, en
   naranja.

## 6 · El orden (cambia la 0188)

**Lo aprobado y pendiente, primero.** Cada entrega, con su rama y su PR, como siempre:

1. **La Carta en su sitio** (la entrega 2 de la 0185, y este apartado 3):
   - la Carta partida en cuatro y Análisis arriba;
   - Carta › Bebidas por tipos, con los tres caminos;
   - «Monta tus bebidas» pasa a ser esa misma pantalla;
   - Canales, a Integraciones;
   - **y el arreglo de la Mahou Roja**.
2. **M29 · 2 · Uber Eats en Carta online** (apartado 4): subir, lo agotado, traer la carta y el plato en el
   pedido, que baja del almacén. Se prueba con la tienda de prueba de Uber.
3. **La carta online** (la entrega 3 de la 0185): la pestaña «Tu QR y tu web», con los cuatro diseños.
4. **La 1 · 4** (Reimprimir, y los cafés y las copas al final) y **Glovo · 2**, que usa la pestaña de Glovo
   de aquí cuando Glovo dé el acceso.

Lo demás sigue igual que en la 0188: **la auditoría de Estook TPV antes de Pay · 2**; después, Pay · 2 y T8;
y la Auditoría 2 al final. **Al aprobarse**, se apuntan el Plan (M29 · 2) y `CAMBIOS.md`.

## 7 · Lo que se leyó

Todo, con su fuente, en [lo investigado](../legal/lo-investigado.md), F7 (Uber) y Glovo:

- **Uber**: subir la carta, cada plato, lo agotado, traer la carta, el plato en el pedido y no tocarla en
  su web.
- **Glovo**: subir la carta (5 veces al día), lo agotado y el precio de un plato, y que no deja leer su carta.

Se leyó el 16-dic en la documentación oficial de las dos.

## 8 · Lo que respondió Richi (16-dic), y lo que cambia

**Aprobada, con el orden** (PR #280 fusionada): «el orden nuevo está de locos… manos a la obra». Pidió pulir
cinco detalles; la maqueta ya los lleva (botón «Una oferta» y el «⋯» abierto en Comida).

1. **«⋯», a la izquierda de Análisis** (Comida: «⋯» · Análisis · Nuevo plato). Dentro: **Importar tu
   carta** (la IA lee la carta y crea secciones y platos; ya existe, `LeerTuCarta`), **Nueva sección** y
   **Añadir varios platos** (0185: se queda). **«Desde el almacén» sale de la Carta › Comida** (Richi: «eso
   se hace en cada producto dentro de su ficha»): unir un plato a su producto ya se hace en su ficha
   («Vincular al almacén»). En **Bebidas**, igual: «⋯» (Importar tu carta y Tipos de bebida) · Análisis ·
   Añadir bebida; y lo que se vende tal cual se añade con «Añadir bebida › Del almacén» (0185, 5.3).
2. **La Mahou Roja, y las marcas que no dicen «cerveza»** (Richi: «adelántate… ¿cómo lo hacen las top?»).
   En los TPV grandes nadie adivina por el nombre: **cada artículo está en una categoría que elige el
   dueño**. En Estook es la categoría del almacén (0185, 1 · 3). Por eso:
   - **Manda la categoría**: Aguas, Refrescos, Zumos, Cervezas, Vinos y cava, Licores y destilados.
     Decide la página del TPV, las raciones (el barril de Mahou, en caña, doble y jarra), las copas y el
     «¿Con qué?».
   - **Sin ella** (lo dado de alta antes de la 1 · 3, en «Bebidas con alcohol»), **la marca**: unas cien de
     las que hay en cualquier bar de España (Mahou, Estrella, Alhambra, Coca-Cola, Schweppes, Lanjarón,
     Tanqueray…). Solo se miran en lo que ya está en las bebidas: «Estrella» no dice nada en la cocina.
   - **Al dar de alta una bebida a mano**, la categoría sale propuesta por la marca (la Mahou Roja,
     Cervezas) y se cambia con un toque.
   - **Lo que nada dice** («La Virgen Jamonera» sin categoría) va a «Bebidas», a la vista, y se coloca con
     su categoría. En «La Carta en su sitio · 2», cada bebida dice su tipo y se cambia ahí mismo.
   - Hecho en su PR (rama `las-bebidas-por-su-categoria`), con la prueba que fallaba antes.
3. **Un precio solo para un plato**, en Uber y en Glovo: sí, ya estaba (apartado 4). Se escribe en la lista
   y queda fijo, en naranja; la regla del tanto por ciento no lo toca. La maqueta lo dice más claro.
4. **Las ofertas (2x1 y demás)**. Lo leído (en lo investigado):
   - **Uber sí deja crearlas desde fuera**: su API de ofertas crea, lista y quita ofertas en la tienda: 2x1
     (`BOGO`), tanto por ciento, descuento fijo, plato gratis, plato rebajado y envío gratis, con fechas,
     horas y para todos o solo los nuevos. El 2x1 se dice con el código del plato en la carta subida.
     **Las que se crean en la web de Uber no se ven desde fuera**: por eso, también aquí, manda Estook.
   - **Glovo aún no**: su modelo de ofertas está en pruebas y **sin restaurantes** («Food partners excluded
     for the moment»). Se crean en su panel; Estook las lee en cada pedido, que dice lo que pagó el local y
     lo que pagó Glovo.
   - **Propuesta (maqueta, «Una oferta»)**: en Carta online › Uber Eats, una caja «Ofertas en Uber» y
     «Nueva»: qué oferta (2x1, % de descuento, precio rebajado; las demás en «Más»), en qué platos, cuándo
     y para quién. **El descuento lo paga el local**, como en Uber, y Estook lo resta en lo que deja cada
     plato. Si el plato se agota, la oferta se esconde con él.
   - **Va en M29 · 2, después de subir la carta** (hacen falta los códigos de los platos en Uber).
     **[VERIFICAR] con Uber**: qué permiso pide su API de ofertas (su página dice que hay que tener los
     permisos aprobados) y cómo llega el 2x1 en el pedido. Se pregunta en el mismo caso de Uber.
5. **La auditoría**: sí, en su sitio. Después de las cuatro entregas del apartado 6 y antes de Pay · 2.

**La entrega 1 en tres partes** (lo decidió la IA, como la 1 de la 0185: cada una se prueba sola):

- **La Carta en su sitio · 1 · La Carta en cuatro**: la barra en cuatro (Comida, Bebidas, Menús y Carta
  online), Comida y Bebidas cada una con lo suyo, Análisis arriba en una página para toda la carta (Comida
  · Bebidas · Todo) y el «⋯». Sin migración.
- **· 2 · Los tipos de bebida**: Bebidas por tipos, con lo que son para Hacienda y cuándo salen; «Monta tus
  bebidas» como la misma pantalla; y Canales, a Integraciones.
- **· 3 · Los tres caminos**: del almacén con su ración, el combinado y los cafés sin escandallos.

El arreglo de la Mahou va antes, en su propia PR: es un fallo y no espera a la pantalla.

**La parte 1, hecha** (rama `la-carta-en-cuatro`). Lo que lleva, y lo que la IA decidió al construirla:

- **Se parte por secciones, no plato a plato**: una sección es de Bebidas si la mayoría de sus platos lo
  son para Hacienda (bebida con o sin alcohol); vacía, por su dibujo (cerveza, copa, refresco, café…).
  Unas patatas en «Cervezas» siguen con las cervezas, y un orujo en «Postres», en Postres: una sección no
  se parte en dos pantallas. Por dentro sigue siendo **una sola carta** (el ticket, el almacén y los
  informes no cambian).
- **La barra**: Comida, Bebidas y Menús; **Canales sigue en ella hasta la parte 2**, que la lleva a
  Integraciones; y **Carta online** entra con la parte 2, en el sitio que deja Canales: una app tiene
  como mucho cinco apartados (Plan, B5), y Análisis cuenta aunque no se vea en la barra.
  Análisis, fuera de la barra: el botón de arriba.
- **Análisis abre lo de la parte desde la que se llega** (Comida o Bebidas), con **Comida · Bebidas ·
  Todo** para cambiarlo, y lo elegido sigue al pasar de Equilibrio a Tu zona. Desde el buscador, Todo. En
  Tu zona, el menú del día cuenta como Comida.
- **«Desde el almacén», en el «⋯» de Bebidas y en su vacío** («Del almacén»), hasta que la parte 3 traiga
  «Añadir bebida › Del almacén». «Tipos de bebida» llega con la parte 2.

**La parte 2, hecha** (rama `los-tipos-de-bebida`, migración 0166). Lo que lleva:

- **Bebidas, por tipos** (maqueta, «Las bebidas en su sitio»): arriba, los tipos para saltar a cada uno
  (Todas · Cervezas · Refrescos…); cada tipo, en su tarjeta con su dibujo, **cuándo sale** («con la
  comida» o «al final») y **lo que es para Hacienda** («Sin alcohol», «Con azúcar o edulcorante», «Con
  alcohol»), y sus bebidas en una tabla. **Cada bebida cambia de tipo con un toque** («Cambiar de tipo»).
  Lo que no tiene tipo, en «Sin tipo», al final.
- **«Tipos de bebida», en el «⋯» de Bebidas**: los del local, con sus dos interruptores (Hacienda y cuándo
  sale); **los de serie** (Aguas, Refrescos, Zumos y batidos, Cervezas, Vinos y cava, Cafés e infusiones,
  Copas y cócteles, Licores y chupitos), que se añaden de un toque; y uno nuevo, con su nombre.
- **«Lo que deja» deja de ser una pestaña** (Richi, 16-dic: «Dentro de cada tipo»): cada fila dice su
  coste, su precio y lo que te deja, **solo a quien ve los costes**. **El pan y la burrata ya no salen**: en
  Bebidas solo está lo que es de Bebidas (la parte 1), y la pestaña los sacaba de todo lo que se vende tal
  cual.
- **Canales sale de la Carta**: la comisión y el envase de Uber Eats y Glovo se ponen en **Estook TPV ›
  Ajustes › Integraciones**, en la tarjeta de cada uno («Lo que se lleva»). **Carta online entra en la
  barra** en su sitio: Comida · Bebidas · Menús · Carta online (el Plan, B5). Quien tenía guardada la
  dirección vieja llega a la nueva.

**Lo que decidió la IA al construirla**, para que Richi lo mire:

1. **Un tipo de bebida es una sección de Bebidas**, no una cosa nueva: la sección ya tiene su nombre, su
   dibujo, su color y su orden, y ya decide qué es de Bebidas. La 0166 le añade dos cosas: lo que es para
   Hacienda y si sale al final. Así el ticket, el almacén y los informes no cambian.
2. **Lo que es para Hacienda lo hereda cada bebida de su tipo**, salvo que se elija a mano en su ficha (lo
   elegido manda, como siempre) o que lleve alcohol seguro (el carajillo entre los cafés sigue siendo con
   alcohol, y su fila lo marca). **Al migrar no cambia el IVA de nadie**: los tipos nacen sin ponerlo.
3. **Los de serie no se crean solos**: se ofrecen en «Tipos de bebida» y se añaden con un toque. Crear
   ocho secciones en cada local sin preguntar le cambiaría la carta al dueño.
4. **Al migrar, «al final»** las secciones que ya se llaman como café, infusión, copa, cóctel, combinado,
   licor, chupito o digestivo. Lo demás, «con la comida». Se cambia con un toque. **Hoy se guarda y se ve**;
   que la comanda los mande al final es de la 1 · 4 (0185), que lo leerá de aquí.
5. **«Monta tus bebidas» como la misma pantalla, en la parte 3** (Richi dijo sí, 16-dic: «comparten la
   misma pantalla y los datos… hazlo cuando más óptimo sea»): un solo catálogo, y lo que se cambia en uno se
   ve en el otro. Va con «Añadir bebida» y sus tres caminos, que es donde se monta una bebida. **Hasta
   entonces, «Monta tus bebidas» del TPV sigue como hoy**.
6. **«Dosis de las copas · 50 ml»** (pie de «Tipos de bebida» en la maqueta) **va en la parte 3**: su
   comando es de Estook TPV, y llega con el camino del combinado, que es donde se usa.
7. **Carta online, por ahora, lleva lo que ya había**: el QR de tu carta y **la carta que subiste**
   («La que subiste»; antes, en Ajustes › Tu local › Tu carta, donde queda un botón que lleva aquí). Lo que
   la maqueta 3 de la 0185 añade llega con la carta online; Uber y Glovo, con M29 · 2.
8. **La comisión de Uber y Glovo, desde la caja**: la cambia quien ajusta Estook TPV (el mismo permiso que
   Integraciones). Como la tabla de los canales es de la Carta, el servidor la guarda por el local, con su
   porqué escrito. **Glovo pasa a estar disponible** (ya recibe pedidos, 0184) y **un canal se da por
   activo al conectar su plataforma**, con la comisión habitual (30 %) hasta que se cambie.
   **La comisión se cambia en un solo sitio** (Richi, 16-dic: «que salga en el TPV, lo que Uber se lleva,
   importante»): en Estook TPV › Integraciones, al lado de donde se conecta la plataforma. Sin Estook TPV no
   hay Uber ni Glovo en Estook (apartado 4), así que nadie se queda sin pantalla. **En Carta online** (M29 · 2),
   la pestaña de Uber la **enseña sin cambiarla** («Uber se lleva un 30 % · se cambia en Estook TPV»), y
   cada precio dice lo que te queda. **En los informes**, lo que se llevan Uber y Glovo, con el bruto y lo
   que queda: va en el rediseño de Servicio y Negocio ([0191](0191-servicio-y-negocio-por-rehacer.md)).
   **La comisión no es el precio en Uber**: la comisión es lo que Uber se queda de cada venta (lo pone su
   contrato); el precio en Uber es lo que el local sube a sus platos allí (la regla del apartado 4, de serie
   - 0 %). Y la comisión se cuenta siempre: sin ella, «te deja» diría más de lo que queda.
9. **Lo que la maqueta no dibuja**, y la 0190 pide: **«Cambiar de tipo»** es un botón pequeño con una
   flecha al final de cada fila (abre «¿De qué tipo es…?» y se cambia con un toque); **«Añadir aquí»**, al
   pie de cada tipo, añade una bebida ya en ese tipo; y **«Sin tipo»**, la última tarjeta, recoge lo que aún
   no tiene. En **«Tipos de bebida»**, las dos pastillas de cada fila se cambian con un toque (la de
   Hacienda pasa a la siguiente), y **«De serie»** ofrece los que faltan: la maqueta los pinta todos ya
   puestos. Si a Richi no le cuadra, se cambia.

**La parte 3, hecha** (rama `los-tres-caminos`, migración 0167). Lo que lleva:

- **«Añadir bebida», por tres caminos** (maqueta, «Las bebidas en su sitio»), en Carta › Bebidas: arriba,
  en su vacío y al pie de cada tipo («Añadir aquí», que la añade ya en ese tipo).
  1. **Del almacén, con su ración**: el producto (se busca), la ración (caña, doble, jarra; copa o
     botella; la lata entera; u «Otra»), el nombre, el precio en sala y lo que cuesta y te deja. **¿No
     está en el almacén? Se da de alta en el mismo paso** (su nombre, cómo viene y lo que cuesta), y desde
     entonces se descuenta al vender.
  2. **Combinado**: la botella, la dosis (la de la casa u otra), el precio y **con qué se pide** (los
     refrescos del almacén y «Solo, con hielo»). **El coste es entero**: la dosis más lo que cuesta de
     media el refresco. En el TPV, el «¿Con qué?» resta del almacén el refresco elegido.
  3. **Elaborada**: **los cafés sin escandallos** (el kilo de café, el litro de leche y la dosis por café:
     cada uno sale con su coste, su precio y lo que te deja) y las infusiones; y **«Crea la tuya»** (los
     batidos, la limonada), con lo que lleva del almacén.
- **«Monta tus bebidas» pasa a ser esta misma pantalla**: Ajustes del TPV › Productos › **Bebidas** es la
  lista de Carta › Bebidas, con los mismos datos y la misma hoja. Lo que se añade en una se ve en la otra.
- **«Dosis de las copas · 50 ml», en el pie de «Tipos de bebida»** (y arriba en Bebidas del TPV): la copa
  de la casa y la copa de vino. La del café, en el camino de los cafés.
- **El coste de una copa cuenta el refresco** también en Escandallos: su ficha dice cuánto lleva de lo que
  se elige al pedir.

**Lo que decidió la IA al construirla**, para que Richi lo mire:

1. **El refresco de una copa se cuenta de media**: la copa no sabe con qué se la pedirán, y el coste no
   puede esperar al pedido. Solo cuenta lo que hay que elegir («¿Con qué?», uno); lo opcional no se supone.
   «Solo, con hielo» no gasta, y no baja la media. Si a un refresco le falta el precio, el coste no se da.
2. **Cada bebida nueva va a su tipo de serie** (la caña a Cervezas, la copa a Copas y cócteles, el café a
   Cafés e infusiones), **y el tipo se crea si el local no lo tiene**: crear la bebida es pedirlo. Desde
   «Añadir aquí», al tipo donde se pulsó.
3. **Las copas con los mismos refrescos comparten su «¿Con qué?»**: un bar pide sus copas con lo mismo.
   Si cambian los refrescos, uno nuevo («¿Con qué? · Beefeater»), para no tocar el de las otras.
4. **El combinado se llama como su botella** («Havana 7»): así lo pide la sala, y se cambia en su ficha.
5. **Los cafés de serie**: solo, cortado, con leche (en taza y en vaso), americano, descafeinado, bombón,
   carajillo, capuchino, Cola Cao, té, manzanilla y poleo menta. Vienen marcados los de casi todo bar; los que ya están en
   tu carta salen con «Ya en tu carta» y no se repiten.
6. **El café y la leche, del almacén**: si están, su precio se lee y no se escribe (y la hoja lo dice en
   verde); si no, se escriben en la hoja y **se dan de alta al guardar**. Lo que aún no está (el cacao, la
   bolsita de té) se cuenta aproximado, con «≈», y ese café queda sin escandallo: mejor sin coste que con uno
   falso.
7. **La dosis del café es de la casa** (7 g, se cambia en la hoja de los cafés) y se guarda en el local con
   las de las copas (la 0167). Cambiarla vale para lo que se añada después: lo montado no cambia.
8. **Quién añade**: quien puede cambiar la Carta y Escandallos (la bebida entra en los dos); el combinado,
   además, quien ajusta Estook TPV (el «¿Con qué?» es suyo); el alta en el almacén, quien puede cambiarlo.
   En los aparatos, **solo en la caja**. La camarera no.
9. **En el TPV no se cambia de tipo ni se editan los tipos**: eso se hace en Estook, donde se monta la
   carta. Tocar una bebida abre su botón (el precio, sus opciones, «Quitar del TPV»); **si está en la carta
   y no en el TPV, se pone primero**. Lo añadido desde la caja entra en el TPV en ese momento, en la página
   de su tipo; lo añadido en Estook llega como siempre («Lo nuevo entra solo»).
10. **«Del almacén», en el «⋯» de Bebidas, se queda** (varias de golpe); «Añadir bebida › Del almacén» es
    para una. Si a Richi le sobra, se quita.
