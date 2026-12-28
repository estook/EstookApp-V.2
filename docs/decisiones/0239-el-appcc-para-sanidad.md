# 0239 · El APPCC, para Sanidad

**28 de diciembre de 2026.** Construye la **entrega 3**, la última, de la [0236](0236-el-appcc-la-investigacion-y-la-propuesta.md), con [su maqueta](../maquetas/appcc.html), **aprobada por Richi**. **Migración 0202 y la API.** Va en todos los planes. Con ella el APPCC está completo.

## 1 · Qué queda hecho

- **Papeles**: los del local y la formación de cada persona, con lo que falta y lo que caduca arriba. Se guardan con una foto o su PDF, y Fogón lee los datos para confirmarlos. **Las instrucciones** (lavarse las manos, qué hacer si alguien enferma…) se leen en veinte segundos y queda quién las leyó.
- **El plan escrito**, en los siete apartados que pide la norma, sacado de lo que el local ha configurado y de su carta. **Si un plato nuevo lo cambia, lo dice y espera**: no cambia nada hasta que alguien aprueba la versión siguiente.
- **De un lote al plato**: quién lo trajo, qué se preparó con él, en qué platos va y cuántos se han servido.
- **Retirar un producto**, en cinco pasos: quitarlo de la venta, apartarlo, avisar a Sanidad con el texto ya escrito, devolverlo o destruirlo, y su expediente en PDF. Se deja a medias y se sigue.
- **«Para Sanidad»**: a pantalla entera y solo para mirar, con las fechas que se elijan; y en PDF o en hoja de cálculo.
- **El repaso del mes**, en Historial.
- **El widget del Panel**: lo de hoy sin entrar, según el momento, y sus botones llevan a hacerlo.
- **Todos los restaurantes a la vez**, en el Centro de control: primero el que va mal.

## 2 · Las reglas, y quién las impone

| Regla                                                                          | Dónde se impone                      |
| ------------------------------------------------------------------------------ | ------------------------------------ |
| Un papel no se cambia: se pone otro, o se quita y queda quién lo quitó         | La base                              |
| La formación de una persona la ven ella y quien lleva el APPCC, nadie más      | La base                              |
| Lo leído, el repaso y los pasos de una retirada no se cambian ni se borran     | La base                              |
| El plan aprobado se guarda entero; el cambio lo aprueba quien puede configurar | El servidor y la base                |
| Quitar un plato de la carta o tirar el género pide el permiso de siempre       | El servidor, en cada paso            |
| Se tira o se devuelve **ese lote**, no el que antes caduca                     | El servidor                          |
| El expediente no se guarda sin los otros cuatro pasos                          | El servidor                          |
| En los papeles para Sanidad salen las iniciales, no los nombres                | El servidor: el nombre no sale de él |
| De un lote al plato no se enseña ningún precio                                 | La base: su función no los devuelve  |
| En el Centro solo salen los restaurantes donde esa persona lleva el APPCC      | El servidor, local a local           |

## 3 · Lo que se aparta de la maqueta

- **El índice del PDF lleva el número del apartado, con su enlace, y no el de la página**: ese solo se sabe cuando el PDF ya está hecho.
- **«Guardar un papel»**, un botón en «Del local», para lo que no está en la lista.
- **La portada del PDF es una tarjeta**, y no una franja hasta el borde: una impresora de oficina no imprime en el borde.
- **El widget, en cocina y sala, es fijo y se esconde si a esa persona no le toca nada.** En el gerente y el jefe de cocina viene puesto y se puede quitar, como se aprobó.
- **El repaso del mes no sale los primeros días**, cuando no hay nada que repasar.
- **«Cambiar algo»** en el aviso de un plato nuevo pregunta si de verdad lleva pescado crudo: Estook lo supone por el nombre, y puede equivocarse.

## 4 · Lo que decidió la IA

