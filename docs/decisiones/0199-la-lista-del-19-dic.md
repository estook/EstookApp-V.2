# 0199 · La lista del 19-dic: fallos y mejoras, por partes, antes de Servicio y Negocio

**Fecha:** 19 de diciembre de 2026
**Estado:** el plan, aprobado por Richi el 19-dic con sus respuestas (apartado 10). **La parte 1, construida** (apartado 12)
**y la parte 2, también** (apartado 13). **El botón «Bebidas» y «Nuestras fotos»** (los puntos 10 y 24), **construidos** con su
maqueta aprobada (apartado 14). **De la parte 3, Compras, la maqueta aprobada el 20-dic** (apartado 15): **construidas sus seis entregas** (apartados 17 a 26). Las partes 4, 5 y 6, sin código todavía.
**Sale de:** Richi, 19-dic, con cuatro capturas: «reorganiza esto, traza un plan por puntos y secciones»,
«es importante no romper otras cosas», «documenta eso y agrega antes de lo siguiente esta lista de mejoras».
**Cambia el orden de:** la [0193](0193-lo-vendido-por-las-plataformas.md) (Servicio y Negocio era lo siguiente).
**Cambiará, al construirla:** la [0149](0149-m20-1-lo-vendido-baja.md) (cuándo baja el género, parte 4) y la
[0145](0145-cobrar-en-la-mesa-y-negocio-ventas.md) (la pregunta «¿En qué caja va?», parte 1).

> **Cómo se lee.** Cada punto lleva **qué pidió**, **qué hay hoy**, **qué se hará** y **qué vigilar** (el
> efecto rebote, 0186). «Visto en el código» es leído y localizado. «Por reproducir» es lo más probable, sin
> comprobar todavía: se reproduce antes de arreglarlo.

## 1 · El orden

| Parte | Qué                                         | Puntos  | Maqueta antes             | Base de datos |
| ----- | ------------------------------------------- | ------- | ------------------------- | ------------- |
| **1** | **El servicio sin tropiezos** (Estook TPV)  | 1 a 5   | Solo la marca de bebidas  | No            |
| **2** | **Arreglos de Estook y del TPV**            | 6 a 13  | Solo Productos y precios  | No            |
| **3** | **Compras**: pedir, registrar y los precios | 14 a 17 | **Sí, entera**            | Seguramente   |
| **4** | **El almacén baja al mandar a cocina**      | 18 y 19 | Sí, las preguntas del TPV | **Sí**        |
| **5** | **Equipo**: incidencias, vacaciones, nómina | 20 a 22 | **Sí**                    | Seguramente   |
| **6** | **Los menús, las fotos y el alta**          | 23 a 25 | **Sí**                    | Seguramente   |

Cada parte es una entrega con su pull request, o dos si sale grande. Después, **Servicio y Negocio** (0191).

**Por qué este orden.** Primero, lo que para un cobro. Después, lo pequeño, que se nota enseguida y no toca
nada delicado. Compras antes que el almacén, para que lo que entra esté bien cuando cambie cómo sale. La 4 va
sola: toca los números de todo lo vendido. La 5 y la 6 no bloquean a nadie.

**Las maquetas de la 3, la 5 y la 6 se pueden hacer mientras se programan la 1 y la 2**, para no esperar.

## 2 · Parte 1 · El servicio sin tropiezos

### 1 · La venta rápida que se queda pillada (muy urgente)

- **Qué pasó**: cobraba con tarjeta un té y un refresco, se quedó cargando, recargó, y desde entonces «Esto ya
  estaba hecho. Esos platos ya se mandaron en otra cuenta» y «1 sin cobrar · Barra · 0,00 €».
- **Visto en el código** (`LaVentaRapida.tsx`, `pedir` en `sala.ts`, `cliente-api`): una petición que no contesta
  no caduca nunca; la venta se guarda en el aparato **después** de mandarla, así que al recargar se vuelve a mandar
  entera; y cada intento abre otra cuenta vacía, que es la de 0,00 €.
- **Qué se hará**: guardar la venta, con su número, **antes** de mandarla, y reintentar siempre con el mismo. Si ya
  estaba mandada, se recupera esa cuenta y se sigue por el cobro. Un tope de espera con «Reintentar». Y una cuenta
  sin nada no se queda en «sin cobrar».
- **Qué vigilar**: que no se cobre dos veces ni salga otro ticket; la cola sin internet; y «¿Cobrada?» del datáfono.
  El tope de espera cambia todas las apps: subir un PDF o preguntar a Fogón tarda más que cobrar.

### 2 · «¿En qué caja va?» no se pregunta (muy urgente)

- **Visto en el código** (`laCajaDelCobro`, en `caja.ts`): sale en un aparato sin cajón, como el comandero, cuando hay
  más de una caja abierta. Así se decidió en la 0145.
- **Qué se hará**: no preguntarlo nunca, ni con tarjeta ni en efectivo. Quién cobra ya se sabe por el PIN. **La
  tarjeta** va a la caja principal si está abierta y, si no, a la que se abrió antes. **El efectivo** queda pendiente,
  como hoy, y entra en la caja que lo recoja.
- **Qué vigilar**: el cierre de cada caja suma lo suyo y el del día lo suma todo una vez; retirar, devolver y cambiar
  la forma de pago buscan la caja del cobro.

### 3 · La marca de «faltan bebidas» en la mesa (urgente)

- **Qué pidió**: un símbolo abajo a la derecha de la mesa, que se quite al entregar todas las bebidas.
- **Qué hay hoy**: esa esquina está libre; las otras tres llevan el retraso, quién la lleva y la campanita.
- **Qué se hará**: una copa en esa esquina, en el plano y en la cuadrícula del móvil, mientras quede una bebida
  pedida sin marcar como servida. Su dato viaja con el plano, sin más peticiones.
- **Qué vigilar**: las mesas pequeñas; el aparato que aún no reciba el dato; y los locales que no marcan lo servido,
  donde la copa se quedaría siempre encendida: se apaga al cobrar y con «Servido» de la mesa entera.

### 4 · En el comandero, «Sala» lo primero

- **Visto en el código** (`ElPlano.tsx`): hoy son «Ahora» y «Mesas», y abre en «Ahora». Serán **«Sala»** (izquierda, la
  que se abre) y **«Ahora»** (derecha), con su aviso de lo que espera aunque no se esté en ella.

### 5 · Los avisos de dos locales, mezclados

- **Visto en el código** (`consultas/avisos.ts`): la campana busca por la persona, sin mirar en qué local está. Son de
  la misma persona: **nadie ve lo de otra empresa**, pero confunde.
- **Qué se hará**: dentro de un local, solo lo de ese local (y lo de la empresa que no es de ninguno). En el selector
  de locales, un punto con cuántos hay en los otros, para no perderse nada. «Leer todos» marca solo los que se ven.
- **Qué vigilar**: la vista de cadena, que los sigue juntando con el nombre del local; el número de la campana; los
  avisos del móvil, que se abren en su local; y lo guardado en el aparato al cambiar de local. **Se repasan todas las
  lecturas personales** por si otra mezcla locales.

## 3 · Parte 2 · Arreglos de Estook y del TPV

| #      | Qué pidió                                                                 | Qué hay hoy                                                                                                                                                                                  | Qué se hará                                                                                                                                                                                                            |
| ------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **6**  | **Calendario**: que un aviso de un día no corte la línea de uno de varios | Visto en el código (`Equipo.tsx`): cada día ordena su lista por su cuenta                                                                                                                    | Los de varios días, arriba y en la misma fila toda la semana; los sueltos, debajo. Igual en el mes, la semana y el móvil                                                                                               |
| **7**  | **«Cobro con tarjeta»** no sale en Ajustes hasta tocar algo               | Por reproducir (`Ajustes.tsx`): sale cuando contesta el servidor, y si falla una vez no se repite                                                                                            | Pedirlo al entrar, reintentarlo, y reservar su sitio para que la lista no salte                                                                                                                                        |
| **8**  | **«La cámara vale»** con un símbolo de congelado                          | Visto en el código: `IconoCongelado`, en dos sitios del Panel                                                                                                                                | El icono del almacén en los dos                                                                                                                                                                                        |
| **9**  | **El horario de Uber**: «Publicar cambios» en el TPV, de una              | El TPV lo guarda, y hay que ir a Carta online a subirlo (0192). **Uber recibe el horario dentro de la carta entera**                                                                         | Un botón **«Guardar»** que lo guarda **y lo sube solo** a Uber, sin tocar nada más de la carta (el punto B del apartado 10)                                                                                            |
| **10** | **Productos y precios**: el botón «Bebidas» casi no se ve                 | Un botón blanco sin icono                                                                                                                                                                    | Con su copa y su color, en la maqueta                                                                                                                                                                                  |
| **11** | **Las bebidas, en Secciones**: ordenarlas, pero opacas                    | Se editan en dos sitios                                                                                                                                                                      | Salen atenuadas: se arrastran, y al tocarlas llevan a «Bebidas»                                                                                                                                                        |
| **12** | **El ron Brugal** pregunta cosas sin sentido                              | Visto en el código (`HojaDeBoton`): la hoja es la de cualquier plato y enseña **todos** los grupos del local. «¿Con qué?» y «¿Con qué? · Red Label» son los refrescos de dos copas distintas | Una hoja propia para la copa: su precio, la dosis y **sus refrescos**, con su buscador. Sin «Se vende a peso» ni grupos ajenos. Si dos copas comparten refrescos, pregunta si el cambio es para todas o solo para esta |
| **13** | **El precio de Uber en la ficha del plato** ya no hace falta              | Está en la ficha y en Carta online: es el mismo dato                                                                                                                                         | Quitar el de las plataformas de la ficha. Los precios ya puestos no se tocan                                                                                                                                           |

**Qué vigilar**: en el 9, el tope de subidas, lo que Uber rechace y **no llevarse por delante** lo que la carta tenga sin subir; en el 12, que el refresco siga bajando del
almacén y que cambiarlo no altere lo ya vendido; en el 13, Análisis, «te quedan» y la carta que se sube.

## 4 · Parte 3 · Compras (muy urgente)

Richi habló de esto en tres sitios (pedidos, almacén y albaranes). **Es una sola pieza con dos botones**, y la
misma se abre desde Compras y desde Almacén. Hacerla tres veces sería tener tres sitios que se contradicen.

