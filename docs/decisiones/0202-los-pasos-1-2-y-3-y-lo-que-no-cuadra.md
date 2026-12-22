# 0202 · Los pasos 1, 2 y 3, y lo que no cuadra en el almacén

**Fecha**: 22-dic-2026 · **Estado**: las maquetas de los tres, **aprobadas por Richi**; el paso 1, construido · **Sin migración, con la API**

Sale de la [0201](0201-el-camino-hasta-vender.md) (apartado 8) y de la [0199](0199-la-lista-del-19-dic.md) (apartado 27, la B y la C).

## 1 · Lo que aprobó Richi

[Una sola página](../maquetas/los-pasos-1-2-y-3.html) con las pantallas de los tres pasos, en móvil y en ordenador. «Manos a la obra, todo tal cual», y
«si ves mejoras, hazlas; que todo sea sencillo, lógico e intuitivo». Y las tres dudas:

1. **El resumen de horas del mes: sí.** En el paso 3.
2. **Un gerente puede subir su propia nómina: sí**, solo el documento.
3. **Cambiar o anular unas vacaciones aprobadas con el acuerdo de la persona: sí.**

Son tres entregas seguidas, cada una con su pull request. Lo de abajo es la primera.

## 2 · «No cuadran», con su porqué y su botón

Un producto en negativo **no está agotado**: falta algo por apuntar, o hay algo mal apuntado. El almacén **sigue bajando al cobrar** y sigue dejando vender
lo que dice que no queda (Manifiesto 28).

- **Dónde**: una línea en «Hoy» («6 productos no cuadran») y una tarjeta roja en Almacén › Resumen, con la foto, la causa corta y cuánto falta.
- **Una sola causa, la más probable, en este orden**: un pedido sin recibir, una salida desproporcionada, nunca contado, un escandallo que resta de más,
  una compra que se hace esperar y, lo último, que esté mal contado. Arreglada una, si sigue en negativo sale la siguiente.
- **En su ventana**, la cuenta en barras desde la última vez que se contó, la causa, su botón, y «Es otra cosa» plegado.
- **Nadie ve lo que no arregla**: un cocinero ve cuánto falta y puede contar; lo de pedidos y compras le dice «Lo arregla quien lleva el almacén», y
  **el servidor no le manda** ni el proveedor, ni el pedido, ni el plato.
- **Un local que empieza** (cinco o más sin contar nunca) ve un solo aviso: «Haz tu primer inventario».
- **«Bajo mínimo» deja de contar los negativos**, en su lista, en su cifra y en el aviso de la mañana: era la misma confusión. En «Todo» siguen
  marcados «En negativo».

**Los umbrales** están en `packages/dominio/src/no-cuadra.ts`, con sus pruebas. Una salida tiene que sacar más de lo que constaba, ser cuatro veces lo normal (o
diez veces lo que había, sin nada con qué comparar) y que sin ella no haya negativo. Un plato, cuatro veces lo que restan los demás y al menos 400 g. **Sin nada
con lo que comparar, no se acusa a nadie.** Y **lo de antes del último recuento no se mira**: ya lo corrigió quien contó.

## 3 · Que nada cuente dos veces

**Una compra que llegó antes de contar y se registra después.** Antes de registrarla, Estook mira si algo de lo que trae se contó desde el día en que llegó, y
pregunta «¿Ya estaba cuando contaste?», producto a producto, enseñando cómo quedaría. Contado un día después, viene en «Sí»; el mismo día, en «No», porque no
se sabe qué fue antes. Sirve en los tres sitios donde se registra: de un pedido, con una foto y a mano.

- Con «Sí», la compra, su factura y su precio se guardan igual, y el almacén no sube. **En el libro quedan dos líneas**: la entrada, con su coste, y su
  corrección, «Ya estaba al contar el…». Nada se borra ni se esconde.
- **El servidor lo comprueba**: si se le dice que ya estaba algo que no se contó, entra como siempre.
- **Lo gastado de verdad y el food cost cuentan esa compra donde se contó**, y no donde se apuntó; y la corrección no es género gastado, ni sale de ningún lote.

**Contar con mesas abiertas.** «Hay 4 mesas sin cobrar»: lo que están tomando ya no está en la cámara, y se restará al cobrar. **Avisa y no para.** Solo
sale donde lo vendido baja del almacén, y con algo ya mandado.

## 4 · El pedido por WhatsApp, con su PDF

- **«Por WhatsApp»**, en verde, abre el chat del proveedor con el pedido escrito, como hasta hoy.
- **«WhatsApp con el PDF»**, solo en el móvil: comparte el PDF y el texto, y el chat lo elige la persona. WhatsApp no deja abrir un chat concreto con un
  fichero puesto.
- **El texto se copia también**: si WhatsApp lo deja fuera al llevar un fichero, se pega. **Hay que verlo en un Android y en un iPhone de verdad.**
- El PDF **se hace al pulsarlo**, no al abrir la ventana: cada uno cuesta. Si tarda y el móvil pide otro toque, el botón dice «El PDF está listo: enviarlo».

## 5 · El efecto rebote, mirado

- **`almacen_hoy`**: lo leen el Resumen, «Hoy», tres widgets del Panel y el aviso de bajo mínimo del reloj. Los negativos salen de «atención» y van aparte.
- **La cifra «Bajo mínimo»** tiene que dar lo mismo que la lista: las dos usan ahora `leFalta`, del dominio.
- **Las dos líneas de la compra ya contada**: el consumo diario (del que salen el pedido sugerido y «se agota»), los lotes, la desviación, el food cost, la
  cifra de compras y lo que no cuadra.
- **En cualquier orden**: la web se publica antes que la API. Con la API de antes no sale la tarjeta ni se pregunta nada, y se registra como siempre.
- **No se toca** nada de cobrar, de tickets ni de facturas.

## 6 · Lo que decidió la IA, para que Richi lo mire

1. **«¿Ya estaba?» también se pregunta si se contó el mismo día**, con «No» puesto. La maqueta solo enseñaba el día de después.
2. **«Bajo mínimo» ya no cuenta los negativos** (apartado 2).
3. **Lo que se mide en gramos se cuenta en kilos** en «¿Cuánto hay?».
4. **«Necesita tu atención» y «Caduca esta semana» llevan foto**, y las tarjetas del Resumen, su icono de color. Lo que hacen es lo mismo.
5. **Contar un solo producto** desde «No cuadran» no avisa de las mesas abiertas: es una corrección suelta.

## 7 · Qué vigilar

Que una causa se repita mucho y no sea la buena: los umbrales están para afinarlos con IKATZ. Y el texto junto al PDF en cada móvil.
