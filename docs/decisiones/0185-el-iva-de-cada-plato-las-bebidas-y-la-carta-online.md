# 0185 · El IVA de cada plato, las bebidas en su sitio y la carta online

**Fecha:** 13 de diciembre de 2026
**Estado:** **propuesta, con sus cuatro maquetas para aprobar.** Richi dio el visto bueno a la idea el 13-dic
(«manos a la obra») tras la auditoría de cómo se añaden las bebidas, los cafés y las copas; pidió además
adelantar la carta online y meter «Para llevar» en la venta rápida con su IVA. Ese mismo día añadió: **quitar
Canales de la Carta**, **Análisis** arriba en el móvil y **el alta del almacén por pasos**, «ordenado y
bonito». **No se programa nada hasta
que apruebe las maquetas** (CLAUDE.md, «Sin suposiciones»). Va antes de Glovo · 2, que la necesita
([0184](0184-m29-glovo-los-pedidos.md), apartado 3).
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
  4. **El catálogo de referencia tiene dos bebidas mal** (migración 0021): la **cola sin azúcar** y la
     **cerveza sin alcohol** están como «refresco sin azúcar» (10 %). La cola zero lleva edulcorante y la
     cerveza sin alcohol lleva algo de alcohol: las dos van al 21 % (A29 y A30).

## 2 · Lo comprobado en la ley (13-dic)

Entero en [lo investigado](../legal/lo-investigado.md), A28 a A31, con sus enlaces. En corto:

| Qué                                                                                         | En tu local | Para llevar y reparto | De dónde sale                                   |
| ------------------------------------------------------------------------------------------- | ----------- | --------------------- | ----------------------------------------------- |
| Comida elaborada (también el bocadillo y la tostada)                                        | 10 %        | 10 %                  | Art. 91.Uno.2.2º y 91.Uno.1.1º; V2254-22        |
| Pan y básicos sin elaborar (pan, queso, huevos, fruta, verdura, legumbres, aceite de oliva) | 10 %        | **4 %**               | Art. 91.Dos.1.1º; resolución DGT de 24-feb-2025 |
| Bebida sin alcohol (agua, café, infusión, zumo sin azúcar, batido de leche)                 | 10 %        | 10 %                  | Art. 91.Uno.1.1º; V0090-21                      |
| Refresco o zumo con azúcar o edulcorante añadido                                            | 10 %        | **21 %**              | Art. 91.Uno.1.1º b; V0090-21                    |
| Bebida con alcohol, **por poco que lleve**                                                  | 10 %        | **21 %**              | Art. 91.Uno.1.1º a; V3595-16                    |
| Otro artículo (una camiseta, un táper)                                                      | 21 %        | 21 %                  | Art. 90.Uno                                     |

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
7. **La venta rápida, con «Aquí | Para llevar»** (Richi, 13-dic): un toque, sin pedir nombre. Aquí, todo al
   10 %; Para llevar, cada producto con su IVA y su letra. **Vuelve a «Aquí» al cobrar**, para que no se quede
   puesto sin querer, y **«Pasar a mesa» se apaga** con Para llevar (lo que se lleva no se pasa a una mesa).
   Es el control que ya tenía la maqueta del rediseño ([0162](0162-el-rediseno-del-tpv-de-cristal.md)) y se
   quitó en la [0181](0181-m29-1-1-para-llevar-del-local.md) porque entonces no cambiaba el IVA. **El tablero
   «Para llevar del local» sigue** para los pedidos con nombre y hora.
8. **El almacén, en tres grupos**: Comida (Verduras, Carnes, Pescados…), Bebida (**Aguas, Refrescos,
   Zumos, Cervezas, Vinos y cava, Licores y destilados, Café e infusiones**) y Otro artículo (Limpieza y
   desechables). La categoría propone el tipo; el IVA de compra sale de él y no cambia con el modo. **Cómo se
   da de alta, en el apartado 4** (maqueta 4).
9. **Los cuatro fallos del apartado 1, arreglados**, cada uno con su prueba que antes falle.

## 4 · El producto nuevo del almacén (maqueta 4)

Hoy «Añadir producto» es **una página larga con todo seguido** (Richi: «mucho texto, casi no se entiende y es
un lío»). Pasa a **tres pasos, uno por pantalla**, en la misma ventana en el centro (`Hoja`), con una barra
arriba que dice en cuál vas. **Hace lo mismo que hoy**: solo se ordena (CLAUDE.md, «rediseñar no cambia lo que
hace»), más lo de «¿Qué es?».

1. **Qué es**: el nombre, buscando en el catálogo mientras se escribe (si está, viene con su formato, su
   categoría y sus alérgenos); **¿Qué es?** (Comida · Bebida · Otro artículo) y debajo **solo las categorías
   de ese grupo**; **para Hacienda**, que propone la categoría o el producto del catálogo, con su IVA de
   compra y «Cambiar»; y **quién lo usa** (Cocina · Sala · Limpieza, lo de hoy «De dónde es», [0038](0038-cada-producto-es-de-una-zona.md)),
   que Estook propone por lo que es.
2. **Cómo lo compras**: por peso, por litros o por unidades, con un ejemplo cada uno; suelto o en envase,
   en una línea; **el precio con o sin IVA y el IVA que sale de lo que es**, sin tener que elegirlo; la cuenta
   hecha («sale a 2,20 € el litro»), y el proveedor (solo quien ve precios, como hoy).
