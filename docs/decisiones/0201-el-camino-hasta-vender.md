# 0201 · El camino hasta vender: lo que queda, en un solo sitio, y lo que sale

**Fecha:** 22 de diciembre de 2026
**Estado:** decidida por Richi el 22-dic, salvo lo del **apartado 4** (Equipo) y el **7**, que son propuestas de la
IA y esperan su sí. **Solo documentos**: ni una línea de la aplicación.
**Sale de:** Richi, 22-dic. Pidió la lista de lo que queda y la IA se la dio **mal**: con cosas ya hechas y con los
avisos por WhatsApp, que estaban descartados desde el 24-nov. «¿Hay cosas que ya están hechas, verdad?». El fallo era
de los documentos: el orden estaba escrito en cinco sitios y ninguno estaba al día.
**Cambia:** la [0146](0146-la-reorganizacion-del-11-nov.md) (el orden y las fichas de M13, M14, M15, M21, M22, M23, M24 y M25), la
[0095](0095-lo-vendido-sin-escandallo-y-cuando-llega-fogon.md) (Fogón 2), la [0098](0098-fogon-1-entero.md) (responder reseñas) y
concreta el punto de las reseñas de la [0191](0191-servicio-y-negocio-por-rehacer.md).

## 1 · Lo que decidió Richi

1. **WhatsApp y SMS, fuera** como aviso. Mandar el pedido al proveedor **ya está hecho** y se queda: «Por WhatsApp» lo abre con el
   pedido escrito, y el PDF se descarga y, en el móvil, se comparte por WhatsApp con otro toque. (Un enlace de WhatsApp no deja
   adjuntar un fichero: por eso son dos caminos y no uno.)
2. **Lo que ya está hecho se quita de lo que queda.**
3. **Fogón con las ventas, fuera** («¿cuánto preparo mañana?»): «creo que tampoco es rentable del todo y sería complicar mucho la app».
4. **Reseñas, de otra manera**: Fogón las busca en internet (apartado 3). Contestar, fuera.
5. **Equipo, sin complicarlo**: «ponerlo tan complejo no ayudaría en mucho realmente». Pidió opinión: apartado 4.
6. **Sin marcas de IA** en el código (apartado 5).
7. **Conectar otros TPV (M18), después de vender**: lo propuso la IA y contestó «vale». Esencial sigue en «próximamente» hasta entonces.
8. **Los documentos del camino, rehechos**: «sobre esto trabaja la IA… sin dejarte nada, sin redundar… este será nuestro road map».

## 2 · Cómo quedan los documentos

**El orden vive en un solo sitio**, [el camino](../MAPA-de-modulos.md). Los demás enlazan.

| Documento                                                    | Qué lleva desde hoy                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| [El camino](../MAPA-de-modulos.md)                           | Lo que queda, numerado y en orden; lo que espera a otros; lo que sale. **Nada hecho** |
| [El Plan](../maestros/Estook-Plan-de-Desarrollo.md), parte D | La ficha de cada cosa que **falta**: qué entra, sus reglas y cuándo está terminada    |
| [Las fichas de lo hecho](../modulos-hechos.md)               | Las fichas que ya están construidas, con las reglas que no se rompen al tocarlas      |
| [`ESTADO.md`](../../ESTADO.md)                               | Qué está a medias hoy, qué espera de Richi y lo siguiente                             |
| [Lo que hay en la app](../lo-que-hay-en-la-app.md)           | Qué existe y qué no                                                                   |

**Cuando una entrega se termina**, su fila sale del camino y su ficha pasa del Plan a las fichas de lo hecho, en el mismo
pull request. Lo vigila una prueba (`herramientas/las-fichas-del-plan.prueba.ts`): una ficha no puede estar en los dos
sitios, y todo lo que tiene ficha en el Plan tiene su fila en el camino.

Lo de antes, entero, en la historia: [el mapa](../historia/MAPA-de-modulos-hasta-el-22-dic-2026.md) y
[ESTADO](../historia/ESTADO-hasta-el-22-dic-2026.md) hasta hoy.

## 3 · Las reseñas: Fogón las busca en internet

