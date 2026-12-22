# 0203 · Movimientos y Ventas, aparte; y que un año no pese

**Fecha**: 22-dic-2026 · **Estado**: aprobado por Richi en [su maqueta](../maquetas/los-pasos-1-2-y-3.html), y construido · **Migración 0179, y con la API**

Es la D de la [0199](0199-la-lista-del-19-dic.md) (punto 19 y apartado 27). Lo que aprobó Richi, en la [0202](0202-los-pasos-1-2-y-3-y-lo-que-no-cuadra.md), apartado 1.

## 1 · Dos pestañas donde había una

Con Estook TPV, cada plato cobrado resta varios productos: cientos de líneas al día que tapaban lo que alguien hizo a mano. Almacén › Movimientos queda en
**Inventario · Movimientos · Ventas · Consumo**.

- **Movimientos**: lo que entra, lo que sale, lo que se tira y lo que se corrige. **Ni una venta.** Cada línea, con la foto del producto, el dibujo y el color
  de lo que pasó, por qué, quién, a qué hora y cuánto quedó. Se filtra por Entradas, Salidas y Ajustes, y se busca en todo el tramo.
- **Ventas**, de hoy, de ayer, de los últimos 7 días o de los últimos 30:
  - **Por producto**: una fila por producto, «4,2 l en 63 platos», y al tocarla, en cuáles. Delante, lo que más dinero se lleva.
  - **Por cobro**: cada mesa, con lo que restó. Es lo que ya había.
- **Lo anulado y lo que se cobró de más no cuentan**; lo que salió mal y se devolvió, sí: se cocinó.
- **Quien no ve precios** ve cuánto y en cuántos platos, y **el servidor no le manda ni un euro**, ni en el orden de la lista.
- **Lo vendido a mano**, sin pasar por Estook TPV, sigue en Movimientos: es una salida que apuntó alguien.
- **Las direcciones de antes** siguen llegando a su sitio.

## 2 · Lo medido, con un local de un año

40 tickets al día durante 365 días: 14.600 tickets y 232.000 líneas en el libro del almacén. En una base en memoria, en el ordenador de Richi: **sirve para
comparar, no es lo que tardará en producción**. Los tiempos, en segundos.

| Qué se abre                            | Antes                 | Ahora              |
| -------------------------------------- | --------------------- | ------------------ |
| **Tickets y facturas**, hoy            | no acababa en 45      | 0,21               |
| Tickets y facturas, 30 días            | no acababa            | 1,1                |
| Almacén › Resumen                      | 2,78                  | 0,21               |
| Productos                              | 2,82                  | 0,21               |
| Hoy                                    | 2,77                  | 0,26               |
| Inventario                             | 2,37                  | 0,21               |
| Negocio › Ventas, por producto         | 2,52                  | 0,39               |
| Movimientos, 3 meses                   | 0,69 (con las ventas) | 0,17               |
| Ventas del almacén: hoy · semana · mes | —                     | 0,08 · 0,13 · 0,35 |

**Por qué tardaban**, y son dos cosas:

1. **«Lo que hay» leía el libro entero** para quedarse con la última línea de cada producto. Ahora lee esa línea.
2. **La regla de quién ve un ticket repasaba todos los tickets de todas las empresas** cada vez que se miraba algo suyo. Habría ido a más con cada cliente. Ahora
   se pregunta una vez qué locales ve la persona, y se busca solo lo suyo.

**Lo que crece**: unos **210 MB por local y año**. El 60 % es el libro del almacén (127 MB); después, los platos de las mesas (18), los tickets (16), los platos que ya
bajaron (15) y los de cada cobro (12). **No se borra nada**: el libro es lo que explica el almacén, y los tickets se guardan por ley. Con 8 GB en el plan Pro caben unos 38
años de local; lo que cuesta de verdad se mira en la mudanza (Plan, M27).

## 3 · La seguridad, mirada

- **La 0179 no cambia quién ve qué, ni toca un ticket, un cobro o una línea del libro**: es la misma respuesta, preguntada por su índice.
- **Comprobado persona a persona**, contra la regla de antes: los documentos, su registro, sus envíos, sus rectificaciones, sus canjes y sus anulaciones; los
  platos de cada cobro; y lo que hay de cada producto (`que-un-ano-no-pese.prueba.ts`). La misma prueba no deja que vuelva la forma lenta.
- **En cualquier orden**: la web, la API y la migración funcionan aunque falten las otras. Con la API de antes, Ventas enseña lo de «Por cobro».

## 4 · El efecto rebote, mirado

- **`existencias`** la leen Hoy, el Panel, todo el Almacén, Compras, el pedido sugerido y la carta: la misma respuesta, columna a columna.
- **Las 14 reglas de facturación** que dependían del documento, y la de los platos de cada cobro: las leen Tickets y facturas, el cierre de caja, Negocio › Ventas y el envío
  a Hacienda, que entra como el sistema y ve todo, como antes.
- **`mis_movimientos`** la usa también la ficha de «No cuadran»: gana la foto, la categoría y el motivo de la merma, y no pierde nada.
- **Las pestañas** se estrechan en los móviles de menos de 360 px, en todas las apps, para que quepan cuatro sin deslizar.

## 5 · Lo que decidió la IA, para que Richi lo mire

1. **«Movimientos» conserva su dirección de siempre** (`historial`): lo guardado en favoritos sigue valiendo.
2. **En el móvil, cada movimiento dice también quién y a qué hora.** La maqueta solo lo enseñaba en el ordenador.
3. **«Hasta dónde se mira» es una pastilla que se despliega**, como en la maqueta, y no una fila de botones.
4. **Dentro de cada producto, «Ver el producto»** abre su ficha.
5. **En «Por cobro», lo que vuelve al almacén** (un ticket anulado, algo cobrado de más) va en verde y con un «+».

## 6 · Qué vigilar

Que «Ventas» diga lo mismo que la barra de verdad: si un producto baja demasiado, su escandallo tiene mal una cantidad, y se ve abriéndolo.
