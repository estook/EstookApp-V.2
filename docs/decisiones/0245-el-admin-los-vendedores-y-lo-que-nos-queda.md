# 0245 · El admin: los vendedores, las ofertas y lo que nos queda

**28 de diciembre de 2026.** Lo pidió Richi: ofertas para cada restaurante, varios tipos de comisión, saber cuánto se paga a cada vendedor y cuánto queda, la rentabilidad y un admin que se lea bien. **Aprobada por Richi el 29-dic con su maqueta** («sí, así me gusta»). Se construye en cuatro entregas (apartado 8).

**Segunda versión, 29 de diciembre.** Richi: «no has entendido del todo, los descuentos no son generales». La primera ponía una lista común de ofertas y cuatro tipos de comisión fijos. Son **tres cosas distintas**, y ahora van separadas: un **descuento general** que se enciende y sale en los precios de la web y de la app; **los códigos de cada vendedor**, cada uno con su oferta; y **la comisión de cada vendedor, a medida**, porque se negocia con cada uno.

**Tercera versión, también del 29.** Richi pidió cuatro cosas: que desde la ficha de un vendedor no se pregunte de quién es el código; el **descuento escalonado**, con tablas fáciles de montar y según el plan; la comisión separada en **tres tipos** con su nombre; y que el código **no se le pase a nadie al registrarse**. Todo se escribe ahora por pasos, uno por pantalla.

**Cuarta versión, el mismo día.** A Richi le gusta, y pidió pulirla: **códigos sin descuento**, los primeros y en otro color, porque quien vende sin rebajar también hay que saber quién es; el **pago inicial, el último**; los **plazos escritos en meses**, los que sean, sin lista donde elegir; y quitar lo que salía repetido o descolocado.

**Con el sí, tres cosas más** (29-dic), ya en la maqueta: qué pasa cuando un vendedor se va, comprobar cada local antes de pagarle, y separar los clientes que trae un vendedor de los que llegan por la web (apartados 3 y 5).

La maqueta: [`el-admin-y-los-vendedores.html`](../maquetas/el-admin-y-los-vendedores.html), navegable, en claro y oscuro, con «Verlo en el móvil» y «Qué cambia aquí».

**Cambia** dos cosas de la [0076](0076-a3-los-vendedores.md): las comisiones dejan de llevarse fuera de Estook, y el descuento deja de ser solo del primer mes. **Sigue igual** que el vendedor no entra en Estook.

## 1 · Lo que hay hoy

- **Vendedores**: ficha, códigos con enlace y QR, cuántos clientes ha traído y cuánto dejan al mes. El código solo da un tanto por ciento **del primer mes**.
- **Lo cobrado** ya se guarda cobro a cobro y sin IVA, y las devoluciones también (0077). Es la base de todo lo demás.
- **El gasto de IA ya se mide solo**: cada pregunta a Fogón guarda lo que ha costado, con su local. **No hace falta preguntarlo cada mes.** No cuenta «Probar la conexión» ni los cambios del dólar (se calcula a 0,90 €).
- **No hay** comisiones, ni gastos fijos de Estook, ni lo que cuesta cada cliente (estaba pendiente en M26).

## 2 · Por qué se ve tan claro

**La captura está sobreexpuesta entera; los colores de la página son otros.** Medido el 28-dic en `estook.com/admin`: el fondo es crema (`#f1efea`) y el gris de los textos, `#5a6568`, con un contraste de 5,2 a 6 (lo mínimo recomendado es 4,5). En la captura el fondo sale blanco puro y el naranja del logo sale **amarillo**. Al aclarar los colores reales unas 5,75 veces salen casi los mismos números de la captura: es lo que pasa al capturar una pantalla con HDR.

**En la pantalla de Richi se ve bien** (lo dijo el 29-dic): era la captura.

**Lo que sí está mal en el código**, y se arregla en la maqueta:

- La columna mide 1.024 px como mucho: en una pantalla como la suya queda vacía más de la mitad.
- Las letras son de 13 y 15 px, y finas.
- Nueve secciones en una tira que se desliza: algunas no se ven.
- **La Auditoría solo tiene frase para seis acciones.** Las demás salen con su nombre de dentro: «ver lo cobrado», «de la casa».

## 3 · Qué se va, qué se modifica y qué se agrega

