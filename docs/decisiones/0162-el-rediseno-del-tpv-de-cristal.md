# 0162 · El rediseño de Estook TPV, de cristal: la maqueta aprobada y sus entregas

**Fecha:** 4 de diciembre de 2026
**Estado:** la maqueta, aprobada por Richi el 4-dic tras cuatro vueltas («genial, hazlo»). Se
construye por entregas; **la 1 · La sala, hecha el 4-dic** en la rama `el-rediseno-del-tpv-1`
(migración 0151). **La 2 · 1**, los estados de la mesa y los pases, en la
[0163](0163-los-estados-de-la-mesa-y-los-pases.md), que cambia sus colores, «¿Cuenta?» por «Cobro» y
«Extra» por P3. **El repaso del 4-dic** (sección 6), en la rama `el-rediseno-del-tpv-repaso`: el
plano que llena su sitio y la barra de arriba simétrica en la caja.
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