- **Un plato es de pescado crudo por su nombre** (tartar, sashimi, ceviche, boquerones en vinagre…). «No, este plato no» lo quita y no se vuelve a preguntar.
- **Lo servido de un lote es un cálculo**: Estook gasta antes lo que antes caduca. La pantalla y el papel lo dicen. En Gestión salen los platos, no cuántos.
- **Estook no manda nada a Sanidad.** Escribe el aviso y lo envía el local a la inspección de su comunidad.
- **El registro sanitario se pide como «la comunicación de apertura a tu comunidad»**: un bar no va al registro general (RD 191/2011, artículo 2.2).
- **Lo que se hace de madrugada cuenta en el día de ese servicio**, y el papel lo dice. La fecha en la que se abre o se hace el papel es la de verdad.
- **Quitar un papel no borra su fichero**: se guarda lo mismo que los demás.

## 5 · Lo que no lleva, a propósito

Residencias y colegios, envasar al vacío, agua de pozo o depósito, vender a otros locales, los planes contra la legionela, los análisis de laboratorio y los termómetros que apuntan solos. Lo dice al configurarlo (0236, apartado 4).

## 6 · Lo que no se ha podido comprobar

- **Que un inspector lo dé por bueno.** Está hecho con la norma y las guías que se han podido leer; cada comunidad mira a su manera, y Estook no dice nunca que «vale seguro».
- **Fogón leyendo un certificado de verdad**: se ha probado con respuestas de ejemplo, no con papeles reales.
- **El PDF de un año, hecho por el servicio de verdad** (Cloudflare). Aquí, con seis equipos y 6.500 registros, son 190 páginas en segundo y medio (`un-ano-para-sanidad.prueba.ts`).
- **El Centro de control con veinte restaurantes reales.** Está medido con veinte de mentira y setenta días apuntados: lo de hoy, en un cuarto de segundo, y los treinta días, en algo más de uno.

## 7 · Lo que se arregló al medirlo

Con veinte restaurantes, el APPCC del Centro tardaba **más de siete segundos**. Eran tres cosas, y dos venían de las entregas 1 y 2:

- **La base preguntaba el permiso en cada fila.** Ahora lo pregunta una vez por restaurante, en las quince tablas del APPCC (migración 0202, lección 413). Quién ve qué no cambia.
- **Para decir lo de hoy se leían los 45 días de antes.** De esos días ahora solo se lee lo que toca cada semana o cada mes.
- **Se hacía un reloj nuevo por cada registro** para saber su hora. Ahora hay uno por zona horaria, y lo aprovecha toda la app.

Y **buscar los lotes de un local leía los de todos**: llevan su índice. Lo vigilan `veinte-restaurantes.prueba.ts` y `cada-consulta-lee-lo-suyo.prueba.ts`.

## 8 · En las fichas de los planes

Richi, 28-dic: «agrega lo de APPCC a las fichas de la web, en todos». La frase es **«APPCC digital: registros, trazabilidad e informe para Sanidad»**; la primera propuesta («con todo listo para Sanidad») no le pareció profesional.

- Sale en Gestión, Esencial, Pro y Pay, **en la web y al elegir plan**: el texto es el mismo, y vive en `packages/dominio/src/registro.ts` (0235). En Esencial, Pro y Pay se repite aunque ya lleven «todo lo de Gestión», porque así lo pidió.
- La tabla de Precios de la web tiene su fila. La de «Qué cambia de un plan a otro», no: el APPCC no cambia.
- La Pausa no lo dice: es solo lectura.

Lo vigila `los-planes-se-dicen-igual.prueba.ts`.

## 9 · Lo que paró GitHub

- **Un fallo de la app, de antes de esta entrega.** Una respuesta que ya venía de camino al irse la señal se tomaba por «ha vuelto», y el Centro de control enseñaba lo último que sabía sin avisar. Ahora, si el móvil dice que no hay red, se pregunta a la API antes de darlo por bueno (`red.ts`, lección 421). El TPV se corrige solo en unos segundos, con la petición siguiente, y no se ha tocado.
- **«Calidad» se cortaba a los 25 minutos.** Va en trozos a la vez: «Estilo y reglas» y «Pruebas», 1 a 3. «Calidad» los junta y sigue siendo la obligatoria (lección 422).
