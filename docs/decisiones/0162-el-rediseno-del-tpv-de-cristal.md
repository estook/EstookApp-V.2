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

**Lo que queda del rediseño:** la **4 · La entrada** (la puerta, el PIN y Ajustes con su barra lateral).
