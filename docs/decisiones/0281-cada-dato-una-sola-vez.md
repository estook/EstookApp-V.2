# 0281 · Cada dato, una sola vez

**2 de enero de 2027.** La fila 1 del camino (M36), como la pidió Richi en la [0274](0274-las-condiciones-y-el-camino-nuevo.md) y la [0276](0276-lo-que-contesto-richi-el-2-ene.md). Sin maqueta, porque son los mismos formularios ya rellenos. **Con la migración 0221 y con la API.**

## 1 · Lo que queda hecho

- **La ficha de la empresa.** El NIF, el nombre fiscal y el domicilio se escriben al pagar y se quedan en Estook. Salen ya puestos en la facturación, en el cobro con tarjeta y en «Quién vende» de la tienda online.
- **El domicilio, en sus casillas**: la calle, el número, el código postal y el municipio. Antes iba todo seguido en una.
- **Si cambian**, se dice antes de guardar: qué cambia solo, qué hay que pedir y que lo emitido no cambia.
- **Donde no se pueden hacer tickets, lo niega también la base**, y no solo la pantalla.
- **La cuota de Estook va sin IVA en Canarias, Ceuta y Melilla.** Se ve antes de pagar, y la factura de Stripe dice por qué.

**Cómo se reparten.** Hay una ficha por cuenta, que es a quien Estook le hace su factura. Y cada local tiene la empresa que emite sus tickets, comprobada en Hacienda. Casi siempre son la misma, y entonces una rellena a la otra. **Si tienen distinto NIF, no se tocan entre ellas.**

## 2 · Si cambian los datos

| Se cambia en                            | Qué se entera solo                                                                                                    | Qué hay que pedir                            |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Ajustes › Facturación › Tu empresa**  | Los próximos tickets, Verifacti, la factura de Estook y la tienda online                                              | El cobro con tarjeta, si ya se había pedido  |
| **Plan y locales › Tarjeta y facturas** | La factura de Estook y la ficha. **Los tickets no**: se avisa en «Tu empresa», con un botón para usarlos también allí | Nada                                         |
| **Un ticket o una factura ya hechos**   | Nunca cambian                                                                                                         | Se corrigen con otro documento, como siempre |

**El NIF de una empresa ya dada de alta en Verifacti no se cambia**: con otro NIF es otra empresa (0126).

## 3 · El IVA de la cuota

Leído en el BOE: un servicio a una empresa está en el territorio del IVA cuando la empresa tiene allí «la sede de su actividad económica», o un establecimiento al que se destina el servicio ([Ley 37/1992, art. 69.Uno.1.º](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740)). Canarias, Ceuta y Melilla quedan fuera (art. 3). El País Vasco y Navarra, dentro.

- **Sin IVA**: el domicilio fiscal está en Canarias, Ceuta o Melilla **y** ninguno de sus restaurantes está fuera de allí.
- **Con IVA**: todo lo demás, y también quien no ha escrito sus datos.
- **Si se muda, cambia desde la próxima factura.** Lo ya cobrado no se toca.

**Lo que queda por confirmar con un asesor** es la A36 de [las preguntas](../legal/preguntas-al-asesor.md).

## 4 · Lo que ha decidido la IA

1. **No se cobra un plan con Estook TPV a quien es seguro que no podrá hacer tickets**: el domicilio fiscal en el País Vasco, o todos sus locales en Ceuta o Melilla. La 0276 lo dejó en aviso «hasta tener el código postal aparte», y ya está. Cobrarle sería venderle algo que no puede usar. Gestión sí se le vende. En Navarra solo se avisa, porque quien lleva el SII sí puede.
2. **Con una caja abierta no se puede cambiar a un sitio sin tickets, ni quitar la empresa**: el siguiente cobro se quedaría sin su ticket. Espera el cambio, no la mesa. Se cierra la caja y se guarda.
3. **Una empresa de Canarias con un restaurante en la península paga con IVA.** La ley mira a qué sitio va el servicio, y va a los dos. Ante la duda, con IVA.
4. **Mudarse dentro de la misma Hacienda no obliga a contestar otra vez dónde tributa.** Antes se borraba la respuesta con cualquier cambio de la ficha.
5. **Con dos empresas en la cuenta y un local sin la suya, no se supone ninguna.**

## 5 · Lo que estaba mal de antes, y se ha arreglado

- **La página de pago de Stripe pisaba la dirección fiscal** con la de la tarjeta. Ahora, si ya se escribió, no la toca.
- **Verifacti se quedaba con los datos viejos** al cambiar la empresa en Estook.
- **Quitar la empresa con la caja abierta** dejaba los cobros sin ticket.
- **La rentabilidad del admin quitaba el IVA dos veces** a lo que está sin cobrar: la cuota ya va sin él.

## 6 · Lo que se ha mirado alrededor

- **Quién lee la cuota o su IVA**: elegir plan, pasar a Pro, cambiar de plan, añadir y cerrar un local, la Pausa, las ofertas, las devoluciones, las comisiones y la rentabilidad. Las comisiones se calculan sin IVA, así que no cambian.
- **Un cambio de plan ya pedido** sigue pedido si la empresa se muda.
- **Quién hace tickets**: el cobro, el de prueba, la factura a mano y la de una señal se niegan. **Devolver, corregir y sacar la factura de un ticket, no**: la ley los pide sobre lo ya emitido. Lo cobrado sin internet sube siempre.
- **La API, antes que la migración**: pagar, facturar y cobrar van como iban.
- **La app de antes**, sin actualizar, manda la dirección seguida: se acepta, y no cambia nada suyo.

## 7 · Lo que no se ha podido comprobar

**[con el de verdad]**: la factura de Stripe sin IVA, en el Stripe de verdad. Todo está probado con uno de mentira que avisa igual. Lo mira Richi en la 151.
