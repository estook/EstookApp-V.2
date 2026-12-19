# 0198 · Un plato, una fila: lo del local y lo de Uber, juntos

**Fecha:** 19 de diciembre de 2026
**Estado:** **construida en su rama** (`un-plato-una-fila`), **sin migración**.
**Sale de:** lo que vio Richi en el Panel de IKATZ: en «Lo que más sale», «Chuleton a la brasa» salía dos veces
(22 vendidas sin foto y 18 con foto). «Es el mismo plato: no tiene que haber duplicidades, y sin romper otras
cosas ni lo que resta del almacén».
**Cierra** el punto 5.11 de la [0193](0193-lo-vendido-por-las-plataformas.md) (el pedido de Uber que salía como si
fuera un plato).

## 1 · Lo que pasaba

1. **No se duplicaba nada: el plato estaba partido en dos.** Al aceptar un pedido de Uber o de Glovo, la cuenta
   guarda cada plato **solo con su nombre**, a 0 €, y el dinero del pedido en una línea aparte (0183). El Panel junta
   por plato, y a lo que no decía de qué plato era le hacía una fila suya: sin foto, sin sección y sin lo que cuesta.
   **Las 22 y las 18 son ventas distintas: 40 chuletones.**
2. **El total vendido estaba bien** y **el almacén también**: cada venta cuenta una vez y baja una vez.
3. **Lo que sí estaba mal**, además de la fila repetida: ese plato salía con 0 € en lo que factura; «Pedido de Uber
   Eats · #…» salía como un plato más, uno por pedido; y el porcentaje de cada plato contaba esos pedidos.
4. **Es de la estructura**, no de ese plato: le pasaba a todo lo vendido por una plataforma.

## 2 · Lo que se hizo

1. **Una sola pieza dice qué plato es cada venta** (`servidor/aplicacion/que-plato-es.ts`), por este orden: el plato de
   la línea; el que bajó del almacén al aceptar el pedido (0193); y, si no, **el que se llama igual en la carta**, que es
   uno solo: en un local no puede haber dos platos con el mismo nombre.
2. **El dinero del pedido va en sus platos**, con la misma cuenta que ya hacía «Por producto» (0193). Cada plato dice lo
   que factura y lo que deja de verdad, y el pedido deja de salir como si fuera un plato.
3. **Se hace al leer.** No se escribe nada: ni lo vendido, ni el almacén, ni un ticket cambian. Por eso vale también
   **para lo que ya se vendió**, sin migración.
4. Lo usan **«Lo que más sale» y «Por secciones»** del Panel, **Servicio › Información** y **Ventas › Por producto**.
5. **Salió otro fallo al mirarlo**: borrar de la Carta un plato ya vendido acababa en un error sin explicar. La base no
   lo deja, y hace bien: perdería sus ventas. Ahora lo dice y propone **archivarlo**.

## 3 · El efecto rebote: lo que se miró

- **Lo vendido en total, por hora, por canal, las semanas y el cierre**: suman las líneas tal cual, y no se tocan. Hay
  prueba de que el total sube justo lo de la mesa y lo de Uber.
- **El almacén**: no se toca; hay prueba de que el pedido baja una vez.
- **La cocina, el TPV y el tablero de Para llevar**: leen la línea de la cuenta, que sigue igual (0193, 5.6).
- **Empleados y «los que más tardan»**: ya juntaban por el nombre.
- **Las bebidas**: un pedido de una plataforma va entero a la cocina; que algo es una bebida lo dice su sección. Así un
  vino de Uber no se cuela en «Lo que más sale», que es solo de platos.
- **La desviación**: «platos sin escandallo» los junta por su nombre; el food cost no cambia.

## 4 · Lo que decidió la IA, para que Richi lo mire

1. **No se cambió lo que se guarda al aceptar el pedido**: poner el plato en la línea tocaría la cocina y el TPV, y no
   arreglaría lo ya vendido.
2. **Un artículo escrito a mano que se llama como un plato de la carta cuenta con ese plato.**
3. **Si Uber no dice qué plato es y se llama igual**, cuenta con él y cuesta lo que las demás ventas de ese plato; si no
   hay ninguna, el coste no se inventa. **Del almacén no baja**, como hasta ahora: solo baja lo que Uber dice cuál es.
4. **«Lo más pedido» de la carta online sigue contando solo lo pedido en el local.**
