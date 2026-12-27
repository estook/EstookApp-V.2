# 0229 · Subir entra hoy, y bajar al acabar lo pagado

**26 de diciembre de 2026.** La regla la decidió Richi en la [0227](0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md), apartado 2: **sin saldo a favor ni reembolsos**. Aquí está cómo se hace, lo que se comprobó con Stripe y lo que decidió la IA. Lleva la migración 0195 y la API.

## 1 · Cómo queda para quien paga

| Qué pide                                                                        | Cuándo entra           | Qué se cobra                                                |
| ------------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------- |
| Un plan mayor, un local más, de pagar al mes a pagar al año, volver de la Pausa | Al confirmar           | Hoy, la diferencia por lo que queda. También pagando al mes |
| Un plan menor, un local menos, de pagar al año a pagar al mes, la Pausa         | Al acabar lo ya pagado | Hoy, nada. Desde ese día, lo nuevo                          |
| Sube por un lado y baja por otro (de Esencial al año a Pro al mes)              | Al acabar lo ya pagado | Hoy, nada. O sube hoy **dentro de su año**, con otro botón  |
| Cualquier cosa en los días gratis                                               | Al confirmar           | Nada, hasta que acaben                                      |

- **Antes de confirmar** se dice cuánto se cobra hoy, qué día entra y cuánto se paga después, con el IVA. Lo de hoy es la cifra de Stripe.
- **Lo pedido se ve en Suscripción** («El 12 de enero de 2027 pasas a pagar al mes») y se quita con un botón hasta ese día.
- **Vale lo último que se pide.** Subir quita la bajada o la baja que hubiera; pedir la baja quita la bajada; pedir una bajada quita la baja. La pantalla lo avisa.
- **Un local más no quita nada de lo pedido**: se cobra hoy, y la bajada sigue con los locales nuevos. Con la baja pedida, la baja sigue.

**Un ejemplo.** Marta paga Pro al año, por dos locales. En marzo pide pagar al mes: sigue igual hasta enero. En junio abre el tercero: ese día paga lo que queda del año de ese local, los tres ya con el 5 % menos, y en enero empieza a pagarlos al mes.

## 2 · Cómo se hace

- **Qué es subir y qué es bajar se escribe una vez**, en el dominio (`cuandoEntraElCambio`), y se decide con lo que paga **en Stripe** en ese momento, no con lo que diga la pantalla.
- **Lo que baja lo guarda y lo hace Stripe**, con el [calendario de la suscripción](https://docs.stripe.com/billing/subscriptions/subscription-schedules/use-cases#changing-subscriptions) (_subscription schedule_), que es lo que Stripe explica para «bajar de plan al final del periodo». Entra ese día aunque Estook esté parado. Son dos fases: la de hoy, tal cual, y la siguiente; al acabar, el calendario se quita solo.
- **Lo que sube cambia la suscripción y cobra la diferencia en el momento.** Si el banco no lo aprueba, no cambia nada, **tampoco lo que ya estaba pedido**: primero se cobra, y solo entonces se quita la bajada.
- **La base guarda una copia** de lo pedido (migración 0195), leída siempre de Stripe: un aviso repetido o desordenado deja lo mismo. Sin la migración todo funciona, y solo falta que se vea lo pedido.
- **La Pausa empieza cuando Stripe la pone**, no cuando se pide: de ese día cuentan los seis y los doce meses.
- **Dos cambios a la vez de la misma cuenta van uno detrás de otro**: no se cobra dos veces.
- Todo vive en una pieza, `servidor/aplicacion/lo-que-se-paga.ts`, y es el único camino: cambiar de plan, crear un local, «Solo tengo estos», volver de la Pausa, el reloj y el admin.

## 3 · Lo que se ha quitado

El saldo a favor: de la pantalla de Suscripción, de la consulta que lo pedía a Stripe y de los textos. Las condiciones, la Pausa, las preguntas de la web, la página de pago y «Cómo funciona el pago» dicen ya lo mismo. **«Sin permanencia» va unido a pagar al mes**, y la pregunta «¿Hay permanencia?» explica que el año se paga entero. **Un cobro repetido o equivocado sí se devuelve**, y está en las condiciones.

**Nadie tiene saldo hoy** (mirado el 26-dic, solo leyendo): Stripe sigue en modo de prueba y ninguna cuenta ha pagado de verdad.

## 4 · Comprobado con el Stripe de verdad

`stripe:probar`, con la cuenta «Comprobacion»: **22 de 22**, las de antes y las nuevas. Entre ellas: el año entero hasta el día de la bajada, que cobra 83,49 € y deja el saldo a cero; un local más con una bajada pedida; la tarjeta que falla al subir y el día de la bajada; y la baja y la bajada a la vez.

## 5 · Dos fallos que salieron al mirarlo

- **A quien había pedido la baja le llegaba el correo de «ese día se cobrará…»** al acabar la prueba o la Pausa. Ya no.
- **La Pausa volvía sola a los seis meses aunque se hubiera pedido la baja**, y cobraba el plan entero a quien se iba. Ya no vuelve.

## 6 · Lo que decidió la IA por su cuenta

1. **Lo que sube por un lado y baja por otro espera**, con el botón de subir hoy dentro del año al lado. Es lo que dice la 0227 para quien paga al año, llevado a todos los casos.
2. **Con una bajada pedida, si al subir falla la tarjeta no queda ninguna factura esperando**: Stripe no deja tener las dos cosas. Se cambia la tarjeta y se vuelve a intentar.
3. **Si después de una factura sin pagar se pide una bajada, esa factura se anula**: vale lo último.
4. **Cambiar de plan conserva los locales pagados**, aunque alguno no esté creado. Antes los bajaba sin decirlo.
5. **En la ficha del cliente, en el admin, sale lo que ha pedido** y el día.
6. El siguiente cobro que se enseña no cuenta un código de descuento puesto a mano en Stripe. Los de Estook son solo del primer mes, y no afecta.

**Cambia** la [0223](0223-stripe-cobra-al-momento.md) (el saldo a favor, y que la subida pagando al mes esperase a la siguiente factura) y la [0135](0135-r4-precios-ia-y-papeles.md) (la Pausa al momento).
