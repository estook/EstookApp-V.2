# 0185 · El IVA de cada plato, las bebidas en su sitio y la carta online

**Fecha:** 13 de diciembre de 2026
**Estado:** **aprobada el 13-dic, con sus cuatro maquetas** («ok quedan aprobadas»); **la 1 · 1, en producción** (#272, migraciones 0163 y 0164, API 160/441, comprobado el 13-dic); **la 1 · 2, en producción** (#273, sin migración; apartado 10); **la 1 · 3, hecha en su pull request** (14-dic, migración 0165; apartado 11); **la 1 · 4, hecha en su pull request** (18-dic, sin migración; apartado 12). Richi dio el visto bueno a la idea el 13-dic
(«manos a la obra») tras la auditoría de cómo se añaden las bebidas, los cafés y las copas; pidió además
adelantar la carta online y meter «Para llevar» en la venta rápida con su IVA. Ese mismo día añadió: **quitar
Canales de la Carta**, **Análisis** arriba en el móvil y **el alta del almacén por pasos**, «ordenado y
bonito». En la segunda vuelta (13-dic) contestó las preguntas y pidió seis retoques, ya en las maquetas: quién
lo usa con sentido, las cantidades en la medida que se elija, el IVA plegado en la venta rápida, el tablero de
Glovo como estaba, los cafés y las copas siempre al final y los botones de la carta online con su interruptor.
Va antes de
Glovo · 2, que la necesita ([0184](0184-m29-glovo-los-pedidos.md), apartado 3).
**Maquetas:**

- [`m29-el-iva-de-cada-plato.html`](../maquetas/m29-el-iva-de-cada-plato.html): qué es cada cosa y su IVA.
- [`las-bebidas-en-su-sitio.html`](../maquetas/las-bebidas-en-su-sitio.html): la Carta partida y las bebidas.
- [`la-carta-online.html`](../maquetas/la-carta-online.html): la carta online con cuatro diseños.
- [`el-producto-nuevo-del-almacen.html`](../maquetas/el-producto-nuevo-del-almacen.html): el alta del
  almacén en tres pasos.

## 1 · Lo que pasa hoy

- **Todo sale al 10 %**, también una cerveza o un refresco para llevar, que van al 21 %
  ([lo investigado](../legal/lo-investigado.md), A11). El plato (`estook.plato`) no sabe qué es para
  Hacienda, y `elTipoDeRestauracion` (`servidor/aplicacion/desviacion.ts`) pone el mismo tipo a todas las
  líneas.
- **Cuatro fallos que nadie había visto** (Richi, 13-dic: «arréglalos»):
  1. **Los cafés y las copas salen con las bebidas** en la cuenta de la mesa: `losGruposDeLaCuenta`
     (`apps/tpv/src/logica/laCuenta.ts`) junta todo lo de la barra en «Bebidas».
  2. **Un producto dado de alta a mano en el almacén cuenta como comida**: `NuevoProducto.tsx` propone el
     IVA de compra con `categoriaFiscal ?? 'alimento'`, así que una botella de ron dada de alta a mano
     propone el 10 % en vez del 21 %.
  3. **Las categorías del almacén están mezcladas**: comida, bebidas y artículos de limpieza en una sola
     lista, «Bebidas sin alcohol» junta aguas, refrescos y zumos (que no tienen el mismo IVA), y «Bebidas con
     alcohol» no existe en todos los locales.
  4. **El catálogo de referencia tiene tres bebidas mal** (migración 0021): la **cola sin azúcar** y la
     **cerveza sin alcohol** están como «refresco sin azúcar» (10 %), y van al 21 %: la cola zero lleva
     edulcorante y la cerveza sin alcohol lleva algo de alcohol (A29 y A30). **La horchata** está como
     «refresco con azúcar» (21 %) y va al 10 %: tiene su propia norma y no es refresco (A30, V1511-21; lo
     encontró Richi).

## 2 · Lo comprobado en la ley (13-dic)

Entero en [lo investigado](../legal/lo-investigado.md), A28 a A31, con sus enlaces. En corto:

| Qué                                                                                              | En tu local | Para llevar y reparto | De dónde sale                                   |
| ------------------------------------------------------------------------------------------------ | ----------- | --------------------- | ----------------------------------------------- |
| Comida elaborada (también el bocadillo y la tostada)                                             | 10 %        | 10 %                  | Art. 91.Uno.2.2º y 91.Uno.1.1º; V2254-22        |
| Pan y básicos sin elaborar (pan, queso, huevos, fruta, verdura, legumbres, aceite de oliva)      | 10 %        | **4 %**               | Art. 91.Dos.1.1º; resolución DGT de 24-feb-2025 |
| Bebida sin alcohol (agua, café, infusión, zumo sin azúcar, batido de leche, horchata, granizado) | 10 %        | 10 %                  | Art. 91.Uno.1.1º; V0090-21 y V1511-21           |
| Refresco o zumo con azúcar o edulcorante añadido                                                 | 10 %        | **21 %**              | Art. 91.Uno.1.1º b; V0090-21                    |
| Bebida con alcohol, **por poco que lleve**                                                       | 10 %        | **21 %**              | Art. 91.Uno.1.1º a; V3595-16                    |
| Otro artículo (una camiseta, un táper)                                                           | 21 %        | 21 %                  | Art. 90.Uno                                     |

**El pan** (la pregunta de Richi, «puedes pedir pan y comprarlo, ¿no tiene nada que ver?»): sí tiene que
ver. **El pan que acompaña al plato** es parte del servicio de restaurante: 10 %. **El pan que se compra
para llevar**, o que va como línea suelta en un pedido a domicilio, es venta de pan: 4 %. Un bocadillo, una
tostada o un pan con tomate ya son comida elaborada (10 %), y la bollería no es pan (10 %).

## 3 · Lo que se propone (maqueta 1)

1. **Al crear, lo primero: «¿Qué es?»** Comida · Bebida · Otro artículo. En la Carta y en el almacén.
2. **Seis tipos para Hacienda**, cada uno con su color, siempre el mismo: los de la tabla de arriba.
   **Estook lo propone solo**: por el tipo de bebida, por lo que lleva (solo en las bebidas: un pollo al vino
   sigue siendo comida) o por el nombre. **El dueño lo cambia con un toque.**
3. **Lo dudoso, «Por revisar»**, en ámbar: la tabla de quesos (¿elaborada o queso sin más?), la limonada de
   la casa (¿lleva azúcar?), la kombucha (¿tiene alcohol?). **Mientras no se revise, el tipo más alto**: si
   Estook se equivoca, que sea a favor de Hacienda.
4. **El IVA lo decide cómo se vende**, no el camarero: **en la mesa y en la barra, todo al 10 %**; en **Para
   llevar, Uber, Glovo y Just Eat**, cada línea con el suyo. También en la caja sin internet y en los
   informes.
5. **El menú para llevar reparte su precio** en proporción al precio de carta de cada plato (art. 79.Dos,
   A31): el menú burger de 10 € sale en el ticket como hamburguesa al 10 % y tercio al 21 %. **Igual los
   descuentos y los pagos a medias.**
6. **El ticket lleva una letra por tipo** en cada línea (A, B, C) y el desglose por tipo, que ya sabe hacer el
   motor (`elDesglose`, «una línea por impuesto y tipo»). **Lo emitido no se toca**: los tickets de antes
   siguen como salieron.
7. **La venta rápida, con «En el local | Para llevar»** (Richi, 13-dic): un toque, sin pedir nombre. **En el
   local** (se lo toma en la barra o en una mesa), todo al 10 %; **Para llevar**, cada producto con su IVA.
   **La comanda, limpia, como hoy**: el IVA no sale en cada línea, sino **plegado encima del total** («Ver el
   IVA», con su flecha): la base y cada IVA con la letra del ticket (Richi: «una flecha arriba del precio
   tipo desplegable»). **Al cobrar, el botón vuelve a «En el local»** y la pantalla sigue en Venta rápida para
   la siguiente venta, y **«Pasar a mesa» se apaga** con Para llevar (lo que se lleva no se pasa a una mesa).
   Es el control que ya tenía la maqueta del rediseño ([0162](0162-el-rediseno-del-tpv-de-cristal.md)) y se
   quitó en la [0181](0181-m29-1-1-para-llevar-del-local.md) porque entonces no cambiaba el IVA. **El tablero
   «Para llevar del local» sigue** para los pedidos con nombre y hora.
8. **El almacén, en tres grupos**: Comida (Verduras, Carnes, Pescados…), Bebida (**Aguas, Refrescos,
   Zumos, Cervezas, Vinos y cava, Licores y destilados, Café e infusiones**) y Otro artículo. La categoría
   propone el tipo; el IVA de compra sale de él y no cambia con el modo. **Cómo se da de alta, en el
   apartado 4** (maqueta 4).
9. **Los cuatro fallos del apartado 1, arreglados**, cada uno con su prueba que antes falle.
10. **Glovo, Uber y Para llevar: el tablero no cambia** (Nuevos, En curso y Acabados, como se aprobó en la
    0184; Richi: «¿vamos a cambiar lo de nuevo, en curso y acabado? A mí me gustaba»). Solo se añade **el IVA
    de cada línea en la hoja del pedido**, con la suma plegada debajo del total, y **Reimprimir** (apartado 7).

## 4 · El producto nuevo del almacén (maqueta 4)

Hoy «Añadir producto» es **una página larga con todo seguido** (Richi: «mucho texto, casi no se entiende y es
un lío»). Pasa a **tres pasos, uno por pantalla**, en la misma ventana en el centro (`Hoja`), con una barra
arriba que dice en cuál vas. **Hace lo mismo que hoy**: solo se ordena (CLAUDE.md, «rediseñar no cambia lo que
hace»), más lo de «¿Qué es?».

1. **Qué es**: el nombre, buscando en el catálogo mientras se escribe (si está, viene con su formato, su
   categoría y sus alérgenos); **¿Qué es?** (Comida · Bebida · Otro artículo) y debajo **solo las categorías
   de ese grupo**; **para Hacienda**, que propone la categoría o el producto del catálogo, con su IVA de
   compra y «Cambiar»; y **quién lo usa**, lo de hoy «De dónde es» ([0038](0038-cada-producto-es-de-una-zona.md)),
   **solo con lo que tiene sentido** (Richi: «¿por qué pones limpieza en bebidas y comida?»). Limpieza es «lo
   que no se come» (0038), así que **la comida y la bebida eligen entre Cocina y Sala** (el vino de guisar es de
   cocina; los limones de la barra, de sala), y **Otro artículo, entre las tres** (la lejía, de limpieza; las
   servilletas, de sala; el film, de cocina). Limpieza sigue sin categorías, como hoy. Estook propone la más
   normal.
2. **Cómo lo compras**: por peso, por litros o por unidades, con un ejemplo cada uno; suelto o en envase,
   en una línea; **el precio con o sin IVA y el IVA que sale de lo que es**, sin tener que elegirlo; la cuenta
   hecha («sale a 2,20 € el litro»), y el proveedor (solo quien ve precios, como hoy).
3. **Lo que tienes**: **cuánto hay y el aviso, con + y −** y **un desplegable con la medida** (Richi: «¿y si
   queda uno a la mitad?»): **de serie, la del producto** (litros, kilos o unidades), para que medio barril
   sea 15 l, y se puede pasar **al envase en que viene** (barriles de 30 l, sacos, cajas); debajo sale la
   otra cuenta («son 1,5 barriles»). Cada uno, el suyo. Después, **caduca** y **congelado**, opcionales, y
   **cómo va a salir en el almacén** antes de guardar. Se guarda como hoy, en la unidad del producto.

**El aceite de oliva, el pan, la leche, el queso, los huevos, la fruta y la verdura proponen el 4 % de
compra** (hoy, el 10 % para todo lo de comer): por eso lo propone el producto, no solo la categoría (el
aceite de girasol va al 10 %).

## 5 · Las bebidas en su sitio (maqueta 2)

1. **La Carta se parte** en la barra de la izquierda: **Comida · Bebidas · Menús · Carta online · Análisis**
   (Richi: «primero carta, después bebidas y después carta online»). Por dentro sigue siendo **un solo
   catálogo**: el ticket, el almacén y los informes no cambian de sitio. **En el móvil**, abajo van Apps y
   los cuatro primeros; **Análisis sale arriba, como botón, en Comida** (Richi, 13-dic).
2. **Carta › Bebidas, por tipos**: Aguas, Refrescos, Zumos y batidos, Cervezas, Vinos y cava, Cafés e
   infusiones, Copas y cócteles, Licores y chupitos. **Vienen de serie y se cambian**: se quitan, se renombran
   y se crean (Kombuchas, Sidras). **Cada tipo dice qué es para Hacienda y cuándo sale** («Con la comida» o
   «Al final»), y **sus bebidas lo heredan**; una distinta, como el carajillo, se cambia en ella.
3. **«Añadir bebida», por tres caminos** (sin «tal cual», Richi: «no es profesional»):
   - **Del almacén**: una botella, una lata o un barril, y la ración (caña 200 ml, doble 330, jarra 500, o la
     que sea). Coste, lo que deja, alérgenos y tipo, solos. Al vender, se descuenta.
   - **Combinado**: la botella, **la dosis de la casa** (50 ml, se cambia una vez) y **los refrescos con los
     que se puede pedir**. **El coste suma la dosis y lo que cuesta de media el refresco** (hoy no lo
     restaba); al vender, **el camarero elige el refresco** y se descuenta ese.
   - **Elaborada**: cafés, infusiones, batidos. **Los cafés, sin escandallos**: el kilo de café, el litro de
     leche y los gramos por café, y Estook calcula cada uno; se marcan los que se venden. **«Crea la tuya»**
     para cualquier otro.
     Lo que no está en el almacén se da de alta **en el mismo paso**. **La misma pantalla se abre desde el
     TPV** (Ajustes del TPV › Productos › Bebidas): «Monta tus bebidas» deja de ser otra cosa.
4. **En el TPV, los cafés y las copas, siempre al final** (Richi: «que Estook sea inteligente y lo ponga en
   ese orden»; y en la segunda vuelta: «no salen con el postre… uno puede comer y otro solo tomarse un café,
   por eso siempre al final y listo»): **ninguna pestaña nueva**. Al tocar un café o una copa, la cuenta lo
   pone en su grupo **«Cafés y copas»**, siempre el último, y **va a la barra en cuanto se pide**, como las
   bebidas. **No espera al postre.**
5. **Canales sale de la Carta** (Richi, 13-dic: «se activan desde TPV»). Hoy Carta › Canales
   ([0086](0086-las-respuestas-de-m9.md)) activa la lista de precios de cada plataforma y guarda **su
   comisión y su envase por pedido**, con los que se calcula lo que deja cada plato. **Eso pasa a la tarjeta
   de cada plataforma en Estook TPV › Ajustes › Integraciones**: al conectarla, su lista de precios queda
   activa. **El precio de cada plato en cada canal sigue en su ficha**, como hoy. **Un local sin Estook TPV**
   (Esencial) **no tiene pantalla de canales**: lo que traiga su TPV al importar las ventas (M18), si trae
   la plataforma, se usa, y nada más (Richi: «es la entrada a nuestra suite, pero queremos que se unan al Pro
   o al Pay»). Hoy solo Uber Eats se podía activar en Canales, y ningún cliente lo usa todavía.

## 6 · La carta online (maqueta 3)

> **Construida** en la [0194](0194-la-carta-online.md) (18-dic, migración 0170), con la segunda vuelta de su maqueta:
> los precios, siempre los de la sala; Para llevar, con su envío y su mínimo; y el inglés que traduce Fogón.

**Adelantada de M12** (Richi, 13-dic: hoy `estook.com/carta/ikatz` enseña «La carta, muy pronto aquí»).

1. **Carta › Carta online**, su pestaña (antes, Carta › «⋯» › «Carta online», [0146](0146-la-reorganizacion-del-11-nov.md),
   1.5): el enlace y el QR de siempre, **qué se enseña** (las secciones de Comida, los tipos de Bebidas, los
   Menús, alérgenos, agotados en vivo, otros idiomas), **qué abre el QR** (la carta de Estook o la que subiste,
   que deja Ajustes › Tu local) y **los precios** (de sala o de para llevar).
2. **Cuatro diseños**, con la vista al momento: **Desenfadada** (centrada, letra gorda y colores de barra),
   **Con fotos** (las sugerencias del chef arriba y el plato abierto con sus alérgenos), **Clásica** (marfil,
   letra de imprenta, línea de puntos y la bodega por copa y por botella) y **De noche** (oscura, las copas
   primero).
3. **En todos**: el idioma del móvil, lo agotado apagado al momento, el logo y el color de marca.
4. **Los botones, cada uno con su interruptor** (Richi: «que se active o desactive también desde carta
   online»): **Reservar mesa**, que abre la página de reservas del local y **solo sale si tiene las reservas
   encendidas**; **el filtro de alérgenos y dietas**; **Llamar** y **Su web**, los de Ajustes › Tu local.

## 7 · «Reimprimir» (la pregunta de la 0184, apartado 8, punto 8)

**Qué es:** volver a sacar por la impresora **la comanda de cocina y el ticket** de un pedido que ya se
imprimió (se atascó el papel, se manchó o el repartidor pide otra copia). **Sale de los datos que ya tiene
Estook**: Glovo no tiene que permitir nada ni se le llama. Richi, 13-dic: sí. **Es un botón con la impresora
en cada tarjeta de En curso y de Acabados**, a la izquierda de «Pedido listo» o «Pedido recogido», **en
Glovo, Uber y Para llevar del local**. La copia del ticket dice «Copia»: el documento emitido no se toca
(Anexo, capítulo 9).

## 8 · Las entregas

1. **Qué es cada cosa y su IVA** (maqueta 1): el tipo en el plato y en el producto, Por revisar, el IVA por
   modo en la caja, el servidor y la caja sin internet, el menú repartido, el ticket con letras, «En el local
   | Para llevar» en la venta rápida con el IVA plegado, el IVA en la hoja del pedido, el almacén en tres
   grupos y su alta por pasos (maqueta 4), los cuatro fallos y Reimprimir. **Lleva migración** y pasa por el
   Anexo, capítulo 9 (es facturación).
2. **Las bebidas en su sitio** (maqueta 2): la Carta partida, con Análisis y sin Canales (su comisión y su
   envase, a Integraciones), los tipos de bebida, los tres caminos y «Cafés y copas».
3. **La carta online** (maqueta 3).

**La entrega 1, en cuatro partes** (13-dic, lo decidió la IA: cada una se prueba sola y lo de cobrar no
se mezcla con lo de la carta). Cada parte, su rama y su pull request:

- **1 · 1 · Qué es cada plato**: el sexto tipo, «Pan y básicos sin elaborar», con su regla del 4 % para llevar
  (migraciones 0163 y 0164); la columna del plato (vacía es «lo propone Estook»); lo que propone Estook por su
  nombre, su sección y lo que lleva del almacén; los tres fallos del catálogo (la Coca-Cola Zero, la cerveza
  sin alcohol y la horchata); y en la Carta, **«Nuevo plato»**, **«Para Hacienda»** en la ficha y **«Por
  revisar»**. **No cambia ningún ticket todavía**: lo vendido sigue con el tipo de siempre.
- **1 · 2 · El IVA por modo**: cada línea del cobro con su tipo según la mesa (en el local) o para llevar y
  reparto, el menú repartido (art. 79.Dos), la caja sin internet, el ticket con letras, «En el local | Para
  llevar» en la venta rápida y el IVA en la hoja del pedido. Es facturación: pasa por el Anexo, capítulo 9.
  **Para quien construya la 1 · 2** (rama `m29-el-iva-por-modo`, que ya existe):
  1. **El modo sale de la cuenta, no del camarero**: `cuenta.tipo` mesa o barra es «en el local» (prestación
     de servicios, todo al 10 %); para_llevar o reparto es entrega, con el tipo de cada plato
     (`losTiposParaHacienda`, en `servidor/aplicacion/desviacion.ts`, ya lo calcula). **Otro artículo, siempre
     21 %**. Hoy `elTipoDeRestauracion` pone un solo tipo a todas las líneas: se busca dónde se usa (el cobro
     en `comandos/caja.ts` y `comandos/emitir.ts`, las facturas, la impresión, el cierre y los informes) y
     cada sitio pasa a tipo por línea.
  2. **El tipo se guarda en la línea al venderla**: si el dueño cambia luego qué es el plato, lo ya cobrado no
     cambia. **Lo emitido no se toca** (CLAUDE.md, regla 1).
  3. **Lo que reparte**: el menú, en proporción al precio de carta de cada plato (art. 79.Dos, A31); y los
     descuentos, los pagos a medias y a cuenta, por tipo y en proporción. Céntimos que cuadran con el total.
  4. **La caja sin internet** (`packages/dominio/src/cobro-sin-internet.ts` y `sin-envio/`): la misma regla.
     `LineaDelTicket` (`impresion.ts`) lleva su tipo y su letra, y la caja de Windows
     (`apps/caja-windows`, `el-firmador.ts`) sale en versión nueva.
  5. **El ticket**: la letra en cada línea (A, B, C) y el desglose por tipo (`elDesglose` ya da una línea por
     impuesto y tipo).
  6. **Las pantallas**, como la maqueta 1: «En el local | Para llevar» en la venta rápida con el IVA plegado
     encima del total, que vuelve a «En el local» al cobrar y apaga «Pasar a mesa»; y el IVA de cada línea en
     la hoja del pedido de Glovo, Uber y Para llevar.
  7. **Es facturación**: antes de abrir el PR se repasan las once condiciones del Anexo, capítulo 9, y se
     prueba con Canarias, Ceuta y Melilla (allí no hay regla de entrega: se mira qué hace el motor y no se
     inventa).

- **1 · 3 · El almacén**: los tres grupos, el alta en tres pasos y los dos fallos del almacén.
- **1 · 4 · Reimprimir y los cafés y las copas al final** (el fallo 1).

**«Añadir platos de golpe» se queda** (rediseñar no quita lo que hay): en «⋯» como «Añadir varios platos»,
desde el «Nuevo plato» y desde el «+» de arriba, que sigue abriendo las filas de nombre y precio.

Después, **Glovo · 2** (0184) y lo que estaba en pausa (la auditoría de Estook TPV, M29 · 2 y Pay · 2).
**Al aprobarse**, cambian el Plan (M12 adelantada, y la carta online como pestaña) y la 0146 (1.5), con
`CAMBIOS.md`.

## 9 · Lo que decidió la IA, para que Richi lo mire

1. **Los nombres de los seis tipos** y sus colores (ámbar, trigo, turquesa, rojo, morado y pizarra).
2. **El tipo más alto mientras algo está «Por revisar»**.
3. **«En el local»** como nombre del botón (antes «Aquí», que no se entendía), y que **al cobrar vuelva a
   él** sin cambiar de pantalla.
4. **La dosis de la casa, 50 ml**, y **7 g por café**, cambiables.
5. **Los nombres de los cuatro diseños** de la carta online.
6. **Los tres pasos del alta** y sus nombres (Qué es · Cómo lo compras · Lo que tienes), y **la medida de
   serie, la del producto** (litros, kilos o unidades), con el envase en el desplegable.
7. **Reimprimir como icono en la tarjeta**, y no dentro de la hoja: en la hoja solo están los pedidos nuevos.
8. **En la hoja del pedido, el IVA de cada línea a la vista** y su suma plegada; en la venta rápida, todo
   plegado.
9. **La entrega 1, en cuatro partes** (apartado 8), y **«Añadir varios platos» en «⋯»**.
10. **Qué se guarda al crear un plato**: lo elegido en las seis opciones; si solo se toca «¿Qué es?», lo que
    propone Estook dentro de eso, salvo que siga dudoso (entonces queda «Por revisar»); si no se toca nada,
    nada, y lo propone la API con lo que lleva del almacén.
11. **El té frío se pregunta**: el de botella lleva azúcar (21 % para llevar), el hecho en casa quizá no.

## 10 · La 1 · 2 · El IVA por modo, hecha

_13 de diciembre de 2026, rama `m29-el-iva-por-modo`. **Sin migración**: el tipo de cada línea ya se guardaba
en el documento, que no cambia nunca._

**Lo que hace.** **El modo sale de la cuenta**: la mesa y la barra son «en el local» (todo al 10 %, salvo «Otro
artículo», al 21 %); lo de llevar y el reparto, cada línea al suyo. **Una sola regla** para Estook, el TPV y la
caja sin internet (`packages/dominio/src/fiscal/iva-de-cada-linea.ts`): los tres llegan al mismo tipo y al mismo
céntimo. **El menú para llevar se reparte** por el precio de carta de lo que lleva (el menú burger de 10 €: la
hamburguesa 8,06 € al 10 % y el tercio 1,94 € al 21 %); **una parte, lo de «a cuenta» y «el resto», por tipos**; el
descuento, en cada línea con su tipo. **El ticket**, con la letra de su tipo en cada línea (A, el del servicio;
luego de mayor a menor) y el desglose por letra con su base, como pide el [RD 1619/2012, art. 7.1](../legal/lo-investigado.md)
(A32). **Lo emitido no se toca**: lo cobrado antes sigue como salió, y si el dueño cambia luego qué es un plato,
lo ya cobrado no cambia. **Las pantallas**: «En el local | Para llevar» en la venta rápida con «Ver el IVA»
encima del total (vuelve a «En el local» al cobrar y apaga «Pasar a mesa»); lo mismo plegado en la cuenta de un
pedido de Para llevar del local; en la hoja del pedido de Glovo, el IVA de cada plato y su suma plegada; en la de
Uber, el de cada plato. **La caja 1.11.0**: sin internet, el justificante y el ticket firmado llevan el tipo de
cada línea. **Los informes** que quitan el IVA (el cierre, Cómo va hoy, Equipo, el indicador, los objetivos, Lo
que se vende, Lo vendido y el Consumo) lo quitan con el de verdad de lo emitido cada día.

**Los fallos que salieron al hacerla**, cada uno con su prueba vista fallar: **«Chocolate a la taza»** se
proponía como «Otro artículo» (por «taza»), al 21 % también en la mesa; **lo que firma la caja con letras o con
un menú**, Estook lo habría rechazado al subirlo (su entrada no lo conocía); **lo devuelto de un menú
repartido** no restaba su dinero en Lo vendido; y **el IVA de los informes**, sacado de la base redondeada de
cada ticket, daba un 10,01 % en vez de un 10 % (descuadraba el objetivo de la semana): ahora sale del total de
cada tipo del desglose.

**Las once condiciones del Anexo (capítulo 9)**, repasadas: ninguna cambia. La 1 deja en verde lo suyo del
capítulo 8 (la 10, «dos tipos de IVA, dos líneas de desglose que cuadran al céntimo», ahora con tickets de
verdad; la 12, la devolución, al tipo con que se cobró; la 22, Canarias con IGIC); la 2, sin ningún [VERIFICAR]
nuevo (lo legal, en lo investigado, A28 a A32); de la 3 a la 11 no las toca. **La facturación sigue apagada para
los clientes** hasta que estén las once.

**Lo que decidió la IA**, para que Richi lo mire (sigue el apartado 9):

12. **El desglose en papel, en dos líneas por letra** («A · IVA 10 % incluido» y debajo su base), y no la tabla
    de cuatro columnas de la maqueta (Base · Cuota · Total): **es un cambio a lo aprobado y se pregunta**. El papel
    de hoy solo sabe «nombre a la izquierda, importe a la derecha»; la tabla necesita un papel nuevo y que todas
    las cajas se actualicen, y en 58 mm (32 letras) no cabe con importes de cuatro cifras.
    **Richi, 13-dic: «como mejor quede y más profesional»**: se queda en dos líneas por letra, que cabe en
    58 mm y lleva lo que pide la ley (la base y el tipo de cada IVA).
13. **Un menú para llevar con algún plato sin precio de carta no se puede repartir**: va entero al tipo más alto
    de lo que lleva, que si Estook se equivoca sea a favor de Hacienda (como «Por revisar»).
14. **«Comida y bebida para llevar»** en la descripción del documento de lo de llevar. Lo firmado por la caja sin
    internet sigue diciendo «Servicio de restauración», porque así lo guarda la base desde la 0159; cada línea,
    eso sí, con su tipo.
15. **Canarias, Ceuta y Melilla no tienen regla de entrega** (0014): lo de llevar y «Otro artículo» siguen con el
    tipo del servicio, como hasta ahora. No se inventa ninguno; probado con el motor de verdad.
16. **Los informes «sin IVA», con el IVA de lo emitido**: lo que lleva cada tipo en los tickets y facturas de
    cada día; un día sin nada emitido (Revo, un cierre a mano), el del servicio. En Consumo puede leerse «sin el
    11,35 %» en un local con mucho de llevar: es el de verdad.
17. **Los escandallos y la factura hecha a mano** siguen con el tipo del servicio: no son un cobro.
18. **Glovo y Uber aún no hacen ticket en Estook** (llega con Glovo · 2 y M29 · 2): la hoja enseña el IVA de cada
    plato **por su nombre**, porque aún no enlazan con la carta. En Glovo, la suma plegada reparte el total que da
    Glovo (con su descuento) entre los tipos, en proporción a sus precios; **Glovo · 2 tiene que hacer el ticket
    igual**. Uber no da el precio de cada plato: solo el tipo de cada línea, sin suma.
19. **En la cuenta de un pedido Para llevar del local**, «Ver el IVA» solo con nada pagado y nada pedido sin
    internet: así la suma es la del total que se ve.
20. **La venta rápida «Para llevar» que se queda sin cobrar** (se cortó el cobro) sale en el tablero de Para
    llevar, no en «Sin cobrar» de la rápida, que es de la barra.

## 11 · La 1 · 3 · El almacén, hecha

_14 de diciembre de 2026, rama `m29-el-almacen`. **Con migración, la 0165** (y su vuelta atrás). La API funciona
igual antes de migrar: la columna nueva se lee sin nombrarla (lección 225)._

**Lo que hace.** **Cada categoría del almacén es de un grupo**: Comida, Bebida u Otro artículo
(`categoria_de_producto.grupo`; vacío es «lo que diga su nombre», así las de cada local no se tocan). **Las
bebidas, en siete**: Aguas, Refrescos, Zumos, Cervezas, Vinos y cava, Licores y destilados, y Café e
infusiones; cada local recibe las que le tocan por su tipo (las de alcohol, los tipos de local que ya tenían «Bebidas con alcohol»). **Lo de
«Bebidas sin alcohol» y «Bebidas con alcohol» se reparte** por el producto del catálogo del que salió o, a
mano, por su nombre; **lo que no se reconoce se queda donde estaba** (no se adivina) y la de antes solo se
apaga si se queda vacía. **El catálogo**: sus bebidas, en las nuevas, y lo que se compra al 4 % (el pan, las
harinas, la leche, los quesos, los huevos, la fruta, la verdura, las legumbres, el arroz y el aceite de oliva,
A28) como «Pan y básicos sin elaborar»; los productos de cada local copiados de él pasan a lo mismo **solo si
nadie los cambió**. Nada de lo vendido cambia.

**El alta, en tres pasos** (la maqueta 4), en la misma ventana: **1 · Qué es** (el nombre buscando en el
catálogo, «¿Qué es?», las categorías de ese grupo con «+ Otra», «Para Hacienda» con su IVA de compra y
«Cambiar», y «Quién lo usa»); **2 · Cómo lo compras** (por peso, por litros o por unidades; suelto o en
envase; el precio con o sin IVA y el IVA que sale de lo que es, con la cuenta hecha; el proveedor, solo quien
ve precios); y **3 · Lo que tienes** (cuánto hay y el aviso con + y − y su medida, caduca, congelado y cómo
sale en el almacén). **Hace lo mismo que antes**: se guarda igual, en la unidad del producto. La ficha de un
producto ya creado no cambia.

**Los dos fallos del almacén**, cada uno con su prueba vista fallar (`el-almacen-en-tres-grupos.prueba.ts`):
**el 2**, lo dado de alta a mano ya no cuenta como comida: el servidor propone lo que es por su categoría y su
nombre (un ron, al 21 %; el aceite de oliva, al 4 %; la lejía, «Otro artículo»), y lo que elige el dueño
manda; **el 3**, las categorías en tres grupos.

**El efecto rebote, mirado** (todo lo que lee las categorías de bebidas): los escandallos (lo que es bebida
para el coste), «Cafés y copas» y la barra (`esDeBebidas`), las zonas (`lasZonasDeLoQueEs`), la ficha del
producto (`ComoLoCompras` sin pasos, igual que antes, ahora con «Barril»), el catálogo y las semillas, y la
API antes de migrar (crear una categoría y un producto sin la columna nueva, probado).

**Y una prueba de la 1 · 2 que fallaba de madrugada** (`el-iva-por-modo.prueba.ts`, lección 328): montaba el
menú con el reloj de verdad y, entre las 0:00 y el corte de la jornada, el cobro aún mira el día de antes y el
menú ya es el de mañana (`hoyEnElLocal` va por el calendario a propósito: «a la una de la mañana ya es
mañana»). La prueba lleva ahora su reloj; **el programa no cambia**.

**Lo que decidió la IA**, para que Richi lo mire (sigue el apartado 10):

21. **El barril del catálogo se sigue contando en mililitros**, como hoy (los escandallos miden en ml); en «Lo
    que tienes» el desplegable lo pasa a litros o a barriles. La maqueta decía «litros de serie»: sale en
    litros si el producto es por litros a mano.
22. **La razón de «Para Hacienda»** («Es aceite de oliva», «Del catálogo», «Elegido por ti») sale de lo que
    ve Estook, no el texto de ejemplo de la maqueta.
23. **El icono de «Con alcohol»** es la copa de vino de la Carta, el mismo en las dos pantallas.
24. **Limpieza, solo en «Otro artículo»**, como dice el apartado 4; la comida y la bebida, Cocina o Sala.
25. **«¿Qué es?» no se elige solo por el nombre** si no está en el catálogo: lo toca quien da de alta (Siguiente
    no se enciende hasta entonces). Una lejía se reconoce; un «Pan de la casa», no siempre.
26. **«Se guarda X sin IVA»** sigue debajo del precio cuando se escribe con IVA, y la línea que resume el formato
    al elegir por unidades: los dos estaban antes y ayudan.
27. **«Precio del barril»**: el barril entra en «Cómo viene» junto a caja, saco, garrafa, bidón y bolsa.

## 12 · La 1 · 4 · Reimprimir, y los cafés y las copas al final, hecha

**18 de diciembre de 2026**, en su pull request, **sin migración**: «cuándo sale» cada tipo de bebida se guarda
desde la 0166.

**«Reimprimir»** (apartado 7). La impresora, en cada tarjeta de **En curso** y de **Acabados**, a la izquierda de
su botón, en Para llevar del local, Uber Eats y Glovo. Saca otra vez **la comanda** (cocina y barra, la que trabaje
en papel) y **el ticket** de lo cobrado, los dos marcados como copia. **No emite nada ni cambia el documento**
(Anexo, capítulo 9), y no se llama a ninguna plataforma. El aviso dice lo que ha salido.

**«Cafés y copas»** (5.4). En la mesa, en el comandero y en la venta rápida, los cafés, las copas y los licores van
a su grupo, **siempre el último**, en su recuadro tostado, como en la maqueta 2. Se tocan como cualquier bebida,
van a la barra en cuanto se mandan y no esperan al postre. **Manda el tipo** de Carta › Bebidas («al final» o «con
la comida»); un café que está en otra sección, por su nombre.

**El efecto rebote, mirado**: la cuenta de la mesa y la hoja que se abre al tocarla (las dos usan el mismo grupo);
lo de cocina no se mueve nunca (unas «Copas de helado» siguen en el postre); la barra y su pantalla, igual que
antes; la caja con una API de antes, que no dice qué sale al final, enseña todo en «Bebidas», como hoy; y las
tres maneras de crear una sección (a mano, al leer la carta y desde el TPV), que no decían cuándo sale.

**Lo que decidió la IA**, para que Richi lo mire (sigue el apartado 11):

28. **Un pedido de Uber o Glovo saca solo la comanda**: Estook no da ticket de esos pedidos, que los factura la
    plataforma ([0183](0183-m29-1-2-uber-eats-los-pedidos.md)).
29. **Lo puede quien toma nota**, aunque no pueda hojear los tickets: prepara la bolsa y no ve ninguno, solo sale
    la copia de ese pedido.
30. **No está en los programados ni en la lista de «Entregados»**: lo programado aún no se ha mandado, y la copia
    de un ticket de antes se saca en Tickets, como hoy.
31. **Una sección «Cafés» o «Licores» creada sin decir cuándo sale** nace «al final», con las mismas palabras
    que usó la 0166. Se cambia en Carta › Bebidas.
32. **La hoja «Servido» sigue diciendo «Bebidas»**: es para marcar lo que se lleva a la mesa, y ahí no estorba.
