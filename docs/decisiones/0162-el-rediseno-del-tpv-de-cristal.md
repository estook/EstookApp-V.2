# 0162 · El rediseño de Estook TPV, de cristal: la maqueta aprobada y sus entregas

**Fecha:** 4 de diciembre de 2026
**Estado:** la maqueta, aprobada por Richi el 4-dic tras cuatro vueltas («genial, hazlo»). Se
construye por entregas; **la 1 · La sala, hecha el 4-dic** en la rama `el-rediseno-del-tpv-1`
(migración 0151). **La 2 · 1**, los estados de la mesa y los pases, en la
[0163](0163-los-estados-de-la-mesa-y-los-pases.md), que cambia sus colores, «¿Cuenta?» por «Cobro» y
«Extra» por P3. **El repaso del 4-dic** (sección 6), en la rama `el-rediseno-del-tpv-repaso`: el
plano que llena su sitio y la barra de arriba simétrica en la caja. **La 2 · 2 · La mesa** (sección
7), en la rama `el-rediseno-del-tpv-la-mesa`, sin migración.
**Sigue:** la [0148](0148-el-rediseno.md) (el primer rediseño: la puerta,
la barra, los seis colores, la columna «Ahora»), que se mantiene en lo que esta no cambia.
**Cambia:** Estook TPV en la caja, el comandero y el móvil, y Ajustes › Cocina y barra.

[La maqueta](../maquetas/el-rediseno-del-tpv.html) es lo que se construye. Recoge las cuatro
vueltas de Richi (del 3 al 4-dic) y vale para la caja, el comandero y el móvil de un camarero.

## 1 · Lo que dice la maqueta, en corto

1. **Cristal sobre la luz del local**: paneles translúcidos con su brillo, en oscuro y en claro.
   Nada gris y plano (Richi, 24-nov): cada estado, su color.
2. **Arriba, una barra**: el símbolo original de Estook sin fondo; **cinco sitios** (Sala · Rápida,
   con su rayo amarillo · Para llevar, con cuántos hay · Tickets · Reservas, con las de hoy);
   en la caja, «Caja abierta» y Fichar; en todos, la campana, el engranaje, quién está y el
   candado. **En el comandero**, los sitios a la misma distancia del símbolo que de los botones de
   la derecha (Richi: «que haya armonía y sea simétrico»).
3. **En el móvil**, arriba el título, la campana y quién está (que abre «Tú»: el tema, Fichar,
   Ajustes y Bloquear); **abajo los mismos cinco sitios** («nunca quitar sitios del móvil»).
4. **La sala**: las zonas, «Plano | Mesas» (el plano se dibuja una vez y se encoge entero; «Mesas»
   las pone todas iguales y numeradas), «X de Y abiertas» y los comensales, la leyenda fuera del
   plano y lo que pide atención, latiendo. En el móvil, «Ahora | Mesas» y las mesas en tres
   columnas.
5. **«Ahora», agrupado**: Te toca (Marchar, Sin mandar, Sin pedir) · ¿Cuenta? · Efectivo por cobrar
   (solo en la caja); debajo, En marcha; si no hay nada, «Todo en orden». **Sin «Recoger en la
   barra»**.
6. **Marchar no salta en cuanto sale el pase**: espera **10 minutos** desde que sale el anterior,
   y «¿Cuenta?» **15** desde que acaban. **Se cambian en Ajustes › Colores**, en las dos últimas
   filas, plegadas con sus minutos.
7. **La mesa** (raíl de secciones, tres tamaños por sección y aparato, iniciales de quien la lleva,
   pases Bebidas · 1.º · 2.º · Postre · Extra con sus candados), **la venta rápida** «Aquí |
   Llevar», **cobrar según el aparato** (y con tarjeta), **la entrada** y **Ajustes con su barra
   lateral**.

## 2 · Las entregas

| Entrega            | Lo que lleva                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| **1 · La sala**    | Los puntos 1 a 6: el cristal, la barra de arriba y la de abajo, «Tú», la sala, «Ahora» y los minutos (migración 0151) |
| **2 · La mesa**    | El punto 7, la mesa: el raíl, los tres tamaños, las iniciales y los pases nuevos con sus candados                     |
| **3 · Vender**     | La venta rápida «Aquí \| Llevar» y cobrar según el aparato, con la tarjeta                                            |
| **4 · La entrada** | La entrada (la puerta y el PIN) y Ajustes con su barra lateral                                                        |

