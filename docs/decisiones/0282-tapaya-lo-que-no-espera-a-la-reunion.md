# 0282 · Tapaya, lo que no espera a la reunión

**2 de enero de 2027.** La reunión con Tapaya es hacia el 8 de enero, y Richi pidió adelantar todo lo que no dependa de ella. Se ha vuelto a leer **entera** su documentación de hoy y su API, y se ha comparado con lo construido. **Sin migración; con API.** La comisión la cierra Richi.

## 1 · Lo que fallaba, arreglado

| Qué                                       | Antes                                                                                                                                                                                | Ahora                                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **El nombre en la página de pago**        | Habría salido el fiscal («Explotaciones Pérez, S.L.»), también en Apple Pay y Google Pay: es lo que pone Tapaya si no se le dice otro. Un cliente que no conoce ese nombre no se fía | Sale **el nombre del local**. Se pone al dar el alta y cuando el local cambia de nombre; si ese día Tapaya no contesta, lo vuelve a poner «Mirar cómo va»   |
| **Muchas peticiones a la vez** (su `429`) | Se tomaba por un fallo de Estook: la tienda decía que no se podía pagar, y en el alta, «Lo tenemos que mirar nosotros». Su tope es de **100 por minuto**, entre todos los locales    | La tienda **lo vuelve a pedir una vez**, con el mismo número, así que no se cobra dos veces. Y en el alta se dice que no contesta, y que se pruebe otra vez |

## 2 · El CIF repetido: las opciones

**Qué es.** Tapaya no deja dar de alta dos comercios con el mismo CIF dentro de Estook, y Estook da de alta un comercio por local. Un dueño con dos bares a nombre de la misma sociedad solo puede cobrar con tarjeta en uno. **No se programa nada hasta la reunión** (Richi, 2-ene).

| Opción                                                        | Qué vería el dueño                                                                                                                                                   | Qué cambia en Estook                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A · Que dejen repetirlo** (la que se pide)                  | Un alta por local, cada uno con su cuenta del banco, su nombre y su dinero aparte                                                                                    | **Nada.** Solo se quita el aviso de «este NIF ya está en tu otro local»                                                                                                                                                                                                            |
| **B · Un comercio con varias sucursales**                     | Un alta por empresa. **Todo el dinero llega junto a la misma cuenta**: sus cuentas del banco son del comercio, no de la sucursal. Cada cobro dice de qué sucursal es | **Bastante**: el alta pasa a ser de la empresa (migración); cada pago dice su sucursal (`locationId`, que su API ya acepta); los ingresos se reparten por sucursal en Estook; y el nombre en la página de pago sería uno para todas. Lleva maqueta. Las sucursales las crean ellos |
| **C · Otra cuenta de Estook en Tapaya** para el segundo local | Como la A                                                                                                                                                            | Dos claves y dos juegos de avisos, y con un tercer local, otra más. Solo si la proponen ellos: no crece bien                                                                                                                                                                       |
| **D · Dejarlo como está**                                     | El segundo local cobra con el datáfono de su banco, como hoy, y sin pago en la tienda online                                                                         | Nada                                                                                                                                                                                                                                                                               |

**Se recomienda la A. Si no puede ser, la B**, que su API ya tiene a medias: lee las sucursales y las tiendas, y cada pago y cada ingreso dicen de cuál son. Lo que no tiene es cómo crearlas ni una cuenta del banco para cada una.

## 3 · Lo que su documentación ya contesta

Las preguntas contestadas salen de la lista de la reunión, que queda en [el cobro con tarjeta](../estook-tpv-android-y-el-cobro.md), apartado 12.6, **de 28 a 14**. Lo que más importa:

- **Cobrar en la puerta del cliente se dice al dar el alta** (`mobile`). Hoy Estook pone solo «en el local», que es la verdad: cobrar en la puerta no existe hasta la app de Android. Se cambia con ella.
- **Su tope de peticiones**, de arriba.
- **No guardan dinero a los negocios nuevos**, ni hay mínimo para ingresar: todo sale a los dos días.
- **Los campos de la tarjeta no están en castellano**: inglés, checo, eslovaco y lituano. De su página de pago no lo dicen. Es la segunda pregunta más importante.

## 4 · Lo que decidió la IA

1. **El nombre al pagar es el del local**, no el que sale en el extracto del banco, que tiene 22 letras y va sin tildes.
2. **Un segundo intento al abrir la página de pago, y no más**: hay un cliente esperando.
3. **La IP de quien firma sigue como está.** Su API no la acepta hasta que no falta ningún papel, y entonces mandarla **envía el alta**. Guardarla mientras tanto sería guardar un dato personal para algo que no se ha podido probar. Se pregunta si la aceptan al crear el alta.

## 5 · Lo que no se ha podido hacer, y por qué

- **El alta y el pago online de punta a punta en su entorno de pruebas.** Hace falta escribir un IBAN y un documento, aunque sean inventados, y eso lo escribe Richi, con una cuenta nueva. Están [los pasos](../pasos/pasos-de-pagar-online.md).
- **Ver su página de pago**, para saber en qué idioma sale: solo se abre con un pago de verdad o de prueba. Se ve al hacer el primero.
- **El nombre del local en su página**: se ha comprobado lo que se le manda contra su API publicada, no contra su servidor.

## 6 · Lo que se ha mirado alrededor

- **Quién cambia el nombre de un local**: solo su ficha. Guardarla sin tocar el nombre no le pregunta nada a Tapaya.
- **Un local que cobra solo en el local**, o con el cobro de otro entorno: no se le toca nada.
- **Si Tapaya no contesta**, el nombre se guarda igual en Estook, el alta sigue hecha, y queda apuntado para soporte.
- **Cobrar, soltar y devolver** ya se repetían con el reloj: con el tope de peticiones siguen igual.
