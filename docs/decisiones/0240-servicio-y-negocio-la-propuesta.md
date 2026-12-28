# 0240 · Servicio y Negocio: el inventario y la propuesta

**28 de diciembre de 2026.** Fases 1 y 2 de M21 ([0191](0191-servicio-y-negocio-por-rehacer.md)): qué enseña hoy cada pantalla, qué se repite, y la propuesta con su maqueta. Richi pidió adelantarlo al acabar el APPCC. **Aprobado por Richi el mismo 28-dic** (apartado 9), con la maqueta: [`servicio-y-negocio.html`](../maquetas/servicio-y-negocio.html), navegable, con un botón «Qué cambia aquí» en cada pantalla.

## 1 · La idea

Cada dato vive **en un solo sitio**, y ese sitio contesta a una pregunta:

- **Servicio: ¿cómo ha ido el día?** Las mesas, las personas, la cocina, las incidencias, la caja, las reservas y el delivery.
- **Negocio: ¿cuánto gano y por qué?** El dinero, los platos, el personal y lo que dicen los clientes, con un resumen de todo delante.

## 2 · Lo que se ha encontrado mirando la app

- **Las ventas salen en siete sitios**: el Panel, Jornadas › Información, Jornadas › Cierre, Empleados, Ventas › Resumen, Ventas › Por producto e Informes. Los platos, en tres. Los cierres de caja, en dos.
- **El ticket medio da dos números distintos**: con IVA en Servicio y sin IVA en Negocio.
- **Cinco formas distintas de elegir el periodo**, y ninguna compara con el año pasado.
- **Negocio no dice lo que queda.** El plan de gestión, el más barato, sí lo dice en Cuentas.
- **No hay sitio para el alquiler, la luz ni los demás gastos fijos.**
- **Delivery está anticuada**: dice que la conexión «llega con el módulo 29», y Uber Eats y Glovo ya funcionan en Estook TPV.
- **La gestoría tiene su permiso y ninguna pantalla.**
- **Las gráficas de Negocio van en rojo**, el mismo color que «mal»: todo parece ir mal.

## 3 · Qué se va, qué se junta, qué se modifica y qué se agrega

| Dónde                   | Hoy                                                 | Propuesta                                                                                                                                 |
| ----------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Jornadas**            | Dos pestañas, Información y Cierre                  | **Se modifica**: una pantalla. Se juntan la cocina y las incidencias (de Informes) y se agrega el ritmo del día frente a uno normal       |
| **APPCC**, **Reservas** | —                                                   | **Se quedan** como están                                                                                                                  |
| **Cierres de caja**     | Dentro de Jornadas, y repetido en Negocio › Ventas  | **Sube al menú**, donde estaba Empleados. Se agrega el mes en un calendario                                                               |
| **Delivery**            | Un texto que promete la conexión                    | **Rehecha**: los pedidos del día, lo que llega de verdad de cada plataforma, lo que tardan y los cancelados                               |
| **Empleados**           | En Servicio                                         | **Se va.** Lo que vende cada uno, a Negocio › Personal; los objetivos, a Equipo › Personas                                                |
| **Negocio › Resumen**   | No existe                                           | **Se agrega**: lo que queda, tres avisos como mucho, los objetivos, las ventas y un cuadro para cada parte del negocio                    |
| **Negocio › Dinero**    | Ventas (Resumen, Cobros, Tickets y facturas)        | **Se junta** con lo de Informes. Se agregan los gastos fijos, lo que hay que vender para cubrirlos, lo comprado y la Gestoría             |
| **Negocio › Platos**    | Información, Por producto y «Tu carta en cuatro»    | **Se junta** en una, con la foto de cada plato colocada según lo que se vende y lo que deja                                               |
| **Negocio › Personal**  | En Servicio › Empleados                             | **Viene de Servicio.** Se agrega lo que se lleva el personal en cada comida y cada cena                                                   |
| **Negocio › Reseñas**   | La nota de Google y pegar una reseña para contestar | **Rehecha** (apartado 4). Se va pegar y contestar                                                                                         |
| **Negocio › Informes**  | Una pestaña                                         | **Se reparte.** El correo de los lunes y el PDF siguen, y llevan al Resumen de esa semana                                                 |
| **Equipo › Personas**   | Acceso                                              | **Se agrega «Objetivos»**, a la izquierda de Acceso: una ventana con lo que lleva, su objetivo y tres propuestas sacadas del mes anterior |

**Cambia lo del 17-dic**: entonces Empleados se quedaba en Servicio y Equipo no se tocaba (0191, apartado 3). Lo de hoy es lo que manda.

**Los objetivos en cocina**: el botón no sale, porque no llevan mesas y no hay ventas suyas que medir. **Quien solo ve lo suyo** (el camarero) no pierde nada: la tarjeta violeta de esa ventana es la que verá en su Panel.

**No se pierde ni un dato**: al construir, una prueba mira que cada uno de los del inventario sigue saliendo (0191). Las direcciones viejas llevan a las nuevas.

## 4 · Las reseñas: lo que ha cambiado desde el 22-dic