Se hacen en ese orden porque la sala es lo que se ve ocho horas al día, y la mesa sale de ella.

## 3 · Lo que construye la entrega 1

- **Los minutos de Marchar** viven en `ajustes_del_tpv.minutos_para_marchar` (10 de fábrica, de 0
  a 60; migración 0151), al lado de los de «¿Cuenta?». Los guarda el mismo comando que Cocina y
  barra (`guardar_la_cocina_y_la_barra`), y solo quien ajusta el TPV.
- **El dominio** (`comoVaLaMesa`) recibe cuántos minutos hace que salió el pase anterior: si aún no
  han pasado los del local, la mesa sigue como estaba (comiendo, o con su bebida) y no sale en
  «Ahora». La sala lo calcula con la hora en que salió de cocina lo último del pase anterior.
- **«¿Cuenta?» deja Cocina y barra** y pasa a Colores, con Marchar. Así los dos minutos que avisan
  están juntos, donde se explican los colores.
- **Colores** sale en Ajustes, en El servicio, para todos los de la caja; los minutos solo los
  cambia quien ajusta el TPV. El comandero ve los colores en su Ajustes, sin minutos.
- **En el móvil, la barra de abajo sale en los cinco sitios** (la sala, Rápida, Para llevar,
  Tickets y Reservas), no solo en la sala: sin ella no había cómo ir de uno a otro. En Rápida, el
  total y «Cobrar» van justo encima. Arriba, el título es el sitio, corto («Tickets»), y nunca baja
  a otra línea.
- **«Plano» o «Mesas»** se guarda en el aparato (una tablet puede preferir las mesas). **La
  pestaña del móvil** empieza en «Ahora» y, al volver de una mesa, sigue en la que estaba.

## 4 · Lo que decidió la IA al construirla (lo lógico no se pregunta)

1. **Mientras espera los 10 minutos, la mesa enseña «Comiendo»** (o su bebida), no «Esperando»
   como en la maqueta: «Esperando» es «la cocina está con lo suyo», y en ese rato la cocina ya lo
   sacó. Marchar sigue pudiéndose hacer antes, desde la mesa: los minutos solo deciden cuándo
   avisa.
2. **«Sin mandar», en «Ahora», abre la mesa** con «Abrir», en vez de mandar a cocina de un toque:
   así se ve lo que se manda antes de mandarlo (la cocina no se toca de más).
3. **«Para el encargado» se queda**: las mesas abiertas más de 6 h, que ya estaban (0148), van en
   su grupo al final de «Ahora».
4. **Bajo el nombre de quién está no sale el puesto**: la sesión del TPV no lo trae, y se deja el
   nombre solo antes que poner uno inventado.
5. **El comandero ve los colores en su Ajustes** (sin minutos), porque también los ve en su sala.
6. **El botón «Mías» del móvil** es el círculo de quien está; para quien no ve, se llama «Mías».

## 5 · Lo que queda para las siguientes entregas

La mesa por dentro, la venta rápida, cobrar y la entrada siguen como antes (con los colores
nuevos donde los comparten) hasta su entrega.

## 6 · El repaso del 4-dic: lo que vio Richi en la caja

Richi, tras fusionar la 2 · 1: «la sala tiene que ser la misma proporción a la que la editas a la que
lo guardas… si pongo la puerta pegada hacia la derecha, tiene que salir pegada hacia la derecha», y
«la barra de arriba del ordenador está pegada a la izquierda… igual de distancia del logo de la
izquierda que de la derecha».

- **El plano llena su sitio.** Se encogía de una pieza hasta caber y se centraba: como la pantalla de
  la caja es más ancha que el 16 por 10 del editor, sobraban franjas a los lados y la puerta pegada a
  la pared salía con un hueco. Ahora se encoge igual (las mesas, las letras y las sillas no se
  deforman) y lo que sobra se reparte entre los huecos: **lo pegado a una pared sigue pegado a ella**,
  lo demás guarda su esquina de arriba a la izquierda (por donde alinea el imán: lo que iba en fila
  sigue en fila), lo que va de pared a pared se estira hasta las dos y nada se pisa
  (`apps/tpv/src/plano/elLienzo.ts`, con su prueba).
