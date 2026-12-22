# M20A · Estook TPV entero: cómo se construye

> **Estado (24-oct):** M20A · 1 · 1 (#130) y M20A · 1 · 2 (#131) **en producción**: la base y la API
> de la sala y la cocina, y unas primeras pantallas en `estook.com/tpv/`. **Richi las rechazó** el
> mismo día —un comandero dentro de Estook, no un TPV— y decidió **Estook TPV entero**
> ([0107](../../decisiones/0107-estook-tpv-el-tpv-entero.md)). **Qué hace cada pantalla** está en el
> [Anexo, capítulo 11](../../maestros/Estook-Anexo-TPV-y-Facturacion.md); aquí, **cómo se construye, en qué
> orden y cuándo se da cada entrega por buena**. **T1 · La puerta, en producción** (24-oct, #133,
> [0108](../../decisiones/0108-t1-la-puerta.md), migración 0083), y después **el PIN y la contraseña**
> ([0109](../../decisiones/0109-el-pin-y-la-contrasena.md)), lo que vio Richi al probarla. **T2 · La sala,
> en producción** ([0110](../../decisiones/0110-t2-la-sala.md), #135). **T3 · Los productos va en dos**: **T3 ·
> 1 · La botonera, en producción** ([0111](../../decisiones/0111-t3-1-la-botonera.md), #136), con el pan y el
> café ([0112](../../decisiones/0112-el-pan-y-el-cafe.md), #137); y **T3 · 2**, también en dos: **T3 · 2 · 1 ·
> Las opciones** ([0113](../../decisiones/0113-t3-2-1-las-opciones.md), #138) y **T3 · 2 · 2 · Monta tus
> bebidas** ([0114](../../decisiones/0114-t3-2-2-monta-tus-bebidas.md), #139), **en producción**. Antes de T4,
> **cada aparato a lo suyo** ([0115](../../decisiones/0115-cada-aparato-a-lo-suyo.md), #140): fichar en la caja,
> el comandero solo la sala y Estook TPV instalable. **T4 · Cocina y barra**, con sus maquetas dadas por
> buenas el 26-oct: **T4 · 1 · La cocina** ([0116](../../decisiones/0116-t4-1-la-cocina.md), migración 0090,
> #141), **en producción**; y **T4 · 2 · La barra y la alergia de la mesa**
> ([0117](../../decisiones/0117-t4-2-la-barra-y-la-alergia.md), migración 0092, #144), **en producción**.
> **La entrada nueva** ([0118](../../decisiones/0118-la-entrada-del-tpv.md), sin migración), con sus
> maquetas dadas por buenas el 26-oct, fusionada (#145). **T5 · La caja para Windows**, en dos ([0119](../../decisiones/0119-t5-la-caja-para-windows.md)): **T5 · 1 · Imprimir y el cajón**, en producción (#148); después, **la pausa del TPV** ([0121](../../decisiones/0121-la-pausa-del-tpv.md)) y **T5 · 2 · Sin internet**, en dos: **T5 · 2 · 1 · Cada aparato aguanta solo** ([0122](../../decisiones/0122-t5-2-1-cada-aparato-aguanta-solo.md)) y **T5 · 2 · 2 · La caja de centro** ([0123](../../decisiones/0123-t5-2-2-la-caja-de-centro.md), [0124](../../decisiones/0124-t5-2-2-2-los-pin-y-aparatos.md)), **en producción** (la caja 1.2.0, publicada el 2-nov). **T6 · La facturación**: su «Terminado cuando», escrito el 2-nov, y sus maquetas, **aprobadas** con las tres respuestas de Richi ([0125](../../decisiones/0125-t6-la-facturacion-las-tres-respuestas.md)); **T6 · 1 · El alta**, construida el 4-nov ([0126](../../decisiones/0126-t6-1-el-alta-de-facturacion.md), migración 0099), por fusionar.

## Cómo se trabaja cada entrega, para que no haya nada inventado

1. **Antes de escribir código**, se relee el capítulo 11 del Anexo y los apartados que cita la
   entrega. **Si falta algo para construir, se para y se pregunta a Richi en lenguaje llano**; no se
   decide al vuelo. Lo que sí se decide al construir (un nombre interno, una consulta) se apunta en
   «Lo que decidí al construirlo» de esa entrega, como siempre.
2. **Cada entrega sale de `main`, en su rama, con su pull request**, y Richi la prueba en IKATZ
   antes de la siguiente. Si se queda grande, se parte en dos y se dice aquí.
3. **Las maquetas mandan sobre el aspecto**
   ([Estook TPV · el TPV completo](https://claude.ai/artifact/EUZuQhUJSg13As8qeUWk5X)): una pantalla
   que no está dibujada se dibuja y se enseña antes de construirla.
4. **Se da por buena** cuando pasa su «Terminado cuando», las pruebas de siempre en verde, y la
   prueba de la plantilla (Plan, regla 14).

## Las entregas

| Entrega                                            | Qué deja (y dónde está escrito)                                                                                                                                                                                                                                                                                                                                                                                                 | Lo que sale de Estook                                                          |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **T1 · La puerta**                                 | **Vincular** (el primero con el correo, los demás con el código de 6 cifras o su QR, desvincular y el latido, 11.3) · **las cinco funciones** y el comandero personal · **solo el PIN** y el turno del operador · **el bloqueo** (11.4) · **la aprobación con el PIN de un encargado** (3.4) · **el inicio** con las baldosas que ya funcionan (11.5) · **el tema oscuro** (11.12) · Ajustes del TPV › Aparatos y PIN y bloqueo | «Abrir la sala» de Servicio › En marcha, y «El aparato para fichar» de Ajustes |
| **T2 · La sala**                                   | **El editor del plano en el TPV**, a ojo, con formas, giro, barra, paredes, salas y plantillas (11.9) · **el plano con sus dueños**, Todas · Mías y los estados (11.8), «Quedármela» · **pedir con los pases en pestañas** (11.10), con una página por sección de la carta hasta T3 · **el comandero en el móvil**                                                                                                              | «Tu sala» de Ajustes › Tu local                                                |
| **T3 · Los productos**                             | **La botonera** con sus tres caminos, «¿Quién lo prepara?» y «¿En qué pase sale?» (11.11) · **las opciones y los extras** (10.3) · **«Monta tus bebidas»**, varias raciones, las copas que se hacen solas y los cafés hechos (0106, 21 a 23) · `es_bebida` pasa a la botonera y se quita                                                                                                                                        | El interruptor «Es de bebidas» de la Carta                                     |
| **T4 · La cocina y la barra**                      | **La pantalla de cocina** (3.2): En marcha · Delivery · Fuera, tachar, «Esperando la marcha», NUEVO, ANULADO, CAMBIO y VUELVE, con su sonido · **la pantalla de barra**, con lo que prepara la barra                                                                                                                                                                                                                            | —                                                                              |
| **T5 · La caja para Windows** (M19a y M20A · 2)    | **Imprimir** la comanda y la cuenta, **el cajón**, y sala y cocina **sin internet** (capítulo 6, 3.6) · Ajustes del TPV › Impresoras y cajón                                                                                                                                                                                                                                                                                    | —                                                                              |
| **T6 · La facturación** (M20B)                     | **VeriFactu con Verifacti**, entero (capítulo 4), con el asesor                                                                                                                                                                                                                                                                                                                                                                 | —                                                                              |
| **T7 · Cobrar, la caja y las ventas** (M20C y M20) | **Cobrar** (10.5), **la caja** (11.6), **las ventas de hoy** (11.7), venta rápida y para llevar, y **el motor que resta del almacén** lo vendido (M20)                                                                                                                                                                                                                                                                          | —                                                                              |
| **T8 · Estook TPV para Android** (M20D)            | **La app de Android** con el mismo Estook TPV: imprimir en el propio aparato, **«TPV portátil»** al vincular, y **cobrar con tarjeta en el aparato** (Tap to Pay) y con un lector Bluetooth; luego los lectores en la nube y la caja Android de centro ([0134](../../decisiones/0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md))                                                                                        | —                                                                              |
| **Después, local a local**                         | El datáfono conectado (10.7), los pedidos de reparto (10.8, M29) y Revo conectado (M18)                                                                                                                                                                                                                                                                                                                                         | —                                                                              |

**Por qué en este orden.** Sin la puerta no hay TPV: todo lo demás necesita saber qué aparato es y
quién lo usa. La sala y los productos van antes que la cocina porque son lo que Richi ve primero y lo
que rechazó; la cocina ya tiene su base y su API desde 1 · 1. La caja para Windows va antes del cobro porque el cajón
y el ticket salen por la impresora. **Y nadie cobra con Estook TPV hasta que T6 esté entera** (Anexo,
capítulo 9): vender un programa de facturación que no cumple ya está prohibido desde el 29-jul-2025.

### T1 · La puerta, terminado cuando

- **En IKATZ**: Richi vincula **la caja** (un ordenador o una tablet) entrando con su correo, y su
  sesión ya no está al acabar; desde ella saca un código y vincula **un móvil como comandero
  personal** de un camarero y **una tablet como comandero compartido**.
- Pasan las pruebas de 11.15 de **vincular, el código, desvincular, el comandero que no abre el
  cajón, el comandero personal, el bloqueo y dónde cae cada uno**.
- **Estook TPV no se abre con la sesión de Estook** en ningún aparato, y «Abrir la sala» ya no está.
- **El PIN nuevo nunca es fácil** (todas las cifras iguales o una escalera). **Es de 6 cifras**, el
  de siempre (Richi, 24-oct, [0108](../../decisiones/0108-t1-la-puerta.md)).
- **Lo de la base**: `terminal.funcion` con las cinco, de quién es y su cajón; `codigo_para_vincular`;
  `turno_del_operador` (Anexo 7.1). Una migración, con su `.revertir.sql`.

### T1 · La puerta, entregada (24-oct-2026)

**Lo que hay** ([0108](../../decisiones/0108-t1-la-puerta.md), migración 0083): vincular la caja con el
correo (y su sesión se cierra) y los demás con el código de 6 cifras o su QR; caja, comandero para
todos, comandero personal y fichar (cocina y barra, con T4); el PIN y el turno del operador, «No has
fichado» y «solo entra quien ha fichado»; el bloqueo y «Bloquear»; quitar lo ya mandado aprobado por
un encargado con su PIN; el inicio con Mesas, Fichar, Agotados y Ajustes del TPV; solo oscuro; y
Ajustes del TPV › Aparatos (añadir, qué es y cómo se llama, desvincular) y › PIN y bloqueo. La API,
en **109 consultas y 261 comandos**.

**Las pruebas**: `la-puerta.prueba.ts` (contra la base: las de 11.15 que son de T1, y cambiar lo que es
un aparato), `la-sala-y-la-cocina.prueba.ts` (pasada a aparatos), `aparatos.prueba.ts`,
`despachador.prueba.ts` (las dos puertas, tasadas), `secretos.prueba.ts` y `contraste.prueba.ts`; y
las de pantalla `la-puerta.spec.ts`, `la-sala.spec.ts`, `la-jornada.spec.ts`,
`personas-y-fichajes.spec.ts` y `la-app-instalable.spec.ts`.

**Lo que decidí al construirlo**: los catorce de la [0108](../../decisiones/0108-t1-la-puerta.md), sección
4 —como que el código no «muere a los 5 fallos» (lo frena el tope por dirección), que recargar
bloquea, que la sala solo se abre desde un aparato vinculado, o que el aparato para fichar solo
cambia de nombre—.

### T2 · La sala, terminado cuando

- **En IKATZ**: Richi dibuja su salón y su terraza **sin escribir un número**, desde una plantilla, con
  la barra y una pared, y gira una mesa; lo ve al momento en el móvil.
- Pasan las pruebas de 11.15 de **las mesas, el plano y los pases en pestañas**, y las de 10.13 de
  abrir una mesa, añadir un plato y mandar.
- **Una comanda de cuatro platos en diez toques o menos**, desde el plano (10.3), medida.
- **«Tu sala» ya no está en Estook**, y lo que se dibujó allí está en el editor del TPV, igual.
- **Lo de la base**: `mesa` con su tipo y su giro (Anexo 7.2), y lo que ya había, migrado tal cual.

### T2 · La sala, entregada (24-oct-2026)

**Lo que hay** ([0110](../../decisiones/0110-t2-la-sala.md), migración 0085): **el editor de la sala en
Estook TPV**, a ojo, con las seis mesas y lo que no se abre, el número siguiente y el tamaño por las
plazas, estirar, girar, imán y guías, duplicar, elegir varias, deshacer y rehacer, salas en
pestañas y tres plantillas; **el plano del servicio** con Todas · Mías, las iniciales de cada
camarero, su estado con color, icono y texto, y «ha fichado la salida»; **«Quedármela»**; y **pedir
con los pases en pestañas**, con una página por sección. «Tu sala» ya no está en Estook.

**Las pruebas**: `plano.prueba.ts` (el dominio), `geometria.prueba.ts` (mover, estirar y girar),
`losPases.prueba.ts`, `la-sala-dibujada.prueba.ts` (contra la base: las de 11.15 de las mesas y el
plano) y `la-sala.spec.ts` (dibujar en el TPV, pedir con las pestañas y **cuatro platos en diez
toques, contados**).

**Lo que decidí al construirlo**: los quince de la [0110](../../decisiones/0110-t2-la-sala.md), sección 2.

### T3 · Los productos, en dos (25-oct)

T3 se quedaba grande (la regla 2 de arriba), y se parte en dos ([0111](../../decisiones/0111-t3-1-la-botonera.md),
punto 1): **T3 · 1, la botonera**, que decide qué se vende en el TPV y a dónde va; y **T3 · 2, lo de
cada producto**, que se monta encima.

### T3 · 1 · La botonera, terminado cuando

- **En IKATZ**: Richi abre Ajustes del TPV › Productos y ve su carta ya puesta («Traer toda la
  carta», lo que hizo la migración); cambia «¿Quién lo prepara?» de una página y de un botón (el pan,
  de «Nadie»), crea un producto desde cero y lo ve en la carta de Estook, «sin escandallo»; y pide con
  «Lo más pedido».
- Pasan las pruebas de 11.15 de **productos y de «¿Quién lo prepara?»**.
- **Lo que estaba «de bebidas» va a la barra sin que nadie toque nada**, y «Es de bebidas» ya no está
  en Estook.
- **Lo de la base**: `pagina_del_tpv`, `boton_del_tpv` y lo de `local` (Anexo 7.2); `es_bebida` pasa a
  ellas y se quita.

### T3 · 1 · La botonera, entregada (25-oct-2026)

**Lo que hay** ([0111](../../decisiones/0111-t3-1-la-botonera.md), migración 0086): **Ajustes del TPV ›
Productos** con los tres caminos, las páginas con sus dos preguntas propuestas por el nombre, su
color y su orden, los botones con lo suyo, «Nuevos en la carta», «Lo nuevo entra solo» y «Nuevo
producto»; y **al pedir**, la botonera por páginas con «Lo más pedido» la primera, cada botón a quien
lo prepara. «Es de bebidas» ya no está en Estook.

**Las pruebas**: `botonera.prueba.ts` (el dominio), `losPases.prueba.ts`, `la-botonera.prueba.ts`
(contra la base: las de 11.15 de productos y de «¿Quién lo prepara?», lo nuevo que entra solo aunque
lo ponga un jefe de cocina, y la migración de lo que estaba «de bebidas») y `la-botonera.spec.ts`
(montarla en el TPV y pedir con ella).

**Lo que decidí al construirlo**: los quince de la [0111](../../decisiones/0111-t3-1-la-botonera.md),
sección 2.

### El pan, el agua y los cafés (25-oct-2026)

Lo vio Richi al probar T3 · 1, y va antes de T3 · 2 ([0112](../../decisiones/0112-el-pan-y-el-cafe.md),
migración 0087): **«Pan y agua»** la primera página y **«Cafés»** la última, y **«Pan para 4»** en la
mesa. Las pruebas, en `la-botonera.prueba.ts` y `la-botonera.spec.ts`.

### T3 · 2 · Lo de cada producto, en dos (25-oct)

Sus maquetas las aprobó Richi el 25-oct, con la auditoría que les añadió cinco cosas
([0113](../../decisiones/0113-t3-2-1-las-opciones.md), sección 1). Se parte en dos (punto 1 de la 0113):
**las opciones** van primero, porque las copas de «Monta tus bebidas» las usan.

### T3 · 2 · 1 · Las opciones, terminado cuando

- **En IKATZ**: Richi pone la guarnición a una hamburguesa (obligatoria, una) y unos extras con lo que
  gastan; la pide y no le deja sin la guarnición; vende jamón a peso; cambia un precio desde el TPV y lo
  ve en la carta de Estook.
- Pasan las pruebas de 10.12 de **las opciones obligatorias, los grupos con lo que gastan y el producto
  a peso**.
- **Lo de la base**: los grupos de opciones con su mínimo, su máximo, su precio y lo que gasta cada
  opción (Anexo 7.2 y 10.3), y lo elegido congelado en cada línea.

### T3 · 2 · 1 · Las opciones, entregada (25-oct-2026)

**Lo que hay** ([0113](../../decisiones/0113-t3-2-1-las-opciones.md), migración 0088): en la hoja de cada
botón, **«Opciones al pedirlo»** con sus grupos («+ Grupo nuevo», «Cambiar», «Copiar y cambiar»), **el
precio** (el de la carta) y **«Se vende a peso»**; al pedir, **la hoja de lo que se elige**, de un toque
si es una sola pregunta obligatoria; y en la cuenta y la cocina, lo elegido y lo que pesó.

**Las pruebas**: `opciones.prueba.ts` (el dominio), `las-opciones.prueba.ts` (contra la base: lo
obligatorio, el precio, lo congelado con lo que gasta, la cocina, a peso, el precio y quién lo monta) y
`las-opciones.spec.ts` (montar la guarnición y el jamón a peso, y pedirlos).

**Lo que decidí al construirlo**: los catorce de la [0113](../../decisiones/0113-t3-2-1-las-opciones.md),
sección 3.

### T3 · 2 · 2 · Monta tus bebidas, terminado cuando

- **En IKATZ**: Richi monta sus bebidas con «Monta tus bebidas» (buscador, «Solo lo que falta», «Mismo
  precio a todas»); la caña, la doble y la jarra del mismo barril; sus copas con «¿Con qué?» y vende un
  Havana 7 con Coca-Cola; y enciende sus cafés con su precio.
- Pasan las pruebas de 10.12 de **las raciones, las copas y los cafés**, con lo que deja cada copa.
- **Lo de la base**: lo que ya hay (el plato, su escandallo «tal cual» o con receta, y los grupos de
  T3 · 2 · 1), sin tablas nuevas si no hacen falta.

### T3 · 2 · 2 · Monta tus bebidas, entregada (25-oct-2026)

**Lo que hay** ([0114](../../decisiones/0114-t3-2-2-monta-tus-bebidas.md), migración 0089): en Ajustes del TPV
› Productos, **«Monta tus bebidas»**, con tres pestañas. **Bebidas**: lo del almacén con sus raciones
propuestas, lo que cuesta cada una y su precio. **Copas**: las botellas con la dosis de la casa, lo que
deja cada copa y su «¿Con qué?». **Cafés**: los de serie, con su coste de verdad o el aproximado. Cada
una es un plato con su botón y su escandallo; la copa se pide en dos toques.

**Lo de la base**: sin tablas nuevas; en el local, **las dosis de la casa**, y la función que guarda lo
del TPV que vive en el local (arregla un fallo de T3 · 1: punto 11 de la 0114).

**Las pruebas**: `bebidas.prueba.ts` (el dominio: qué es cada bebida y cómo se vende),
`monta-tus-bebidas.prueba.ts` (contra la base: las raciones con su escandallo, las copas con su «¿Con
qué?», los cafés con y sin receta, las dosis y quién las monta) y `monta-tus-bebidas.spec.ts` (montar la
caña, la Coca-Cola y una copa, y pedirlas).

**Lo que decidí al construirlo**: los doce de la [0114](../../decisiones/0114-t3-2-2-monta-tus-bebidas.md),
sección 3.

### Cada aparato a lo suyo, entregada (25-oct-2026)

Lo vio Richi en las maquetas de T4, y va antes ([0115](../../decisiones/0115-cada-aparato-a-lo-suyo.md), sin
migración): **el comandero, solo la sala**, y sin fichar no entra; **se ficha en la caja**, con el botón
naranja, sin entrar; **los Ajustes del TPV, solo en la caja**; el aparato para fichar ya no se vincula; y
**Estook TPV instalable**, como Estook, que ahora también se ofrece a instalar en el ordenador.

**Las pruebas**: `la-puerta.prueba.ts` (sin fichar en el comandero, fichar en la caja, dónde se cae y los
ajustes solo en la caja), `cada-aparato-a-lo-suyo.spec.ts` (el recorrido entero en la pantalla) y
`personas-y-fichajes.spec.ts` (quien no tiene correo ficha con su PIN en la caja).

**Lo que decidí al construirlo**: los once de la [0115](../../decisiones/0115-cada-aparato-a-lo-suyo.md),
sección 3.

### T4 · La cocina y la barra, las maquetas (25-oct)

**2.ª versión** ([`docs/maquetas/t4-la-cocina-y-la-barra.html`](../../maquetas/t4-la-cocina-y-la-barra.html)),
con lo que dijo Richi de la 1.ª: **la cocina no confirma nada** (tachar y destachar de un toque, sin PIN
ni margen; la mesa sale sola al tachar el último), **«Llamar al camarero»**, lo que ya salió **en su
pestaña, «Acabados»** (lo de los últimos 40 minutos a la vista, lo de antes plegado; Richi, 26-oct: «si
se vende mucho se peta»), **sin fichas técnicas en el servicio**, la alergia de la mesa solo para verla,
y el sonido siempre. **Richi las dio por buenas el 26-oct** con ese cambio. Siguen abiertas dos
preguntas que no frenan T4: la caja para Windows con lo de Estook Link dentro (T5), y qué es «sin acceso a
precios» en el comandero.

### T4 · La cocina y la barra, en dos (26-oct)

Se parte en dos (regla 2): **T4 · 1 · La cocina**, la pantalla de cocina y lo que la sala le dice; **T4 ·
2 · La barra y la alergia de la mesa**, la pantalla de barra (la misma, con lo que prepara la barra), la
alergia de la mesa en la sala y en la cocina, y la hora en el ✓ de la cuenta.

### T4 · 1 · La cocina, terminado cuando

- **En IKATZ**: Richi vincula una tablet como **pantalla de cocina**, sin PIN, y se queda encendida. Pide
  una mesa por pases en un comandero: en cocina sale **el ticket entero** al momento, **suena**, con el
  1.º en marcha y el 2.º en espera. Tacha los platos de un toque (otro toque destacha); al tachar el
  último, la mesa pasa sola a **Acabados**, y la sala ve que toca marchar. Marcha el 2.º: en cocina sube
  con **«¡MARCHA EL 2.º!»** y suena distinto. Toca **«Llamar a Lucía»** y en el comandero de Lucía sale
  «La cocina te llama»; marca **«Tienen prisa»** en una mesa y en cocina sube con su franja.
- **Los colores del tiempo**: verde, ámbar a los 10 minutos y rojo a los 20, que se cambian en la caja
  (Ajustes del TPV › Cocina y barra), con el sonido.
- **Acabados**: lo de los últimos 40 minutos a la vista y lo de antes plegado, con la mesa y una flecha.
- **La cocina no confirma nada** y **no ve ni un importe**, tampoco llamando a la API a pelo.
- Pasan las pruebas de 3.7 de la cocina: el ticket entero, la cocina no marcha, marchar llega al
  segundo, y la pantalla no tiene operador ni se bloquea.
- **Lo de la base**: la pantalla del local, reconocida por su llave, con el permiso de cocinar y nada
  más; «tienen prisa» y «la cocina te llama» en la cuenta; y los minutos y el sonido en el local.

### T4 · 1 · La cocina, entregada (26-oct-2026)

**Lo que hay** ([0116](../../decisiones/0116-t4-1-la-cocina.md), migración 0090): **la pantalla de cocina**,
vinculada una vez y sin PIN, con **En marcha** y **Acabados**; el ticket entero de cada mesa, tachar y
destachar de un toque, el color del tiempo, el sonido, el teclado de cocina y **«Llamar a …»**. En la sala,
**«La cocina te llama»** con «Ya voy», y **«Tienen prisa»**. En la caja, **Ajustes del TPV › Cocina y
barra**.

**Las pruebas**: `laCocina.prueba.ts` (el color, lo acabado, qué suena y el teclado),
`la-pantalla-de-cocina.prueba.ts` (contra la base: sin PIN y con su llave, sin un euro, tachar y
destachar, que no marcha ni quita, lo que lee, la prisa, la llamada y los ajustes) y `la-cocina.spec.ts`
(el recorrido entero en la pantalla, con la sala en otra ventana).

**Lo que decidí al construirlo**: los diez de la [0116](../../decisiones/0116-t4-1-la-cocina.md), sección 3.

### T4 · 2 · La barra y la alergia de la mesa, terminado cuando

- **En IKATZ**: Richi vincula una tablet como **pantalla de barra**, sin PIN. Abre una mesa, en sus
  opciones marca **«⚠ Alergias › Gluten»**, y al tocar un plato que lo lleva la sala avisa: «No pedirlo»
  o «Pedirlo, la cocina lo verá». Pide una caña y ese plato, y manda: la caña sale en la barra y el plato
  en cocina, **las dos tarjetas con la franja roja** y el plato con **«LLEVA GLUTEN»**. La barra tacha la
  caña y la sala ve **«✓ 21:33»** en la cuenta. Un café después, tarjeta nueva en la barra.
- **Nadie confirma nada**, ni en cocina ni en la barra, y **la barra no ve ni un importe**.
- Pasan las pruebas de 3.7 de la alergia y de la barra.
- **Lo de la base**: la alergia de la mesa, que la sala marca y la cocina solo lee; y lo que lleva cada
  plato, congelado al pedir.

### T4 · 2 · La barra y la alergia de la mesa, entregada (26-oct-2026)

**Lo que hay** ([0117](../../decisiones/0117-t4-2-la-barra-y-la-alergia.md), migración 0092): **la pantalla de
barra**, la de cocina con lo que prepara la barra, sin pases y por rondas; **la hora en el ✓** de la
cuenta; y **la alergia de la mesa**: en las opciones de la mesa, en la botonera (el borde rojo y el aviso
al tocar), en la cuenta y en las pantallas de cocina y de barra (la franja y «LLEVA GLUTEN»).

**Las pruebas**: `la-barra-y-la-alergia.prueba.ts` del dominio (la ronda de la barra y lo que lleva) y de
la base (cada pantalla lo suyo, la ronda, devolver, la alergia que se congela, se cambia y se junta, y que
la pantalla no la cambie), `las-opciones.prueba.ts` (lo que añade una opción) y
`la-barra-y-la-alergia.spec.ts` (el recorrido entero, con la caja, la barra y la cocina a la vez).

**Lo que decidí al construirlo**: los once de la [0117](../../decisiones/0117-t4-2-la-barra-y-la-alergia.md),
sección 3.

### La entrada nueva, entregada (26-oct-2026)

Lo pidió Richi tras T4 · 1, y va antes de T5 ([0118](../../decisiones/0118-la-entrada-del-tpv.md), sin
migración, maquetas en [`docs/maquetas/la-entrada-del-tpv.html`](../../maquetas/la-entrada-del-tpv.html)):
**se entra a la sala** (sin inicio de baldosas), con **Fichar y el engranaje arriba**; **el plano cabe
entero**; **los Ajustes del TPV en grupos**, con su dibujo, su color y cómo está cada uno, y «Editar
sala» dentro; **cada aparato con su color**; y **mantener pulsado un producto** para agotarlo o
pedirlo con una nota.

**Las pruebas**: `la-entrada-del-tpv.spec.ts` (la sala primero, el plano entero, el engranaje y
mantener pulsado), `la-puerta.spec.ts` y `la-puerta.prueba.ts` (todos caen en la sala), y
`comanda.prueba.ts` (pedir con una nota).

**Lo que decidí al construirlo**: los doce de la [0118](../../decisiones/0118-la-entrada-del-tpv.md),
sección 3.

### T5 · La caja para Windows, en dos (27-oct)

Lo que se llamaba Estook Link va dentro de **un programa para el PC de la caja**, con Estook TPV tal
cual ([0119](../../decisiones/0119-t5-la-caja-para-windows.md), maquetas en
[`docs/maquetas/t5-la-caja-para-windows.html`](../../maquetas/t5-la-caja-para-windows.html), #147). Richi
contestó sus cuatro preguntas el 27-oct: se prueba **en el restaurante de un amigo** (Windows
táctil, una Epson por cable de red, la cocina con papel y pantalla, la barra que prepara y los
camareros con Android), **Android sí e iPhone si alguien lo pide**, **sin firmar hasta vender**, y
**en dos entregas**.

### T5 · 1 · Imprimir y el cajón, terminado cuando

- **La caja para Windows** (`apps/caja-windows`, Electron) se descarga desde la franja de la caja web
  en Windows, se instala sin firmar (con el aviso azul de Windows) y **se le pasa la caja** con un
  código de «Pasar a la app» de Ajustes del TPV › Aparatos: llega con su nombre, su cajón y su
  función, y **la del navegador deja de valer** en su petición siguiente. Arranca con Windows y a
  pantalla completa si se marca, y se actualiza sola con la caja sin mesas abiertas.
- **Ajustes del TPV › Impresoras y cajón** (gerente): **«Buscar impresoras»** en la red del local
  (solo dentro del programa; en la web dice que se descargue), **«Imprimir prueba» y «¿Ha
  salido?»**, qué imprime cada una (cocina, barra o caja), si tiene el cajón, **la de reserva**,
  quitarla, y **«Abrir el cajón»** de prueba, con permiso, motivo y su rastro en la auditoría. Su
  línea dice cómo están («3 impresoras · 1 cajón»). **La dirección de una impresora nunca llega a
  la pantalla**: solo a la caja que la imprime (Anexo 6.8).
- **Cocina y barra dicen dónde sale lo suyo**: pantalla, papel o las dos (Ajustes › Cocina y barra).
- **En papel, a 80 mm**, como en las maquetas: **la comanda** de cocina y la de la barra al mandar,
  con la mesa enorme, el pase, lo que espera, la nota, la alergia de la mesa en negro invertido y
  quién la pidió; **«¡Marcha el 2.º!»** al marchar; **ANULADO** al quitar algo ya mandado o anular
  la mesa; **VUELVE** al devolver un plato; **la cuenta** desde las opciones de la mesa, con
  «Documento no válido como factura»; **reimprimir la comanda**, marcada «COPIA»; y el papel de
  prueba. Lo de «Nadie» no imprime. Una comanda con cocina y barra son **dos trabajos**.
- **El contenido lo compone el servidor una vez**, en el formato intermedio (Anexo 6.5), y el
  programa lo traduce a ESC/POS (`packages/impresion`). **Cada trabajo tiene su id**: reintentar no
  imprime dos veces.
- **La caja imprime también bloqueada** y sin nadie dentro: recoge la cola **con su llave**, al oír
  el toque al segundo y una vez por minuto por si acaso.
- **Si una impresora no responde**, a los 10 segundos sale por **la de reserva**; **sin papel o sin
  responder**, la sala lo ve en una franja en todos los aparatos, y la caja suena.
- **Sin pantalla de cocina, marchar va directo**, sin el aviso «lo de antes aún no ha salido».
- **El ticket del cobro y el cajón al cobrar**, no: llegan con T6 y T7.
- **Las pruebas**: el traductor y la composición byte a byte; la cola con una impresora de mentira
  que escucha en el 9100 (apagarla, mandar tres comandas y encenderla: salen las tres, en orden y
  sin repetirse); que un comandero no abre el cajón ni con el PIN del gerente; que la dirección de
  la impresora no sale en ninguna respuesta de la pantalla; la que ataca la API desde otro negocio;
  y las de pantalla de Impresoras y cajón, la cuenta y marchar sin pantalla de cocina.
- **En el restaurante del amigo**: una comanda pedida en un Android sale en la impresora de cocina
  **en menos de 6 segundos** (Anexo 6.8), y la cuenta en la de la caja.

### T5 · 1 · Imprimir y el cajón, en producción (27-oct-2026)

En producción (#148) ([0119](../../decisiones/0119-t5-la-caja-para-windows.md), sección 4; migración 0093;
[sus pasos](../../pasos/pasos-de-t5-1.md)): **la caja para Windows** en `apps/caja-windows` (Electron), con su
instalador hecho en GitHub; **la cola** (`impresora` y `trabajo_de_impresion`), que la caja recoge con
su llave; **el traductor** a ESC/POS en `packages/impresion`; **Ajustes del TPV › Impresoras y cajón**;
la comanda en papel al mandar, marchar, quitar, devolver y anular; la cuenta y reimprimir en las
opciones de la mesa; la franja de «sin papel»; marchar directo con la cocina en papel; y **«Pasar a la
app»**. Falta la prueba en el restaurante del amigo de Richi, con su Epson.

**Las pruebas**: `impresion.prueba.ts` y `escpos.prueba.ts` (el papel y sus bytes), `la-cola.prueba.ts`
(con una impresora de mentira en el 127.0.0.1: apagada, sin papel, la reserva, y tres que salen en
orden y una vez al encenderla), `las-impresoras.prueba.ts` (contra la base: sin la dirección en la
pantalla, un trabajo por sitio, ANULADO, la cuenta, COPIA, el cajón que no abre un comandero y «Pasar
a la app»), y `la-caja-para-windows.spec.ts` (la pantalla, con un puente de mentira).

### La pausa del TPV (28-oct-2026)

Lo que vio Richi con la caja para Windows ya publicada, antes de seguir ([0121](../../decisiones/0121-la-pausa-del-tpv.md),
migración 0095, [sus pasos](../../pasos/pasos-de-la-pausa-del-tpv.md)): **la zona segura del iPhone** en todo Estook
TPV; **el pase lo elige el camarero** (fuera «¿En qué pase sale?»); **lo de llevar, todo junto y
programado** a una hora; **«Nº de comensales»**; **«Fichar» con la caja abierta pide el PIN a todos**;
y **volver a vincular** un aparato sin duplicarlo. Las pruebas: `la-puerta.prueba.ts` (volver a
vincular con el código y con el correo, sin otra caja, y quién ficha), `la-sala-y-la-cocina.prueba.ts`
(lo de llevar, todo junto y programado), `laCocina.prueba.ts`, `texto.prueba.ts`, `impresion.prueba.ts`,
y las de pantalla de la sala y la botonera, que ya no esperan que la página marque el pase.

### T5 · 2 · Sin internet, en dos (29-oct)

Las pantallas que faltaban se dibujaron y **Richi las aprobó el 29-oct**
([`docs/maquetas/t5-2-sin-internet.html`](../../maquetas/t5-2-sin-internet.html) =
[las maquetas](https://claude.ai/artifact/6zeuHkJtKYVZgX6Fkdjo5u)); lo demás ya estaba aprobado en
las de T5. Se entrega en dos: primero **cada aparato aguanta solo**, que sirve también en el
iPhone; después **la caja de centro**.

### T5 · 2 · 1 · Cada aparato aguanta solo, terminado cuando

- **Cada aparato guarda** lo último que leyó (él mismo, el plano, la botonera y las mesas que abrió)
  y **abre sin internet** con ello.
- **Sin internet se abre la mesa, se pide, se manda y se marcha**, guardado en el aparato con su
  clave y en su orden; la mesa abierta sin internet sale en el plano, y lo mandado, aparte y en
  ámbar.
- **Entra con el PIN sin internet quien ya entró ese día en ese aparato**; su PIN sube cifrado y lo
  da por bueno Estook al volver.
- **La franja ámbar** con lo que falta por subir y **«Ver»**; al volver, **«Conexión recuperada · 12
  cosas subidas, ninguna repetida»**, una vez.
- **En IKATZ, con el iPhone en modo avión**, se pide en dos mesas, la franja dice cuántas cosas
  faltan, y al quitar el modo avión llegan a cocina **una vez y en orden**.

### T5 · 2 · 1 · Cada aparato aguanta solo, entregada (29-oct-2026)

En su pull request ([0122](../../decisiones/0122-t5-2-1-cada-aparato-aguanta-solo.md), sin migración, la
API sin órdenes nuevas; [sus pasos](../../pasos/pasos-de-t5-2-1.md)): **lo guardado** en `apps/tpv/src/sinInternet/`
(`laCopia.ts`, `quienEntroHoy.ts`, `laCola.ts`, `loGuardado.ts`, `subir.ts`, `laConexion.ts` y la
franja), **la subida** en `ganchos/usarSubirLoGuardado.ts`, y en la API, **entrar con el PIN
cifrado** (`entrar_con_pin` con `pin_cifrado`) y **abrir, pedir, mandar, marchar y bloquear**
aceptando lo hecho sin internet. Las pruebas: `la-puerta.prueba.ts` (sin internet),
`subir.prueba.ts`, `loGuardado.prueba.ts` y `sin-internet.spec.ts`, con el navegador sin red.

### T5 · 2 · 2 · La caja de centro, terminado cuando

- **La caja hace de centro**: escucha en el wifi del local, solo a los aparatos vinculados; los
  Android y la pantalla de cocina le mandan y le leen por el wifi (con el permiso de red local de
  Chrome); ella **comprueba los PIN de todos**, imprime, reparte y **guarda en su disco** lo que
  falta por subir. **Los iPhone y los iPad** guardan lo suyo, como en T5 · 2 · 1.
- **Ajustes del TPV › Aparatos dice quién llega a la caja** sin internet, y si la caja va por wifi o
  por cable: **valen las dos** (Richi, 29-oct); por wifi no se avisa en el servicio.
- **Un Android con datos le dice al camarero que se conecte al wifi del local** (Richi, 29-oct): sin
  él, sin internet no llega a la caja.
- **La pantalla de cocina, mejor una tablet Android**; un iPad vale, y sin internet la cocina tira
  del papel.
- **Fichar sin internet en la caja**, con el PIN que comprueba ella.
- **Con el router de internet desenchufado**, una comanda tomada en un Android sale en la pantalla
  de cocina y en la impresora **en menos de 2 segundos**, y al volver está en la nube **una sola
  vez** (M19a, Anexo 3.7 y 6.8).
- **Contestado por Richi el 29-oct** (0122, punto 5). La caja escuchará en la red del local: el
  instalador deja abierto el cortafuegos de Windows **solo para redes privadas**.

### T5 · 2 · 2 · 1 · La comanda llega por la caja, entregada (31-oct-2026)

En dos, como T5 · 2 · 1: **primero que la comanda llegue**, después los PIN y Aparatos. En su pull
request ([0123](../../decisiones/0123-t5-2-2-la-caja-de-centro.md), migración **0097**, la API sin órdenes
nuevas, la caja **1.1.0**; [sus pasos](../../pasos/pasos-de-t5-2-2.md); maquetas de los cuatro avisos,
[`t5-2-2-la-caja-de-centro.html`](../../maquetas/t5-2-2-la-caja-de-centro.html), aprobadas el 31-oct):
**el centro** en `apps/caja-windows/src/el-centro.ts` (escucha en el 47100, sobres cerrados, imprime
una vez y guarda en el disco); **lo que viaja** en `packages/dominio/src/centro.ts` y
`centro-cifrado.ts`; **el comandero** en `apps/tpv/src/sinInternet/laCaja.ts` y `paraLaCaja.ts`;
**la cocina** en `apps/tpv/src/cocina/porLaCaja.ts` y `losTachados.ts`; **la franja** del permiso de
Chrome y los datos móviles en `LaFranjaDeLaCaja.tsx`; y en la API, el latido con `centro` y
`llega_al_centro`, `elCentro` en la cola de la caja y la cabecera `x-por-la-caja`.

### T5 · 2 · 2 · 2 · Los PIN y Aparatos, terminado cuando

- **Entra con su PIN sin internet cualquiera del local en un aparato que llegue a la caja**: la caja
  comprueba los PIN de todos (Toast no deja entrar sin internet).
- **Fichar sin internet en la caja**, con el PIN que comprueba ella.
- **Ajustes del TPV › Aparatos dice quién llega a la caja** (lo dice ya cada latido,
  `llega_al_centro_en`) y si la caja va por wifi o por cable.
- **Los avisos de Windows** de la maqueta de los avisos (secciones 2 y 3): el cortafuegos y el wifi
  como «red pública».

### T5 · 2 · 2 · 2 · Los PIN y Aparatos, entregada (2-nov-2026)

En su pull request ([0124](../../decisiones/0124-t5-2-2-2-los-pin-y-aparatos.md), migración **0098**, la
API con **un comando nuevo**, `los_pin_del_centro`, la caja **1.2.0**; [sus pasos](../../pasos/pasos-de-t5-2-2.md),
los de las dos partes; sin pantallas nuevas): **los PIN en la caja** en
`packages/dominio/src/centro-pin.ts` y `apps/caja-windows/src/el-centro.ts` (`pin` y `fichar`);
**lo que dice Windows** en `apps/caja-windows/src/windows.ts`; **entrar y fichar por la caja** en
`apps/tpv/src/sinInternet/porLaCaja.ts`, `ElPin.tsx` y `FicharEnLaCaja.tsx`; **Aparatos** en
`apps/tpv/src/ajustes/QuienLlegaALaCaja.tsx` y `logica/quienLlegaALaCaja.ts`; **el aviso de antes
de que pregunte Windows** en `sinInternet/ElAvisoDeWindows.tsx`; y en la API, `fichar_en_la_caja`
con `pin_cifrado`, y el latido y `los_aparatos` con qué es cada aparato y cómo llega.

### T6 · La facturación, en dos (2-nov)

Es M20B (Plan) con el capítulo 4 del Anexo y sus pruebas del capítulo 8. Las pantallas nuevas, en
[`docs/maquetas/t6-la-facturacion.html`](../../maquetas/t6-la-facturacion.html) =
[las maquetas](https://claude.ai/artifact/6vBMCXXQKZKFMPTcMXknxS), **aprobadas por Richi el 2-nov**
con la A en sus tres preguntas. Se entrega
en dos, como T5 · 2: **T6 · 1 · El alta**, porque sin ella nadie emite, y **T6 · 2 · Emitir**.

**Todo en pruebas hasta que estén las once condiciones** del capítulo 9 del Anexo (la primera, la
revisión escrita de un asesor): se emite contra el entorno de pruebas de Verifacti, cada papel lleva
**«PRUEBA · SIN VALIDEZ»** y nada llega a Hacienda de verdad. **Pasar a real** es un interruptor del
admin, por empresa, que no se deja tocar mientras falte una de las once.

**Lo que no hacen los demás** (mirado el 2-nov en Square, Last.app y Qamarero, que solo «activan» y
mandan): el NIF se comprueba contra Hacienda **al escribirlo** (Last.app solo avisa de que tiene que
coincidir); **lo que falla se dice en llano y con su botón**; **la historia de cada documento**, a la
vista; y donde se cobra, **qué falta**, en vez de un error.

### T6 · 1 · El alta, terminado cuando

- **Ajustes › Facturación**, en Estook (Anexo 11.1), solo para el titular o su representante (Roles
  1.12): una línea que dice cómo está («En pruebas», «Te falta la autorización», «Lista») y **el alta
  en cinco pasos, uno por pantalla**, que se puede dejar y retomar (Anexo 4.3).
- **El NIF se comprueba contra Hacienda al escribirlo**, con el nombre que tiene allí; si no coincide,
  se dice antes de seguir.
- **El territorio sale del local, no se pregunta**; se preguntan el SII y si el domicilio es foral.
  **Foral, SII, Ceuta y Melilla se paran**, cada uno con su motivo verdadero y si es para siempre o un
  «todavía no»; **Canarias sigue, con IGIC** (Anexo 1.4).
- **Una empresa con dos locales** se elige en el segundo, sin escribir nada; cada local, sus series.
- **Las series se proponen** (`T-`, `F-` y `R-` con el local y el año), no pasan de 60 caracteres con
  el número, y se pregunta si el local ya hace facturas con otro programa, para no chocar.
- **El alta del NIF en Verifacti se hace sola**, y **su clave vive en el servidor** (Vault): nunca en
  el navegador, en un registro ni en un error.
- **La autorización ante Hacienda**: un autónomo, con el enlace que le llega al correo (2,90 € + IVA
  cada intento: si hay uno en curso, se recupera); una sociedad, con el PDF ya relleno, firmado con su
  certificado y subido. Sus seis estados a la vista, y quién firmó y cuándo.
- **La declaración responsable de Estook**, en Ajustes › Facturación y en los Ajustes del TPV, con su
  PDF; **la versión que declara es la que viaja en cada registro**, y una prueba lo mira. Hasta que la
  redacte el asesor, sale marcada como **borrador**.
- **La empresa de pruebas de Verifacti** (0125): solo el admin la elige, para una cuenta de prueba;
  el alta salta el alta del NIF y la firma, y Ajustes › Facturación dice arriba que es la de pruebas.
- **Pruebas y real, aparte**: cada documento y cada serie llevan su entorno; **«Pasar a real»
  empieza las series en 1** y no arrastra nada de pruebas.
- **En IKATZ**, Richi hace el alta en pruebas; y un local de prueba en Bizkaia se para con su motivo.

### T6 · 1 · El alta, entregada (4-nov-2026)

En su pull request ([0126](../../decisiones/0126-t6-1-el-alta-de-facturacion.md), migración **0099**, la
API pasa a **119 consultas y 331 comandos** con la 0127, 153 tablas). Todo lo de arriba, con **tres cosas que
cambian lo escrito**, por lo que dice Verifacti en su documentación (leída entera el 4-nov):

- **Ajustes › Facturación la ve la dirección, y quien ella quiera** (0128, desde el 5-nov; hasta
  entonces la veían también el gerente y el administrador de cuenta). **La autorización ante
  Hacienda, solo el titular**, y lo mira también la base.
- **En los registros va la identificación de Verifacti, no la de Estook**: la declaración pone a
  Verifacti como componente externo con la versión que da su API, y la prueba mira que la de Estook
  salga de un solo sitio (arriba decía que la versión de Estook viajaba en cada registro).
- **La clave de cada NIF no se guarda en Estook**, ni en Vault: se le pide a Verifacti con la de la
  cuenta. **Y las series no llevan entorno**: emitir (T6 · 2) numera aparte pruebas y real.

Lo comprueban `el-alta-de-facturacion.prueba.ts`, contra la base y un Verifacti de mentira (los cinco
pasos, quién puede, las paradas, que las series solo se insertan, la firma que se recupera sin pagar
otra, el admin y pasar a real), y la prueba de pantalla del mismo nombre. «Imprimir un ticket de
prueba», que dibujaba la maqueta en Ajustes, va con T6 · 2: necesita emitir.

**Y cómo factura cada empresa** ([0127](../../decisiones/0127-con-verifactu-sin-envio-o-fuera.md), 4-nov, a
petición de Richi): **con VERI\*FACTU** (la recomendada y la de fábrica), **sin envío** (la modalidad
«NO VERI\*FACTU», que se ve y no se elige hasta T6 · 3) o **fuera, por el SII**, que sale sola al
contestar el SII y deja el alta lista sin Verifacti ni autorización. **El SII deja de parar el alta.**
Se elige en el paso 2 y en **Ajustes del TPV › Facturación**, cada una con su «i».

### T6 · 2 · Emitir, terminado cuando

**Se entrega en tres** (5-nov, como T6 · 1 y T5 · 2), cada una con su pull request y lo suyo de
abajo:

1. **T6 · 2 · 1 · El motor y el ticket**: el motor del Anexo 4.9, el ticket (F2) con «Imprimir un
   ticket de prueba» en Ajustes, el papel a 80 y 58 mm con el QR, el justificante sin conexión, Servicio
   › Ventas › Tickets y facturas con la historia de cada documento, un rechazo por los datos (A4) y
   las pruebas del capítulo 8 que le tocan.
2. **T6 · 2 · 2 · Las facturas y las correcciones**: la factura a mano (F1) en A4, el canje (F3), las
   devoluciones (R5 y R1), corregir los datos del cliente (R4), anular y la señal de un evento.
3. **T6 · 2 · 3 · «Pide tu factura»**: la página del cliente, con su límite de intentos y su aviso de
   privacidad. El QR en el ticket llega con T7.

**T6 · 2 · 3 · «Pide tu factura»**, en producción y probada en IKATZ el 7-nov (#176, migración 0111, [0141](../../decisiones/0141-t6-2-3-pide-tu-factura.md), [maqueta](../../maquetas/t6-2-3-pide-tu-factura.html)): la página, sus límites y su aviso de privacidad, «Copiar el enlace» en cada ticket, el correo cuando Hacienda la tiene, y recoger el ticket con el código del justificante. El QR en el papel, con T7.

**Quitar la empresa de un local** (0129), mientras se está en pruebas, ya está en T6 · 1.

**T6 · 2 · 1 · El motor y el ticket, hecho** ([0136](../../decisiones/0136-t6-2-1-el-motor-y-el-ticket.md),
migración 0106, la caja para Windows 1.3.0): el motor de arriba, el ticket de prueba de Ajustes ›
Facturación con su QR, el papel a 80 y 58 mm, el justificante, Servicio › Ventas › Tickets y
facturas con la historia de cada documento, y las pruebas del capítulo 8 que le tocan. Lo que
cambia de lo escrito abajo: **un rechazo por los datos deja el número usado** hasta que lo diga
el asesor (Verifacti no registra nada con un 400), y **recoger el ticket con el código del
justificante** llega con la página de «Pide tu factura» (T6 · 2 · 3).

**T6 · 2 · 2 se entrega en dos** ([0137](../../decisiones/0137-t6-2-2-1-las-facturas-y-quien-hace-que.md), 7-nov):

- **T6 · 2 · 2 · 1 · Las facturas y quién hace qué, en producción** (migración 0107, sin caja nueva,
  [maqueta](../../maquetas/t6-2-2-las-facturas.html)): la factura a mano (F1), el canje de uno o varios
  tickets (F3), el A4 y el papel de ticket, el correo, la lista con fechas y
  buscador, y **los permisos acción por acción**, en Estook y en Estook TPV. Pruebas 2, 6, 11 y 20.
- **El reloj de los documentos y la auditoría de las facturas, en producción** (migración 0108, [0138](../../decisiones/0138-el-reloj-de-los-documentos-y-la-auditoria-de-las-facturas.md)): lo que Richi vio al probar la primera parte en IKATZ. Nada salía de «En Hacienda» y el total contaba dos veces. **Va antes de lo siguiente**: devolver y anular se apoyan en ese estado.
- **Sin lista de clientes, en producción y comprobado en IKATZ el 7-nov** (migración 0109, [0139](../../decisiones/0139-sin-lista-de-clientes.md)): lo que Richi vio al hacer facturas en IKATZ.
- **T6 · 2 · 2 · 2 · Las correcciones**, en producción (migración 0110, [0140](../../decisiones/0140-t6-2-2-2-las-correcciones.md)): las devoluciones (R5 y R1), corregir los datos del cliente (R4), anular y la señal de un evento, cada uno con su permiso y su motivo, y corregir lo que rechaza Hacienda. Pruebas 13 y la R5 de la 12; **la salida de caja y el almacén, con T7**.

**Antes de T6 · 2 · 1, la pausa del 5-nov** ([0130](../../decisiones/0130-la-pausa-del-5-nov-r1-lo-rapido.md)):
cuatro entregas con lo que Richi vio usando el TPV en IKATZ. **R1 · Lo rápido** (tachar, mandar, el
logo y la barra del iPhone), **R2 · La mesa en el móvil**, **R3 · Ajustes y secciones** y **R4 ·
Precios, IA y papeles**, con sus maquetas aprobadas. R2 en dos: **R2 · 1 · La sala y la mesa**
([0131](../../decisiones/0131-r2-1-la-sala-y-la-mesa.md), en main con la #165) y **R2 · 2 · Servido y
cambiar un plato** ([0132](../../decisiones/0132-r2-2-servido-y-cambiar-un-plato.md), migración 0103), en
main con la #166. **R3 · Ajustes y secciones** ([0133](../../decisiones/0133-r3-ajustes-y-secciones.md),
migración 0104): los Ajustes compactos, Productos y precios en dos columnas, el icono y el color de
cada sección, y «Lo más pedido» solo si se marca algo. **R4 · Precios, IA y papeles**
([0135](../../decisiones/0135-r4-precios-ia-y-papeles.md), migración 0105): los planes sin IVA (Esencial
39 €, Pro 99 €, Cadena 89 €, Pausa 9 €, más IVA), la Pausa con sus reglas, la IA a un tercio y el
coste con Verifacti; Estook TPV para Android quedó decidido aparte (0134), detrás de T7. Después,
T6 · 2 · 1.

- **El motor del Anexo 4.9**: el número se da al preparar, con el candado de su serie; a Verifacti se
  le llama fuera de la transacción, con la clave del documento; **el estado se lee de lo que se le
  añade**; un trabajo termina cada pocos minutos lo que se quedó a medias; **los avisos de Verifacti**
  se aceptan con su firma comprobada y una sola vez; y **lo pendiente de más de una hora** se pregunta
  solo.
- **Los documentos**: el ticket (F2), la factura completa (F1), **el canje** de uno o varios tickets
  por factura (F3), **la devolución** de un ticket (R5) y de una factura (R1), **corregir los datos
  del cliente** de una factura (R4), y **anular**, solo quien puede y con motivo; R2 y R3 no se
  programan. **Por encima de 3.000 €, factura completa.** La devolución va **por
  diferencias** (lo devuelto, en negativo), que sirve también para devolver un solo plato, y queda fácil
  de cambiar si el asesor dice otra cosa (A5). **El justificante** sin conexión, emitido al volver con
  la incidencia y en su orden.
- **Un rechazo por los datos**: lo que hace Verifacti con el mismo número se mira en su entorno de
  pruebas y se escribe con su fecha (A4, Anexo 4.4); hasta entonces, el número queda usado.
- **Servicio › Ventas › Tickets y facturas**: los documentos con su estado ante Hacienda, **lo que
  falla arriba**, en llano y con su botón; **cada documento como se imprimió y su historia**
  (preparado, enviado, registrado, lo que dijo Hacienda); y desde él, **Hacer factura**, **Devolver** y
  **Anular**. El original no se toca nunca.
- **El papel**: el ticket a 80 y a 58 mm con **el QR tributario primero**, de 30 a 40 mm, «QR
  tributario:» encima y «VERI\*FACTU» debajo; el justificante, que dice que no es una factura; y la
  factura en A4, en PDF. En pruebas, «PRUEBA · SIN VALIDEZ» en todos.
- **Las pruebas del capítulo 8 que no necesitan cobrar** (1 a 11, 13, 15 a 17 y 19 a 22), en verde
  contra el entorno de pruebas y cada una vista fallar con el arreglo quitado; **la 12, la 14 y la 18,
  sin la caja ni el almacén**, que llegan con T7 como la 23 a la 26.
- **En IKATZ, en pruebas**: Richi imprime **un ticket de prueba** en la caja y su QR se abre en el
  móvil; lo canjea por una factura y la devuelve; y un rechazo hecho a propósito llega a «Lo que falla»
  y se corrige con otro documento.

**Contestado por Richi el 2-nov: la A en las tres**, con las maquetas aprobadas, y «que sigan la
ley y no den problemas a futuro». Lo mirado en la ley para cada una, en
[`lo-investigado.md`](../../legal/lo-investigado.md) (A18 a A23), y lo decidido, en la
[0125](../../decisiones/0125-t6-la-facturacion-las-tres-respuestas.md). Lo que suma a T6 · 2:

- **La factura a mano** (1, A): en Tickets y facturas, **«Hacer una factura»**. El cliente con su
  **NIF comprobado al escribirlo** y **su domicilio**, que la factura completa exige (RD 1619/2012,
  art. 6.1); **si es de fuera, su pasaporte o su número de IVA y su país**. Platos de la carta o
  conceptos libres, **cada uno con su IVA**; **la fecha de la operación** si fue antes, y **si el
  cliente es una empresa, el aviso del plazo**: antes del día 16 del mes siguiente (art. 11). **Cobrada
  o pendiente**, con su vencimiento. Sale F1, con su QR y en A4. Cuenta en las ventas; no mueve la
  caja (T7) ni el almacén. **El cliente se escribe directo, sin lista** ([0139](../../decisiones/0139-sin-lista-de-clientes.md)).
- **La señal de un evento**: lo cobrado por adelantado **se factura al cobrarlo** (Ley del IVA, art.
  75.Dos), con «Factura de la señal»; **la factura final la descuenta sola** y dice cuál era.
- **Corregir los datos del cliente** de una factura (un NIF o un domicilio mal): **R4 por
  sustitución**, en la serie R, que es lo que dice la AEAT para un dato que no es un importe. **Un
  importe mal o una devolución, R1.** R2 y R3, nunca.
- **Varios tickets en una factura** (la comida de empresa de cada día del mes): una F3 que sustituye
  a varios, **cada ticket una sola vez**.
- **«Pide tu factura»** (2, A): **la página en T6 · 2 y el QR en el ticket con T7**, abajo y más
  pequeño, **siempre después del tributario** (Orden HAC/1177/2024, art. 21). Un código **que no se
  puede adivinar**, de un solo ticket; **solo cuando el ticket está registrado** (con justificante,
  «en cuanto se emita»); **el importe es el del ticket** y no se toca; empresa o autónomo con su NIF
  comprobado, un particular con su DNI o NIE, alguien de fuera con su pasaporte; el domicilio,
  siempre; **el aviso de privacidad** (el responsable es el restaurante, Estook solo la hace, y se
  piden solo los datos que la factura exige); **una vez**: después la página solo dice «Este ticket
  ya tiene factura» y la reenvía **al mismo correo**, sin enseñar los datos de nadie; un límite de
  intentos; y **el local la apaga** en Ajustes › Facturación (encendida de fábrica). En la lista sale
  «Pedida por el cliente».
- **Con qué NIF se prueba** (3, A): **la empresa de pruebas de Verifacti** en IKATZ, que solo el
  admin puede elegir y que dice arriba que lo es; sin el alta del NIF ni la firma, que no hacen falta.
  El prefijo que añade Verifacti al número **no se programa** (Anexo 4.3). **Antes del primer
  cliente**, el alta entera con el NIF de Richi, en pruebas y firma incluida.
- **Pruebas y real no se mezclan nunca**: cada documento lleva su entorno, **numera aparte**, y lo de
  pruebas no cuenta en las ventas ni en Negocio. **Al pasar a real, las series empiezan en 1.**

**Y un aviso para T7**: mientras un local esté en pruebas, **no cobra a clientes de verdad con Estook
TPV**: un papel «PRUEBA · SIN VALIDEZ» no es el ticket que la ley le obliga a dar. El local del amigo
de Richi sigue cobrando con su TPV hasta pasar a real.

**Y con cada forma de facturar** (0127): con VERI\*FACTU, como arriba; **fuera, por el SII**, el
mismo ticket y la misma factura del RD 1619/2012, **sin QR tributario, sin leyenda y sin registro**,
numerados igual en sus series, y nada va a Verifacti.

### T6 · 3 · Sin envío (NO VERI\*FACTU), terminado cuando

**Hecha** ([0158](../../decisiones/0158-t6-3-sin-envio.md), migración 0147, caja 1.5.0), con lo que no está hecho en su
sección 6. Sin internet, el ticket de verdad, numerado por la caja en su serie
([0159](../../decisiones/0159-t6-3-el-ticket-sin-internet.md), migración 0148).

Va después de T6 · 2, porque comparte su motor. Pedido por Richi el 4-nov
([0127](../../decisiones/0127-con-verifactu-sin-envio-o-fuera.md)). **Verifacti no la hace**: la construye
Estook, y la revisa el asesor antes de poder elegirla.

- **El registro de cada ticket y factura, hecho por Estook**: con los datos y la huella que pide la
  Orden HAC/1177/2024, **encadenado** al anterior de la misma empresa, y **comprobando la cadena antes
  de cada uno nuevo**. Si algo no cuadra, se apunta el evento, se avisa, y **la facturación no se para**.
- **Firmado en el momento** con un certificado electrónico cualificado. **El registro no existe hasta
  que está firmado.**
- **El registro de eventos**: el programa vigila que la hora no se aparte más de un minuto de la
  oficial, y apunta los arranques y las anomalías, encadenado y firmado como manda la Orden.
- **Guardado sin poder cambiarse** (solo inserción, como todo lo fiscal), tanto como manda la ley, y
  **exportable entero**.
- **Contestar a un requerimiento de Hacienda**: los registros del periodo pedido, tal cual se hicieron,
  por el servicio web de la AEAT, con su respuesta guardada.
- **El papel**: el QR tributario, sin la leyenda «VERI\*FACTU».
- **La regla del año natural**: con VERI\*FACTU de verdad, a «sin envío» solo desde el 1 de enero
  (`porQueNoSePuedeCambiar`, ya escrita y probada).
- **La declaración responsable**, cambiada a «no solo VERI\*FACTU», con el asesor, y firmada otra vez.
- **Va antes de vender** (Richi, 11-nov; [0146](../../decisiones/0146-la-reorganizacion-del-11-nov.md), 2.1):
  hay clientes que piden facturar sin VERI\*FACTU, «pero siguiendo la legalidad, eso siempre».
- **Con qué certificado se firma**: Richi dijo «el que pidan, el gratuito». **Al empezarla se comprueba
  en la fuente oficial** qué certificado cualificado vale para una sociedad y para un autónomo, cuál es
  gratuito, y si es el de cada empresa guardado cifrado en Estook o uno de Estook con la representación
  de cada empresa; y se le enseña a Richi antes de construir **[VERIFICAR]**.

### T7 · Cobrar, la caja y las ventas

Su «Terminado cuando» es el del Plan para M20C con las pruebas del capítulo 8, 10.12 y 11.15 que le
tocan. Se escribe aquí entero **antes de empezar**, con lo aprendido en T6.

**Lo que T7 ya tiene que cumplir** (Richi, 28-oct; 0121, puntos 4, 5 y 7; Anexo 11.4 y 11.6):

- **El día en la caja**: **«Abrir caja»** (el primer día, preguntando con cuánto se empieza;
  después, proponiendo lo que se quedó, con «Está correcto»), y **sin abrirla no se cobra**: al
  tocar «Cobrar» sale ahí mismo, como en Square; **«Abrir el cajón»**, aparte, siempre preguntando
  para qué (Cambio · Sacar dinero · Meter dinero, con importe y motivo); y **«Cerrar caja»** contando
  el efectivo, sin ver lo esperado, con la diferencia después (fondo + cobrado en efectivo + metido −
  sacado). Los tres son de encargado: **el PIN de uno solo si quien está dentro no lo es** (o de
  cualquiera, con «También camareros», 0144).
- **El PIN se teclea al entrar, no en cada cobro**: lo cobrado va a quien está dentro, y la caja se
  bloquea a los minutos sin tocar (bloquear al cobrar, apagado de fábrica, 0096). La caja se queda
  abierta todo el día; la pausa del gerente no cierra su sesión; su salida sí, y la caja sigue
  abierta para el siguiente.
- **Una venta, una sola vez**, y **solo al cobrar**. La venta nace del cobro con la clave del cobro,
  nacida en el aparato; **la base no deja** dos ventas del mismo cobro ni que una línea baje dos veces
  del almacén (índices únicos), aunque el código fallara. Nada de lo de antes de cobrar cuenta.
- **Las pruebas que la dan por buena**: el mismo cobro mandado dos veces (y con la respuesta perdida)
  deja una venta y un descuento; dos aparatos cobrando la misma mesa a la vez, uno gana y el otro lo
  dice; la red que se cae justo después de cobrar; dividir en tres suma lo mismo que la cuenta; el
  cocinero que tacha, destacha o recibe un VUELVE no cambia nada; anular antes de cobrar no baja
  nada; anular o devolver después hace el movimiento contrario, una vez; y el arqueo cuadra al
  céntimo con el fondo, lo cobrado y lo metido y sacado.
- **Contestado por Richi** el 28-oct y **cerrado** como lo hacen Toast, Square y Lightspeed (0121,
  puntos 5 y 7).

**T7 · 1 es R3, la caja** ([0144](../../decisiones/0144-r3-la-caja.md), maqueta aprobada el 9-nov), en dos
entregas:

- **R3 · 1, construida** (migración 0116): abrir caja al lado de Fichar y arriba en la sala, con
  «Está correcto» o contando; cobrar en la caja (efectivo con billetes de un toque, tarjeta, Bizum y
  cheque si se encienden, y dividir: a partes iguales, por platos o efectivo y tarjeta), un cobro y
  un ticket que sale solo con el QR de «Pide tu factura»; abrir el cajón para cambio, sacar o meter;
  «Cómo va» (el X) y el Z en papel; cerrar caja a ciegas en cuatro pasos, y el día que se cierra solo
  con la última caja; Ajustes del TPV › La caja; y en Estook, con Pro, **Cierres de caja**, solo
  para ver. Las pruebas de arriba que le tocan, en `la-caja.prueba.ts`: el mismo cobro dos veces
  cobra una; la cuenta que cambió no se cobra a ciegas; dividir en tres suma lo mismo; y el arqueo
  cuadra al céntimo.
- **R3 · 2 · 1** ([0152](../../decisiones/0152-r3-2-1-la-caja-segunda-parte.md), migración 0124): el aviso de
  retirar, el aviso del descuadre al gerente, las propinas con su reparto, escribir el total al contar y
  entregar la caja a otro sin cerrar el día. Sus pruebas, en `la-caja-segunda-parte.prueba.ts`.
- **R3 · 2 · 2**: los descuentos al cobrar, con la maqueta corregida el 23-nov.

**Sin internet, en las apps nativas** (Richi, 11-nov; [0146](../../decisiones/0146-la-reorganizacion-del-11-nov.md),
3.3): no se interrumpe la facturación; lo cobrado y sus registros se guardan **en la máquina** y se
envían al volver, en orden y una sola vez; el envío se reintenta cada cierto tiempo; y la incidencia
queda identificada. **Estook TPV se recomienda siempre en la caja para Windows y en la app de Android**;
la versión web se queda, con su aviso y el botón de descarga, y no promete cobrar sin internet.

**Lo que queda de T7 después de R3**, antes de T6 · 3 ([la maqueta](../../maquetas/m20c-lo-que-queda-de-t7.html),
aprobada el 29-nov). Ya estaban la venta rápida (0148), que lo cobrado baje del almacén una sola vez y
devolver con el género de vuelta (M20 · 1, 0149). Queda, en dos entregas:

- **M20C · 1 · Las ventas de hoy y lo cobrado** ([0156](../../decisiones/0156-m20c-1-las-ventas-de-hoy-y-lo-cobrado.md),
  migración 0144, en su rama): Tickets con el total de hoy y lo de cada forma de pago, de quién era la mesa y
  sus filtros; cambiar la forma de pago; e Información, Informes, Empleados y el Panel con lo cobrado. Sus
  pruebas, en `las-ventas-de-hoy.prueba.ts`.
- **M20C · 2 · Cobrar sin internet**: en la caja para Windows, con su justificante, y lo de llevar y la
  venta rápida igual.

## Lo que ya está hecho (M20A · 1 · 1 y 1 · 2)

Lo de abajo es lo que se construyó antes de la 0107 y está en producción. **El servidor se queda**: las
mesas, las cuentas, los pases, mandar, marchar, tachar, «Fuera» y la carta de la sala no cambian.
**Las pantallas de 1 · 2 se rehacen** en T1 a T3, y lo que puso en Estook sale (la tabla de arriba).

## 1 · 1 · La mesa y la comanda, por dentro

**Lo que se guarda** (Anexo, capítulo 7, con la 0106):

- **`zona_de_sala`** y **`mesa`**: el plano del local (nombre, plazas y dónde está).
- **`cuenta`**: la mesa abierta (o barra, o para llevar), sus personas, **su camarero**, «por pases» o
  «todo junto», su nota para cocina, cuándo se abrió, y si se cerró o se anuló, con su motivo.
- **`pase`**: el 1.º y el 2.º de cada cuenta, con cuándo se mandó, **cuándo se marchó y quién** (siempre
  la sala) y cuándo salió todo.
- **`linea_de_cuenta`**: cada plato, con su cantidad, **el precio de la carta congelado**, su nota, su
  pase, si es del menú, y **cuándo salió y quién lo tachó**; y si se quitó, quién, cuándo y por qué.
  **Se le añaden líneas; nunca se sobrescriben** (Anexo 3.6): un quitar es una marca con motivo, no un
  borrado.
- **Lo que ha pasado**: cada paso queda en la auditoría de siempre, con quién y desde dónde.

**Lo que se puede hacer** (cada cosa, una operación de la API con su permiso):

| Operación                               | Quién (Roles 1.12)                                                                                                          | Lo que no deja                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Dibujar el plano**: zonas y mesas     | Quien toca los ajustes del local (Ajustes › Sala)                                                                           | Archivar una mesa abierta, o dos mesas con el mismo nombre      |
| Abrir una mesa, pedir, cambiar una nota | Sala                                                                                                                        | Pedir en una mesa cerrada o anulada, o un plato agotado         |
| **Mandar a cocina**                     | Sala                                                                                                                        | Mandar dos veces lo mismo: cada línea nace con su identificador |
| **Marchar el 2.º**                      | Sala; **nunca la cocina**                                                                                                   | Marchar un pase ya marchado                                     |
| **Tachar y destachar** un plato         | Cocina (y quien lleva el local)                                                                                             | Tachar lo que no se ha mandado                                  |
| «Todo fuera» y «Recuperar»              | Cocina                                                                                                                      |                                                                 |
| **Quitar un plato**                     | Sala; ya en cocina, con motivo, y el camarero lo pide y lo aprueba un jefe (la aprobación con PIN llega con los terminales) | Quitar sin motivo lo que ya está en cocina                      |
| Cambiar de mesa, juntar mesas           | Sala                                                                                                                        | Juntar con una mesa de otro local                               |
| **Pasar a otro camarero**               | El camarero, las suyas; jefe de sala y gerente, cualquiera                                                                  |                                                                 |
| Anular la mesa                          | Jefe de sala y gerente, con motivo                                                                                          |                                                                 |

**Lo que se lee**: el plano (cada mesa con su estado: libre, comiendo, «toca marchar», pide la cuenta…),
una mesa con su cuenta, y **la cocina** (En marcha, Delivery y Fuera) **sin un solo importe**, tampoco
en la respuesta.

**El aviso al segundo**: lo que cambia una mesa toca a quien la tiene abierta y a la cocina, con el
mismo toque del chat (0073). Si el toque no llega, la pantalla pregunta cada pocos segundos.

## La regla 14 y la prueba de la plantilla, de M20A · 1

| Pregunta                            | Respuesta                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Qué datos usa?                     | La carta y sus precios por canal (M9 · 1), el menú del día (M10 · 2), los agotados (M10 · 1), los alérgenos (M9 · 2), las personas y sus roles (M1), la jornada (M16a) |
| ¿Quién más se entera?               | La cocina y la sala, al segundo. Los agotados, en la carta. Nadie más hasta cobrar (M20C)                                                                              |
| ¿Qué automatiza Fogón?              | Nada. Todo son reglas en código, sin gastar créditos (Anexo 3.2)                                                                                                       |
| ¿Qué aprueba una persona?           | Quitar un plato que ya está en cocina, y anular la mesa                                                                                                                |
| Permisos                            | Roles 1.12, en la base y no en la pantalla                                                                                                                             |
| ¿Sin internet?                      | En 1 · 1 a 1 · 4, no: va por internet. Sin internet, con la caja para Windows (M19a, T5)                                                                               |
| ¿Dos veces?                         | Cada línea y cada mesa nacen con su identificador: mandar dos veces no pide dos platos                                                                                 |
| Auditoría                           | Abrir, mandar, marchar, tachar, quitar, cambiar, juntar, pasar y anular, con quién y cuándo                                                                            |
| 16 · ¿Trabajo nuevo?                | No: sustituye a la libreta y al grito a cocina. Quien lleva el local dibuja su plano una vez                                                                           |
| 17 · ¿Duplica algo?                 | No: la carta, los precios y los menús son los de Estook; el TPV no configura nada                                                                                      |
| 18 · ¿Bloquea el servicio?          | No: nada impide pedir ni mandar. Lo único que pide un jefe es quitar lo que ya está en cocina                                                                          |
| 19 · ¿Fácil?                        | El botón grande dice siempre lo siguiente; una comanda de cuatro platos en diez toques                                                                                 |
| 20 · ¿Avisa solo cuando hace falta? | A la sala, cuando ha salido todo un pase; a la cocina, lo nuevo, lo anulado y la marcha                                                                                |
| 21 · ¿Con datos a medias?           | Sin plano, se pide en barra o para llevar; un plato sin foto sale con su nombre                                                                                        |
| 22 · ¿Señala a alguien?             | No: lo que ha pasado dice quién, como cualquier historial, y nada más                                                                                                  |

## 1 · 1, entregada (23-oct-2026)

**La base**: la migración 0081 (cinco tablas, tres permisos y las reglas que la base vuelve a mirar
aunque alguien se salte la API: marchar es de la sala, tachar de la cocina, lo mandado no se
reescribe y quitarlo pide motivo y un jefe). **La API**: 3 consultas (`el_plano`, `la_mesa`,
`la_cocina`) y 23 comandos (el plano, la sala y la cocina), que la dejan en **105 consultas y 253
comandos**. **El dominio** (`packages/dominio/src/sala.ts`): qué pase sale al mandar, cuándo toca
marchar, qué dice el botón grande y dónde está la mesa en la cocina, en una sola función para la
sala y la cocina.

**La prueba** (`base-de-datos/pruebas/la-sala-y-la-cocina.prueba.ts`) juega la mesa 6 entera: Rosa
dibuja el plano; Sara abre para cuatro, pide primero las bebidas y luego dos de carta y dos menús;
sale el 1.º y el 2.º espera; Marcos lo ve sin un euro, tacha y a Sara le toca marchar; NUEVO,
CAMBIO, ANULADO y VUELVE; «Fuera», «Recuperar» y «Todo fuera»; los postres salen solos; pasar la
mesa, cambiarla, juntarla y liberarla; anular; «todo junto» y la barra. Y Luis, de otro negocio,
no ve nada.

### Lo que decidí al construirlo

1. **El plano entra en 1 · 1** (seis operaciones), aunque su pantalla sea de 1 · 2: sin mesas no se
   abre ninguna, y la API no se podía probar entera.
2. **Una mesa recién abierta dice «Pedir»**, no «Cobrar», y sale en el plano como «sin pedir».
3. **Una mesa anulada no desaparece de la cocina**: pasa a «Fuera» marcada ANULADA, con su motivo,
   para que nadie siga haciéndola sin saber por qué se fue.
4. **Quitar el último plato que faltaba de un pase da el pase por salido**, igual que tacharlo.
5. **Lo agotado no se pide**: la pantalla lo enseñará apagado, y la API lo vuelve a mirar.
6. **Liberar la mesa no quita nada de la cocina**: lo que quede sigue en «En marcha» hasta tacharlo.
7. **Quitar lo que ya está en cocina** lo hace directamente quien tiene «Quitar de cocina» (un
   jefe). Que el camarero lo pida y el jefe lo apruebe con su PIN llega con los terminales (1 · 2).
8. **El plato de un menú se cobra por su suplemento** del último día montado; la línea del menú no
   va a cocina, van sus platos.
9. **«Recuperar» devuelve lo último que se tachó** del último pase que salió: es lo que se dio por
   salido sin querer.
10. **Pasar mesas**: el camarero, las suyas; quien tiene «Quitar de cocina», cualquiera; y solo a
    quien toma nota en el local.

## 1 · 2, entregada (23-oct-2026)

**Estook TPV ya tiene su puerta**, `apps/tpv` (`estook.com/tpv/`): el plano con cada mesa y cómo
va, el aviso «Mesa 6 · ha salido todo el 1.º» con su «Marchar el 2.º», abrir la mesa (cuántos son y
por pases o todo junto), **Bebidas · Carta · Menú del día**, la nota de cada plato, lo que se hace
con lo ya mandado (cambiar la nota, devolver, quitar con motivo) y las opciones de la mesa (cambiar
de mesa, juntar, pasar a otro camarero, nota para cocina, personas, sacadlo todo, liberar y
anular). En la tablet, la cuenta a la izquierda; en el móvil, lo que se pide ocupa la pantalla.

**En Estook**: Ajustes › Tu local › **Tu sala** (las zonas y las mesas, arrastrándolas), el
interruptor **«Es de bebidas»** en cada sección de la Carta, y **«Abrir la sala»** en Servicio ›
En marcha para quien toma nota.

**La base y la API**: la migración 0082 (`es_bebida` en las secciones de la carta y del menú),
`la_carta_de_la_sala` (la carta por secciones y los menús de hoy con el pase de cada sección),
`el_plano_del_local` (para dibujarlo con el permiso de Ajustes) y quién toma nota en `el_plano`.
La API queda en **107 consultas y 253 comandos**.

**Las pruebas**: la mesa 6 suma la carta de la sala, las bebidas que van solas a la barra, lo del
menú que no está hoy y el 2.º que no sale solo (35 contra la base); el dominio (33), el plano dibujado (3), la lógica de
la comanda (10); y `la-sala.spec.ts`, de Ajustes › Tu sala a mandar desde Estook TPV, en escritorio
y en móvil.

### Lo que decidí al construirlo

1. **Estook TPV entra con la sesión de Estook**: los dos viven en `estook.com` y comparten el token.
   La tablet compartida del local, con el PIN de cada uno (los terminales, Anexo 3.4), llega con
   la cocina, que es donde hace más falta.
2. **«Es de bebidas» se adelanta de 1 · 4**: sin ella, la pestaña Bebidas no sabe qué enseñar ni
   la caña a dónde va. Lo que ya había se marcó por su nombre (Bebidas, Vinos, Cafés, Copas…), y
   una sección nueva con esos nombres nace marcada.
3. **El destino lo decide la API**, por la sección: la pantalla no puede mandar una caña a cocina.
4. **Lo que se pide se queda en la tablet hasta «Mandar»**: cada toque no espera a la red, y si
   se recarga no se pierde. Al salir de la mesa con algo sin mandar, se pregunta.
5. **Un pase que ya esperaba no sale solo al añadirle algo** (un fallo que salió probándolo: el
   1.º había salido de cocina, se pidió otro principal y el 2.º salía en marcha). Ahora solo sale
   solo un pase nuevo, como los postres; el que espera lo marcha el camarero.
6. **«Va en el»**: lo de comida va en el 1.º en una mesa sin nada y, si no, en el último pase con
   algo; se cambia con un toque. Una mesa recién abierta empieza en Bebidas.
7. **El plato de un menú tiene que estar en el menú de hoy**, el de la jornada (la cena que acaba a
   la una es del día de antes), y lo que solo está en el menú no se pide suelto.
8. **Los menús se reparten en orden** (el primer menú lleva el primero de cada sección) y **el
   postre del menú se elige al final**, dentro de su menú.
9. **Al segundo, con el toque del chat**; si no llega, la pantalla pregunta cada 8 segundos, y si
   llega, una vez por minuto por si acaso.
10. **«Marchar ya»** junto a cada pase que espera: el aviso llega cuando la cocina ha sacado todo
    lo de antes, pero marcha el camarero cuando quiera, que es quien ve la mesa.
11. **Liberar la mesa** dice «ya han pagado en el TPV de siempre» hasta M20C. **Cobrar, imprimir,
    dividir, venta rápida, las alergias de la mesa, «pide la cuenta» y «lo que ha pasado»**
    llegan con lo suyo (M19a, M20C), no se enseñan apagados.

### La auditoría de después (23-oct)

Richi pidió revisarla entera antes de fusionar. Los dos rojos de GitHub no eran del código: la
tanda 4 de pantallas se quedó 15 minutos bajando los navegadores, y «Construcción y
presupuestos» junta las cuatro. Lo que sí salió, ya arreglado y probado:

- **La nota de la mesa se borraba** al guardarla desde el plano: empezaba en blanco (lección
  217). Y desde el plano no salía «Sacadlo todo». La mesa del plano trae ahora su nota, si va
  por pases y quién la lleva.
- **Una mesa que se cierra en otro aparato** (liberada, anulada o juntada) lo dice, enseña lo
  que no se llegó a mandar y vuelve al plano, en vez de dejar pedir y fallar al mandar.
- **«Marchar ya» pregunta** si lo de antes aún no ha salido entero: marchar no tiene vuelta
  atrás. Cuando ya toca, lo hace el botón grande y «Marchar ya» no sale.
- **Lo ya mandado**: un menú solo se quita; lo que ya salió abre en «Devolver», sin nota; la
  nota de una bebida es «para la barra»; y quien no es jefe sabe antes de escribir que lo
  quita un jefe.
- **«Mandar ahora»** al salir con algo sin mandar lleva al plano; **liberar** avisa si hay
  platos sin mandar; **pasar a otro camarero** elige por la persona, no por el nombre; el
  aviso de arriba dice el pase que ha salido de verdad («todo el 1.º»).
- **En el móvil**: «Menú» en vez de «Menú del día 16,50» en tres líneas, el buscador en su
  línea, los platos a una columna y sin cortar el nombre.
- **En Ajustes › Tu sala**, quitar una zona o una mesa pide un segundo toque.
- **La escucha al segundo**, una sola para toda la sala: entrar y salir de una mesa no vuelve
  a conectar. Y el nombre de arriba lleva de vuelta a Estook.
