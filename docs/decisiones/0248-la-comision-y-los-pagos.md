# 0248 · La comisión de cada vendedor y los pagos

**29 de diciembre de 2026.** Construye la **entrega 3** de la [0245](0245-el-admin-los-vendedores-y-lo-que-nos-queda.md) (apartados 5, 7 y 8), con [su maqueta](../maquetas/el-admin-y-los-vendedores.html), **aprobada por Richi**. **Migración 0207 y la API.** Hasta que se le pone una comisión, un vendedor no gana nada.

## 1 · Qué cambia

| Qué                           | Antes                                | Ahora                                                                                                                                            |
| ----------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Dar de alta a un vendedor** | Sus datos y su código                | Tres pasos: quién es, cómo cobra y cuánto. Mientras se escribe, se ve lo que gana con cada plan y lo que se le pagaría en 36 meses               |
| **Su comisión**               | Se pactaba fuera de Estook (0076)    | Cuota lineal, pago escalonado o pago inicial; a los dos primeros se les puede sumar un pago inicial. Los meses se escriben, y cada plan, lo suyo |
| **Vendedores**                | Cuántos clientes y cuánto dejan      | Lo que ganan este mes, lo que han pagado sus clientes y los pagos que faltan                                                                     |
| **La ficha**                  | Siete cifras, sus códigos y clientes | Lo que gana este mes y cuatro pestañas: Clientes (lo que gana con cada uno), Códigos, Comisión y Pagos                                           |
| **Pagarle**                   | No había                             | Se comprueba cada local, sale la cuenta con su IVA y su retención, y se apunta el día y su factura. Con su resumen en PDF                        |
| **Darlo de baja**             | Un motivo                            | Se elige: ha fallado a su contrato, o se va sin haber fallado y sigue ganando los meses que se escriban                                          |
| **Clientes**                  | Con quién vino                       | Además, su comisión de este mes. El plan pasa debajo del nombre                                                                                  |

## 2 · Las reglas, y quién las impone

| Regla                                                                                                     | Dónde se impone                                                   |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| La comisión sale de **cada cobro de verdad**, sin IVA y con su descuento                                  | El servidor, con los cobros que avisa Stripe                      |
| Cada cliente gana con **la comisión que había cuando llegó**. Cambiarla no toca a los de antes            | El dominio (`laComisionQueTenia`); la base no deja borrar ninguna |
| **Un mes cerrado no cambia.** Lo que llega tarde entra en el siguiente                                    | La base                                                           |
| **Solo cuentan los que pagaron.** Los demás se guardan con su porqué al cerrar el mes                     | El servidor                                                       |
| Un pago se apunta **una vez por mes y vendedor**, y solo de un mes cerrado con algo que pagar             | La base y el servidor                                             |
| **Estook no mueve dinero ni guarda cuentas del banco**: solo el importe, el día y el número de la factura | No hay dónde escribirlo                                           |
| **El vendedor no entra en Estook y el cliente no ve ni su vendedor ni la comisión**                       | Solo lo leen las consultas del admin                              |

La tabla «Qué pasa / Qué se hace» de la 0245 está entera en el dominio (`packages/dominio/src/comisiones.ts`), con una prueba por fila.

## 3 · Cómo se cierra un mes

El reloj lo mira cada hora: el día 1, en cuanto empieza el día en Madrid, cierra el mes anterior, aunque no haya nada que pagar. Si estuvo parado, cierra los que falten, por orden. **El primer mes que se cierra es el de la primera comisión pactada.**

## 4 · Lo que decidió la IA

1. **Desde qué día vale.** «Desde ese día» es el día entero, hora de Madrid. A un vendedor que ya estaba sin comisión, la primera le vale para los clientes que traiga desde ese día, y no para los que ya trajo. **Confirmado por Richi** (29-dic): lo de antes se firmó con otro contrato y no cambia.
2. **Un cliente que deja de pagar y vuelve** vuelve a dar comisión por el mes que le toca, sin empezar de cero. Ejemplo: paga hasta el mes 5, está tres sin pagar y vuelve: cuenta como el mes 9. **Richi quiere cambiarlo**: apartado 7.
3. **El pago inicial es por cada local, una vez por cliente.** Si se devuelve entero el cobro con que se ganó, se resta, y el siguiente cobro lo gana de nuevo.
4. **En Pausa**, el tanto por ciento es el del plan que tenía.
5. **Un mes que sale en negativo** no se paga: se resta en el siguiente.
6. **No cuentan** las cuentas de ejemplo, las de la casa ni los cobros del otro modo de Stripe (los de prueba, cuando se cobre de verdad).
7. **La retención** viene puesta en la del último pago, o en el 15 %. Hay tres: 15 %, 7 % y ninguna, si es una empresa.
8. **«Descargar su resumen»** baja el del último mes cerrado.
9. **Un pago apuntado no se corrige**: la maqueta no lo tiene, y la pantalla lo avisa antes de apuntarlo.
10. **Dice «Queda, antes de lo que cuestan»** donde la maqueta pone lo que nos queda, y no salen «Cuesta» ni la gráfica: es la entrega 4.
11. **Las siete cifras de la ficha** (días gratis, dormidos, de media…) dejan de salir, como en la maqueta. Cómo está cada cliente sigue en su fila.

## 5 · El efecto rebote, mirado

- **Los cobros de Stripe** se apuntan con dos cosas más: qué parte es de cada mes y qué se devuelve. Ventas, Clientes y el correo del lunes suman lo mismo que antes.
- **La Auditoría** tiene su frase para cada acción nueva, con lo de antes y lo de ahora.
- **Cambiar quién trajo a un cliente**: el nuevo gana desde el siguiente cobro, y lo ya ganado no se toca.
- **La API antes que la migración**: el admin sigue como hoy, sin comisiones, y los cobros entran igual.
- **Las pantallas nuevas con la API de antes**: el alta y la baja son las de siempre, y no se habla de comisiones.
- **Fuera del admin no cambia nada**: ni la web, ni la app, ni el TPV leen nada de esto.

## 6 · Lo que no hace

La rentabilidad (lo que cuesta cada cliente y lo que nos queda), que es la entrega 4. Y **antes del primer pago a un vendedor, un asesor tiene que ver su contrato** (0245, apartado 7).

## 7 · Lo que añadió Richi (29-dic)

1. **El contrato de cada comisión, en PDF** (hecho en la [0249](0249-el-contrato-de-cada-comision.md)). Se sube en la pestaña Comisión de su ficha y se puede ver: el de ahora y los de antes, cada uno junto a la comisión que se pactó con él. No es obligatorio para guardar una comisión: si falta, se dice. Uno nuevo no borra el anterior. Lleva datos personales: solo lo ven los administradores, en el almacén privado, y nunca en el repositorio.
2. **En Pausa sigue siendo de su vendedor**, que gana su parte de los 9 €. Ya es así.
3. **Un cliente que se va del todo y vuelve** (hecho en la [0250](0250-el-cliente-que-se-va-y-vuelve.md)). Richi quiere que vuelva sin vendedor y con el código caducado, si es legal. **El código, sí**: quien vuelve ya empieza sin su descuento (0247). **Quitarle el cliente a su vendedor, no está claro** mientras su contrato siga en marcha ([lo investigado, I3](../legal/lo-investigado.md)): la ley le da comisión también por las operaciones siguientes con quien él trajo, y no deja pactar lo contrario.
   - **Lo que propone la IA**: si el vendedor sigue con Estook, el cliente que vuelve sigue siendo suyo; si ya está de baja, vuelve sin vendedor, aunque le quedaran meses por cobrar. Se cambia si un asesor dice otra cosa.