- **La barra de arriba, simétrica en todos los aparatos.** La maqueta solo centraba los sitios en el
  comandero; Richi los quiere así también en la caja. Entre 1024 y 1280 (la tablet tumbada), como
  en la maqueta, solo el símbolo a la izquierda y el avatar sin el nombre: con la caja abierta y
  «Fichar», el candado se salía de la barra. La prueba de la sala mide los dos huecos.
- **«En línea»**, como en la maqueta, en vez de «Al segundo».

**Lo que decidió la IA:** el reparto tiene un tope, la mitad más de hueco (en una tablet de pie el
plano no se estira como un chicle; pasado el tope, se centra); «pegado» es estar a menos de un paso
del imán de la pared, y lo girado cuenta por lo que se ve.

**La pantalla de bloqueo** (la entrada y el PIN) **no se ha tocado todavía**: es la entrega 4. Lo que
queda, en orden: la 2 · 2 (el raíl, los tres tamaños y las iniciales), la 3 (vender y cobrar) y la 4
(la entrada y Ajustes con su barra lateral). El puesto bajo el nombre («Encargado») pide que el TPV
sepa el puesto de quien entra: va con la 4.

## 7 · La entrega 2 · 2 · La mesa

La mesa por dentro, **igual que la maqueta**, medida lado a lado en la caja (1280 × 800), la tablet
tumbada (1024 × 768), la tablet de pie (768 × 1024) y el móvil (390 × 844): los mismos tamaños, y 12
px de margen por los cuatro lados. Sin migración y sin tocar la API.

- **La caja y la tablet tumbada**: a la izquierda, «‹ Sala», el nombre de la sección con cuántos
  productos tiene, «Buscar» y los tres tamaños; debajo, **el raíl de secciones** (cada una con su
  icono y su color) y los platos. A la derecha, **la comanda**: la mesa, quién la lleva, para
  cuántos y cuánto lleva; mover, la nota y «···»; las pestañas de los pases; **lo pedido por pases**,
  cada uno con su estado (Servido, Listo, En marcha, En espera, Nuevo), su total y «Marchar» en el
  que espera; lo nuevo en naranja con «− 1 +»; y al pie el total con «Cobrar» y «Mandar N» (o
  «Cuenta» y «Cobrar» cuando no queda nada por mandar).
- **La tablet de pie** (elegido por Richi el 4-dic): el raíl y los platos ocupan la pantalla, con
  los pases encima; la comanda se abre desde la barra de abajo («Ver el pedido»).
- **El móvil**: arriba la mesa, «Buscar» y «···»; los pases; las secciones en una fila que se
  desliza (la tocada, siempre a la vista); los tamaños; y abajo la barra con el total, «Ver el
  pedido» y «Mandar» o «Cobrar».
- **Tres tamaños por sección y por aparato** (Lista, Normal y Grande): se guardan en el aparato, cada
  sección el suyo. **Sin foto, las iniciales** del plato sobre el color de su sección.
- **Al tocar una sección se marca su pase**, como dice la maqueta: lo de beber, Bebidas; los
  postres, Postre; la comida, P1 si venía de Bebidas. Entre secciones de comida el pase no cambia:
  lo elige el camarero (Richi, 28-oct).

**Lo que decidió la IA** (lo lógico no se pregunta):

1. **El tamaño de fábrica es Normal**, el de la maqueta.
2. **Los pases se llaman P1, P2, Postre y P3** (0163), no «1.º, 2.º, Extra» como en la maqueta.
3. **«Marchar» va en la cabecera de su pase**: lleno cuando toca; antes de tiempo, pregunta
   «¿Marchar ya P2?» (con la cocina en papel, no pregunta, como antes).
4. **«Imprimir la cuenta» pasa al pie, como «Cuenta»**, y sale de «···». **«Bloquear» sale de la
   mesa**: está arriba, en la sala.
5. **En el móvil y la tablet de pie, mover y la nota van en «···»**, que es lo que cabe en la
   cabecera de la maqueta.
6. **El pan y lo «tal cual» salen en el grupo de Bebidas**, que es a donde van al tocarlos (antes
   no salían en ningún pase).