| Dónde              | Qué pasa                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Todo el admin**  | **Se modifica**: menú a la izquierda por grupos (en el móvil, abajo), todo el ancho, letras más grandes y oscuras. **Se agrega** el tema oscuro                                 |
| **Vendedores**     | **Se modifica** la lista: su comisión, lo que hay que pagarle y lo que nos queda. **Se agregan** su comisión al darlo de alta, todos los códigos juntos y los pagos de cada mes |
| **La ficha**       | **Se modifica**: de un panel estrecho a una pantalla, con sus códigos, su comisión, la cuenta de cada cliente y sus pagos                                                       |
| **Oferta general** | **Se modifica** la sección «Oferta»: sigue con los días gratis para todos y **se agrega** el descuento para todos                                                               |
| **Rentabilidad**   | **Se agrega**                                                                                                                                                                   |
| **Clientes**       | **Se agregan** de dónde viene cada uno (su vendedor o la web, con su filtro), lo que cuesta, la comisión y lo que nos queda                                                     |
| **Auditoría**      | **Se modifica**: cada línea es una frase, por días, con filtros. Se guarda lo mismo                                                                                             |
| **Crear cuenta**   | El código de vendedor, **lo primero que se pregunta** (0199, punto 25), y también en «Elige tu plan». Apartado 4                                                                |
| **Lo demás**       | Ventas, Fogón, Facturación, Administradores y Sistema de diseño hacen lo mismo, con el aspecto nuevo                                                                            |

## 4 · Los descuentos: el general y los códigos

### El general, para todo el mundo

Se enciende en «Oferta general» y **sale en los precios de la web y de la app**, sin código: el precio normal tachado, el de la oferta y lo que se paga después. Se elige cuánto, durante cuánto (los meses que se escriban, o siempre), en qué planes y hasta qué día se ofrece. Al lado se ve cómo queda. Los días gratis para todos, que ya existen, siguen ahí.

