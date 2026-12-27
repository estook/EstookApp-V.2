# 0232 · El plan de gestión, por fuera, y encendido

**27 de diciembre de 2026.** Las pantallas las aprobó Richi en la [0227](0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md) ([la maqueta](../maquetas/el-plan-de-gestion.html)). Lo de debajo está en la [0231](0231-gestion-por-dentro.md). Lleva la migración 0198 y la API.

## 1 · Cuándo se puede contratar

**La web y la app se publican solas al fusionar; la API la despliega Richi.** Por eso quien dice qué planes se contratan es la API, y no la pantalla: hasta que la API nueva esté puesta y la base tenga la migración 0197, Gestión sale como «Próximamente» en la web y en la app, y si alguien lo intenta, se le niega. En cuanto están las dos cosas, se abre solo.

## 2 · Las pantallas

| Dónde                     | Qué hay                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Elegir plan y pagar**   | Gestión y Pro, y los que llegan después. El NIF se pide solo si se necesita factura                                                         |
| **El primer día**         | Cuatro pasos, que se marcan solos: un albarán con foto, cinco platos, el equipo y el total de ayer                                          |
| **El Panel**              | «¿Cuánto se vendió ayer?»; al ponerlo, cuánto se fue en género y en personal. Debajo, la semana, qué mirar hoy, el equipo y lo que llega    |
| **El total del día**      | A mano o con foto. Si faltan varios, todos a la vez. Un día que no se abrió se marca                                                        |
| **Cuentas**               | La única app nueva, en el sitio de Negocio: lo vendido, el género, el personal y lo que queda, por semana, mes o año, y día a día           |
| **Almacén y Escandallos** | Lo gastado sale entre dos recuentos, porque aquí el almacén no baja solo; y qué plato deja menos que hace un mes, por su receta y su precio |
| **Suscripción**           | Las fotos y preguntas del mes, y pasar a Pro con lo que se cobra hoy, céntimo a céntimo                                                     |
| **El Centro de control**  | Lo de ayer en vez de lo de ahora, el plan de cada restaurante, y a cuál le falta su total, con su botón                                     |
| **La web**                | Gestión en el carrusel, que sigue igual, y en la tabla                                                                                      |

- **Lo que Gestión no lleva no se enseña**: ni un botón que vaya a decir que no. Un enlace de antes lleva a su sitio de ahora.
- **Cada mañana avisa** si falta el total de ayer, y solo a quien ya ha puesto alguno.
- **Con las fotos del mes gastadas se dice antes de hacer ninguna**, con el día en que vuelven y el botón para apuntarlo a mano.

## 3 · Dejar Pro, sin cortar el servicio

Lo pagado acaba a la hora a la que se contrató. Si fue a las 21:14, el plan cambiaba a esa hora y **Estook TPV se cerraba con las mesas abiertas**. Y un cobro hecho sin internet antes del cambio, al subir después, se negaba: el cliente tenía su ticket y Estook no.

- **Estook TPV sigue hasta que acaba ese día de servicio**, la hora de corte del local. Vale igual para pasar a Gestión, para la Pausa y para darse de baja.
- **Lo que se hizo antes de esa hora entra aunque suba después.** Lo hecho más tarde, no.
- A quien ya estaba cerrado por llevar siete días sin pagar no se le abre otra noche.
- Se dice antes de confirmar, con las reservas: las que haya para después dejan de verse.
- **Los tickets y las facturas** se siguen viendo y descargando, y se pueden devolver, corregir y anular, como pide la ley ([0147](0147-s1-cada-plan-lo-suyo.md)).

## 4 · Varios restaurantes

**La suscripción es una por empresa**, así que hoy todos los restaurantes de una empresa llevan el mismo plan. El Centro de control ya sabe enseñarlos mezclados, restaurante a restaurante, para cuando lleguen por separado: por ejemplo, un area manager. **Un plan distinto para cada local de la misma empresa sería cambiar cómo se cobra**, y no se ha hecho.

## 5 · Otras cosas que se arreglaron por el camino

- **Un día que se olvidó poner no cuenta como cero** al calcular los días fuertes y lo que se espera vender en el horario. Antes, un miércoles olvidado bajaba lo previsto de todos los miércoles.
- **Un día que ya cobró Estook TPV no se pone a mano**, aunque no se cerrara.

## 6 · Lo que se aparta de la maqueta

- **Las hojas son las de siempre de Estook**, con su aspa, y la barra de abajo del móvil también.
- **Al pasar a Pro se piden el NIF, el nombre y la dirección**: la factura lleva los tres.
- **Sin compras apuntadas no se dice cuánto queda**: diría que queda todo.
- En **«Para empezar»** hay un «No mostrar más», y en el Panel, «Añadir un widget».
- El Almacén conserva debajo lo que ya tenía: caducidades, congelados, merma y movimientos.
- **Las láminas 3 y 4** se rehicieron con el carrusel de hoy, como estaba decidido.

## 7 · Lo que decidió la IA por su cuenta

1. **El día que se deja Pro acaba a la hora de corte**, y no a medianoche: es cuando el restaurante cierra su día.
2. **En el Centro, con uno solo en Gestión, «hoy» pasa a ser «ayer» para todos**: comparar la mañana de uno con el día entero de otro no dice nada.
3. **Lo que deja cada mesa no se compara** en Gestión: del total de un día no se saca.
4. **El aviso de la mañana no sale** hasta que se ha puesto un primer total.
5. **Un plato avisa** si deja 20 céntimos menos y al menos un 3 % menos que hace un mes; y **contar el almacén**, a los diez días.
6. **Género y personal se enseñan sin decimales** y suman siempre cien con lo que queda.
