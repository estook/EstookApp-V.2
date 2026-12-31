# 0267 · Pedidos online, parte 2: pagar con tarjeta al pedir

**31 de diciembre de 2026.** Richi: «¿importa esperar a la reunión? Me refiero, ¿se puede conectar y luego variar la comisión?». Sí. La comisión no está en Estook: es una tarifa de su cuenta de Tapaya. Así que se construye ya, y **solo lo ve IKATZ, en pruebas**, hasta que Richi quiera. Es la parte 2 de la [0265](0265-pedidos-online-parte-1.md), con [su maqueta](../maquetas/pedidos-online.html) aprobada. **Lleva la migración 0216 y la API.**

## 1 · Qué pasa con el dinero

| Cuándo                                                                | El dinero del cliente                                    | En la caja                                                 |
| --------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| **Pide y paga**, en la página de Tapaya                               | Se **retiene**: está reservado en su tarjeta, sin cobrar | El pedido entra ahora, con «Pagado online con tarjeta»     |
| **El local acepta**                                                   | Se **cobra**, y va de Tapaya a la cuenta del local       | La cocina lo tiene al momento, y nace su ticket            |
| **No lo acepta**, nadie contesta en diez minutos o el cliente cancela | Se **suelta**: no se le ha cobrado nada                  | Ni cobro, ni ticket, ni devolución                         |
| **No llega a pagar**                                                  | Nada                                                     | No se entera: el pedido no entra nunca                     |
| **Se devuelve** en la caja, entero o una parte                        | Vuelve a su tarjeta                                      | La rectificativa de siempre, sin pasar por el datáfono     |
| **Su banco no deja cobrar** lo reservado                              | Nada                                                     | «Falta cobrarlo»: se cobra al dárselo, como cualquier otro |

**Estook no toca el dinero ni se lleva nada**, y no guarda ningún dato de la tarjeta.

## 2 · Lo que no se rompe

1. **Pagado es lo que dice Tapaya**, preguntado desde el servidor: que el cliente vuelva a la página no prueba nada. Se comparan el pedido, el importe y la moneda.
2. **Nadie espera a Tapaya** ([0214](0214-el-ticket-nada-mas-cobrar.md)). Aceptar manda la comanda en el momento, y el dinero se cobra justo después. Si no contesta, lo repite el reloj.
3. **Ni dos cobros ni dos devoluciones.** Cada orden lleva su número, y repetirla no la hace otra vez. Cada pago avanza de un paso en un paso, y cada paso se guarda aparte.
4. **Lo cobrado, o tiene su ticket o se devuelve.** Si se anula en la caja justo mientras se cobraba, vuelve entero solo.
5. **Un pago a medias no se deja de mirar nunca**: puede haber dinero de alguien reservado. Si el servidor se corta a mitad, el reloj recoge lo que se quedó suelto.

## 3 · El cierre de la caja

Lo pagado online **es tarjeta**, y así cuadran el Panel, la gestoría y los informes sin cambiar nada. Pero no está en el datáfono. Por eso el X, el Z y Cierres de caja llevan una línea más, **«Pagado en la web»**, y «En el datáfono» dice solo lo suyo. Sin pedidos online, el cierre es el de siempre.

## 4 · El alta en Tapaya

- **Desde ahora se piden las dos cosas a la vez**, cobrar en el local y por internet, porque después no se puede añadir la segunda. Cada una se aprueba por su lado. **El dueño no contesta ninguna pregunta nueva.**
- **IKATZ se dio de alta solo para el local**, así que ahí no se podrá pagar online. Para probarlo hace falta el alta de **otro local** de esa cuenta, o que Tapaya rehaga la suya.
- **La comisión se cambia después.** Es una «oferta de precio» de la cuenta de Richi en Tapaya, y Estook coge la que haya puesta. Con una más baja, se crea la nueva y se usa en las altas siguientes. **Lo que no está escrito en su documentación** es cómo se pasa a la nueva un restaurante ya dado de alta: se pregunta en la reunión. Por eso **lo único que espera a la tarifa es el primer restaurante de verdad**.

## 5 · Lo que decidió la IA

1. **Lo de la web es «tarjeta» con su señal**, y no una quinta forma de pago: una nueva obligaba a tocar todos los informes.
2. **Con las dos maneras, sale marcada «Con tarjeta, ahora»**, como en la maqueta. El cliente la cambia de un toque.
3. **«Online, con tarjeta» viene encendido** en cuanto Tapaya da el sí, porque quien pide Estook Pay es para eso. Se apaga en Carta online › Pedidos online › Cómo se paga. **Una de las dos siempre queda puesta.**
4. **Los diez minutos para aceptar cuentan desde que paga**, no desde que pide.
5. **Quien vuelve sin pagar encuentra su pedido como lo dejó.** Para eso su móvil guarda lo escrito mientras está en la página de pago, y se borra al volver.
6. **Dentro de la web del local, el botón de pagar abre la página de Estook**: la de Tapaya no deja que la metan dentro de otra.
7. **Lo que no se llegó a pagar se borra al día siguiente**: esa persona no compró nada.
8. **Un ticket pagado en la web no se cambia a otra forma de pago**, y su devolución no se anula: ese dinero ya se ha movido.
9. **Si una factura junta un ticket de la web y otro del datáfono**, la devolución se hace a mano, como siempre: no se adivina de cuál es.

## 6 · Lo que se ha mirado alrededor

- **La API antes que la migración**: la tienda, la caja y el cierre van como hoy, y el pago online no se ofrece.
- **Una caja sin actualizar** enseña el pedido y lo ve «Pagado»; no ve la línea nueva del cierre.
- **El reparto**: lo ya pagado sale sin nada que cobrar en la puerta, y no se le pide dinero a quien lo lleva.
- **Sin internet en la caja**: la tienda ya se cierra sola, y no entra ningún pedido.
- **Los correos** dicen «Pagado con tarjeta», o que no se le ha cobrado.
- **Quien vuelve sin pagar**: la caja no lo ve entrar ni lo ve «anulado».
- **Los avisos de la tienda** estaban sin su margen desde la parte 1 (lección 442): arreglado, con todas sus pantallas comparadas antes y después.
- **El plan**: con el Tapaya de pruebas, solo las cuentas que Richi apunta. A ningún cliente se le ofrece un cobro de mentira.

## 7 · Lo que falta

- **Un pago de prueba de verdad**, que solo puede hacer Richi: la clave está en los secretos. Todo se ha probado con un Tapaya de mentira que se porta como dice su documentación.
- **Las respuestas de la reunión** ([las preguntas](../estook-tpv-android-y-el-cobro.md), 12.6): la tarifa, si soltar cuesta algo, el castellano de su página y Bizum.
