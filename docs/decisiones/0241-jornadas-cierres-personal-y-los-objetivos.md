# 0241 · Jornadas, Cierres de caja, Delivery, Personal y los objetivos

**28 de diciembre de 2026.** Construye la **entrega 1** de la [0240](0240-servicio-y-negocio-la-propuesta.md), con [su maqueta](../maquetas/servicio-y-negocio.html), **aprobada por Richi** («igualito a lo que has hecho, todo»). **Migración 0203 y la API.**

## 1 · Qué se va, qué cambia y qué entra

| Qué                            | Antes                                       | Ahora                                                                                                                                    |
| ------------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **El menú**                    | Almacén el primero                          | **Negocio, Servicio y Equipo**, y después Almacén, Escandallos, Carta y Calendario                                                       |
| **Servicio › Empleados**       | Una pantalla                                | **Se va.** Lo que vende cada uno pasa a Negocio › Personal; los objetivos, a Equipo › Personas                                           |
| **Servicio › Jornadas**        | Dos pestañas: Información y Cierres de caja | **Una pantalla**: cómo va ahora, las cuatro cifras, el ritmo frente a un día normal, la cocina, las incidencias y lo que más sale        |
| **Servicio › Cierres de caja** | Dentro de Jornadas, en lista                | **En el menú**, con el mes en un calendario: qué días cuadran, cuáles no, y al lado el día elegido                                       |
| **Servicio › Delivery**        | Un cartel                                   | Uber Eats, Glovo y para llevar: lo vendido, lo que se quedan, lo que llega, cuánto tarda cada pedido y la lista                          |
| **Negocio › Personal**         | No estaba                                   | Lo que cuesta el equipo, lo que vende cada uno, y qué comidas y cenas no cubren a su gente                                               |
| **Negocio › Platos**           | Estaba en Servicio › Información            | Entero, tal cual, hasta la entrega 2                                                                                                     |
| **Los objetivos**              | Uno por persona, solo de ventas             | En Equipo › Personas, **«Objetivos» a la izquierda de «Acceso»**: de ventas, a la semana o al mes, y además de un plato o de una sección |
| **El Panel de quien atiende**  | No decía nada de su objetivo                | **«Tu objetivo»**: cuánto lleva y cuánto tocaría llevar hoy. Solo lo suyo, y solo si el local lo enseña                                  |

**Las direcciones de antes siguen valiendo**: un aviso guardado o un enlace en un correo abre lo mismo en su sitio nuevo.

## 2 · Las reglas, y quién las impone

| Regla                                                                                 | Dónde se impone                                                          |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Lo que vende cada persona lo ve quien ve las ventas **y** pone los objetivos          | El servidor y la base                                                    |
| Cada uno ve lo suyo y nunca lo de otro                                                | La base: la función no admite preguntar por otra persona sin ese permiso |
| El objetivo de una persona manda sobre el de todos                                    | El servidor                                                              |
| Se puede esconder a una persona sin escondérselo a las demás                          | La base, persona a persona                                               |
| A la cocina no se le ponen objetivos de ventas                                        | El servidor: ni sale el botón ni deja guardarlo                          |
| Con el local cerrado, Personal se ve y no se toca                                     | El servidor y la base                                                    |
| En el plan de gestión no hay nada de esto: las ventas de cada uno salen de Estook TPV | El servidor                                                              |

## 3 · Lo que se encontró al construirlo

**Los pedidos de Uber Eats y Glovo se contaban como ventas de quien pulsó «Aceptar».** Quien estaba junto a la caja parecía vender más que nadie, y en su propio Panel salía otra cifra. Venía de Servicio › Empleados. Ahora no cuentan para nadie, y una prueba mira que el gerente y la persona vean lo mismo, también con una devolución.

**«Tu objetivo» leía los cobros de todos los restaurantes** para saber lo devuelto. Con miles de clientes habría ido lento. Ahora lee solo los de su local.

**En un móvil de 320 de ancho no cabía el título del APPCC** al tener Servicio cinco pestañas. Ahí se quita el dibujo de la app, que es adorno.

## 4 · Lo que decidió la IA

1. **«Platos» lleva de momento lo de Información entero**, hasta la entrega 2. Los jefes de sala y de cocina, que no tienen Negocio, lo abren desde Jornadas.
2. **«Las horas fuertes»** lleva a Negocio › Informes, que es donde están hoy.
3. **El ticket medio de Jornadas va sin IVA**, como las ventas de su lado. Los cierres van con IVA, y lo dicen.
4. **Un día sin caja** dice «Sin caja» en el calendario. Se quitan «Buscar un día» y «Ver más días»: el calendario hace las dos cosas.
5. **«Lo que dicen estos números»** solo habla con tres servicios iguales o más, y de una persona con diez horas fichadas o más. De una tarde suelta no se saca nada.
6. **Sobra gente** es pasar de 40 € de cada 100 vendidos en ese servicio.
7. **Las comidas y las cenas** se parten a las 17:00.
8. **Las cifras que propone la ventana** son lo de la vez anterior, un 5 % más y un 10 % más, redondeadas.
9. **El objetivo de platos es uno por persona**, y lo que va dentro de un menú no cuenta.
10. **Quien no ve los costes de personal** ve Personal sin el coste.
11. **Delivery enseña los pedidos de 25 en 25**, y dice «Sin conectar» si falta conectarlo.
12. La primera pestaña de Personas pasa a llamarse **«En el equipo»**, como en la maqueta.

## 5 · Lo que queda

Las entregas 2 (el dinero y los platos), 3 (la gestoría) y 4 (las reseñas), en la [0240](0240-servicio-y-negocio-la-propuesta.md), apartado 6.
