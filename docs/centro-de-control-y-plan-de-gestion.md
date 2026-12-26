# El Centro de control y el plan de gestión · la propuesta y sus maquetas

> **Espera el sí de Richi: nada de esto está construido** (25-dic-2026). Qué entra en cada uno, en sus fichas del
> [Plan](maestros/Estook-Plan-de-Desarrollo.md), M24 y M33. Aquí, las maquetas, de dónde sale cada idea, las cuentas y lo que falta por decidir.
> Al aprobarse, lo decidido pasa a una decisión con su número.

**Las maquetas, en Figma**: [Estook · Centro de control y plan de gestión](https://www.figma.com/design/EOh2kiS3IiZUJD5PfgjXsA), en dos páginas, con todo el texto editable. Las mismas, para abrirlas en el navegador sin cuenta: [el Centro de control](maquetas/centro-de-control.html) y [el plan de gestión](maquetas/el-plan-de-gestion.html). Los restaurantes, las personas y las cifras son inventados.

---

## 1 · El Centro de control

**Qué responde, en este orden:** ¿va bien el grupo?, ¿a cuál tengo que entrar y por qué?, ¿cómo va cada uno?

| Marco | Qué enseña                                                                                                                             |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1 a 3 | Con 5 restaurantes: ordenador, tablet y móvil, y el selector para cambiar de sitio                                                     |
| 4     | Con 2, uno al lado del otro, en ordenador y móvil                                                                                      |
| 5     | Con 20: buscar, filtrar por zona y los que necesitan atención, arriba                                                                  |
| 6     | Comparar: una pregunta cada vez (género, ventas, personal…), con la media del grupo                                                    |
| 7 a 9 | Vacío, cargando y con error. Si falla uno, los demás se ven igual                                                                      |
| 10    | Dentro de un restaurante: el botón de volver, siempre en el mismo sitio, en los tres tamaños                                           |
| 11    | Los avisos, separados por restaurante                                                                                                  |
| 12    | El Chat, agrupado por restaurante, y Mi ficha, sin haber elegido ninguno                                                               |
| 13    | Lo que ve un cocinero con dos restaurantes (su turno, ningún importe) y un encargado sin permiso para ver costes (esos datos no salen) |

**Cuándo un restaurante «necesita atención»** (propuesta, y siempre comparado consigo mismo):

- Vende un 10 % menos, o peor, que lo suyo ese día de la semana a esa hora.
- El género o el personal de la semana pasa de su objetivo en más de tres puntos.
- La caja no cuadró, o falta gente del horario por fichar.

**Las reglas.** Cada persona ve solo sus restaurantes, y lo decide la base. Lo que su puesto no permite no sale vacío: no sale. **Quien tiene un solo restaurante no nota nada**: ni menú, ni botón, ni pantalla nueva. Un restaurante que aún no ha abierto no cuenta en la media. Las cifras salen de las que la base ya guarda hechas cada día ([0225](decisiones/0225-preparado-para-crecer.md)).

**Lo que falta por construir debajo**: las ventas de «un viernes normal a esta hora» de cada local, y los avisos y los chats de varios locales en una sola lectura. Comparar el precio de un mismo producto entre locales (marco 6) pide saber que es el mismo producto; si no se sabe seguro, no se enseña.

## 2 · El plan de gestión

**La pregunta que responde**: de lo que se vende, ¿cuánto se va en género y en personal, y qué hago hoy? Lo único que se pide a cambio es **el total del día**: una foto del cierre o escribirlo.

| Marco   | Qué enseña                                                                                 |
| ------- | ------------------------------------------------------------------------------------------ |
| 1 y 2   | Elegir plan y pagar, con «Necesito factura con NIF»: ordenador, tablet y móvil             |
| 3 y 4   | La web de precios en los tres tamaños, sin el carrusel                                     |
| 5 y 6   | El Panel en los tres tamaños, antes y después de poner el total                            |
| 7       | El total del día: la foto, lo que ha leído, a mano y si se ha olvidado                     |
| 8       | El primer día, cargando, sin conexión, una foto que no se lee y las fotos del mes gastadas |
| 9       | Cuentas, la única pantalla nueva: el mes, día a día                                        |
| 10      | El Almacén cuando nadie lo baja solo                                                       |
| 11      | Tu suscripción y pasar a Pro                                                               |
| 12 y 13 | Varios restaurantes con este plan: 2 y 20, también mezclado con Pro                        |
| 14      | Escandallos                                                                                |

### Pantalla por pantalla: qué se queda vacío sin ventas y qué se pone

| Dónde                         | Qué pasa hoy sin ventas                                     | Con el plan de gestión                                                                                  |
| ----------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Panel**                     | Ventas, tickets, mesas, horas y secciones, a cero           | El total de ayer, género, personal y lo que queda; qué mirar hoy; el equipo; lo que llega               |
| **Almacén · Resumen**         | El consumo y los mínimos no se mueven: nada baja solo       | Lo gastado sale entre dos recuentos (había + comprado − queda), y los mínimos dicen de qué recuento son |
| **Almacén · Compras, Mermas** | Funcionan igual                                             | Igual. Las fotos cuentan de las 120                                                                     |
| **Almacén · Movimientos**     | Sin las ventas                                              | Igual, con compras, mermas y recuentos                                                                  |
| **Escandallos**               | El coste y lo que deja cada plato, bien; las ventas, vacías | Primero, los platos que dejan menos que hace un mes                                                     |
| **Carta y Carta online**      | Funcionan igual                                             | Igual, con su QR y sus alérgenos                                                                        |
| **Carta · Análisis**          | El equilibrio necesita lo vendido de cada plato             | No sale, ni «Tu zona», que gasta Fogón                                                                  |
| **Calendario y Turnos**       | Las ventas previstas y los días fuertes, sin datos          | Salen de los totales de cada día: para el horario basta el día, no la hora                              |
| **Equipo**                    | Funciona igual; el % de personal necesita el total del día  | Igual, con el total del día                                                                             |
| **Servicio**                  | Jornadas, empleados y ventas, vacíos                        | No sale. Las reservas no están en la propuesta: van con Pro                                             |
| **Negocio**                   | Vacío                                                       | En su sitio, Cuentas                                                                                    |
| **Avisos y Fogón**            | Los que hablan de ventas no llegan                          | Precios que suben, platos que dejan menos, el total que falta y contar el almacén                       |

**El género de cada día es lo comprado ese día**, y un día de reparto grande sale alto sin que haya pasado nada. Por eso se juzga por semanas, y **lo gastado de verdad solo se sabe contando**. La maqueta lo dice en los dos sitios.

**Dónde se niega.** Igual que Estook TPV hoy ([0147](decisiones/0147-s1-cada-plan-lo-suyo.md)): cada operación dice de qué plan es, el servidor contesta que no y la base tampoco lo da. Una prueba obliga a decidirlo en cada operación nueva. En la app no salen botones que no se puedan usar: la única puerta a Pro está en Ajustes › Suscripción.

### La diferencia con Esencial y con Pro

|                    | Gestión · 14,99 €                              | Esencial · 39 €                  | Pro · 69 €            |
| ------------------ | ---------------------------------------------- | -------------------------------- | --------------------- |
| Las ventas         | El total del día, a mano o con una foto        | Solas, desde el TPV que ya tiene | Solas, con Estook TPV |
| El almacén         | Baja cuando se cuenta                          | Baja solo                        | Baja solo             |
| Qué plato gana más | Por receta y precio, sin saber cuánto se vende | Con lo que se vende              | Con lo que se vende   |
| Negocio            | Cuentas: vendido, género y personal            | Entero                           | Entero                |
| Fogón              | 120 fotos y 30 preguntas                       | 100 créditos                     | 500 créditos          |
| Pausa              | No: se cancela y se vuelve                     | Sí                               | Sí                    |

### Pasar a Pro

**No se pierde nada**: productos, proveedores, precios, recetas, carta, QR, equipo, turnos, fichajes y los totales ya puestos. Desde ese día las ventas entran solas, y el gráfico del mes une los totales puestos a mano con los de Estook TPV, diciendo cuáles son. **El día del cambio cuenta una sola vez**: si ya hay ventas de Estook TPV, el total a mano no se suma. Se cobra al momento la diferencia de los días que quedan ([0223](decisiones/0223-stripe-cobra-al-momento.md)): a 18 días de 31, **37,95 € con IVA**, y la pantalla lo dice antes. El NIF pasa a ser obligatorio. Volver a Gestión deja ver y descargar los tickets y las facturas emitidos, como ya pasa al dejar Pro.

### Lo que cuesta un local en este plan, al mes

| Qué                                    | Uso normal         | Como mucho         | De dónde sale                                                                                           |
| -------------------------------------- | ------------------ | ------------------ | ------------------------------------------------------------------------------------------------------- |
| Fogón: 120 fotos y 30 preguntas        | 0,18 €             | 0,50 €             | **Estimado** con las tarifas del código, unos 0,14 céntimos por foto. Falta medirlo con fotos de verdad |
| Su parte del servidor                  | 0,55 €             | 0,55 €             | [El coste por local](coste-por-local.md)                                                                |
| Stripe, sobre 18,14 € con IVA          | 0,65 €             | 0,89 €             | Lo más caro es una tarjeta de empresa                                                                   |
| Google, conector de ventas y Verifacti | 0 €                | 0 €                | No los usa                                                                                              |
| **Total**                              | **1,38 €**         | **1,94 €**         |                                                                                                         |
| **Quedan, de 14,99 €**                 | **13,61 € (91 %)** | **13,05 € (87 %)** | Sin contar los gastos fijos ni el tiempo de soporte                                                     |

- **El tope de 0,50 € solo da para las 120 fotos con el modelo de hoy.** Con uno grande se quedaría en unas 18: si un día se cambia, se rehace la cuenta antes.
- **Lo caro de este plan no es la máquina: es el teléfono.** Con 13 € al mes, una llamada larga se come el margen. Por eso el primer día está guiado en cuatro pasos.
- **Cinco locales de Gestión dejan lo que uno de Pro.** Sirve para entrar, no para sustituirlo.

## 3 · Lo que decide Richi

1. **¿Un límite de 10 personas en Gestión? La recomendación es que no.** Con el límite, un bar con 11 en agosto tendría a una sin fichar, y fichar es obligatorio para todos; o compartirían una cuenta y dejaría de saberse quién hizo qué. Una persona más no cuesta casi nada. Lo que separa los planes es el TPV y que las ventas entren solas, y las 120 fotos ya frenan a un local grande.
2. **La web de precios sin carrusel.** Es cambiar algo aprobado. La recomendación es que sí: hoy hay un plan que se puede contratar y serán dos, y hay que poder compararlos a la vez.
3. **Gestión pagando al año: 164,89 €**, once meses, igual que los demás planes. La recomendación es que sí.
4. **El nombre, «Gestión».** Dice lo que es, sin explicar nada.
5. **Los textos del apartado 5**, uno a uno.

## 4 · Lo que se ha mirado, y qué se toma de cada uno

Mirado el 25-dic en sus webs, sus centros de ayuda y las opiniones publicadas. **Se toman ideas, no el diseño.** Los precios son los que publican ese día, sin IVA.

**Apps que gestionan con fotos**

| Quién                        | Qué resuelve y qué cuesta                                                                              | De qué se quejan                                                                                                                    | Qué se toma                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Haddock**                  | Lee facturas y conecta el TPV para dar el resultado del mes. De 149 a 299 € al mes, con 500 documentos | Caro, albaranes mal leídos, facturas una semana sin procesar y cobros después de la baja (3,8 en Trustpilot, con solo 25 opiniones) | Vendido, género, personal y lo que queda, en una línea. Y lo contrario de sus quejas: se lee al momento y lo confirma la persona |
| **Kostto**                   | Escandallos, carta con QR y 40 albaranes con foto por 29 €; hasta 89 € para grupos. Sin ventas         | Sin opiniones suficientes para sacar nada                                                                                           | Avisar de una subida de precio diciendo a qué platos afecta. Revisar antes de guardar                                            |
| **Macarena Cooking Control** | De la factura al escandallo. Unas pocas facturas gratis y 9,99 € al mes                                | Sin opiniones suficientes                                                                                                           | Que la primera foto enseñe algo útil en dos minutos: el primer día empieza por ahí                                               |
| **Gstock y Yurest**          | Compras y almacén completos, de 56 a 128 € y de 79 a 99 €                                              | No se ha mirado a fondo                                                                                                             | Lo gastado sale entre dos recuentos                                                                                              |
| **MarketMan y MarginEdge**   | Lo mismo en Estados Unidos, desde unos 199 $ y 330 $ por local                                         | Errores al leer, soporte lento, y que sin conectar el TPV sirven de poco                                                            | No fingir que se sabe lo que no se sabe: cada cifra dice de qué día es                                                           |

**Varios locales y paneles**

| Quién                   | Qué se toma                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| **Stripe**              | Un sitio por encima de las cuentas, y permisos distintos en cada una                          |
| **Shopify**             | El selector, siempre arriba del menú; en el móvil, en la cabecera                             |
| **7shifts**             | Ventas, personal y alertas en la misma pantalla, y cada local comparado con lo suyo           |
| **Square**              | Cambiar de local sin salir de donde se está                                                   |
| **Qamarero y Last.app** | El panel de varios locales con permisos por local, que es lo que ya espera un grupo en España |

**No se pudo mirar**: el panel de Toast por dentro ni las pantallas de pago de Haddock y Kostto, que piden cuenta. Lo suyo sale de lo que publican.

## 5 · Textos que mejorar

**Ninguno se ha cambiado.** «Lo que da más» no sale tal cual en la app; lo más parecido es «Deja más». La lista es de lo que se ha encontrado buscando frases del mismo estilo en la app, el TPV y la web, no un repaso de todas las frases.

| Dónde                                          | Hoy                                                          | Propuesta                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Servicio · Información                         | Sale más · Factura más · Deja más                            | Más vendidos · Más ventas · Con qué ganas más                              |
| Panel                                          | Lo que más sale                                              | Los más vendidos                                                           |
| Panel, y la entrada                            | El almacén pide                                              | Por pedir                                                                  |
| Panel y Almacén                                | La cámara vale                                               | Valor del almacén                                                          |
| Panel y Almacén                                | Lo que se escapa                                             | Género sin explicar                                                        |
| Almacén · Mermas                               | Lo que se ha ido                                             | Total de mermas                                                            |
| Almacén · Recuento                             | Lo que más bailaba                                           | Las mayores diferencias                                                    |
| Negocio                                        | Lo que se tuerce                                             | Incidencias del servicio                                                   |
| Negocio                                        | Cuándo se vende, la cocina y lo que se tuerce                | Horas de venta, cocina e incidencias                                       |
| Servicio · Empleados                           | Lo que más vende                                             | Sus platos más vendidos                                                    |
| Escandallos                                    | Cómo van tus escandallos                                     | Estado de los escandallos                                                  |
| Servicio · Cierre                              | Lo que se ha tirado                                          | Mermas del día                                                             |
| Carta                                          | Lo que cuestan el pan y el café                              | Coste del pan y del café                                                   |
| Carta                                          | La que subiste                                               | Tu carta subida                                                            |
| El alta                                        | Ya está, vamos allá                                          | Empezar                                                                    |
| El recorrido                                   | Lo que más haces, a un toque                                 | Tus acciones frecuentes                                                    |
| Equipo · Nóminas                               | Da de alta a tu gente en Personas                            | Da de alta a tu equipo en Personas                                         |
| Toda la app, 87 veces                          | No he podido leer… · No he encontrado…                       | No se ha podido leer… · No se ha encontrado… (en 45 sitios ya se dice así) |
| TPV · Al cerrar caja                           | Lo que se queda para mañana                                  | Fondo para mañana                                                          |
| Web · Precios                                  | Un precio claro, por local.                                  | Un precio por local. Sin permanencia.                                      |
| Web · Preguntas                                | Lo que nos suelen preguntar.                                 | Preguntas frecuentes                                                       |
| Web · Final                                    | Enciende tu restaurante hoy.                                 | Empieza con Estook hoy.                                                    |
| Web · Reparto                                  | Cada app de reparto con sus precios ya la pones en tu carta. | Pon en tu carta los precios de cada app de reparto.                        |
| **Web · Fogón** (no es de estilo: es a medias) | Con Pro, 500 preguntas al mes                                | Con Pro, 500 créditos al mes: una pregunta gasta 1 y leer un albarán, 3    |