3. **Lo que tienes**: **cuánto hay y el mínimo, con + y −** en la unidad del envase y su equivalencia (2
   barriles, 60 l); **caduca** y **congelado**, opcionales, y **cómo va a salir en el almacén** antes de
   guardar.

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
4. **En el TPV, los cafés y las copas salen solos al final** (Richi: «que Estook sea inteligente y lo ponga
   en ese orden»): **ninguna pestaña nueva**. Al tocar un café o una copa, la cuenta lo pone en su grupo
   **«Cafés y copas»**, el último. **Con el postre**: si el postre está en espera, esperan con él y van a la
   barra al marcharlo; si no hay postre pendiente, salen al momento.
5. **Canales sale de la Carta** (Richi, 13-dic: «se activan desde TPV»). Hoy Carta › Canales
   ([0086](0086-las-respuestas-de-m9.md)) activa la lista de precios de cada plataforma y guarda **su
   comisión y su envase por pedido**, con los que se calcula lo que deja cada plato. **Eso pasa a la tarjeta
   de cada plataforma en Estook TPV › Ajustes › Integraciones**: al conectarla, su lista de precios queda
   activa. **El precio de cada plato en cada canal sigue en su ficha**, como hoy. **Un local sin Estook TPV**
   que vende en Uber con otra caja pondría la comisión y el envase en Ajustes › Tu local (lo pregunta el
   apartado 9).

## 6 · La carta online (maqueta 3)

**Adelantada de M12** (Richi, 13-dic: hoy `estook.com/carta/ikatz` enseña «La carta, muy pronto aquí»).

1. **Carta › Carta online**, su pestaña (antes, Carta › «⋯» › «Carta online», [0146](0146-la-reorganizacion-del-11-nov.md),
   1.5): el enlace y el QR de siempre, **qué se enseña** (las secciones de Comida, los tipos de Bebidas, los
   Menús, alérgenos, agotados en vivo, otros idiomas), **qué abre el QR** (la carta de Estook o la que subiste,
   que deja Ajustes › Tu local) y **los precios** (de sala o de para llevar).
2. **Cuatro diseños**, con la vista al momento: **Desenfadada** (centrada, letra gorda y colores de barra),
   **Con fotos** (las sugerencias del chef arriba y el plato abierto con sus alérgenos), **Clásica** (marfil,
   letra de imprenta, línea de puntos y la bodega por copa y por botella) y **De noche** (oscura, las copas
   primero).
3. **En todos**: el filtro de alérgenos y dietas, el idioma del móvil, lo agotado apagado al momento, el
   logo y el color de marca, y abajo **Reservar mesa y Llamar**, como hoy.

## 7 · «Reimprimir» en Glovo (la pregunta de la 0184, apartado 8, punto 8)

**Qué es:** volver a sacar por la impresora **la comanda de cocina y el ticket** de un pedido que ya se
imprimió (se atascó el papel, se manchó o el repartidor pide otra copia). **Sale de los datos que ya tiene
Estook**: Glovo no tiene que permitir nada ni se le llama. Richi, 13-dic: sí. **Va en el pedido**, junto a
«Pedido listo», **y el mismo botón en Uber y en Para llevar del local**. La copia del ticket dice «Copia»:
el documento emitido no se toca (Anexo, capítulo 9).

## 8 · Las entregas

1. **Qué es cada cosa y su IVA** (maqueta 1): el tipo en el plato y en el producto, Por revisar, el IVA por
   modo en la caja, el servidor y la caja sin internet, el menú repartido, el ticket con letras, «Aquí | Para
   llevar» en la venta rápida, el almacén en tres grupos y su alta por pasos (maqueta 4), los cuatro fallos
   y Reimprimir. **Lleva
   migración** y pasa por el Anexo, capítulo 9 (es facturación).
2. **Las bebidas en su sitio** (maqueta 2): la Carta partida, con Análisis y sin Canales (su comisión y su
   envase, a Integraciones), los tipos de bebida, los tres caminos y «Cafés y copas».
3. **La carta online** (maqueta 3).

Después, **Glovo · 2** (0184) y lo que estaba en pausa (la auditoría de Estook TPV, M29 · 2 y Pay · 2).
**Al aprobarse**, cambian el Plan (M12 adelantada, y la carta online como pestaña) y la 0146 (1.5), con
`CAMBIOS.md`.

## 9 · Lo que decidió la IA, para que Richi lo mire

1. **Los nombres de los seis tipos** y sus colores (ámbar, trigo, turquesa, rojo, morado y pizarra).
2. **El tipo más alto mientras algo está «Por revisar»**.
3. **«Vuelve a Aquí al cobrar»** en la venta rápida.
4. **Los cafés y las copas, con el postre** (y al momento si no hay postre pendiente).
5. **La horchata se queda al 21 %** en el catálogo hasta leer en una fuente oficial que no es refresco
   (A30): hoy está así, y es el lado seguro.
6. **La dosis de la casa, 50 ml**, y **7 g por café**, cambiables.
7. **Los nombres de los cuatro diseños** de la carta online.
8. **Los tres pasos del alta** y sus nombres (Qué es · Cómo lo compras · Lo que tienes), y que «quién lo
   usa» lo proponga lo que es.
9. **Sin Estook TPV, la comisión y el envase en Ajustes › Tu local**: es lo único de Canales que no tiene
   otro sitio.