**El precio tachado tiene que ser el de verdad.** Al anunciar una rebaja, el precio anterior es el más bajo de los treinta días de antes ([Ley 7/1996, art. 20](https://www.boe.es/buscar/act.php?id=BOE-A-1996-1072)). Esa ley habla de artículos para el destinatario final, y Estook vende un servicio a negocios: **es dudoso que obligue**, pero engañar en el precio tampoco se puede entre empresas ([Ley 3/1991, art. 5](https://www.boe.es/buscar/act.php?id=BOE-A-1991-628)). Así que se tacha siempre el precio normal, y si se vuelve a encender antes de treinta días, el admin avisa, sin impedirlo.

### Los códigos, de cada vendedor

**Cada código es de un vendedor y lleva su propia oferta.** Los que quiera Richi para cada uno, y con ellos se sabe quién trajo a cada cliente. Son cuatro tipos, y a los dos descuentos se les pueden **añadir días gratis antes**:

| Tipo                     | Ejemplo, con un Pro de 69 € al mes                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| **Sin descuento**        | El restaurante paga 69 €. Sirve para saber quién lo trajo                                                      |
| **Descuento fijo**       | 20 % el primer mes: 55,20 €, y después 69 €. O 5 % para siempre: 65,55 €                                       |
| **Descuento escalonado** | 20 % los 12 primeros meses (55,20 €), 15 % otros 12 (58,65 €), 10 % otros 12 (62,10 €) y 5 % después (65,55 €) |
| **Días gratis**          | 30 días sin pagar, y después 69 €                                                                              |

- **Generar uno, por pasos**: qué ofrece, cuánto y el código. **Desde la ficha de un vendedor ya es suyo y no se pregunta**; desde «Todos los códigos», es lo primero que se elige.
- **El código sin descuento se crea solo con cada vendedor** (se puede apagar), y es también el primero al generar otro. La base ya lo admite hoy: un código puede dar 0 %. **A quien llega con él no se le promete nada**: lee «Código de vendedor apuntado», y si hay descuento general, lo tiene entero sin elegir.
- **La tabla escalonada se escribe entera**: cuántos meses dura cada escalón (5, 12, 18…) y su tanto por ciento. «Añadir un escalón» sigue la misma bajada. **«Distinto en cada plan»** abre una casilla para Gestión, Esencial, Pro y Pay. Diez escalones como mucho.
- **Debajo, en una fila, lo que sale**: lo que paga el restaurante, lo que se le regala, lo que gana el vendedor y lo que nos queda. Los precios están solo en la tabla.
- **Los dos descuentos no se suman.** Con el general encendido, quien llega con un código ve los dos en «Elige tu plan» y elige uno. **Elija el que elija, es cliente de su vendedor**, que gana su comisión.
- **Los días gratis para todos sí van con el descuento de un código**, como hoy. Si el código trae sus días, cuentan los del código.
- **Lo prometido no cambia**: se cierra un código, y quien lo usó conserva su oferta. Si cambia de plan, sigue en el mismo escalón, con el tanto por ciento de su plan nuevo.

### El código, al registrarse

**Lo que hay hoy** (mirado el 29-dic en el código): la casilla está plegada al final de «Crea tu cuenta», debajo del botón. El QR y el enlace abren la portada, y el código viaja escrito hasta esa casilla. «Elige tu plan» dice lo que da el código, pero no deja ponerlo, y los precios salen sin rebajar.

**Lo que se propone:**

1. **El QR y el enlace abren «Crea tu cuenta» con el código puesto**, con lo que da a la vista. Los que ya están repartidos siguen valiendo.
2. **Quien llega sin él ve primero «¿Tienes un código de vendedor?»**: lo escribe, o «Continuar sin código». Uno que no vale se dice y no frena.
3. **En «Elige tu plan» se puede poner** si se pasó, y **el precio de cada plan ya sale rebajado**, con lo que se paga después.

**El flujo de hoy lo permite**: el código se guarda con la cuenta, y el descuento no se lee hasta ir a pagar. Por eso vale ponerlo **hasta el primer pago**, y Stripe ya lo recibe. Hace falta una orden nueva en la API y su migración, porque hoy la base **solo deja apuntarlo en el momento de crear la cuenta**: la nueva la podrá usar solo quien lleva la facturación, y solo antes de pagar por primera vez. Después, lo pone un administrador, como hoy. Cuenta el código que haya al hacer el primer pago.

### Lo que dice Stripe

- Un descuento dura una vez, unos meses o siempre ([su documentación](https://docs.stripe.com/api/coupons/create)). Borrarlo no se lo quita a quien ya lo tiene.
- **El escalonado se puede**: una suscripción admite **hasta diez fases**, cada una con su descuento ([su guía](https://docs.stripe.com/billing/subscriptions/subscription-schedules)). También se puede cambiar el descuento en cada escalón, y vale desde la factura siguiente ([cupones](https://docs.stripe.com/billing/subscriptions/coupons)).
- **Pagando al año, solo los descuentos por años enteros** y los de siempre. Uno de tres meses **rebajaría el año entero** ([cupones](https://docs.stripe.com/billing/subscriptions/coupons)): se dice en la pantalla, como hoy.
- **[VERIFICAR] al construir, contra el Stripe de prueba**: que las fases del escalonado no se pisan con las que ya usa la bajada de plan (0229), y si no, se cambia el descuento en cada escalón; que sigue igual al cambiar de plan; y que con días gratis los meses cuentan desde el primer cobro.

## 5 · La comisión de cada vendedor

**Al darlo de alta: quién es, cómo cobra y cuánto.** La comisión es solo suya. Son los tres tipos que dijo Richi:

| Tipo                | Cómo es                                                                 | Ejemplo con un Pro                                        |
| ------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------- |
| **Cuota lineal**    | El mismo tanto por ciento, para siempre o durante unos meses, por local | 20 % siempre: 13,80 € al mes                              |
| **Pago escalonado** | Un tanto por ciento que va bajando, hasta quedarse fijo o pararse       | 20 %, 15 %, 10 % y 5 %: 13,80 €, 10,35 €, 6,90 € y 3,45 € |
| **Pago inicial**    | Un importe, una sola vez por cada local que trae                        | 45 € cuando el local paga su segundo mes                  |

- **Lo que se añade a lo que dijo**: a la cuota lineal y al escalonado se les puede sumar **un pago inicial**. Es lo habitual cuando el vendedor necesita cobrar algo ya, y evita un cuarto tipo.
- **El pago inicial se gana cuando el local paga** su primer, segundo o tercer mes. Se propone el segundo: si se va antes, no se ha pagado nada. Se ve en qué mes se recupera.
- **Todo puede ser distinto en cada plan**, y la tabla escalonada es la misma que la de los códigos.
- **En su ficha la comisión se lee en una tabla**, y se cambia aparte, con «Cambiar su comisión». Lo que gana con cada cliente está en la lista de sus clientes, y ya no en otra pestaña.

**Los tantos por ciento de esta tabla y de la maqueta son ejemplos.** Los que Richi pacte con cada uno no se escriben aquí: el repositorio es público.

**Mientras se escribe, se ve lo que cuesta**: lo que gana cada mes con cada plan, y lo que se le pagaría en 36 meses si vende los que se escriban de un plan al mes, con lo que nos queda. **De Gestión no se dice lo que nos queda**: lo que cuesta ese local no está calculado, y es de los dos que ya se venden. Se calcula antes de la entrega 4.

**Sale siempre de lo que el restaurante ha pagado de verdad, sin IVA.** Si con su código el bar paga 55,20 € en vez de 69 €, un 20 % son 11,04 €, y no 13,80 €. El descuento lo pagan los dos, cada uno su parte.

| Qué pasa                             | Qué se hace                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| **Se renegocia su comisión**         | Vale para los clientes que traiga desde ese día. Los de antes conservan la suya  |
| **Días gratis**                      | No hay comisión, porque no hay cobro. El mes 1 es el del primer cobro            |
| **Paga otra vez**                    | Vuelve a contar desde ese cobro. Lo ya ganado no se devuelve                     |
| **Cambia de plan o abre otro local** | La comisión sigue por el mismo mes, sobre lo nuevo que paga                      |
| **Se pone en Pausa**                 | Lo mismo, sobre los 9 €. Los meses siguen contando                               |
| **No paga, o se da de baja**         | No hay comisión por él, y se ve al ir a pagar al vendedor                        |
| **Se le devuelve un cobro**          | Se resta en el mes siguiente. Ejemplo: 69 € al 20 % son 13,80 € menos            |
| **Paga el año entero**               | Se reparte en doce meses: 759 € son 63,25 € al mes, y cada mes con su porcentaje |
| **Un admin cambia quién lo trajo**   | El nuevo gana desde el siguiente cobro. Lo pagado no se toca                     |
| **El vendedor se va**                | Se cierran sus códigos y se dice por qué se va (debajo)                          |

**Cuando un vendedor se va** (Richi, 29-dic). Al darlo de baja se elige:

- **Ha fallado a su contrato**: deja de ganar ese día, y todo lo que paguen sus locales se queda en Estook. Se escribe qué ha pasado, y queda guardado.
- **Se va sin haber fallado**: sigue ganando los meses que se escriban, solo por los locales que paguen. Vienen puestos doce, y con 0 deja de ganar ese día.

En los dos casos, lo que ya había ganado se le paga, y sus locales siguen con Estook sin notar nada. **La ley encaja con esa diferencia** ([Ley 12/1992](https://www.boe.es/buscar/act.php?id=BOE-A-1992-12347)): quien ha incumplido se va sin aviso y sin indemnización (arts. 26 y 30); quien no, puede tener derecho a las dos cosas (arts. 25 y 28). Lo que se elija tiene que ser lo que diga su contrato.

**Antes de pagar, se comprueba cada local** (Richi, 29-dic). Al abrir el pago de un mes se miran los cobros de ese mes: qué locales pagaron, cuáles no y cuáles se dieron de baja. **Solo cuentan los que pagaron**, y los demás salen arriba, en rojo y con su porqué. Sale de lo que Stripe ya avisa a Estook en cada cobro; no se escribe nada a mano.

**El pago.** El día 1 se cierra el mes anterior y no cambia más. **Estook no mueve dinero**: hace la cuenta, Richi paga desde su banco con la factura del vendedor, y aquí se apunta qué día y con qué factura. No se guarda su cuenta del banco. La factura la hace él: Estook no la emite.

## 6 · Lo que nos queda

**Mejor que preguntar el gasto de IA cada mes: Estook lo cuenta solo**, y una vez al mes solo se confirman los gastos fijos, que vienen ya escritos. Si se quiere, se pone también la factura de la IA, para ver que cuadra.

| Línea                         | De dónde sale                                                                                                                                                                                      | Cómo se dice  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Lo cobrado, menos lo devuelto | Los cobros que avisa Stripe, sin IVA. Un pago anual se reparte en doce meses                                                                                                                       | **Medido**    |
| Comisiones                    | El apartado 5                                                                                                                                                                                      | **Medido**    |
| La IA                         | Lo guardado en cada pregunta                                                                                                                                                                       | **Medido**    |
| Stripe                        | Su tarifa sobre lo cobrado con IVA. Stripe dice [lo que se quedó de cada cobro](https://docs.stripe.com/api/balance_transactions/object): al construir se mira si se puede leer entero [VERIFICAR] | **Calculado** |
| Verifacti                     | Su tarifa, con los locales que cobran con Estook TPV y sus tickets                                                                                                                                 | **Calculado** |
| Google, servidor y conector   | 1,85 € por local                                                                                                                                                                                   | **Supuesto**  |
| Gastos fijos                  | Los confirma Richi cada mes                                                                                                                                                                        | **Escrito**   |

**Es antes de impuestos**, y lo dice. No cuenta el tiempo de nadie. Al devolver un cobro, Stripe [no devuelve su comisión](https://docs.stripe.com/refunds): cuenta como gasto.

**Un detalle que hay que arreglar al construirlo**: si se borra una empresa, se borran sus preguntas a Fogón y con ellas su gasto. El total de cada mes cerrado se guarda aparte.

## 7 · Lo legal de pagar a vendedores

Leído el 28-dic en las fuentes oficiales; entero, en [lo investigado, I](../legal/lo-investigado.md). **No es asesoramiento.**

- **Quien trae clientes de forma estable y por su cuenta es un agente comercial** ([Ley 12/1992](https://www.boe.es/buscar/act.php?id=BOE-A-1992-12347)). Si no puede organizarse a su manera, se presume que depende de la empresa (art. 2).
- **Se paga, como muy tarde, el último día del mes siguiente a cada trimestre**, con su relación de comisiones (arts. 15 y 16). Cada mes, como se propone, cumple.
- **Si se va**, puede tener derecho a una indemnización por los clientes que deja, de hasta la media de un año de comisiones (art. 28). **Cada parte puede exigir el contrato por escrito** (art. 22).
- **Retención**: quien solo pone en contacto a las partes cobra como profesional, con un 15 %, o un 7 % el año en que empieza y los dos siguientes ([Reglamento del IRPF, art. 95](https://www.boe.es/buscar/act.php?id=BOE-A-2007-6820)).
- **Queda dudoso, y es de un asesor antes del primer pago**: si un vendedor concreto es agente o solo recomienda; si una comisión «mientras pague» sigue debiéndose cuando se va; repartir en doce meses la del pago anual; y con qué modelos se ingresa la retención.

## 8 · En qué entregas se construye

1. **El aspecto del admin y la Auditoría.** Sin migración.
2. **Los códigos de cada vendedor, el registro con el código y el descuento general.** Con migración y API. Los códigos de hoy siguen valiendo tal cual.
3. **La comisión de cada vendedor y los pagos.** Con migración y API. Va después, porque sale de lo que se paga con los descuentos.
4. **La rentabilidad**, con lo que cuesta cada cliente. Con migración y API. La última, porque resta las comisiones.

De dónde viene cada cliente (un vendedor o la web) va en la 2, con los códigos. Dar de baja a un vendedor y comprobar sus locales, en la 3, con los pagos.

**Al construir se mira** todo lo que lee esto (0186): cada sitio que enseña un precio (la portada y la tabla de Precios de la web, que está escrita a mano; «Elige tu plan», Suscripción y el alta), porque el general tiene que salir en todos igual; Ventas y el correo del lunes; la ficha del cliente; y la portada, que hoy dice «el primer mes». Los clientes no ven nunca su vendedor ni la comisión.

## 9 · Lo que contestó Richi, y lo que falta

**Contestado el 29-dic**: la oferta la lleva el código, y el código se lo da el vendedor. Los porcentajes no son fijos: cada vendedor, los suyos. Las comisiones son de tres tipos. Hay códigos sin descuento. Los plazos, en meses y escritos. El código, lo primero al registrarse, y también al elegir plan.

**Y con su sí**, el mismo día: la maqueta se construye así; un vendedor que ha fallado a su contrato deja de ganar y todo se queda en Estook; un local que no paga o se va no cuenta, y se comprueba antes de pagar; y los clientes de la web se separan de los de los vendedores.

**Falta, y no para la obra:** que un asesor vea el contrato de los vendedores antes del primer pago (apartado 7).

## 10 · Lo comprobado y lo que no

- **La maqueta**, medida en cinco anchos (de 340 a 1.920 px), en claro y en oscuro: nada se sale, ningún texto cortado y ningún contraste por debajo de 4,5 (3 en los títulos grandes). Los colores de las gráficas se distinguen también con daltonismo. Las cifras salen de una sola cuenta: la suma de los vendedores es la del total.
- **Los clientes, los vendedores y las cifras son inventados.** El coste por local es el del documento, en parte supuesto.
- **Sin comprobar**: lo marcado [VERIFICAR]. Lo que cuesta un local de Gestión no está calculado todavía.
