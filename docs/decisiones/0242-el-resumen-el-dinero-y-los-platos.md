# 0242 · El Resumen, el Dinero, los gastos fijos y los Platos

**28 de diciembre de 2026.** Construye la **entrega 2** de la [0240](0240-servicio-y-negocio-la-propuesta.md), con [su maqueta](../maquetas/servicio-y-negocio.html), **aprobada por Richi**. **Migración 0204 y la API.**

## 1 · Qué se va, qué cambia y qué entra

| Qué                          | Antes                                                                          | Ahora                                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Negocio › Resumen**        | No estaba                                                                      | **La primera.** «Te queda» y a dónde va cada euro; lo que necesita atención; los objetivos; las ventas de cada día, solas o sumando; y ocho cuadros, uno por cada parte |
| **Negocio › Dinero**         | Se llamaba Ventas                                                              | **Lo que queda**, línea a línea y con cada una por dentro; **Ventas**, con las horas fuertes y por dónde entra; **Cobros**; y **Tickets y facturas**                    |
| **Los gastos fijos**         | No estaban                                                                     | Alquiler, luz, seguros… **Opcionales**: se ponen una vez, al mes, y se reparten por días                                                                                |
| **Negocio › Platos**         | La lista de Información, «Por producto» y «Tu carta en cuatro», en tres sitios | **Una pantalla**: el cuadro de toda la carta, la lista entera y la ficha de cada plato, con a cuánto habría que venderlo                                                |
| **Negocio › Informes**       | Una pantalla con día, semana y mes                                             | **Se va del menú.** Lo que tenía está repartido, el PDF sale del Resumen, y el correo de los lunes sigue igual y abre el Resumen de esa semana                          |
| **Día, semana, mes y año**   | Cada pantalla, el suyo                                                         | **Un solo selector** en todo Negocio, con el año, y se compara con el periodo de antes o con el del año pasado                                                          |
| **«El servicio por dentro»** | En Información                                                                 | La cocina y las incidencias, en Jornadas (0241); las horas, en Dinero › Ventas                                                                                          |

**Las direcciones de antes siguen valiendo**, también las que llevan los correos y los avisos ya mandados.

## 2 · Las reglas, y quién las impone

| Regla                                                                                                                                        | Dónde se impone                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Todo va sin IVA**, y lo dice arriba. Con IVA solo Cobros y los cierres, que son el dinero que ha entrado                                   | El servidor                                              |
| **Las partes y lo que queda suman lo vendido, al céntimo**                                                                                   | Una prueba, en el día, la semana, el mes y el año        |
| **Lo que queda es antes de impuestos**, y dice qué cuenta y qué falta: un plato sin escandallo, nadie con sueldo, los gastos fijos sin poner | La pantalla y el PDF, con lo que dice el servidor        |
| **Cada parte, con su permiso.** Quien no ve los sueldos no ve el personal, **ni lo que queda**, que restando se sabría                       | El servidor: esa cifra no viaja                          |
| Los gastos fijos los ve y los pone quien pone los objetivos                                                                                  | La base, fila a fila                                     |
| **Lo pasado no cambia**: subir el alquiler cuenta desde este mes                                                                             | El servidor: cierra el de antes y empieza otro           |
| Un día sin cierre de caja no cuenta, ni en ventas ni en gastos, y se dice cuál falta                                                         | El servidor                                              |
| Los avisos salen de reglas fijas, tres como mucho y cada uno con su botón. **No los escribe Fogón**                                          | El servidor                                              |
| **No se pierde ningún dato** de los que enseñaban las pantallas que se van                                                                   | Una prueba, con la lista de cada dato y dónde está ahora |
| En el plan de gestión no hay nada de esto: sigue «Cuentas»                                                                                   | El servidor                                              |

## 3 · Lo que se encontró al construirlo

**El año se quedaba sin sus últimos meses.** La lista de días tenía un tope de 400, sin avisar, y comparar un año con el anterior pide hasta 730. Lo sacó la prueba que suma los doce meses.

**Un día con cobros de Estook TPV y además un cierre a mano se contaba dos veces** en Cobros. Ahora mandan los cobros, como en el resto de Negocio.

**Lo devuelto por la tarde hacía floja la tarde.** Las horas fuertes restaban a la hora de devolver, y no a la hora en que se vendió. Es la regla de la 0213, que aquí se había perdido.

## 4 · Lo que decidió la IA

1. **Los objetivos se llaman como en el resto de la app**: Food cost, Personal y Merma. La maqueta ponía «Género» y «Mermas», y en Ajustes son los mismos con otro nombre.
2. **El octavo cuadro del Resumen lleva a Tickets y facturas** hasta la entrega 3, que trae la Gestoría.
3. **Cobros se lee hasta un mes**: uno a uno, un año no lo mira nadie. Sigue diciendo quién cobró, lo devuelto y lo anulado, y ahora se busca por mesa, importe o ticket.
4. **Lo vendido por secciones** queda plegado debajo de la lista de platos.
5. **Un ticket anulado deja de contar en Platos cuando Hacienda lo da por anulado**, a la vez que en el Resumen y en el Panel. «Por producto» lo quitaba unos minutos antes, y mientras tanto las pantallas no decían lo mismo.
6. **A cuánto habría que venderlo** se dice solo si el género pasa del 40 %, y subido al medio euro.
7. **Un gasto fijo va de 1 € a 1.000.000 € al mes**, y son treinta como mucho.
8. **Las horas fuertes no enseñan una hora con menos de uno de cada doscientos euros**: un café suelto a las cinco no merece una columna.
9. **Si no hay ni un coste apuntado**, no se dice lo que queda: «te quedan 100 € de cada 100» no es una cuenta. Dice lo vendido y qué falta por apuntar.

## 5 · Lo que queda

Las entregas 3 (la gestoría) y 4 (las reseñas), en la [0240](0240-servicio-y-negocio-la-propuesta.md), apartado 6.