7. **Se quedan** «¿Pan para la mesa?», Recomendados, el menú del día, el aviso de alergia (borde y
   chapa roja) y la franja sin internet, que la maqueta no dibuja.
8. **La venta rápida sigue con sus platos de antes** hasta la entrega 3, que la rehace entera.
9. **En el móvil, los botones de los tamaños miden 40 px** y no se encogen con una nota larga.
10. **En la tablet de pie, la barra de abajo dice qué mesa es**, porque no hay cabecera de la
    comanda a la vista.
11. **El interlineado de la mesa es el de la maqueta** (1,35), sin tocar el resto de la app.

**Lo que queda del rediseño:** la **3 · Vender** (la venta rápida «Aquí | Llevar» y cobrar según el
aparato, con la tarjeta) y la **4 · La entrada** (la puerta, el PIN y Ajustes con su barra lateral).
Ninguna de las dos se ha tocado en esta entrega.

## 8 · Los arreglos del 5-dic: lo que vio Richi en producción

Con la 2 · 2 ya en producción, Richi vio dos cosas mal (4-dic): «solo cambiamos el diseño, no la
funcionalidad; queríamos mejorarlo, no estropearlo». Se arreglan en `el-rediseno-del-tpv-arreglos`,
sin migración ni API, y **sin cambiar nada de lo que hace cada pantalla**:

1. **Cobrar, abierto desde la columna de la derecha del plano, salía aplastado dentro de la columna**
   (los botones «Efectivo · Tarjeta · Bizum» montados). La columna es de cristal, y el cristal encierra
   lo que va «fijo» a la pantalla. Ahora **Cobrar, cobrar un pendiente y el PIN del encargado se pintan
   en el cuerpo de la página**, a pantalla completa, como siempre.