### 14 · «Hacer un pedido»

Paso a paso, cada cosa en su pantalla: **a quién** → **para qué día** → dos tarjetas grandes con icono:

- **Con la IA**: lo rellena con lo que falta y lo que se suele pedir, y se corrige a mano.
- **A mano**: arriba, los productos de ese proveedor; abajo, los demás. Se añaden a un **carrito**, como en una tienda.

Al acabar, **enviarlo** (si el proveedor tiene correo o teléfono) o **descargar el PDF** con cantidades y pesos.
«Pedir ayuda» se queda. **Hoy** se prepara ya un pedido, se ajusta con Fogón y se manda o se imprime: cambia cómo
se hace, no lo que se guarda.

### 15 · «Registrar compra»: lo comprado fuera de Estook

El botón principal, con las mismas dos tarjetas:

- **Con la IA**: se sube una foto, varias o un PDF. Lee el proveedor, los productos, los precios y los pesos. Sale una
  lista con **dos nombres a la vez**, el del albarán y el del almacén, con **cuánto había y cuánto habrá**, y el precio
  de antes y el de ahora. Al final, **«Estos 3 productos no están en el almacén: ¿crearlos?»**, ya rellenos. Si el
  proveedor no existe, también lo propone.
- **A mano**: se busca o se escanea, cantidad, precio y al siguiente. **Solo sale lo que se añade**, no todo el almacén.

**Siempre hay un resumen y una persona confirma**: la IA propone, nunca mueve el almacén sola. **Hoy** la IA lee ya
una foto, pero hay que elegir antes el proveedor, y lo que no reconoce solo lo enumera.

### 16 · «Precios»: qué sube y qué baja

Un apartado a la vista: lo que más ha subido y bajado, con cuánto cuesta al mes según lo que se compra, la historia de
cada producto y cada proveedor, y qué platos toca. Hoy existe la pantalla de precios; se rehace en la maqueta.

### 17 · El lector de códigos de barras

- **Visto en el código** (`Escaner.tsx`): en el iPhone se usa un lector propio, porque Safari no trae uno, y la cámara
  se abre **sin pedir calidad de imagen**. **Por reproducir**: que sea eso lo que falla.
- **Qué se hará**: pedir más resolución y enfoque, leer solo el recuadro, linterna si el móvil la tiene, y un aviso claro
  si tarda. Se prueba con códigos de verdad, también arrugados. Va aquí porque registrar a mano depende de él.

**Qué vigilar en toda la parte 3**: que **nada entre dos veces** (el pedido recibido y luego registrado, o el mismo
albarán subido dos veces: se compara proveedor, número y fecha, y se avisa); el coste medio y el de los escandallos,
que se mueven con cada precio; la unidad (cajas, kilos, unidades), donde la IA más puede equivocarse; el IVA del
albarán; las facturas que se casan con él; los permisos (quién ve precios); y **lo que gasta la IA**, que no pasa del
tope de 1,65 € por local y mes (0135).

## 5 · Parte 4 · El almacén baja al mandar a cocina

> **Cambiado por Richi el 22-dic** (apartado 27): el almacén **sigue bajando al cobrar**. De aquí solo quedan qué se hace con lo ya hecho al quitar o
> anular, y el punto 19. La tabla de abajo, como historia.

### 18 · Restar al mandar, y devolver lo que no se hizo

- **Qué pidió**: que baje **al mandarlo a cocina** y no al cobrar. Al cancelar una mesa o un plato, preguntar si se ha
  cocinado algo y qué. Al cambiar un plato, que vuelva el de antes y baje el nuevo; primero se pregunta si estaba hecho
  y después se elige por cuál; y el aviso en la cocina se calla con **«OK»**.
- **Qué hay hoy**: baja al cobrar (0149), salvo Uber y Glovo, que ya lo hacen al aceptar (0193). Cambiar un plato existe
  (0132) y pregunta «¿Ya estaba hecho?», pero al final. Quitar un plato y anular una mesa no preguntan nada.

| Lo que pasa                      | Qué hace el almacén                                                         |
| -------------------------------- | --------------------------------------------------------------------------- |
| Se manda a cocina o a barra      | Baja el género, también lo que espera a «Marcha»                            |
| Se quita o se cambia, sin hacer  | Vuelve todo a su lote. Al cambiar, baja el nuevo                            |
| Se quita o se cambia, ya hecho   | No vuelve: se apunta como merma, con su motivo                              |
| Se anula una mesa                | Sale la lista de lo mandado y se marca lo que estaba hecho. Lo demás vuelve |
| Se cobra                         | Nada más, si ya había bajado. Si algo no bajó, baja entonces                |
| Se anula un ticket o se devuelve | Como hoy: vuelve lo del ticket anulado y lo de «Se cobró de más»            |

**Para no parar a nadie**: la pregunta viene contestada. Si la cocina ya lo marcó hecho, «Sí»; si no, «No». Lo que
espera a «Marcha» no pregunta: nadie lo ha empezado.

**Por qué va sola.** Hoy una misma línea guarda dos cosas: **el género que baja** y **lo vendido, con su dinero y su
coste**. Hay que separarlas: el género al mandar, el dinero al cobrar. De ahí leen Ventas, Por producto, Consumo, el
food cost, Análisis, el consumo de Uber y Glovo y lo que hace la 0198.

**Qué vigilar**: las mesas abiertas el día del cambio (una vez y solo una); lo mandado antes de medianoche y cobrado
después; las partes, el menú, las opciones y los refrescos; juntar y mover mesas; la venta rápida, que cobra antes; lo
hecho sin internet, que sube después; y el inventario contado con mesas abiertas. **La prueba que manda**: lo que queda en
el almacén y lo vendido tienen que dar lo mismo que hoy en cada servicio sin cambios.

### 19 · Las ventas, aparte de los movimientos, y lo que carga la base

- **Qué pidió**: que los cientos de movimientos de aceite al día no tapen lo demás: «Movimientos» y «Ventas» aparte, con
  los últimos 50, y una auditoría de los datos que crecen demasiado.
- **Qué hay hoy**: un solo historial con un filtro «Ventas». Ya se pide de 50 en 50.
- **Qué se hará**: dos pestañas, con «Movimientos» sin ventas. **Ventas, resumida** por día y producto («Aceite · 4,2 l en
  63 platos»), que se abre. **Y se mide**: qué tablas crecen, cuánto por local y qué consultas tardan, con un local de
  prueba de un año. Con los números se decide qué se resume y qué índice falta.
- **Qué vigilar**: **el libro del almacén no se borra ni se cambia**. Se resume aparte, para leerlo más rápido. Va con el 18
  porque cambia cuántas líneas se escriben.

## 6 · Parte 5 · Equipo

### 20 · Incidencias, dentro de Fichajes

Un cuadro con su símbolo de alerta y cuántas hay, arriba en Fichajes, que abre la lista. Equipo queda en cuatro y el botón
de las apps vuelve a su sitio. **Una sola lista con tres filtros**: el nombre, el periodo y el tipo (todas, faltas, retrasos o
fichajes). Justificar y «Está bien» siguen igual. **Qué vigilar**: los avisos, el Panel y la ficha llevan a la dirección de
hoy, que tiene que seguir llevando al sitio.

### 21 · Las propuestas de vacaciones

**Abiertas, en negociación y cerradas**, con quién y qué fechas se cruzaron. Hoy solo salen las pedidas y las próximas
aprobadas: las de «otras fechas» y las rechazadas están guardadas, pero no se ven. El saldo y cómo se aprueban no cambian.

### 22 · Las nóminas

- **Por qué solo sale una persona**: visto en el código, la lista enseña a quien tiene su ficha laboral rellena, y nunca
  a uno mismo.
- **Qué se hará** (Richi, 19-dic; el punto A del apartado 10): **«Subir una nómina»**, que pregunta **de quién es**, de qué mes
  y el documento, y la guarda. La lista, **todo el equipo mes a mes**, con quién la tiene y a quién le falta, también quien no
  tiene la ficha rellena. «Subir las del mes» (un PDF con todas, que se reparten) se queda. **Sin interruptor en Ajustes.**
- **La nómina no es el contrato**: son dos documentos, cada uno en su sitio y con su nombre. La nómina, **solo en documento**.
- **Qué vigilar**: son datos delicados. Las ven quien lleva los datos del equipo y cada uno **la suya**; subirla a quien no es
  se puede corregir; y el aviso «ya tienes tu nómina» llega solo a esa persona.

## 7 · Parte 6 · Los menús, las fotos y el alta

### 23 · Descargar el menú, con diseños

El botón, a la vista y con color. «Cartel en A3» pasa a **«Cartel para imprimir»**. El de hoy se queda como **«Original»** y
se añaden otros, para el cartel, el PDF y la imagen, **con el logo del local** en el tamaño que pida cada estilo. **Qué
vigilar**: muchos platos, nombres largos, sin logo o con un logo apaisado, y los alérgenos. Los diseños se hacen para que
sirvan también en M11 (la carta para imprimir), sin dibujarlos dos veces.

### 24 · Nuestras fotos para los platos

Al tocar la foto, junto a «Cambiar» y «Quitar», **«Elige de nuestras fotos»**, por categorías (entrantes, primeros, segundos,
postres y bebidas) y con buscador. **Dos cuidados**:

