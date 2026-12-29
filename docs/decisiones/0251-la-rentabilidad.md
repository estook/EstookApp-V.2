# 0251 · La rentabilidad: lo que cuesta cada cliente y lo que nos queda

**29 de diciembre de 2026.** La entrega 4 y última de la [0245](0245-el-admin-los-vendedores-y-lo-que-nos-queda.md) (apartados 6 y 8), con [la maqueta](../maquetas/el-admin-y-los-vendedores.html) **aprobada por Richi**. **Migración 0210 y la API.**

## 1 · Qué cambia

| Dónde                  | Antes                                        | Ahora                                                                                                                                                       |
| ---------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rentabilidad**       | No existía                                   | Está en el menú, en «Negocio»: lo que queda este mes, la cuenta línea a línea, a dónde va lo cobrado mes a mes, lo que deja cada cliente y los gastos fijos |
| **Vendedores**         | «Queda, antes de lo que cuestan»             | «Nos queda con ellos este mes», con las comisiones y lo que cuestan; y cada vendedor, con lo que se le paga y lo que nos queda                              |
| **Su ficha**           | Lo que gana él                               | También lo que cuesta y lo que deja cada uno de sus clientes, y «Lo que nos deja, mes a mes»                                                                |
| **Clientes**           | La cuota y la comisión                       | También «Cuesta» y «Nos queda»                                                                                                                              |
| **Pactar la comisión** | De Gestión decía que no se sabía lo que deja | Dice en qué mes se recupera un pago inicial, como en los demás planes                                                                                       |

## 2 · Lo que cuesta un local de Gestión

Calculado antes de empezar, en [el coste por local](../coste-por-local.md): **1,24 € al mes** con un uso normal, de 14,99 €. Queda **13,75 €, el 92 %**. Si gasta todas sus fotos y preguntas, 1,66 €.

| Qué                                           | Cuánto | Cómo se sabe                                                                  |
| --------------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| La IA de sus fotos y preguntas                | 0,04 € | **Medido** el precio de cada una; cuántas gasta un local normal, **supuesto** |
| El servidor                                   | 0,55 € | **Supuesto**                                                                  |
| Stripe                                        | 0,65 € | **Calculado** con su tarifa                                                   |
| Verifacti, Google y el conector de las ventas | Nada   | Gestión no lleva TPV, ni el análisis de la zona, ni conecta las ventas        |

## 3 · De dónde sale cada línea

| Línea                          | Cómo se cuenta                                                                                            | Lo que pone    |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- | -------------- |
| Lo que han pagado los clientes | Los cobros de Stripe, sin IVA y menos lo devuelto. Un pago anual se reparte en doce meses                 | Medido         |
| Comisiones de los vendedores   | La misma cuenta que la de sus pagos (0248)                                                                | Medido         |
| La IA                          | Lo que guarda cada pregunta y cada foto                                                                   | Medido         |
| Stripe                         | 1,5 % + 0,25 € de cada cobro y 0,7 % por llevar la suscripción, sobre lo cobrado con IVA                  | Calculado      |
| Verifacti                      | 14,99 € el primer NIF, que se paga siempre, 1,99 € cada uno más, y lo que pase de 3.000 registros por NIF | Calculado      |
| Google, servidor y conector    | 1,85 € por local; 0,55 € en Gestión y en Pausa, que solo usan el servidor                                 | Supuesto       |
| Gastos fijos                   | Los escribe Richi                                                                                         | Lo escribes tú |

**Lo que estaba por mirar de Stripe** (el [VERIFICAR] de la 0245), mirado en su documentación y en el Stripe de prueba: Stripe dice [lo que se quedó de cada cobro](https://docs.stripe.com/api/balance_transactions/object), pero **no** trae ahí el 0,7 % de la suscripción, que cobra aparte. Leído de ahí saldría de menos, así que se queda en **Calculado**, como en la maqueta. Con tarjeta de empresa, Stripe cobra algo más de lo calculado.

## 4 · Cómo se cierra un mes

- **El día 1**, Estook guarda el mes que acaba: el total aparte, y lo de cada cliente. **No cambia más.** Si se borra una empresa, el total sigue igual, y lo suyo se queda sin nombre.
- **Lo que llega tarde** (una devolución, por ejemplo) entra en el mes siguiente.
- **Los gastos fijos vienen escritos del mes anterior.** Cuando acaba el mes, Richi los confirma con «Están bien»; confirmados, no cambian. Mientras el mes está en marcha se pueden escribir y guardar.
- **La cuenta empieza el mes en que se pone la 0210.** De antes no hay nada guardado, y no se inventa.

## 5 · Lo que decidió la IA

1. **En el mes en marcha, el botón dice «Ver los gastos» y «Guardar»**, y no «Confirmar»: un mes no se confirma hasta que acaba. Al acabar, dice lo de la maqueta.
2. **Un gasto se puede quitar**, y uno nuevo es «cada mes» o «solo este mes».
3. **Los gastos que cuestan dinero solo si se contratan** (Supabase, la copia de cada minuto, Sentry y Resend) vienen a 0 €, con lo que cuestan de pago debajo. Solo el dominio viene con su importe.
4. **La IA de las cuentas de la casa y de ejemplo se cuenta**, en una línea aparte: se paga igual. No salen en «Lo que deja cada cliente».
5. **La factura de la IA es opcional** y solo sirve para ver que cuadra: la cuenta usa lo contado.
6. **«Lo que deja cada cliente» es antes de los gastos fijos**, porque son de todos. Lo dice.
7. **En Clientes, en un portátil, no salen ni el alta ni el último acceso**: con las dos columnas nuevas no cabían, y están en su ficha. En una pantalla grande salen todas.

## 6 · El efecto rebote, mirado

- **Las comisiones y sus pagos** no cambian: la cuenta de antes se usa tal cual, y sus pruebas siguen pasando.
- **La API antes que la migración**: sin las tablas nuevas, todo lo del admin sigue como hoy y Rentabilidad dice que todavía no está puesta. **Las pantallas con la API de antes**, igual.
- **La tabla de Clientes** es la pieza que usan otras pantallas: lo nuevo solo se nota donde se pide.
- **Al llegar la lista de Vendedores**, la frase de debajo del título empujaba el botón en el móvil y el toque se perdía. Arreglado en la rama anterior, con su prueba.
- **El vendedor y los clientes no ven nada de esto**: solo lo leen los administradores, y lo niega la base.

## 7 · Lo que no hace

- **No es la contabilidad**: es antes de impuestos y no cuenta el tiempo de nadie.
- **No mide Google ni el servidor de cada local**: es un supuesto, y lo dice. Se medirá con clientes de verdad.