**Qué es** (Richi). En Negocio › Reseñas, Fogón busca en internet las reseñas del local: **la primera vez, sola, el día
que se crea la cuenta; después, cada semana**. Dice de qué se quejan más, qué gusta, las últimas y **qué hacer para
mejorar**. **Sin contestar**: fuera pegar una reseña para copiar una respuesta. Y **sin la API de Google para reseñas**
(Business Profile), que ya no se espera. Se construye con Servicio y Negocio, con su maqueta aprobada antes. La ficha, en
el Plan, M21.

**Lo que se ha comprobado hoy, para no prometer de más:**

- **Se puede**: «Analiza mi zona» ya busca en internet con Fogón (0104). Un análisis así cuesta unos **8 céntimos** (0135). Una vez
  por semana son **unos 35 céntimos al mes por local**, la quinta parte de su tope (1,65 €). Es una cuenta, no una medida: se
  mide con locales de verdad antes de construir.
- **Google no deja copiar sus reseñas, ni guardarlas, ni sacar textos nuevos de ellas** ([lo investigado](../legal/lo-investigado.md), F10). Fogón lee
  las demás páginas abiertas y guarda **su resumen, con sus palabras, y el enlace**: ni la reseña entera ni el nombre de quien la
  escribió. Eso también resuelve la duda de protección de datos (C8).
- **No las verá todas.** Encuentra lo que está en páginas abiertas. Lo que solo está dentro de Google Maps, muchas veces, no.
  **La pantalla dice cuántas ha leído y de dónde**, y si son pocas, lo dice y no saca conclusiones.
- **Una idea para no quedarse corto, por decidir con la maqueta**: Google sí deja **enseñar** hasta cinco reseñas suyas, tal cual y con
  su autor, sin guardarlas; las primeras 1.000 veces al mes no cuestan nada. Saldrían al lado del análisis, no dentro de él.
- **La nota de Google se queda como está** (media, cuántas y su evolución): ya funciona con la clave de Google Places.

**El efecto rebote, para el día que se construya**: «Responde reseñas» está hoy también en la web (la portada, Precios y
sus preguntas), en los planes de la app, en el Manifiesto y en la tabla de créditos. **Sale de la web el mismo día que de la app**, no antes: hasta
entonces la función existe y la web dice la verdad.

## 4 · Equipo: la opinión de la IA, que espera el sí de Richi

**Richi creía que estaba hecho.** A medias. Mirado en el código:

| Qué                               | Cómo está                                                                                                                                 | Lo que se propone                                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Horas de más                      | Equipo › Resumen ya enseña lo trabajado **frente al contrato**. El papel del mes da los días y las horas de cada uno, **sin compararlas** | **Una sola cosa pequeña: el resumen del mes** de cada persona (las de su contrato, las trabajadas y la diferencia), en ese papel y en Mi ficha |
| Festivos de cada pueblo           | No está. Al pedir vacaciones, Estook ya lo dice                                                                                           | **Fuera**: hay que mantener miles de calendarios locales                                                                                       |
| Bolsa de horas                    | No está                                                                                                                                   | **Fuera**: cada convenio la cuenta de una forma                                                                                                |
| Cambiar un turno con un compañero | No está. Quien lleva el horario lo cambia, y Estook avisa solo a los afectados                                                            | **Fuera**: dos pasos más para lo que ya se hace en uno                                                                                         |

**Por qué se salva el resumen del mes**: lo pide la ley de hoy. A quien trabaja **a tiempo parcial** hay que darle cada mes, con
la nómina, el resumen de sus horas (Estatuto de los Trabajadores, art. 12.4.c), y las extraordinarias también se resumen y se
entregan (art. 35.5; [lo investigado](../legal/lo-investigado.md), D7). En hostelería hay mucha gente a tiempo parcial. El total ya sale; falta separarlo de lo
que dice su contrato. **Estook cuenta y no califica**: qué horas son extraordinarias lo dice la gestoría. No pide trabajo nuevo a nadie.

## 5 · Sin marcas de IA

Richi: «jamás poner en el código "generado por Claude Code", no dejar marcas de programación con IA o marcas de agua».

- **Ni en el código, ni en los comentarios, ni en un papel que salga de Estook, ni en los commits, ni en los pull requests**: nada
  de «generado por», firmas ni «Co-Authored-By» de una IA. Lo vigila `herramientas/sin-marcas-de-ia.prueba.ts` en los ficheros.