El 22-dic se decidió no esperar a Google (0201, apartado 3), porque lo único que daba eran cinco reseñas que no se podían guardar ni resumir. **El 8 de diciembre Google publicó otra puerta**, que entonces no se vio: la de los dueños de una ficha ([lo investigado, F10](../legal/lo-investigado.md)). El dueño entra una vez con su cuenta de Google, da permiso y salen **todas** sus reseñas.

La propuesta son dos caminos a la vez:

1. **Conectar con Google**, lo principal: todas las reseñas de su ficha, leídas por Fogón cada semana.
2. **El resto de internet**, como se decidió: Fogón busca el primer día y cada semana. Sirve también a quien no conecte Google.

Enseña la nota y su evolución, un reloj de satisfacción, de qué se habla bien y mal, qué mejorar primero (cruzado con los tiempos de cocina y el personal) y las reseñas con su enlace. **Sin contestar y sin señalar a nadie del equipo.**

**Lo que falta para poder hacerlo**, y no depende de programar: que Google apruebe a Estook. Pide una ficha verificada y activa desde hace 60 días (puede ser la de un cliente), una web y un formulario; contesta en unos 14 días. **Una duda que hay que preguntarles en ese formulario**: sus normas dejan guardar lo leído 30 días y no dejan «agregarlo»; hay que saber si el resumen de Fogón entra ahí. Sin su respuesta por escrito, esta parte no se construye.

**No se recomienda** pagar a una empresa que copie las reseñas de Google por su cuenta: las condiciones de Google lo prohíben.

## 5 · Las reglas de estas pantallas

- **Todo Negocio va sin IVA**, y lo dice arriba. Con IVA, solo lo que es caja: Cobros y Cierres de caja.
- **Un solo selector de periodo**: día, semana, mes y año, con flechas, comparado con el anterior o con el año pasado.
- **«Lo que te queda» es antes de impuestos**, y dice qué cuenta. Sin gastos fijos puestos, sale igual y dice que no los cuenta.
- **Cada parte del dinero tiene su color en todas las pantallas**: ámbar el género, violeta el personal, azul las plataformas, gris los gastos fijos y verde lo que queda. **El rojo, solo para lo que va mal.** Comprobados para quien no distingue bien los colores, en claro y en oscuro.
- **Los avisos los calcula la base con reglas fijas**, no Fogón: tres como mucho, y cada uno con su botón.
- **El coste del personal lo ve solo quien ya puede verlo**, y los objetivos los pone quien ya puede ponerlos.
- **Las animaciones duran menos de un segundo**, no se repiten y se quitan si el aparato pide menos movimiento.

## 6 · En qué entregas se construye

1. **Servicio y los objetivos**: el menú, Jornadas, Cierres de caja, Delivery, Negocio › Personal y el botón Objetivos. Personal va aquí para que Empleados no desaparezca antes de tener sitio.
2. **El dinero y los platos**: Resumen, Dinero con los gastos fijos, y Platos. Se reparte Informes.
3. **La gestoría**: con el formato de A3, Sage, Contasol y Holded **comprobado antes en la documentación de cada uno** [VERIFICAR].
4. **Las reseñas**: cuando Google conteste, y después de medir con diez locales de verdad cuántas se encuentran y lo que cuesta.

**Antes toca una auditoría**: van cinco entregas de código desde la última, y la regla son cuatro (Plan, E5). Se puede hacer mientras Richi mira la maqueta.

## 7 · Lo que se le preguntó a Richi (contestado en el apartado 9)

1. **La maqueta**: si se construye así o qué cambia.
2. **Conectar con Google.** Reabre lo del 22-dic. Recomendación: sí.
3. **Los gastos fijos.** No estaban en lo que pidió. Recomendación: sí, y opcionales; sin ellos no se puede decir lo que queda de verdad.

## 8 · Lo comprobado y lo que no

- **La maqueta**, medida en ocho anchos (de 360 a 1920) en claro o en oscuro: nada se sale, ningún texto cortado y ningún contraste por debajo de 4,5. 229 pulsaciones en ordenador y otras tantas en móvil, por todos sus botones, sin un fallo.
- **Los datos de la maqueta son inventados**, también las reseñas y los nombres.
- **Sin comprobar**: lo que contestará Google, el formato de los programas de gestoría y cuánto cuesta leer las reseñas de un local (la cuenta da unos 35 céntimos al mes, [el coste por local](../coste-por-local.md)).

## 9 · Lo que decidió Richi (28-dic)

«Está genial, lo confirmo», a la pregunta de si la maqueta se daba por buena con Google y los gastos fijos dentro:

1. **La maqueta, aprobada entera**: se construye igual que ella.
2. **Conectar con Google, sí.** Cambia lo del 22-dic (0201, apartado 3).
3. **Los gastos fijos, sí**, opcionales.
4. **El orden del menú cambia**, de más importante a menos: **Negocio, Servicio, Equipo**, Almacén, Escandallos, Carta y Calendario. El Panel sigue encima, porque es el inicio y no una app. Vale en el menú del ordenador, en la rueda del móvil y en el buscador, y cada persona sigue viendo solo las suyas. En el plan de gestión, el mismo orden: Cuentas, APPCC y Equipo primero.