2. **En la mesa redonda del plano, el texto se salía del círculo** («20 h 02'» y los comensales). Ahora
   lo de dentro **se mide fila a fila contra la forma de la mesa** (redonda, ovalada, girada): si no cabe,
   se quitan primero los comensales y los minutos, luego el total, y lo que queda se encoge lo justo
   (nunca por debajo del 85 %, salvo que no quede otra).
3. **Lo que se encontró al repasarlo todo** (cada pantalla en la caja, 1024, la tablet y el móvil):
   - La venta rápida se salía por la derecha: se cortaban «Para llevar», el total y «Tarjeta».
   - En la caja de 1024, la columna «Ahora» cortaba «sentados hace 4 h…»: si no cabe, el botón baja
     bajo el texto.
   - La cabecera de la mesa cortaba «4 h 1…»: pasa a dos líneas.

**Cómo se revisa desde ahora** (la lección 290): antes de cada PR del rediseño, todas las pantallas que
toca, **también las que se abren desde otro sitio** (la columna, las hojas, los diálogos), en los cuatro
tamaños y con datos difíciles (mesas abiertas horas, nombres largos, importes grandes).

## 9 · La entrega 3 · Vender: Cobrar y la venta rápida

En `el-rediseno-del-tpv-vender`, sin migración ni API. **El aspecto es el de la maqueta; lo que hace
cada pantalla, el de hoy** (Richi, 4-dic).

**Cobrar** (desde la mesa, desde la columna del plano o desde la venta rápida):

- Una **ventana de cristal en el centro**, con un velo detrás; en el móvil, **una hoja que sube**. La ✕,
  tocar fuera o Escape hacen lo que hacía «Volver»: no cobran nada.
- Arriba, «A cobrar» y la cifra grande. **La cuenta va plegada** («La cuenta · 8 platos» con su total) y
  se abre al tocarla; al dividir por platos se abre sola, para tocar lo que paga cada uno.
- **Las formas de pago, en tarjetas con su color y su icono**: Efectivo, Tarjeta, Bizum, Cheque y
  Dividir. En el comandero, la tarjeta primero, como hoy.
- **Todo lo de dentro, igual**: los billetes y el cambio, la propina, el datáfono, el Bizum, el cheque,
  dividir (a partes iguales, por platos, efectivo y tarjeta), sin internet, el cobro a medias y abrir la
  caja antes de cobrar (la ventana se ensancha para los billetes). Cobrar el efectivo que deja el
  comandero va en la misma ventana.

**La venta rápida**:

- En la caja y la tablet tumbada, **la carta a la izquierda** (la misma de la mesa) y **el pedido a la
  derecha**: el rayo y «Venta rápida», «Aquí | Llevar», las líneas con − y +, «Vaciar», el nombre y
  pasar a una mesa, el total y **Efectivo · Tarjeta · Bizum** de un toque.
- En la tablet de pie y el móvil, la carta a pantalla y **abajo una barra con el total y «Cobrar»**, que
  abre el pedido en una hoja.
- La venta a medias, el nombre, pasar a una mesa y el «A la caja» del comandero, como hoy.

**Lo que decidió la IA al construirla** (lo lógico no se pregunta):

1. **El botón de cobrar se queda pegado al pie de la ventana**: con los billetes y la propina, en una
   pantalla de 768 de alto se salía por abajo.
2. **«Vaciar»**, que está en la maqueta, quita lo ticado sin cobrar: lo mismo que quitar las líneas una a
   una.
3. **No se ponen «+ Nota» ni «⋯» (repetir el último, descuento)** de la maqueta: hoy no existen en la
   venta rápida, y los descuentos están aplazados (R3 · 2 · 2).
4. **Los nombres largos van en dos líneas** en el pedido y en la venta a medias, nunca cortados.
5. **«Nombre o número» y «Pasar a una mesa» dicen «Nombre o nº» y «Pasar a mesa»** donde no caben enteros
   (por debajo de 1280 de ancho); el botón sigue llamándose entero para quien no ve.
6. **En el móvil, lo que dice el pie sale en la barra** («Cobrado. Otra venta.», «Primero cobra la venta
   a medias…»), y si algo falla se abre la hoja para verlo: el pie está dentro de la hoja, cerrada.
7. **El título de Cobrar es el de hoy** («Cobrar · Mesa 1», «Cobrar · Barra»), no el «Venta rápida» de la
   maqueta: es el nombre de la cuenta, y cambiarlo sería cambiar lo que hace.
8. **Las pantallas de «cobrando» de Estook Pay** (la tarjeta que se acerca) son de Pay · 2 · 2, no de esta
   entrega.

**Revisado** en 1280 × 800, 1024 × 768, 768 × 1024 y 390 × 844, en oscuro y en claro, con datos
difíciles: una mesa de 8 con 376,60 € y 8 platos de nombre largo, una venta a medias, efectivo con
cambio, tarjeta, Bizum, dividir y pasar a una mesa.

**Lo que quedaba del rediseño:** la **4 · La entrada**, en la sección 10.

## 10 · La entrega 4 · La entrada, Ajustes y la letra

En `el-rediseno-del-tpv-la-entrada`, con la migración 0153 y la API. **El aspecto es el de la maqueta; lo
que hace cada pantalla, el de hoy** (Richi, 5-dic: «solo cómo se colocan y se ven»).

**La entrada** (la puerta del TPV):

- A la izquierda, el local y el aparato, «En línea», **la hora grande**, la fecha, el saludo y cómo va la
  sala («2 mesas abiertas · 2 cosas por hacer»). Los cobros que dejó un camarero, en sus filas con «Cobrar».
- Abajo, **cuatro tarjetas para no dejarlo vacío** (Richi: «para dar más info»): **la caja** (abierta desde
  qué hora y quién), **han fichado**, **conectados** (los aparatos que laten, y si una impresora no responde
  o no tiene papel) y **las reservas de hoy** con la próxima. En el comandero, la sala y las reservas. Van
  las cuatro en fila, en dos o en una, según quepan.
- A la derecha, **«Acceso al terminal»**: Entrar al TPV (en naranja), Venta rápida y Caja · Tickets ·
  Fichar. El PIN sale en la misma columna, con «Volver».
- Lo de las tarjetas lo trae **el latido del aparato** (`deUnVistazo`), sin pedir nada más. Quién abrió la
  caja sale de una función nueva, **`estook.quien_abrio_la_caja`** (migración 0153): el sistema no ve la
  tabla de personas.

**La letra** (Richi: «pequeño, mediano y grande… la pequeña es la predeterminada»):

- El TPV tiene **su propia letra: Pequeña · Normal · Grande**, en «Tú» y en Ajustes › Este aparato. De
  fábrica, la pequeña. Antes seguía la de Estook.
- Las pantallas de cristal tenían **tamaños fijos en píxeles, que no crecían con la letra**: ahora crecen
  todos (`letra-[…]`). Las columnas de ancho fijo (el pedido, la columna de la sala, la carta, Reservas y
  Ajustes) crecen con ella, sin encoger por debajo del diseño.
- **La barra de arriba mide si cabe**. Si no, quita por orden el nombre junto a las iniciales, el título
  junto al símbolo, los dibujos de los sitios y la palabra «Fichar» junto a su reloj. Nunca quita un botón.

**Ajustes**: en la caja, **la lista a la izquierda** («Este aparato» arriba, los tres grupos con su cifra
en corto y, al pie, Colores y Declaración) y **lo elegido a la derecha**; sin elegir nada, «Este aparato».
Por debajo de 1024, la lista y, al tocar, el apartado a todo el ancho con «Todos los ajustes». En el
comandero, solo **«Tu sesión»**: cambiar de persona, el tema, la letra y que lo demás se cambia en la caja.
Lo de dentro de cada apartado, igual que hoy.

**Lo que decidió la IA al construirla** (lo lógico no se pregunta):

1. **Sin buscador** en Ajustes, como dijo Richi («por ahora no es necesario»).
2. **«Colores» sale solo al pie**, como en la maqueta, y no también en El servicio.
3. **En la lista, la cifra corta de la maqueta** («1 zona», «46», «Encendidas», «2 min»). La línea larga de
   antes ya está dentro de cada apartado.
4. **«Cambiar de persona» y «Desvincular» hacen lo de hoy**: volver al PIN, e ir a la ficha del aparato,
   que pide confirmar.
5. **Sin «Bloquear» aparte en el comandero**, aunque la maqueta lo tiene: hace lo mismo que «Cambiar de
   persona».
6. **Nada se corta con «…» y no baja de línea ni un botón, ni una cifra, ni una etiqueta corta.** Un nombre
   largo o una frase que explica algo sí pueden ir en dos líneas, enteros. Se quitaron los cortes de
   Reservas, Aparatos, la web de reservas, el título de la venta rápida, la comanda, los avisos, Productos y
   la barra de abajo. Lo que va con «·» baja a trozos enteros: nunca un «· 4» solo en su línea.
7. **En la mesa, «sin impresora» se quita si no cabe en su botón**: lo apagado ya se ve y el porqué va en
   la etiqueta. La línea de comensales baja entera, no a media frase.
8. **«La caja» de Ajustes va en dos columnas solo si caben con la letra elegida**; las opciones de «Cocina y
   barra», igual (una debajo de otra si no caben).
9. **La baldosa del producto crece si el nombre entero no cabe**: el nombre va debajo de las iniciales, ya
   no encima, y no se corta (antes, dos líneas y «…»). En el móvil, con la letra grande, la carta va en dos
   columnas en vez de tres.
10. **En Colores, los minutos van junto al nombre** cuando la fila es estrecha; a la derecha, la frase
    quedaba en cuatro líneas. Los avisos que flotan crecen con la letra y no se montan en «Ahora».

**Un fallo que había en `main`** (de la entrega 3): en el móvil, Cobrar desde la hoja del pedido (la mesa y
la venta rápida) se abría **debajo** de la hoja y no se veía. Ahora la hoja se aparta mientras se cobra y
vuelve al cerrar Cobrar.

**Revisado** con las tres letras en 1280 × 800, 1024 × 768, 768 × 1024 y 390 × 844 en la caja, y en 768 y
390 en el comandero: la sala, la mesa, Cobrar, la venta rápida, Tickets, Reservas, Fichar, Agotados, la caja, el
editor de la sala, la entrada, el PIN y cada apartado de Ajustes. Cada pantalla se repasó en el navegador
con un recorrido que avisa de lo que se corta, se sale o baja de línea (no queda como prueba del repositorio).

**Con esta entrega, el rediseño del TPV de cristal está entero.** Lo siguiente es Estook Pay · 2 · 2.

## 11 · El repaso del 6-dic

En `el-rediseno-del-tpv-el-repaso`, sin migración; **la API se despliega** porque cambian las plantillas de
la sala (`packages/dominio`). Richi, tras la entrega 4: «hay muchas cosas a arreglar del diseño… pon a
prueba como trabajador el TPV». Lo que hace cada pantalla sigue siendo el de hoy, salvo lo que él pidió.

**Lo que pidió Richi:**

1. **El móvil, en vertical; la tablet, en horizontal.** Si se gira al revés, una pantalla encima lo dice
   («Gira el móvil», «Gira la tablet») sin perder lo de debajo; instalada en Android, además, el aparato no
   gira. Solo en aparatos táctiles: el PC, la caja para Windows y las pantallas de cocina y barra, no.
2. **Las formas de pago, en Ajustes**: un apartado nuevo, **«Formas de pago»** (grupo El dinero), con
   efectivo y tarjeta siempre, Bizum y cheque restaurante para encender, y las propinas en efectivo. Antes
   iban escondidas dentro de «La caja». Se guardan igual que antes (mismo comando).
3. **El ratón sobre una mesa ya no la mueve**: en vez de agrandarse, la rodea un anillo. Nada se desplaza.
4. **En el móvil, Tickets va arriba**, entre la campana y la persona; la barra de abajo queda en tres.
5. **El editor de la sala**: las mesas, iguales que en la sala (el mismo cristal); la paleta, con el dibujo
   de cada pieza; una barra o una columna **puestas de lado llegan al borde derecho**; fuera **pared, puerta
   y planta** (las plantillas ya no las traen; las que tenga un local se ven y se pueden borrar); el texto
   de la columna ya no se sale.
6. **«Recomendados» cabe** en la columna de categorías: la columna crece con la letra y la palabra larga
   se parte bien.
7. **«Ahora» no dice «Todo en orden» si hay algo pendiente**, y un plato que pasa del tiempo de la cocina
   sale primero, en rojo, en **«Con retraso»**, con los minutos que lleva («25 min en cocina»).
8. **Dividir en el móvil**: las cuatro formas de pago de cada parte van en una rejilla que cabe (dos y
   dos), y los botones de Tickets y facturas, en dos columnas.
9. **La venta rápida en el móvil**: fuera «Aquí | Llevar»; **«Para llevar»** es un botón más, con su dibujo,
   junto a «Nombre o nº» y «Pasar a mesa».

**La entrada** (Richi: «no hagas fichas enormes si no hay tanto texto»): las cuatro tarjetas son
compactas, con el dibujo a la izquierda y el título, la cifra y el detalle al lado; el detalle va en dos
renglones como mucho. Con más de cinco fichados, un círculo «+3» dice que hay más. El teclado del PIN ya no
se estira a todo el ancho en las pantallas grandes.

**Lo que se arregló al probarlo como camarero** (abrir mesas, pedir, mandar, cobrar y dividir en los cuatro
tamaños):

- «Sin fichar» y «No has fichado la entrada» tenían el aspecto de antes: ahora, de cristal, como la puerta.
- El aviso de «Descarga la caja» para imprimir, de cristal y con «Ahora no».
- Con la columna «Ahora» a la vista (de 1024 en adelante), los avisos de efectivo pendiente y de las seis
  horas ya no flotan encima: están en la columna y en la campana.
- En las mesas pequeñas del móvil, la pastilla, la exclamación y la campana van dentro de la mesa y ya no
  chocan con la de al lado.

**Lo que decidió la IA:**

1. **Bloquear el giro, sí**: un TPV se usa siempre igual, y así cada pantalla se diseña para una forma.
   Se avisa en vez de girar a la fuerza porque solo Android instalado deja bloquearlo.
2. **El cheque restaurante no sale en la venta rápida**, como hasta hoy: es para comidas en el local.
3. **Lo que se queda para otra entrega**: Abrir caja con su aspecto de antes (en 1366 × 768 su botón queda
   bajo el borde y hay que bajar), el asa de girar del editor se corta si la pieza toca el borde de arriba, y
   «Sale en un hueco» puede caer encima de una mesa. **Ajustes que aún no hay**: el texto de arriba y de
   abajo del ticket y los descuentos (R3 · 2 · 2, aplazados).

**Revisado** en 1366 × 768, 1024 × 768, 820 × 1180 (para ver el aviso de girar) y 390 × 844, en la caja y en el comandero, con
la cocina en pantalla y el rojo a los dos minutos para ver el retraso.
