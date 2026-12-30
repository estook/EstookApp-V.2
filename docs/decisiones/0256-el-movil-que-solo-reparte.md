# 0256 · El móvil que solo reparte

**30 de diciembre de 2026.** La entrega 3 de [la propuesta del reparto](0253-el-reparto-del-local-la-propuesta.md), aprobada por Richi con [su maqueta](../maquetas/el-reparto-del-local.html). Es para quien nada más reparte: un repartidor de plantilla, o el refuerzo de un viernes. Lleva la migración 0213 y la API.

**Un camarero no lo necesita**: sigue repartiendo con su comandero, igual que en la [0255](0255-quien-lo-lleva-y-su-dinero.md).

## 1 · Qué cambia

| Dónde                                     | Qué se ve                                                                                                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ajustes › Aparatos › «Añadir aparato»** | Los cinco en fila: Caja, Comandero, Cocina, Barra y **Reparto**. Con Reparto, «¿De quién es?»                                                   |
| **Ajustes › Reparto**                     | «Añadir un móvil que solo reparte», con el interruptor encendido. Abre la misma ventana, ya en Reparto                                          |
| **En su móvil**                           | El código una vez, y desde ahí su PIN. Entra directo en los pedidos listos: no hay sala, ni caja, ni tickets, ni clientes, ni botón para volver |
| **Al entregar el dinero en la caja**      | «Reparto acabado», y otra vez su PIN                                                                                                            |
| **En la caja, «¿Quién lo lleva?»**        | Quien tiene el suyo sale con «Con su móvil de reparto»                                                                                          |

## 2 · Cómo está hecho

- **Siempre es de alguien**, y lo exige la base. Solo valen quienes pueden cobrar en ese local, que son los que pueden llevar un pedido.
- **Su PIN da la llave del reparto y ninguna otra**, la de la 0255. Con ella se abren seis operaciones: ver lo suyo, salir, apuntar el cambio, entregar, no entregar y acabar. **Dar el cambio, recibir el dinero, corregir y anular siguen siendo de la caja.** Hay una prueba que recorre todas las operaciones de Estook y comprueba que solo pasan esas seis.
- **Hace falta haber fichado**, como en el comandero. Al fichar la salida deja de ver las calles, salvo que lleve un pedido encima: entonces acaba.
- **Si lo pierde**, se desvincula en Ajustes › Aparatos y deja de valer en su siguiente petición. En el móvil no queda ni una calle ni un teléfono.
- **Sin cobertura** se sigue repartiendo, como en la 0255. Para entrar con el PIN sí hace falta, y lo dice.
- **Solo para Estook TPV**: un local de Gestión no vincula aparatos, así que no cambia nada en él.
- **Con la API puesta y sin la migración**, «Reparto» no sale y lo demás funciona igual.

## 3 · Los fallos de antes que han salido al hacerlo

- **Cambiarle el nombre a un comandero acababa el reparto de quien estaba en la calle con él**: tenía que volver a entrar en la puerta de un cliente. Ahora solo se acaba si el aparato pasa a ser otra cosa o de otra persona.
- **Al acabar la llave, en el móvil quedaba guardado lo último leído.** Se borra entonces, y no al entrar otra vez.

## 4 · Lo que decidió la IA, y se puede cambiar

1. **Los colores de cada aparato, los de la maqueta**, también en la lista de Aparatos: la caja verde, el comandero violeta, la cocina roja, la barra dorada y el reparto naranja. Así cada uno se ve igual en los dos sitios.
2. **El campo «Cómo se llama» sigue**, aunque la maqueta no lo dibuja: ya estaba, y sin él no se le podría poner nombre. Viene escrito, «Móvil de Leire».
3. **Una persona puede tener dos**, el suyo y uno de repuesto. La ventana avisa con «Ya tiene su móvil».
4. **Desde Estook** (Ajustes › Conexiones) se siguen vinculando los cuatro de siempre. El de reparto se añade en la caja, que es donde se elige a la persona.
5. **No cuenta en «siguen sin internet»** de Aparatos: no habla con la caja, sino con Estook.
6. **La pregunta «¿Con qué cobra la tarjeta?»** de la maqueta no sale todavía: es de la entrega 5, y hoy solo hay una respuesta.

## 5 · El efecto rebote, mirado

- **El comandero de un camarero**: la prueba de pantalla de la 0255 pasa entera y sin cambiarla.
- **La caja de centro**: no le guarda sitio, ni le manda las llaves para entrar sin internet, ni la cuenta entre los que faltan.
- **Imprimir**: el móvil no tiene impresora. El ticket de la bolsa sale por la de la caja, como siempre.
- **La cocina, la barra y la sala**: nada nuevo. Su llave no abre ninguna pantalla de las que van sin PIN.
- **Cerrar un local**: el móvil se queda como los demás aparatos, y vuelve a valer si se abre otra vez.
- **Si deja el equipo, o deja de poder cobrar**, su móvil deja de valer solo.
- **El bloqueo**: no lo tiene. En la puerta de un cliente no se pide el PIN (0255).
- **La lista de aparatos, el código para volver a vincular y desvincular**: funcionan con él.
- **Deshacer la migración**: los móviles de reparto pasan a ser el comandero de su dueño. No se borran, porque sus tickets dicen desde qué aparato salieron (lección 430).