- **Mirado el 22-dic: en el código no había ninguna.** «Claude» y «Anthropic» salen como **el servicio que usa Fogón**: el nombre
  del modelo, su clave y la política de privacidad, donde la ley obliga a decirlo. Eso no es una marca y se queda.
- **Los commits de antes la llevan** (casi mil) y **no se tocan**: habría que reescribir toda la historia del proyecto. Dejan de estar
  a la vista cuando el repositorio pase a privado, en la mudanza (M27).

## 6 · El orden

Solo está en [el camino](../MAPA-de-modulos.md). En grande: acabar la lista del 19-dic → Servicio y Negocio → la auditoría de Estook
TPV → Estook Pay y Android → su auditoría → APPCC, la carta para imprimir y varios locales → la última auditoría → contratar,
la mudanza y el visto bueno del amigo → **se vende**.

## 7 · Lo que decidió la IA al ordenarlo, para que Richi lo cambie si quiere

1. **La previsión de ventas sale con Fogón 2**: es lo mismo con otro nombre. **El presupuesto por mes** se queda para después de vender.
2. **El aviso «mañana entras a las 9»** la víspera sale: ya avisan el horario publicado y los cinco minutos antes.
3. **Del Calendario salen** arrastrar para crear turnos, las plantillas, los recordatorios que se repiten, la suscripción y la historia
   del Tablón: son del Plan de septiembre y no se han echado en falta usando la app, y las limpiezas con su frecuencia son del APPCC.
4. **De Equipo y del chat salen** también los contratos con fechas que manden (hoy el nuevo se suma y el de antes queda debajo), unir dos
   personas que son la misma, un interruptor para cada app, y, del chat, las llamadas y hablar
   con el proveedor.
5. **Entra una cosa en Equipo que nadie había pedido y hace falta**: cambiar o anular unas vacaciones **ya aprobadas**. Mirado en el
   código, hoy no puede nadie, ni el gerente. Y si alguien coge una baja en sus vacaciones, tiene derecho a cogerlas después
   (Estatuto, art. 38.3). Va con la maqueta de las propuestas, en el paso 3.
6. **Varios locales, en dos partes**: antes de vender, lo que pidió Richi (la lista, el resumen de todos y entrar en cada uno). Las visitas,
   el catálogo de la marca y la clasificación, cuando una cadena lo pida.
7. **Las cosas pequeñas sin sitio** (el «Quedan 3» del TPV, la invitación, las mesas compartidas sin internet…) quedan en una lista
   aparte del camino, para que Richi diga cuáles quiere.
8. **La regla de «una auditoría cada cuatro entregas» no se está cumpliendo**: la última fue el 27-nov. Se propone una **revisión corta de
   seguridad** al acabar la lista del 19-dic, antes de Servicio y Negocio (paso 5 del camino).

## 8 · Lo que añadió Richi al leerlo (22-dic)

1. **Los pasos 1, 2 y 3, de una**: «no son muy grandes, ¿cómo lo ves?». **Bien, con un matiz de la IA**: las maquetas de los tres, juntas,
   para que las apruebe de una vez; y se construyen seguidos, pero **cada uno en su pull request**. El 1 y el 2 tocan el almacén y el 3,
   las personas: si uno falla, no para a los otros, y se sabe cuál ha sido.
2. **Cambiar o anular unas vacaciones ya aprobadas** (apartado 7, punto 5): le parece importante. En el paso 3.
3. **El pedido por WhatsApp, con su PDF**: le interesa. En el paso 1, porque es del Almacén y es pequeño. **Hoy** «Por WhatsApp» abre la
   conversación del proveedor con el pedido escrito, y el PDF va por otro botón. **Lo que se puede, para la maqueta**: en el móvil,
   compartir el PDF con el texto, y es la persona quien elige WhatsApp y el proveedor. **Lo que no**: el enlace que abre a ese proveedor
   en concreto no lleva ficheros, así que en el ordenador se sigue abriendo con el texto. **El texto escrito no se quita**: al que
   lo lee en el móvil le vale más que un fichero. Y sigue preguntando «¿Lo has enviado?».
4. **El resumen de horas del mes** (apartado 4) no lo contestó: se enseña en la maqueta del paso 3, aparte, y lo decide viéndolo.
