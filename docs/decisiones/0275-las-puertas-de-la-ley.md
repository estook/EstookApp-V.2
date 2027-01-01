# 0275 · Las puertas de la ley

**1 de enero de 2027.** Es la fila 1, parte 2, del [camino](../MAPA-de-modulos.md). Lo que bloquea cada una lo propuso la [0273](0273-lo-que-la-ley-pide-al-empezar.md), apartado 3, y Richi dijo que sí a todas ([0274](0274-las-condiciones-y-el-camino-nuevo.md), apartado 1). **Con la migración 0218 y con la API.** Sin maqueta: son avisos en pantallas que ya están.

## 1 · Qué cierra cada una, y qué se ve

| Para…                            | Hace falta                                                                  | Qué ve quien lleva el local                                                                                                               | Quién más lo niega                                                |
| -------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Abrir la caja**                | Poder hacer un ticket: la empresa, sus series y su alta                     | En Estook TPV, al ir a abrirla: «Antes de abrir, acaba tu facturación», qué falta y dónde se pone. **Las mesas y la cocina siguen igual** | El servidor; y la base, que sin eso no numera un ticket           |
| **Pagar online, con tarjeta**    | Lo mismo                                                                    | Carta online › Pedidos online: no se puede encender, y dice «Acaba antes tu facturación»                                                  | El servidor y la base: no entra un pago que no pueda tener ticket |
| **Tener abierta la tienda**      | Quién vende: la empresa, con su NIF y su domicilio, un teléfono y un correo | Arriba de Pedidos online, qué falta y un botón que lleva a ponerlo. Y en la Puesta en marcha                                              | El servidor y la base: no entra un pedido sin el NIF y el correo  |
| **Vender un plato por internet** | Sus alérgenos, o «No lleva ninguno»                                         | En la lista sale «No se vende» y «Faltan sus alérgenos». Se toca y se ponen                                                               | El servidor: no sale en la tienda y no se puede pedir             |
| **Cerrar la última caja**        | Que ningún pedido ya pagado en la web se quede sin su ticket                | «Hay un pedido online ya pagado esperando. Acéptalo o recházalo, y cierra la caja»                                                        | El servidor                                                       |

**Un ejemplo.** Un bar contrata el viernes y deja la facturación para el lunes. El sábado, al ir a abrir la caja, Estook TPV le dice que faltan los datos de su empresa y le lleva a ponerlos. Antes abría, y se enteraba con el primer cliente esperando para pagar.

## 2 · Lo que se ha decidido al construirlo

- **La caja pregunta lo mismo que pide el ticket.** La base ya tenía sus condiciones para numerar uno (0147). La puerta usa esas, con las mismas palabras, y una prueba compara las dos en cada caso. Así no puede pasar que la caja se abra y luego no se pueda cobrar, ni al revés.
- **Sin internet se abre y se cierra igual**: si el corte pilla en ese momento, no se deja al local sin caja.
- **Una caja ya abierta no se cierra nunca** por esto, y se puede entregar a otro.
- **El correo para los clientes es otro dato**, en Ajustes › Tu local. La ley pide enseñar uno a quien compra (Ley 34/2002, art. 10.1.a), y el de la cuenta es de una persona: **no se enseña a nadie** sin que lo diga.
- **«Sin ninguno puesto» no quiere decir «no lleva»**: quiere decir que nadie lo ha mirado. Por eso hay un «No lleva ninguno de los catorce», en la ficha del plato y al crear uno, que se quita solo al poner alguno.
- **Quien ya los revisó en el APPCC no los vuelve a decir**: si ahí vio que un plato no lleva ninguno, cuenta como «No lleva ninguno», también en lo revisado antes de la 0218.
- **Un agua o un refresco no se preguntan. La cerveza y el vino, sí**: llevan gluten y sulfitos. Antes, a ninguna bebida se le pedía.
- **En el local no cambia nada**: la carta, las mesas y la caja venden un plato sin alérgenos como siempre. Solo se para lo de internet, donde no hay un camarero a quien preguntar.
- **Lo pagado y retenido, si la facturación se quita mientras espera**: al aceptarlo, la caja dice que no se puede y que se rechace, y al rechazarlo el dinero vuelve al cliente. Quitar la empresa con un pago sin su ticket no se deja.
- **Cerrar la caja espera cinco minutos como mucho** a ese ticket, que sale en segundos. Si algo ha fallado de verdad, se cierra, y el ticket sale al abrir otra vez, como decidió la [0269](0269-tapaya-repasado.md).

## 3 · El efecto rebote

- **Las tiendas que ya están abiertas se cierran solas al poner la 0218**, hasta que se escriba el correo y se digan los alérgenos. Hoy solo son las de prueba de Richi.
- **La API puede ir antes que la migración** (lección 225): sin la 0218 todo va como iba, y lo mira una prueba.
- **La carta del QR, lo que se sube a Uber Eats y Glovo no se han tocado**: un plato sin alérgenos sigue saliendo ahí como salía.
- **«Quién vende»** lo leen la tienda, el correo del pedido y Pedidos online: los tres enseñan ya el correo para los clientes.
- **La fila 2 del camino** (cada dato, una sola vez) hará que el NIF que se escribe al pagar llegue solo aquí.

## 4 · Lo que no está

La **parte 3** de la fila 1, con su maqueta: el papel del equipo antes de mirar la ubicación al fichar, el correo con lo aceptado, y volver a aceptar cuando cambian las condiciones.