- **Las marcas.** Las de un banco de fotos no valen: las licencias de [Unsplash](https://unsplash.com/terms) y
  [Pexels](https://pexels.com/terms-of-service), leídas en un buscador el 19-dic, dejan fuera los logos. **Se usan los logos que
  dio Richi** (el punto C del apartado 10), y solo en la bebida de esa marca: la ley deja nombrar el producto de otro para decir
  cuál es, con usos leales ([lo investigado](../legal/lo-investigado.md)). **[VERIFICAR]** las condiciones enteras del banco.
- **La foto no es la de su plato.** Se dice al elegirla, y para Uber tiene que medir 320 px o más.

### 25 · El código de vendedor, en su propio paso

Hoy va plegado al final de Crear cuenta y se pasa por alto. Será **una de las primeras pantallas**, con correo o con Google:
se escribe el código, **«Aceptar» se enciende en naranja** y dice el descuento, o **«No tengo código»** y se sigue. **Qué
vigilar**: quien llega por el enlace o el QR del vendedor lo trae escrito; a la vuelta de Google no se pierde; un código que
no vale no frena el alta; y la comisión del vendedor.

## 8 · Lo que se propone de más

1. **La IA aprende los nombres**: si «TOM. PERA C/5» es el tomate, la próxima vez sale unido. Se mira qué guarda hoy la ficha
   del proveedor antes de añadir nada (parte 3).
2. **Albarán repetido**: avisar antes de sumarlo otra vez (parte 3).
3. **Subida fuerte de precio**: decirlo en el mismo resumen, con los platos a los que toca. El aviso de subidas ya existe: se
   usa el mismo límite (parte 3).
4. **El tope de espera**, en todas las apps y no solo en la venta rápida (parte 1).
5. **El local de prueba con un año de datos** (parte 4) sirve después para la auditoría de Estook TPV.

## 9 · Cómo se hace cada parte, para no romper nada

1. **Antes**: se lee la decisión que lo hizo, se reproduce el fallo y se apunta todo lo que lee lo que se va a tocar.
2. **La maqueta**, si la lleva, se aprueba antes del código.
3. **Cada fallo, con su prueba**, que se ve fallar sin el arreglo.
4. **Todas las pruebas** y las de pantalla, en el ordenador y en el móvil, antes de subirlo.
5. **La migración, si la hay, se puede deshacer**, y la versión de antes sigue funcionando sin ella.
6. **Sus pasos para Richi** y una pausa: no se empieza la siguiente con un fallo de la anterior.

## 10 · Lo que contestó Richi (19-dic)

**A · Las nóminas** (punto 22). «No hacerla activable en Ajustes, es complicarlo demasiado»: se elige de quién es al subirla,
se guarda y cada uno ve la suya. «No es lo mismo nómina del mes que el contrato». Fuera el interruptor y la sección «Equipo».

**B · El horario de Uber** (punto 9). Pidió un botón «Guardar» y un texto que diga dónde subirlo, «o buscar otra forma más
óptima y automática; tú dirás cuál es la mejor forma, no quiero una chapuza». **La mejor es que se suba solo**: Uber solo acepta
la carta entera, pero deja leer la que tiene. Al guardar, Estook lee la de Uber, le cambia **solo el horario** y la devuelve: lo
que la carta tenga sin subir sigue sin subir. Si nunca se ha subido la carta, se guarda y va con la primera. Si Uber falla:
«Guardado, pero no ha llegado a Uber», con «Reintentar» y la ruta escrita («en Estook: Carta › Carta online › Uber Eats ›
Subir a Uber Eats»), que sirve también con el TPV bloqueado.

**C · Las fotos de marcas** (punto 24). Dejó una carpeta con los logos: 7Up, Coca-Cola (normal, light y zero), Fanta (naranja y
limón), Kas (naranja y limón), Lipton, Nestea, Pepsi (dos versiones y Zero), Red Bull y Schweppes. **El mismo día la amplió**:
Aquarius (el de siempre y el de naranja), Fuze Tea limón, Sprite, Mahou, Heineken, Estrella Galicia y 1906, y cambió Schweppes y Coca-Cola
light por otros grandes. **Solo la 1906 (250 px) no llega a los 320 px de Uber**; las demás, sí. Las aguas, si las quiere, faltan.
Pidió hacerlo en el chat siguiente: **las bebidas de marca se adelantan a la parte 2**, con su maqueta antes; las fotos de comida
del punto 24 siguen en la parte 6.

**D · El lector** (punto 17). En Safari: «a veces no lee y otras tarda mucho, pero otras lo hace rapidísimo». Encaja con lo visto
en el código (la cámara sin pedir calidad ni enfoque, y la imagen entera en cada lectura). **Por comprobar** en la parte 3, con
códigos de verdad.

## 11 · Lo que decidió la IA

1. **Juntar tres puntos de la lista en uno** (pedidos, compras desde el almacén y albaranes): parte 3.
2. **La tarjeta va a la caja principal** si hay varias abiertas (punto 2).
3. **Lo que espera a «Marcha» ya baja** al mandarlo, y vuelve sin preguntar (punto 18).
4. **La auditoría de Estook TPV sigue en su sitio**, después de Servicio y Negocio. Antes de pasar a la parte 5 se repasan
   juntas la 3 y la 4, que son las que mueven el almacén.

## 12 · La parte 1, construida (19-dic)

Sin migración y sin caja nueva. La web y la API aguantan cada una la versión anterior de la otra.

**1 · La venta rápida.** El número de la cuenta se guarda **antes** de mandar y se repite hasta que Estook contesta. Si ya estaba
hecho, se sigue por el cobro de esa venta; si está en una mesa, se abre la mesa. **El TPV no espera más de 20 segundos** (60 con
Uber, Glovo y los PDF): al pasarse, sigue como sin internet, con los mismos números. Y las cuentas vacías se deshacen solas a los
dos minutos, **también las que ya había**.

**2 · «¿En qué caja va?»**, fuera. Con varias abiertas, a **la caja de centro** y, si no la hay, a la que se abrió antes.

**4 · «Sala»**, la primera y la que se abre. «Ahora», a su lado, con su número.

**5 · Los avisos, por local.** La campana cuenta los del local en que se está y los de la empresa. En el menú de locales, un punto
y cuántos hay en los otros. «Leer todos», solo los que se ven. Y el aviso del móvil se abre **en su local**.

**Lo que mira esto (efecto rebote)**: el resto de lo personal. El chat y el tablón ya iban por local; los fichajes, las horas y
las notas son de la persona en todos sus locales, a propósito. La caja del cobro la leen el cierre, retirar, devolver y cambiar
la forma de pago: guardan la misma que antes, elegida de otra manera.

**Lo que decidió la IA en la parte 1**:

1. **El tope de espera, solo en el TPV.** En Estook, subir un PDF o preguntar a Fogón tarda más de 20 segundos y está bien.
2. **«Se mandaron y no se han cobrado» pasa a «Pendientes de cobrar»**, que dice qué es.
3. **Al cobrar, una segunda pregunta antes de seguir sin internet.** Si Estook no contesta, se le pide otra vez con la misma
   clave: casi siempre ya está cobrado y contesta con su ticket. Sin esto, la caja que firma sus tickets (0159) haría otro.
4. **Con el ticket mandándose, no se toca**: lo añadido en ese momento se perdía.
5. **Una vacía que Estook no deja deshacer** (tuvo platos y se quitaron) se sigue enseñando, para cerrarla a mano.

**La maqueta del punto 3**: [la marca de bebidas en la mesa](../maquetas/la-marca-de-bebidas-en-la-mesa.html). En el móvil, la copa y
la campanita asoman por fuera de la mesa: por dentro tapaban los minutos. **Aprobada por Richi (19-dic), con una condición**: «solo
es un extra pequeño para avisar de que faltan bebidas; las mesas funcionan muy bien, no quiero cagarla con eso». La copa **se suma y no
cambia nada más**: ni el estado, ni el color, ni el texto, ni los minutos, ni las otras marcas, ni lo que pasa al tocar la mesa. Una
prueba compara la mesa con copa y sin ella: todo lo demás, igual. Se programa en la parte 2.

## 13 · La parte 2, construida (19-dic)

Sin migración y sin caja nueva. La web y la API aguantan cada una la versión anterior de la otra.

**3 · La copa.** Abajo a la derecha de la mesa, en un círculo blanco, mientras queden bebidas por sacar. Lo demás de la mesa no se
ha tocado: una prueba dibuja la misma mesa con copa y sin ella, en todos sus estados, y compara el resto.

**6 · El calendario.** Los avisos de varios días van arriba y cada uno guarda su fila toda la semana; los sueltos, debajo.

**7 · «Cobro con tarjeta».** Se pregunta al entrar, se repite si falla y el aparato recuerda lo último que supo, así que sale desde
el principio. Sale también en el buscador.

**8 · «La cámara vale»**, con el icono del almacén en los dos sitios.

**9 · El horario de Uber.** «Guardar» lo guarda y lo sube. Uber no deja cambiar solo el horario: su orden sustituye la carta entera
([lo investigado](../legal/lo-investigado.md), F8). Por eso Estook **lee la carta que hay en Uber, le cambia el horario y la
devuelve**. Lo que esté sin subir sigue sin subir. Dos subidas del mismo local no van a la vez: la segunda espera.

**11 · Las bebidas, en Bebidas.** En «Secciones», cada tipo de bebida dice «en Bebidas»: se ordena ahí y, al tocarlo, abre Bebidas.

**12 · La copa entera en una hoja.** Precio, dosis y con qué se pide. «Se vende a peso» y las preguntas de otros platos ya no salen.

**13 · El precio de Uber, fuera de la ficha.** En su sitio, un enlace a Carta online. Es el mismo dato: no se pierde ninguno.

**Lo que mira esto (efecto rebote)**: los pedidos de Uber, los agotados y el precio siguen leyendo lo mismo. La regla del precio de
Uber la sigue mandando la API, para quien tenga Estook abierto de antes. Cambiar una copa deja su número, su receta y lo vendido.

**Lo que decidió la IA en la parte 2**:

1. **La copa no sale en los taburetes**: solo caben el número y el color, y su distintivo ya dice «bebidas».
2. **El color y el significado de la copa**, también en Ajustes › Los colores de la sala, con los demás.
3. **Si alguien cambia la carta directamente en Uber**, al guardar el horario se respeta: se parte de lo que hay allí.
4. **Si la carta de Uber no es la que subió Estook, no se toca.** Se dice, con «Reintentar» y la ruta para subirla entera.
5. **El lápiz de cada tipo de bebida**, también en el TPV: si no, al mandar los tipos a Bebidas se perdía dónde cambiar su color.
6. **Al cambiar los refrescos de una copa, «Solo esta»** viene marcado: lo más corto, sin cambiar las demás sin querer.
7. **El precio de Glovo sigue en la ficha**, en quien lo tenga conectado, hasta que tenga su pestaña en Carta online (Glovo · 2).
   Quitarlo ahora lo dejaba sin ningún sitio.

**La maqueta de lo que falta**: [el botón «Bebidas» y las fotos de marca](../maquetas/las-bebidas-de-marca.html), con los logos de
Richi. **Aprobada el 19-dic** (apartado 14). Trae dos cosas que no pidió, para que las decida: que Estook **encuentre la marca** por el nombre o por el
producto del almacén, y **poner de una vez** las fotos que faltan.

## 14 · El botón «Bebidas» y «Nuestras fotos», construidos (19-dic)

**Aprobado por Richi el 19-dic**, la maqueta entera: «para las bebidas está bien, me mola este método». Y pidió más: «para comida puedes
agregar algunas de stock típicas», «pon secciones y un botón que sea nuestras fotos a la hora de subir, así pueden elegir», «no te pases
pero que haya variedad». Después: «vale con una cosa de cada», «mientras no hagan la app más lenta». **El punto 24 sale entero de la
parte 6.** Sin migración y sin tocar la API.

**10 · El botón «Bebidas»** de Productos y precios, en azul y con su copa, como en la maqueta.

**24 · Nuestras fotos.** Al tocar «Poner foto» en la ficha de la Carta:

- **Una bebida de marca**: Estook la encuentra por su nombre («Coca-Cola Zero») o por el producto del almacén que se vende tal cual (la
  caña, por su barril), y dice por qué. Al lado, las otras de la misma marca.
- **Si duda, pregunta**: «Fanta» a secas no dice si es de naranja o de limón; un «Brugal con Coca-Cola» no es una Coca-Cola.
- **Un plato**: «Tu foto» o «Nuestras fotos», y las que se le parecen por el nombre, a la vista.
- **La galería**: 74 fotos, una de cada cosa, y los 22 logos, en once secciones y con buscador.
- **Todas de una vez**: encima de la lista de Bebidas, «Tenemos la foto de 7 de tus bebidas». Solo las que no tienen foto y cuya marca se
  sabe del todo. Se desmarca la que no sea; si una falla, las demás se ponen.
- **Puesta**, la ficha enseña «Así la ve tu cliente».

**De dónde salen las fotos**: de Foodiesfeed, con una licencia que deja usarlas en una app y venderla ([lo
investigado](../legal/lo-investigado.md), apartado E). Son fotos de verdad: se miró en la ficha de cada una que no fuera de inteligencia
artificial. El origen de cada una, en `apps/app/public/nuestras-fotos/LEEME.md`.

**No hacen la app más lenta**: van fuera del programa y no se baja ninguna hasta abrir la galería (lo vigila una prueba). Las de la
galería pesan menos de 22 KB cada una.

**Lo que mira esto (efecto rebote)**: la foto se guarda con la misma orden de siempre, así que la carta del cliente, el TPV y Uber la
leen igual. La ficha del almacén usa la misma pieza y sigue como estaba. La lista de Bebidas del TPV es la misma, sin el aviso.

**Lo que decidió la IA**:

1. **La foto de un plato nunca se pone sola**, aunque el nombre acierte: se sugiere y se elige. Las de marca sí se ponen juntas.
2. **Con Uber Eats activo, se avisa de que puede no aceptar un logo**: sus normas no dejan logotipos sueltos en la foto de un artículo
   (lo investigado, F9). Por eso la maqueta decía «En tu carta y en Uber Eats» y la app dice «En tu carta online».
3. **No hay croquetas, tortilla, bravas ni calamares**: no salió una foto de verdad con licencia. Si Richi da las suyas, se añaden.
4. **De paso, dos cambios seguidos en Carta online ya no se pisan** (lección 345): poner el envío y el mínimo rápido podía perder el
   envío. Venía de la 0194 y lo sacó GitHub.
5. **El precio ya no se parte** en la lista de Bebidas: el «€» caía a otra línea en una tarjeta estrecha.

## 15 · Compras: la maqueta, aprobada, y que la IA no se equivoque al leer (20-dic)

**Aprobada por Richi el 20-dic**, [la maqueta entera](../maquetas/compras-pedir-registrar-y-precios.html), en ordenador y en móvil:
«acepto el tema de pedidos, las maquetas y eso, pero **que la IA que lea todo no cometa errores es importante**».

**Cambia respecto al apartado 4**: filas con icono en vez de dos tarjetas grandes; «¿Es uno de estos pedidos?» antes de registrar; y
Precios, una pestaña de Compras que no ve quien no ve precios.

**Ninguna IA acierta siempre.** Lo que se puede exigir es que **un error no llegue callado al almacén**: lo que no cuadra se
pregunta, y nada entra sin que una persona lo confirme.

**Visto en el código (20-dic), lo que hoy lo permite** (`fogon-lee.ts` y `albaranDeFogon.ts`):

- la IA **convierte las unidades ella** («si el albarán lo da en otra unidad, conviértelo»), y no dice que lo ha hecho;
- **no lee el total** del papel, así que nada comprueba la suma, ni que cantidad por precio dé el importe;
- si no sabe cuántos llegan de un producto que no estaba en el pedido, **se pone 1** sin avisar;
- un producto casado por parecido sale igual que uno seguro.

**Lo que tiene que cumplir**:

1. **La IA copia, Estook calcula.** Ella devuelve lo que pone el papel, tal cual: cantidad, unidad, precio, descuento, importe, IVA y
   totales. Las conversiones, las sumas y los céntimos los hace Estook.
2. **Las cuentas se comprueban**: cantidad × precio − descuento = importe, línea a línea; y la suma de las líneas, con la base del papel.
   Lo que no cuadra se señala en su línea. «Lo leído suma lo mismo que el papel» **solo sale si se ha comprobado**.
3. **Vacío antes que inventado.** Lo que no se lee se pregunta; nunca se pone un 1.
4. **La unidad, la que más falla**: si el papel y el producto no usan la misma, o la caja no dice cuánto trae, se pregunta. Lo que
   contesta la persona se guarda para ese producto y ese proveedor, y la próxima vez no se pregunta.
5. **Lo raro se pregunta aunque cuadre**: un precio o una cantidad muy lejos de lo de siempre, o un producto casado solo por parecido.
6. **Varias páginas**: que no falte ninguna ni entre una línea repetida.
7. **El IVA**: se guarda el precio sin IVA; un tique de supermercado lo trae con IVA, y hay que distinguirlo.
8. **Se mide antes de darlo por hecho**: una tanda de albaranes y tiques distintos (inventados, sin datos de nadie: el repositorio es
   público), con fotos torcidas, oscuras y arrugadas, y sus respuestas apuntadas. Cuántas líneas salen bien y, sobre todo, **cuántas
   mal sin avisar, que tienen que ser cero**. Las de Richi se prueban en su cuenta, sin subirlas aquí.
9. **El gasto**: leer cuesta 3 créditos y el local no pasa de 1,65 € al mes (0135). Si hiciera falta un modelo mejor o leer dos veces, se
   mide cuánto acierta y cuánto cuesta, y **se le pregunta a Richi antes**.

## 16 · Compras, en seis entregas, y qué se guarda de cada papel (20-dic)

**Aceptado por Richi el 20-dic.** Cada entrega, en su pull request:

1. **El lector de códigos** (apartado 17).
2. **La lectura que no se equivoca**: lo del apartado 15, medido con una tanda. Mejora ya «Leer el albarán» de hoy.
3. **«Registrar compra»**: una foto, varias hojas o un PDF, o a mano.
4. **La factura y la lista por días**: con su maqueta, aprobada antes de programarla.
5. **«Hacer un pedido»**.
6. **«Precios»**, que usa lo que guardan las anteriores.

**El camino que pidió**: se suben las hojas que hagan falta → **«Enviar»** → la IA saca los datos → se echa un vistazo y se corrige →
**OK** → «¿Quieres vincular una factura?». Queda guardada en su día. El día separa la lista, y si hay varias compras el mismo día, cada
una lleva un título que la distingue.

**Qué se guarda**:

| Papel       | Qué queda                                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------------------------- |
| **Albarán** | Sus datos, **6 años**, y se descargan en PDF cuando haga falta. Su foto, **3 meses**, para mirarla si algo no cuadra |
| **Factura** | Entera, tal como llegó (el PDF o la foto), **6 años**, unida a uno o a varios albaranes                              |
| **Tique**   | Como el albarán, y marcado como tique: **no espera factura**                                                         |

**La foto no sustituye al papel**: para tirar el original haría falta un programa homologado por Hacienda, y Estook no lo es. La app lo
dice en una línea. De dónde sale cada plazo, en [lo investigado](../legal/lo-investigado.md), apartado A.

## 17 · El lector de códigos, arreglado (20-dic)

**El punto 10.** Sin migración y sin desplegar la API.

**Por qué no leía.** Estook abría la cámara sin decir con qué calidad, y Safari da entonces una imagen pequeña, de 640 × 480. A la
distancia a la que un móvil enfoca (de 15 a 25 cm), cada raya del código ocupa **menos de un píxel**: no hay nada que leer. Más cerca
cabría, pero sale borroso. En Android casi siempre se salvaba, porque usa otro lector, el del propio móvil.

**Cómo se ha comprobado**: simulando la cámara con el mismo lector que usa Estook en el iPhone. **No se ha probado aún en un iPhone de
verdad**: es lo que tiene que mirar Richi (la 82).

| A qué distancia | Antes (640 × 480) | Ahora (1080p y solo el recuadro) |
| --------------- | ----------------- | -------------------------------- |
| 12 cm           | 10 de 24          | 24 de 24                         |
| De 15 a 25 cm   | **0 de 72**       | **72 de 72**                     |
| 8 cm            | Ninguno: borroso  | Ninguno: borroso                 |

**Lo que cambia**, en los tres sitios donde se escanea (Productos, el recuento y recibir un pedido):

- **Se pide la cámara en alta calidad** y se lee **solo lo que hay en el recuadro**, sin encogerlo.
- Si el móvil deja, **enfoca siempre y acerca al doble**, para no tener que arrimarlo.
- **Un código vale cuando se lee dos veces igual**: en una simulación, una imagen mala dio un número que no era.
- Botón **«Luz»**, solo si la cámara la tiene. Si en 6 segundos no lee nada, dice qué hacer.
- Al volver a Estook desde otra app, la cámara se abre otra vez en vez de quedarse en negro.
- **No espera a que el vídeo avise de que ha arrancado**: hay Safaris que no lo dicen nunca, y se quedaba en «Abriendo la cámara…». Lo vio
  la prueba en GitHub (lección 348).

**Lo que mira esto (efecto rebote)**: las tres pantallas usan la misma pieza, y lo que hacen con el código no cambia; el lector de mano
(USB o Bluetooth) y escribir el código a mano siguen igual.

**Lo que decidió la IA**: se abre en la misma ventana de siempre, y no a pantalla completa como en la maqueta, para no perder lo que se
estaba haciendo debajo; por dentro es igual. El zoom, al doble; las dos lecturas; y los 6 segundos.

## 18 · La lectura que no se equivoca, construida (20-dic)

**El apartado 15, hecho y medido.** Migración 0174 y desplegar la API. Mejora ya la pantalla de recibir de hoy; «Registrar compra» usará lo
mismo.

**Cómo funciona.** La IA **solo copia** lo que pone el papel: ni calcula, ni decide, ni rellena. Todo lo demás lo hace Estook con cuentas:

1. **Comprueba cada línea** (cantidad por precio, menos descuento, da el importe) **y el total** (las líneas suman lo que dice el papel, con su
   IVA).
2. **Busca qué producto tuyo es.** Solo lo da por seguro si el nombre encaja y no hay otro parecido, y el precio acompaña.
3. **Sabe cuánto trae cada unidad**: «6 botellas de 1 l», «caja de 5 kg», «2 docenas». Si no se sabe, lo pregunta: **nunca pone un 1**.
4. **Avisa de lo raro aunque cuadre**: un precio que no se parece al de siempre, mucho más de lo que suele llegar, una línea que sale en dos
   fotos, una devolución, algo sin cargo, una caducidad pasada o una hoja que falta.

**En la pantalla**, como la maqueta: «Revisa estos 2 y listo», una tarjeta naranja por duda con lo que pone el papel y sus botones. Lo claro
baja a la lista, con lo que pone el papel debajo. **Hasta que no queda ninguna, no se puede apuntar.** Lo que se contesta se aprende para ese
proveedor (`como_lo_llama_el_proveedor`): no se vuelve a preguntar.

**Nada dos veces.** Si ese número de ese proveedor ya está, dice quién lo registró y cuándo. Lo comprueba el servidor, también si dos personas
apuntan el mismo papel a la vez. Seguir lo decide una persona: «Es otro albarán, seguir».

**Medido** con 17 papeles inventados (torcidos, con sombra, arrugados, de varias hojas, tiques, a mano, con descuentos, con el IVA dentro) y la IA
de verdad:

| Tanda                                       | Líneas | Bien | Preguntadas | Mal sin avisar | Por papel            |
| ------------------------------------------- | ------ | ---- | ----------- | -------------- | -------------------- |
| Los 17 papeles                              | 137    | 125  | 15          | **0**          | De 0,05 a 0,26 cént. |
| Los 8 más difíciles, cuatro veces           | 300    | 271  | 41          | **0**          | 0,10 cént.           |
| Un folio de 32 líneas con letra muy pequeña | 128    | 128  | 0           | **0**          | Hasta 0,26 cént.     |

Una línea puede estar bien y preguntarse a la vez: por eso suman más. **No hace falta gastar más**: con la foto más grande no acierta más, así que
se queda como estaba, a 1.600 píxeles. Las pruebas gastaron unos 16 céntimos.

**Lo que no puede comprobar**: el lote y la caducidad no salen de ninguna cuenta. La IA dice si no se leen, y se enseñan para mirarlos. Y son
papeles inventados: **los de verdad los prueba Richi** ([la 83](../pasos/pasos-de-la-lectura-del-albaran.md)).

**Lo que mira esto (efecto rebote)**: si se sabe el importe de la línea, manda sobre el precio redondeado, y así el albarán suma lo mismo que
el papel; el coste medio y la factura lo leen de ahí. Recibir sin foto, la báscula, el escáner y la factura siguen igual. Quien no ve precios no
los recibe: ve si la suma cuadra, no cuánto falta. Las lecturas quedan guardadas en `herramientas/lectura` y se vuelven a corregir en cada PR,
gratis.

**Lo que decidió la IA**: cuándo un precio es raro; que «mucho» es el triple de lo máximo que ha llegado; que un papel sin importes o sin total se
mira a mano entero; que una devolución no entra; que lo que viene sin cargo se apunta sin precio; y hasta 6 hojas por lectura (la pantalla de
varias hojas es de la entrega 3).

## 19 · El albarán, también en PDF y con varias hojas (20-dic)

**Lo pidió Richi al probar la lectura**: «al menos para ir probando que me deje subir un PDF». La pantalla de varias hojas era de la entrega 3;
se adelanta **solo esto**, en la pantalla de hoy. Lo demás de la maqueta (¿Qué ha llegado?, registrar lo que no se pidió, proveedores y productos
nuevos) sigue siendo la entrega 3.

- **Dos botones**: «Foto del albarán», que abre la cámara como siempre, y **«PDF o varias fotos»**, para elegir un fichero o las fotos de todas
  sus hojas a la vez. Cuesta lo mismo: 3 créditos.
- **El PDF se pasa a fotos en el propio aparato**, al tamaño con el que está medida la lectura. Viaja y se lee igual que una foto: no hay una
  segunda manera de leer, ni API ni migración nuevas.
- **Todas las hojas o ninguna**: caben 6. Si hay más, lo dice antes de leer y no gasta; leer seis y callar las demás sería un albarán a medias.

**Lo que mira esto (efecto rebote)**: el cierre de caja y la merma usan el mismo recuadro y siguen con un botón; la carta y el contrato usan el
mismo paso de PDF a fotos, y no cambian de tamaño.

## 20 · La pestaña Pedidos y «Registrar compra», construidas (20-dic)

**La entrega 3 del apartado 16, en dos pull requests** (Richi, 20-dic, al plan: «mejora lo que veas a mejorar, para que sea más lógico para
el que lo use y fácil de usar»). Esta es **la primera: la pestaña, recibir un pedido y registrar a mano**. Migración 0175 y desplegar la API.
La segunda, la foto entera: las hojas antes de «Enviar», el proveedor que se lee del papel, los productos nuevos ya rellenos y la foto
guardada 3 meses. **Hasta entonces, con una foto se elige antes el proveedor**, como hasta hoy.

**Como la maqueta aprobada**, en ordenador y en móvil, con [sus mejoras](../maquetas/compras-registrar-con-las-mejoras.html):

- **Pedidos**: «Hacer un pedido» y «Registrar compra» junto al título; «Toca pedir hoy», «Llega hoy» y «Últimas compras». «Ver todo» es una
  sola lista con lo pedido y lo comprado: no se ha quitado nada de lo que había.
- **«¿Qué ha llegado?»**: primero, los pedidos que se esperan. Así nada entra dos veces.
- **Recibir un pedido**: «Sí, entero» en un toque, o «Con cambios», donde solo se toca lo que no cuadra.
- **A mano**: a quién, y qué. Se busca o se escanea, cuánto, el precio, y al siguiente. Se ve cuánto queda y cuánto habrá, y si el precio sube.
- **Es la misma pieza** desde Compras, desde Almacén › Productos, desde las acciones y desde un aviso.

**Lo que se ha mejorado** sobre la maqueta del 20-dic:

1. **Lo que se deja a medias no se pierde**: «La dejaste a medias», en ese móvil y para esa persona y ese local, hasta que se registra.
2. **Lo de siempre de ese proveedor**, a un toque, con lo último que costó; y «Vale lo mismo», para no escribir el precio.
3. **Los proveedores, por la última compra**; y uno nuevo se crea escribiendo su nombre, sin salir.
4. **Con el lector, sin tocar la pantalla**: leer otro producto da por bueno el anterior.
5. **«Pedir lo que faltó»**, al acabar de recibir con cambios: deja el pedido preparado.
6. **«Atrás» vuelve un paso**, también el del móvil, y no saca de la compra.
7. **Si hoy no llega nada, dice qué es lo próximo** y quién lo trae.

**Nada entra mal callado**: una compra igual (el mismo proveedor, el mismo día, las mismas cantidades y el mismo importe) se para aunque no lleve número, y seguir
lo decide una persona; un papel de hace días no pisa un precio más nuevo; y con un producto a medio escribir no se registra.

**Los tiques**: cada compra guarda con qué papel vino (albarán, factura o tique). **Un tique no espera factura** y sus precios se escriben con IVA;
se guardan sin él. Lo apuntado antes queda como albarán.

**Lo que mira esto (efecto rebote)**: la factura solo ofrece lo que la espera; la campana y Hoy llevan a la página nueva, también desde una app sin
actualizar; quien no ve precios registra igual y no recibe ninguno; el alta de producto, abierta desde una compra, no pregunta cuánto hay, para no
sumarlo dos veces. Si la API llega antes que la migración, todo entra como albarán.

**Lo que decidió la IA**: partirla en dos; que «compra igual» sea mismo proveedor, día, cantidades e importe; que lo de a medias se quede en el
aparato una semana, sin subir, y se borre al salir de la sesión; y que «No te falta nada» se diga en la fila de a quién toca pedir.

## 21 · La compra con foto, entera, y quién registra (21-dic)

**La segunda parte de la entrega 3** (apartado 16), con la base en la migración **0176** y desplegar la API. Como
[la maqueta aprobada](../maquetas/compras-revisar-fila-a-fila.html) (21-dic, Richi: «Dar por buenas las N correctas»), en ordenador y en móvil.

**Lo que hace**, en cuatro pasos:

1. **Las hojas**: fotos y PDF, **varios**, los que hagan falta. Se ven, se quita la que sobra, y **nada se lee hasta «Enviar»**. Caben 6 hojas, que es una lectura.
2. **De quién es**: no se elige antes. Estook lo lee del papel: por su NIF (solo si su control cuadra) o por su nombre. Si es uno tuyo, sigue
   solo; si se parece, pregunta «¿Es X?»; si es nuevo, propone crearlo **ya relleno** con el nombre, el NIF, el teléfono y el correo del papel.
3. **La revisión, fila a fila**: a la izquierda lo que pone el papel, que no se toca; en medio **«En Estook»**, con su buscador y «Crear un
   producto nuevo» (la ventana de siempre, con el nombre ya puesto); a la derecha **«Es correcto»**, que se convierte en cuánto llega y a qué
   precio. La unidad se cambia (la leche registrada en packs de 12 que se compra suelta entra en litros) y se ve cuánto había y cuánto habrá.
   **«Siguiente» no se enciende hasta que todas están listas.** De 25 en 25, para albaranes de 200 productos.
4. **«¿Lo registro?»**: cuántos entran, el total sin IVA y cuántos han subido; el papel, el número y la fecha se pueden cambiar. **La foto se
   guarda 3 meses** con la compra, y se ve desde su ficha («La foto», hoja a hoja).

**Nada entra mal callado** (lo más importante, Richi): la IA copia y Estook calcula. **El precio no se fía de la IA** (Richi, 21-dic: «puede
confundirse un 7 de un 1»): se comprueba con el importe de la línea; si no cuadra, sale en naranja con la cuenta («3 × 37,80 € no da los
95,40 € que pone el papel») y «Usar 31,80 €», y no deja seguir. Si lo escribe una persona, manda ella (lo mal leído puede ser el total): se
le avisa igual, pero no se frena. Lo que no suma, dos papeles distintos o una línea dudosa se dicen; una devolución no entra; un tique se
marca como tique; y la misma compra no entra dos veces.

**Quién registra** (Richi, 21-dic): **recibir pedidos, registrar compras, leer papeles y devolver al proveedor, solo el jefe de cocina, el
gerente y los de arriba** (quien puede cambiar `dato.precio_de_compra`: también área, chef corporativo, compras central y dirección). Nadie
más, ni con un permiso suelto: no existe ninguno por persona. **Hacer un pedido sigue como estaba**: lo empieza un jefe y puede invitar a un
cocinero a rellenar lo que falta, por si el jefe no está. Lo niegan el servidor, en castellano, y la base (`albaran_alta`, en la 0176). Esto
cambia lo que decía el apartado 20 («quien no ve precios registra igual»).

**Medido** (con fotos inventadas, 21-dic): 137 líneas, 126 bien, **0 mal sin avisar**; el nombre del proveedor, bien siempre; ningún NIF mal
usado. Gastado en medir: unos 20 céntimos, de 1 € como mucho. **Sin cambiar cómo lee**, no gasta más.

**Lo que mira esto (efecto rebote)**: Compras, Pedidos y la ficha de un pedido esconden «Recibir» y «Registrar compra» a quien no registra; la
acción «Recibir» del buscador, también; la ficha de una compra no ofrece «Devolver» a quien no registra; la prueba del modo cocina mide las
pantallas de registrar con un jefe (Marcos, el cocinero, ya no llega a ellas); el pedido recibido «con una foto» sigue con su revisión de
siempre; y si la API llega antes que la migración, leer sigue (la foto no se guarda) y registrar entra como hoy.

**Lo que decidió la IA**: la columna se llama **«Precio sin IVA»**, para que el de un tique no se confunda; el precio empieza por el unitario
del papel y se comprueba con el importe; el precio escrito a mano avisa sin frenar; el producto nuevo viene con su nombre y su proveedor, y el
precio lo pone la compra; «Cambiar» el papel en el último paso; «Una foto» y «Otra foto» según haya hojas; con una sola, «Dar por buena la 1
correcta»; en el móvil el total va arriba, a lo ancho, y si la unidad no cabe baja de línea (en 320 px el precio va debajo); y en el modo
cocina los textos naranjas pasan a oscuro, para leerse a 7:1.

**No entra ahora**: «Adjuntar factura» y la lista por días (la entrega 4), «Hacer un pedido» (5) y «Precios» (6).

## 22 · La factura y la lista por días: la maqueta, aprobada (21-dic)

**La entrega 4** (apartado 16). [La maqueta](../maquetas/compras-la-factura-y-los-dias.html), en ordenador y en móvil, **aprobada por Richi el
21-dic, con «Reclamar»** y 1 € como mucho para medir la lectura. **Se programa en su propia PR, después de la del apartado 23.** Pide que sea más
sencilla: **si la factura cuadra, no se revisa nada**, solo «Cuadra» y «Guardar»; lo demás sale únicamente cuando algo no cuadra.

**Qué hay hoy**: en Facturas, «Apuntar una factura» pide escribir el número, la fecha y los importes, y marcar sus albaranes; dice si cuadra. **No
guarda el papel**, no lo lee, una factura que no cuadra se queda así para siempre y, si te equivocas de albaranes, no se puede cambiar. «Todo lo
pedido y lo comprado» es una lista seguida, sin días.

**Lo que propone**:

1. **Adjuntar la factura** desde tres sitios: la pestaña Facturas, la ficha de una compra y al acabar de registrarla. El PDF, fotos o
   escribiendo los datos, que no gasta créditos. Leerla cuesta 3, como un albarán.
2. **Estook la compara**: lee el proveedor, el número, la fecha, los importes y los albaranes que lista, marca esas compras y dice «Cuadra», «Te
   cobran 12,40 € de más» o «Falta un albarán: el 8809».
3. **Si un albarán no cuadra, una pregunta**: «¿Cuál es el bueno?». **El de la factura**: el precio de ese producto se corrige desde hoy. **El que
   registré**: te cobran de más.
4. **Si trae un albarán que no está**: «Registrar esa compra» o «No ha llegado».
5. **Nada frena**: se guarda aunque no cuadre, y queda en «No cuadran» hasta que se reclame, llegue el abono o se marque como resuelta.
6. **La lista por días**: cada día, un grupo con lo que sumó; el mes se cambia con dos flechas, con su total. Cada compra dice qué trajo, y dos del
   mismo proveedor el mismo día llevan la hora.
7. **Lo que quedaba del apartado 16**: la factura se guarda 6 años tal como llegó, y los datos de una compra se descargan en PDF.

**«Reclamar»**: Richi dijo que sí el 21-dic. Abre su WhatsApp o su correo con el mensaje ya escrito y lo envía él. Sin eso,
Estook diría que te cobran de más y te dejaría a medias.

**Lo que decidió la IA** (se puede cambiar antes de programar):

- **Una compra que llega ya con su factura** (sin albarán) se guarda sola en Facturas, 6 años: hoy pide otra vez el mismo papel, y su foto se borraría a los 3 meses.
- **Hasta 5 céntimos se dan por redondeo.** Hoy, un céntimo ya sale «Con diferencia».
- **«Sin factura todavía»**, por proveedor, en la pestaña Facturas: de quién falta, cuántas compras son y cuánto suman.
- «Con diferencia» pasa a llamarse **«No cuadran»**, y «Sin comprobar», **«Falta un albarán»** cuando es eso lo que falta.
- **Equivocarse tiene arreglo**: «Cambiar qué compras cubre» y «Quitar esta factura», con quién lo hizo. Es la factura del proveedor: no toca las que emite el local.

**Lo que habrá que mirar al construirla (efecto rebote)**: el coste medio y los escandallos, que leen el precio que confirma la factura; las
devoluciones y sus abonos; la campana, Hoy y el buscador, que llevan a una factura; el plazo de 6 años en la conservación de datos; lo que
ocupan los PDF en el coste por local; y las facturas ya apuntadas, que siguen igual y sin papel.

**Medir la lectura**, cuando se apruebe: una tanda de facturas inventadas, con **1 € como mucho** (la del albarán gastó unos 20 céntimos). No se ha
gastado nada en la maqueta.

## 23 · Compras, solo de quien las lleva, y el pedido en una sola página (21-dic)

**Lo que vio Richi**: «Toca pedir hoy» › «Abrir» abre el panel de antes, a la derecha, y queda feo; **los cocineros no tienen que ver Compras**,
salvo el pedido concreto al que les invita un jefe o un gerente, que les llega al chat y les avisa, lo rellenan y **no lo envían**; y el flujo de
Compras es un poco lioso: más sencillo, no más complicado.

### Construido: quién ve Compras (sin migración, con la API)

**Compras es de quien envía pedidos**: jefe de cocina, gerente y los de arriba (`accion.enviar_pedidos`). **No se crea ningún permiso ni cambia el
de nadie.** La pestaña ya lo pedía, pero un cocinero entraba por la dirección, el buscador, el Calendario, un botón suelto o el chat.

- **El servidor lo niega**: la lista de pedidos, lo que toca hoy, la sugerencia, las compras y sus fotos, los proveedores (verlos, darlos de alta y
  cambiarlos) y lo de siempre. El buscador no le devuelve pedidos, facturas ni proveedores, y el Calendario, ninguna entrega. Fogón, tampoco.
- **La pantalla no lo enseña**: escribir la dirección de Compras lleva al Resumen de Almacén, y desaparecen «Registrar compra», «Hacer un pedido» y
  «Pídeselo a…».
- **La invitación llega por tres sitios**: la campana, el móvil y **el chat**, en su privado con quien se lo pide y con el pedido debajo para
  abrirlo. **Un solo timbre**: el mensaje no suena aparte del aviso.
- **El invitado ve ese pedido y nada más**: sin precios, sin la ficha del proveedor, sin enviar y sin cancelar. Al enviarlo el jefe, ya no lo cambia.
- **Un hueco que se cierra**: quien estaba invitado podía cancelar el pedido, y cambiarlo ya enviado.

**Lo que se queda, a propósito**: la regla de la base sobre los pedidos sigue siendo la del almacén, porque la cuenta de lo que ya viene de camino
la lee también la cocina: sin ella, el almacén le diría que falta lo que ya está pedido. Lo que no se ve lo niega la API, que es por donde pasa todo.

**El efecto rebote, mirado**: el Panel, «Lo que te falta», la campana, el resumen de la mañana, el Calendario, el buscador, el chat, Fogón (consultas
y sugerencias), los botones rápidos y la puesta en marcha.

### La maqueta del pedido, en una sola página (aprobada el 21-dic)

[La maqueta](../maquetas/compras-el-pedido.html), en ordenador y en móvil. Es la entrega 5 (apartado 14), **más sencilla que la aprobada el 20-dic**:

| Antes (20-dic)                                                | Ahora                                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| A quién, qué día, cómo, los productos, enviar y «enviado»     | **Revisar y enviar**                                        |
| Elegir entre la IA y a mano                                   | Se abre ya relleno con lo que falta, sin gastar             |
| «Abrir» lleva al panel de la derecha y «Pedir», a una ventana | La misma página desde «Pedir», «Seguir» y «Hacer un pedido» |

- **Un botón principal**: «Enviar el pedido». «Que lo rellene otro» y «Ajustar con Fogón» (2 créditos) son opcionales; lo demás, en los tres puntos.
- **Se guarda solo.** Si se deja a medias, está en «Toca pedir hoy», con «Seguir».
- **El cocinero invitado ve la misma página**, sin precios, y su botón es «Listo, avisar a Rosa».
- **Cómo lo hacen otros**: la guía de [Choco](https://choco.com/uploads/images/Choco_Starter_Guide.pdf) es elegir proveedor, poner productos, el día y
  enviar; [Lightspeed](https://o-series-support.lightspeedhq.com/hc/en-us/articles/31329447052699-Accessing-recommended-orders) rellena el pedido con
  lo que está por debajo del mínimo. Aquí es lo mismo, sin tener que pedir la recomendación.

**Lo que decidió la IA** (se puede cambiar): el mensaje del chat va a nombre de quien invita; quien no está en el chat del local recibe solo el aviso;
«Seguir» en vez de «Abrir» y «Por enviar» en vez de «Sin enviar», en la maqueta; y quitar la elección entre la IA y a mano.

**Richi, el 21-dic**: «están perfectas las compras, muy sencillo, fácil, como debería ser todo». Aprobada; construida en el apartado 24.

## 24 · El pedido, en una sola página, construido (22-dic)

Como la maqueta, en ordenador y en móvil, **sin migración y con la API**. El panel de la derecha y la ventana de «Un pedido nuevo» **ya no
existen**: «Pedir», «Seguir», «Hacer un pedido», la campana, el chat, el buscador, el proveedor y el Calendario abren la misma página.

- **Se guarda solo**, al momento de dejar de tocar y al salir. Sin conexión lo dice y lo reintenta, y no deja enviar lo que no se ha guardado.
- **Dos a la vez no se pisan**: si otra persona lo ha cambiado mientras tanto, Estook lee lo suyo y pone encima lo tuyo. Queda lo de los dos.
- **Un pedido por enviar y no dos**: «Pedir» abre el que ya haya de ese proveedor.
- **Lo que sirve ese proveedor**, debajo, para añadirlo de un toque. Buscando, salen también los demás productos.
- **Quién lo rellena**: su puesto, y primero quien está trabajando ahora. En Compras se lee «Marcos lo está rellenando» o «ya lo ha rellenado».
- **El PDF**, para el proveedor sin WhatsApp ni correo: lo hace el servidor, con la marca del local y **sin un precio**.
- **Con Fogón**: se le cuenta lo que pasa y cambia las cantidades, con el porqué de cada una y «Deshacer».
- **Uno enviado se mira.** Para cambiarlo, en los tres puntos; no se guarda hasta decirlo, y recuerda avisar al proveedor.

**Dónde está lo de antes** (no se quita nada): la nota, copiar el texto, el chat, enviarlo otra vez y cancelar, en los tres puntos; imprimir, en el
PDF; el precio, tocando el producto; la ficha del proveedor, tocando su nombre; «ya ha llegado, se pidió por teléfono», en dos pasos: «Ya se lo he
pedido por teléfono» y «Recibir el pedido».

**Un arreglo de paso**: la primera pantalla de Compras hacía tres lecturas por cada proveedor que reparte ese día. Ahora es una para todos: con 72
en la base de pruebas tardaba 2,6 segundos.

**El efecto rebote, mirado**: la campana y el chat del invitado, el buscador, el Calendario, el Resumen de Almacén, el Panel, los avisos del
móvil («Mañana toca pedir»), la ficha del proveedor, «Ver todo», Fogón, el modo cocina y el modo oscuro; medido a 320, 390, 768, 1180 y 1440.

**Lo que decidió la IA** (se puede cambiar):

1. Un pedido abierto y sin tocar se queda «Por enviar»; se quita en los tres puntos, con «Cancelar el pedido».
2. Cancelar uno sin enviar no obliga a decir por qué; uno enviado, sí, porque alguien lo está preparando.
3. En «Añadir» salen 12 productos y «Ver los que faltan»; en «¿A quién le pides?», el buscador sale con más de 8 proveedores.
4. En la historia de cambios, lo que toca seguido la misma persona cuenta como un cambio, no uno por toque.
5. El ejemplo de «Ajustar con Fogón» es «Boda de 40 el sábado»: el de la maqueta se cortaba en el móvil.
6. El precio se cambia tocando el producto entero, y no solo la cifra: es más fácil acertar.

## 25 · La factura y la lista por días, construidas (22-dic)

Como la maqueta del apartado 22, en ordenador y en móvil. **Con la migración 0177 y con la API.**

- **Adjuntar la factura**, desde Facturas, desde una compra o al acabar de registrarla: el PDF, fotos o los datos a mano. **La IA copia y Estook
  calcula**: comprueba que la base y el IVA dan el total, sabe de quién es, marca las compras que cubre y dice «Cuadra», «Te cobran 12,40 € de más» o
  «Falta un albarán: el 8809». Lo que no se lee bien se pide antes de comparar.
- **Si cuadra, solo se guarda.** Si no, se ve en qué compra, con «¿Cuál es el bueno?». Con el de la factura, el precio del producto se corrige desde
  hoy, y con él los escandallos. Con el que se registró, sale «Reclamar».
- **Reclamar**: el mensaje ya escrito, por WhatsApp, por correo o copiado. Lo envía la persona, y al volver se pregunta si ha salido.
- **Un albarán que falta** se registra desde la factura, con una foto o a mano, y **se une solo a ella**. O «No ha llegado», y entonces te lo cobran de más.
- **Facturas**: de quién falta la factura, cuántas compras son y cuánto suman; y las guardadas, con cómo está cada una.
- **Equivocarse tiene arreglo**: cambiar los datos y las compras que cubre, marcarla como resuelta, dejarla pendiente otra vez o quitarla.
- **La factura se guarda 6 años, tal como llegó**; una compra registrada con su factura la guarda sola. Los datos de una compra se bajan en PDF.
- **La lista por días**, un mes cada vez, con lo que sumó cada día.
- **«Entregar en»**, en el PDF del pedido: la dirección del local que pide. Si no está puesta, no queda un hueco, y al enviar se avisa de ponerla en Ajustes.

**La lectura, medida** con cuatro facturas inventadas (una de dos hojas con cinco albaranes y portes, una con envases y descuento, un abono y una foto
torcida que solo lista albaranes), leídas cuatro veces: **160 datos de 160**, a menos de una décima de céntimo cada una. Gastado en total: **un céntimo**.

**Lo que decidió la IA** (se puede cambiar):

1. **Los portes, los envases y un descuento general** no cuentan como diferencia: se dicen aparte y no se reclaman.
2. Si un albarán de la factura **ya estaba en otra**, lo dice: te lo cobran dos veces.
3. **Un abono por lo que cobraron de más** se une a esa factura y la da por resuelta.
4. Si el papel no lista sus albaranes, se marcan las compras que suman lo mismo; si no hay, todas las que esperaban factura hasta su fecha.
5. Si el producto que no cuadra se reconoce, su importe sale ya escrito.
6. Si no se puede subir el papel, **los datos se guardan igual**, y se dice que se añada desde su ficha.
7. **«Reclamada»** es una pastilla más: sigue sin cuadrar hasta que llegue el abono o se marque como resuelta.
8. **Quitar una factura** deja sus compras sin factura, devuelve los precios que cambió y borra su papel a los 30 días.
9. Los **6 años** se cuentan desde el final del año de la factura.
10. La hora de una compra solo se dice si se registró ese mismo día, y en la lista, solo si hay dos del mismo proveedor.
11. Lo subido como factura y que es un albarán **se registra como compra con las mismas hojas**, sin subirlas otra vez.

**El efecto rebote, mirado**: el coste medio y los escandallos (leen lo corregido), las devoluciones y sus abonos, la campana, Hoy, el buscador (dice
cómo está cada factura y no enseña las quitadas), los botones rápidos, el resumen del proveedor, el PDF del pedido, la API antes que la migración, el
modo cocina, el modo oscuro y las facturas ya apuntadas, que siguen igual y sin papel. **Un fallo que salió al probarlo de madrugada**: entre las
00:00 y las 05:00 la jornada es la de ayer, y no dejaba poner a una factura la fecha de hoy; arreglado, con su prueba.

## 26 · Precios, construida (22-dic)

La sexta y última entrega de Compras (apartado 16), como su maqueta (`compras-pedir-registrar-y-precios.html`), en ordenador y en móvil. **Sin
migración; con la API.** Con ella, la parte 3 queda entera.

- **Su pestaña**, entre Pedidos y Facturas. Estaba plegada encima de los proveedores. **Solo sale a quien ve los precios de compra**, y el servidor se lo
  niega a los demás.
- **Dos cifras**: lo que cuesta de más al mes lo que ha subido, y lo que se puede ahorrar al mes cambiando de proveedor.
- **Cuatro listas**: «Suben», «Bajan», «Dónde ahorrar» y «Pactados». Cada fila, con su proveedor, «6,90 → 8,20 €/l», «+19 %» y «+39 € al mes». Lo que más
  dinero mueve, arriba.
- **Cada producto tiene su página**: lo que ha cobrado cada proveedor en seis meses, quién lo deja más barato, con **«Pedirle»**, y lo que cuesta de cada
  venta cada plato que lo lleva, hace un mes y ahora. Lo de los platos, solo a quien ve lo que cuestan.
- **El aviso de una subida** lleva a la página del producto, y «Compra registrada», a «Suben» o a «Bajan». Las direcciones de antes siguen valiendo.

**Cómo se cuenta**: se compara por unidad (el litro, el kilo), nunca por la caja; frente a hace un mes; y al mes, con lo comprado en los últimos noventa
días, sin lo devuelto. Si no hay compras registradas, con lo que gasta el almacén. Lo que no se compra no lleva euros.

**Un fallo que salió al construirla**: al poner al día varias compras atrasadas, el precio que quedaba era el de la primera que se registraba. Quien
apuntaba el domingo el albarán del lunes y luego el del viernes se quedaba con el del lunes, y con él los escandallos. Ahora manda **el día del papel**,
se registren en el orden que se registren. Con su prueba, vista fallar sin el arreglo (lección 359).

**Lo que decidió la IA** (se puede cambiar):

1. Se compara con el precio **de hace un mes**, como «Qué ha cambiado» en Escandallos. La lista lo dice al pie.
2. Dos subidas en el mismo mes se suman; lo que sube y vuelve a su sitio no sale.
3. Un precio tecleado mal y corregido el mismo día no cuenta como bajada.
4. **«A quién se lo compras»** es a quien más se le ha comprado en tres meses, aunque la ficha del producto diga otro.
5. Un proveedor desactivado, o un precio que no se ve desde hace más de seis meses, **no cuenta como ahorro**.
6. Lo pactado se compara por la caja, y si ha cambiado de tamaño, por la unidad. Lo que ya se acabó lo dice y no se reclama.
7. **«Pedirle»** abre el pedido de ese proveedor con el producto dentro. Si hay uno a medias, lo añade a ese, sin tocar lo que ya llevaba.
8. En la gráfica, tres proveedores como mucho: a quien se le compra y los dos más baratos. Todos los precios, en «Cada precio».
9. Lo pactado se quita desde la página del producto. En la lista ya no hay un botón por fila.

**El efecto rebote, mirado**: la ficha del producto en el Almacén (cambiar un precio refresca Precios), Escandallos (el mismo «ahora»), los avisos, los
accesos rápidos, el buscador, «Compra registrada», el pedido a medias que otro tiene abierto (ve lo añadido y no guarda encima), corregir un precio con la
factura, las direcciones guardadas, y la app de quien no la ha vuelto a abrir, que sigue leyendo lo suyo.

## 27 · La parte 4, de otra manera: lo que no cuadra en el almacén (22-dic)

**Lo que decidió Richi**: el almacén **sigue bajando al cobrar** (0149). Bajar al mandar arreglaba solo las horas que la mesa está abierta, y tocaba lo
que se hace dentro del cobro. En su lugar, dos cosas: decir **si ya estaba hecho** al quitar un plato o anular una mesa, y que un producto en negativo
diga **por qué lo está y cómo se arregla**. **La A, construida** (abajo, «La A, construida»); la B y la C, con su maqueta antes del código. No se toca
nada de cobrar, de tickets ni de facturas.

### Lo que hay hoy, mirado en el código

- **Quitar un plato ya mandado y anular una mesa no apuntan nada** en el almacén: lo cocinado y no cobrado sigue constando. Cambiar un plato sí pregunta
  (0132), con `estaba_hecho` y `aMermaLoQueLlevaba` en `servidor/aplicacion/comandos/sala.ts`.
- Esa merma tiene **dos huecos**: no apunta más de lo que consta (con el producto a cero o en negativo no apunta **nada**) y lee la receta sin lo
  elegido al pedir («sin cebolla»). Lo vendido sí lo cuenta bien, con `loQueBajaUnPlato`.
- **El negativo se permite a propósito** (Manifiesto 28), pero en «Hoy» sale dentro de «agotados» (`consultas/hoy.ts`), que es otra cosa.
- `¿No cuadra?`, en la ficha, solo deja escribir cuánto hay. No dice por qué.
- **Una compra atrasada entra en el libro el día que se registra**, no el de su papel. Si el producto se contó entre medias, **ese género cuenta dos
  veces**. Pasa hoy, y pasaría más al arreglar negativos contando.
- El pedido sugerido ya aparta los descuadres grandes (`cuantoPedir`).

### Lo que hace el sector

[Supy](https://supy.io/blog/learn-negative-inventory-restaurant-stock-reports): el negativo es una pista. Ponerlo a cero tapa el fallo, y vuelve.
[Poster](https://knowledge-base.joinposter.com/en/why-negative-stock-levels-appear-in-poster-and-how-to-prevent-them): casi siempre es una compra apuntada
tarde o sin apuntar, y se cuenta al cerrar, con todo ya registrado. Ninguno de los dos habla de lo cocinado y no cobrado.

### Lo que se propone

**A · «¿Ya estaba hecho?», al quitar y al anular** (Estook TPV; [la maqueta](../maquetas/lo-que-no-cuadra-ya-estaba-hecho.html), **aprobada por Richi el 22-dic**)

- **Si ya salió, no se pregunta**: se dice que baja como merma. Con la cocina en papel, la pregunta viene sin contestar.
- **Se entiende sin leer** (Richi, 22-dic: la primera, «muy sobria», «obliga a leer todo»): la foto del plato arriba, cada motivo con su color y su
  dibujo, naranja con llama lo que estaba hecho, y el botón rojo dice cuánto va a merma. «¿Cuánto estaba hecho?»: Nada, 1 o Todo.
- **Los motivos, en botones**, también al quitar. «Era de otra mesa» no es merma: se apunta en la buena y baja cuando se cobra. «Se fueron
  sin pagar» marca todo.
- **Una bebida sin abrir** se desmarca y no baja. El motivo nuevo en Mermas: **«Hecho y no cobrado»**.

- **En la misma hoja del motivo**, sin un paso más: en marcha, viene en «No»; si espera a «Marcha», no se pregunta.
- **Al anular una mesa**, solo si hay algo mandado: la lista con lo que salió ya marcado, y se toca lo que cambie.
- **Un menú** pregunta por sus platos de dentro. Lo ya cobrado no se toca.
- Lo hecho va a **merma con su motivo propio**, con lo elegido al pedir y **aunque el almacén diga que no queda**. Lo mismo, al cambiar un plato.
- Un TPV sin actualizar no manda la respuesta: se quita como hoy, sin error.

**B · «No cuadran», en Almacén y en Hoy** (jefe de cocina y gerente)

Un producto en negativo deja de salir como «agotado». Al tocarlo, **una sola causa, la más probable, y un botón que la arregla**; lo demás, plegado en
«Es otra cosa». En este orden, porque primero va lo que se puede comprobar:

| Lo que Estook ve                                               | Lo que dice                                          | El botón              |
| -------------------------------------------------------------- | ---------------------------------------------------- | --------------------- |
| Hay un pedido enviado con ese producto, sin recibir            | «El pedido 14 de Mar Fresco no consta como recibido» | Recibir el pedido     |
| Una salida o una merma a mano desproporcionada                 | «El martes se sacaron 2.000 kg»                      | Anularla              |
| Nunca se ha contado ni comprado                                | «Nunca se ha contado»                                | Contar lo que hay     |
| Un plato resta mucho más que los demás, o es negativo a menudo | «Cada ración de Lubina a la brasa resta 5 kg»        | Revisar el escandallo |
| Se compra cada pocos días y hace más que no entra              | «Sueles comprarlo cada 4 días y hace 9 que no entra» | Registrar compra      |
| Nada de lo anterior                                            | «Puede estar mal contado»                            | Contar lo que hay     |

- **Contar es lo último**, y antes dice: «¿Ha llegado algo sin registrar? Regístralo primero, o contará dos veces».
- **Si hay muchos que nunca se han contado** (un local que empieza), no salen cuarenta avisos: uno, «Haz tu primer inventario».
- Tras arreglarlo, dice cómo queda: «Ahora constan 3 kg». Si sigue en negativo, la siguiente causa.
- **Sin campana y sin sonido**: una línea en Hoy y en el resumen del Almacén. En servicio no se avisa a nadie.
- Lo de Compras, solo a quien lleva las compras; un cocinero ve cuánto falta, sin precios.

**C · Que nada cuente dos veces**

- Al registrar una compra con fecha **anterior al último recuento** de un producto: «Lo contaste el lunes, después de llegar. ¿Ya estaba contado?», con
  «Sí» puesto. Con «Sí», la compra, su factura y su precio se guardan igual, y el almacén no sube.
- Al empezar un inventario con mesas abiertas: «Hay 4 mesas sin cobrar: mejor cuenta al cerrar». Avisa, no para.

**D · Lo que sigue igual del punto 19**: «Movimientos» y «Ventas», aparte; y medir qué tablas crecen. En su propia entrega.

### Las entregas

1. **A**, con su maqueta. 2. **B y C**, con la suya. 3. **D**.

### La A, construida (22-dic, la 0178 y con la API)

- **Base (0178)**: el motivo «Hecho y no cobrado» en las mermas, y en cada plato quitado, cuántas unidades estaban hechas.
- **Servidor**: `quitar_plato` y `anular_mesa` admiten lo hecho, y `aMermaLoHecho` lo baja con la receta y lo elegido al pedir, **aunque conste cero**.
  Cambiar un plato usa la misma cuenta: los dos huecos de arriba, cerrados. **Lo que ya tiene un cobro no va a merma**: baja con su cobro. Si apuntar
  la merma falla, el plato se quita igual y Sentry lo dice: en servicio nada para.
- **Estook TPV**: la hoja del plato, con su foto y sus pestañas (también en Nota, Devolver y Cambiar), y la ventana de anular, con las fotos.
  La comanda dice debajo del plato quitado «Estaba hecho», «Todo hecho» o «Hecho 1 de 2».
- **En cualquier orden**: la web se publica antes que la API. Con la API de antes no se pregunta nada y se quita como siempre; y un TPV sin actualizar
  tampoco falla.
- **Un fallo que ya estaba, arreglado** (lección 360): si quien quita no es jefe, el PIN del encargado salía **debajo** de la hoja del plato y no se
  podía tocar. Ahora sale encima de todo, también al abrir y cerrar la caja y en el cajón.

**El efecto rebote, mirado**: Mermas (su lista, sus totales, el CSV y el filtro salen del mismo motivo), el food cost y la desviación (suman por partida,
y esta es pérdida), los avisos de merma cara, Negocio › Informes (sigue leyendo el motivo de quitar y de anular), lo de llevar, liberar la mesa, y Uber y Glovo,
que tienen lo suyo (0193).

**Lo que decidió la IA**, para mirarlo:

1. En una bebida pone «¿Cuánto se ha gastado?», y una ya servida viene con «Todo».
2. De cuatro unidades en adelante, «Nada», menos y más, y «Todo»: cuatro botones no caben en un móvil.
3. «Se fueron sin pedir» solo sale si no hay nada mandado; con algo, «Se fueron sin pagar».
4. Quien no es jefe ve «Con el PIN de un encargado» debajo del botón, antes de pulsarlo.
5. En la cocina de papel, un plato suelto obliga a contestar; al anular una mesa o quitar un menú, viene sin marcar.

### Qué vigilar

El food cost y «Lo que se escapa» (una merma nueva ya no es fuga; un ajuste no es gasto); los lotes, que no saben de negativos (con −2 y una compra de 10,
el lote dice 10 y constan 8); dos personas arreglando lo mismo; anular lo arreglado; lo quitado sin internet; Uber y Glovo, que ya preguntan qué se
hizo (0193); el pedido sugerido; los avisos y el Panel; quien solo lleva unas zonas; y el modo cocina.
