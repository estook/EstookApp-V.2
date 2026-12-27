# 0223 · Stripe cobra al momento, y el plato que cambiaba de pase

**25 de diciembre de 2026.** Lo que faltaba para encender el Stripe de verdad, y el fallo de la sala que dejaba `main` en rojo a veces. **Con la API, sin migración.** Se apoya en la [0048](0048-el-pago-con-stripe.md), la [0142](0142-la-pausa-del-8-nov.md) y la [0222](0222-stripe-listo-para-encender.md).

> **Cambiado por Richi el 26-dic** ([0227](0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md)): no hay saldo a favor, y bajar entra al acabar lo pagado. Cómo funciona ahora, en la [0229](0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md).

## 1 · Qué fallaba al cobrar

Al pasar `stripe:probar` contra el Stripe de prueba de verdad salió que **pasar de pagar al mes a pagar al año no cobraba nada hasta un año después**. Un bar que se pasaba a anual, 759 € + IVA, trabajaba un año entero sin pagar. Añadir un local pagando por años, lo mismo.

**La causa**: Estook pedía a Stripe que apuntara la diferencia en la siguiente factura. Al mes, la siguiente llega en días. Al año, llega en un año.

## 2 · Cómo queda

Estook TPV, el almacén y lo demás no cambian. Cambia **cuándo se cobra una diferencia**, y hay **un solo camino** en el código para todo lo que cambia la cuota.

| Qué hace el cliente                                         | Cuándo se cobra                                                                                                         |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Cambia de plan o suma un local, **pagando al mes**          | Como hasta ahora: la parte de ese mes, en la siguiente factura                                                          |
| **Pasa de mes a año**                                       | **Al momento**, el año menos lo que le quedaba del mes                                                                  |
| Cambia de plan o suma un local, **pagando al año**          | **Al momento**, la parte del año que queda                                                                              |
| Paga menos: un local de menos, un plan menor o de año a mes | No se devuelve a la tarjeta: queda como **saldo a su favor** y se gasta solo en las cuotas siguientes. Lo ve en Ajustes |
| Está en los días gratis                                     | 0 € hoy                                                                                                                 |

**Antes de confirmar, la pantalla dice cuánto se cobra hoy**, con el IVA incluido: «Hoy se cobran 834,90 €, IVA incluido». La cifra la calcula Stripe, no Estook, y es la misma que se cobra después: se confirma con el mismo momento que se enseñó. El texto «Se prorratea en la siguiente factura» ya no está.

**Si la tarjeta falla justo en ese cobro**, no cambia nada: sigue con el plan de antes y la pantalla lo dice. Lo mismo si el banco pide confirmar. La factura queda unas 23 horas en «Tarjeta y facturas»; si la paga, el cambio entra solo. Si lo vuelve a intentar, la factura del intento anterior se anula: nunca se pagan las dos.

**El reloj de la noche solo sube locales, nunca baja.** Se encontró mirando lo demás: a quien pagaba tres locales y todavía había creado uno, la noche le bajaba la cuota, en contra de la 0142.

## 3 · El NIF y los avisos

- **El NIF es obligatorio al contratar.** Lo pide la página de Stripe, donde Stripe lo admite. A quien ya paga no se le exige nada: si vuelve a contratar y ya lo tiene puesto, no se le repite, y puede añadirlo en «Tarjeta y facturas».
- **Un aviso de Stripe de una empresa que ya no existe se contesta bien.** Antes daba error y Stripe lo repetía durante días. Si esa empresa borrada tuviera una suscripción viva, avisa en Sentry, porque se le estaría cobrando.
- **`stripe:probar` se niega a correr** si el Stripe de la clave está unido a la API de verdad, y explica qué hacer. Comprueba también el paso a anual, un local más en anual, el saldo a favor y la tarjeta que falla: **17 de 17 en verde**.

## 4 · El plato que cambiaba de pase

«Calidad» salía en rojo a veces, con `pase_fuera_marchado`. **La causa**: un plato que ya se había servido se pasaba a otro pase que todavía no se había marchado (o se quitaba lo único que ese pase esperaba). El pase quedaba entero servido y Estook lo daba por salido sin haberlo marchado nunca, que la base no admite: la operación daba error.

Ahora, si un pase sale entero, se da también por marchado a esa hora. Reproducido con una prueba corta que antes fallaba. La prueba larga no se ha tocado.

## 5 · El soporte, el mismo para todos

672 29 62 26 e info@estook.com, **de 9:00 a 22:00, de lunes a domingo, en todos los planes** (Richi, [0224](0224-lo-que-decidio-richi-del-informe-final.md)). El horario está escrito una sola vez en el código y sale en la app, en Estook TPV y en la web. En precios, «Soporte prioritario» deja de ser de Pro: lo que lleva Pro es la ayuda para ponerlo en marcha.

## 6 · El efecto rebote, mirado

- **Todo lo que cambia una suscripción**: cambiar de plan, sumar un local, «Solo tengo estos», la Pausa y volver de ella, y el reloj, por el mismo camino. El admin (alargar, cancelar) y los descuentos no cambian lo que se cobra ese día y siguen igual.
- **Lo que lee una suscripción**: las ventas y los clientes del admin, los vendedores y los correos del reloj, con sus pruebas.
- **La sala**: marchar, sacar, la pantalla de cocina, los cambios después de mandar y doce servicios revueltos distintos.
- **La API antes que la app, y al revés**: una app sin actualizar cambia de plan igual, sin ver la cifra. La app nueva con la API vieja no puede preguntar el importe y **no deja confirmar un cambio de plan** hasta que se despliegue: es a propósito, para no cobrar sin decir cuánto. Lo demás funciona.

## 7 · Lo que decidió la IA

- Que pagando al mes todo siga como estaba, y solo se cobre al momento cuando hay años de por medio.
- Que un cobro que falla no cambie nada, en vez de dejar el plan nuevo a deber.
- Que el reloj, que trabaja sin nadie delante, sí sume el local aunque la tarjeta falle: el impago sigue entonces sus pasos de siempre.

**Sin comprobar**: el campo del NIF en la página de Stripe no se ha visto en pantalla (Stripe acepta la petición); lo mira Richi en [sus pasos](../pasos/pasos-de-stripe-de-verdad.md), B2.
