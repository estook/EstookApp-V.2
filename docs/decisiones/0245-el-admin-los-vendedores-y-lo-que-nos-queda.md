# 0245 · El admin: los vendedores, las ofertas y lo que nos queda, la propuesta

**28 de diciembre de 2026.** Lo pidió Richi: ofertas para cada restaurante, varios tipos de comisión, saber cuánto se paga a cada vendedor y cuánto queda, la rentabilidad y un admin que se lea bien. **Es una propuesta: falta el sí de Richi** (apartado 9), y hasta entonces no se programa ninguna pantalla. La maqueta: [`el-admin-y-los-vendedores.html`](../maquetas/el-admin-y-los-vendedores.html), navegable, en claro y oscuro, con «Verlo en el móvil» y «Qué cambia aquí».

**Cambia, si Richi dice que sí**, dos cosas de la [0076](0076-a3-los-vendedores.md): las comisiones dejan de llevarse fuera de Estook, y el descuento deja de ser solo del primer mes. **Sigue igual** que el vendedor no entra en Estook.

## 1 · Lo que hay hoy

- **Vendedores**: ficha, códigos con enlace y QR, cuántos clientes ha traído y cuánto dejan al mes. El código solo da un tanto por ciento **del primer mes**.
- **Lo cobrado** ya se guarda cobro a cobro y sin IVA, y las devoluciones también (0077). Es la base de todo lo demás.
- **El gasto de IA ya se mide solo**: cada pregunta a Fogón guarda lo que ha costado, con su local. **No hace falta preguntarlo cada mes.** No cuenta «Probar la conexión» ni los cambios del dólar (se calcula a 0,90 €).
- **No hay** comisiones, ni gastos fijos de Estook, ni lo que cuesta cada cliente (estaba pendiente en M26).

## 2 · Por qué se ve tan claro

**La captura está sobreexpuesta entera; los colores de la página son otros.** Medido el 28-dic en `estook.com/admin`: el fondo es crema (`#f1efea`) y el gris de los textos, `#5a6568`, con un contraste de 5,2 a 6 (lo mínimo recomendado es 4,5). En la captura el fondo sale blanco puro y el naranja del logo sale **amarillo**. Al aclarar los colores reales unas 5,75 veces salen casi los mismos números de la captura: es lo que pasa al capturar una pantalla con HDR.

**Sin comprobar**: cómo se ve en la pantalla de Richi, que es lo que importa. Se le pregunta.

**Lo que sí está mal en el código**, y se arregla en la maqueta:

- La columna mide 1.024 px como mucho: en una pantalla como la suya queda vacía más de la mitad.
- Las letras son de 13 y 15 px, y finas.
- Nueve secciones en una tira que se desliza: algunas no se ven.
- **La Auditoría solo tiene frase para seis acciones.** Las demás salen con su nombre de dentro: «ver lo cobrado», «de la casa».

## 3 · Qué se va, qué se modifica y qué se agrega

| Dónde             | Qué pasa                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Todo el admin** | **Se modifica**: menú a la izquierda por grupos (en el móvil, abajo), todo el ancho, letras más grandes y oscuras. **Se agrega** el tema oscuro      |
| **Vendedores**    | **Se modifica** la lista: lo que hay que pagarle y lo que nos queda. **Se agregan** los tipos de comisión, los pagos de cada mes y «Probar un trato» |
| **La ficha**      | **Se modifica**: de un panel estrecho a una pantalla, con la cuenta de cada cliente                                                                  |
| **Ofertas**       | **Se agrega**. **Se va** la sección «Oferta»: los días de prueba pasan aquí y hacen lo mismo                                                         |
| **Rentabilidad**  | **Se agrega**                                                                                                                                        |
| **Clientes**      | **Se agregan** lo que cuesta cada uno, la comisión y lo que nos queda                                                                                |
| **Auditoría**     | **Se modifica**: cada línea es una frase, por días, con filtros. Se guarda lo mismo                                                                  |
| **Crear cuenta**  | El código de vendedor, **en su propio paso** (0199, punto 25). Va con las ofertas, porque enseña la oferta                                           |
| **Lo demás**      | Ventas, Fogón, Facturación, Administradores y Sistema de diseño hacen lo mismo, con el aspecto nuevo                                                 |

## 4 · Las ofertas

**Cada código lleva una oferta.** Marta puede tener tres códigos: `MARTA50`, `MARTA3M` y `MARTA10`. Habla con el bar, decide cuál le da, y el bar lo escribe al crear la cuenta. Un Pro son 69 € al mes:

| Oferta                              | Lo que paga el restaurante                                            | Primer año | Le regalamos |
| ----------------------------------- | --------------------------------------------------------------------- | ---------- | ------------ |
| Primer mes a mitad (la de hoy)      | 34,50 € un mes, y después 69 €                                        | 793,50 €   | 34,50 €      |
| Tres meses a mitad                  | 34,50 € tres meses, y después 69 €                                    | 724,50 €   | 103,50 €     |
| Primer año más barato, 20 %         | 55,20 € doce meses, y después 69 €                                    | 662,40 €   | 165,60 €     |
| Siempre un 10 % menos               | 62,10 € siempre                                                       | 745,20 €   | 82,80 €      |
| Empieza a mitad y sigue con un 10 % | 34,50 € tres meses, y después 62,10 €                                 | 662,40 €   | 165,60 €     |
| **Para un solo restaurante**        | La que se acuerde, con un código suelto que **vale una vez y caduca** | —          | —            |

- **Lo prometido no cambia**: una oferta se deja de dar, y quien la tiene la conserva.
- **Las ofertas de unos meses, solo pagando al mes.** En Stripe, un descuento de tres meses sobre un pago anual **rebaja el año entero** ([su guía](https://docs.stripe.com/billing/subscriptions/coupons)). Las «para siempre» valen también para el anual.
- **Stripe lo permite**: un descuento dura una vez, unos meses o siempre ([su documentación](https://docs.stripe.com/api/coupons/create)). Borrarlo no se lo quita a quien ya lo tiene.
- **[VERIFICAR] al construir, contra el Stripe de prueba**: que el descuento sigue igual al cambiar de plan; que con días de prueba los meses cuentan desde el primer cobro; y la oferta en dos partes, que usa las mismas fases con las que hoy se baja de plan (0229): las dos a la vez no deben pisarse.

## 5 · Las comisiones

**Salen siempre de lo que el restaurante ha pagado de verdad, sin IVA.** Con un cliente Pro sin oferta:

| Tipo                     | Cómo es                                                                | Gana el 1.er año | Gana el 2.º | Nos queda el 1.er año |
| ------------------------ | ---------------------------------------------------------------------- | ---------------- | ----------- | --------------------- |
| **Empieza alta y baja**  | 40 % el primer mes, 5 puntos menos cada mes, y 5 % fijo mientras pague | 138,00 €         | 41,40 €     | 597,72 €              |
| **Igual cada mes**       | 15 % durante 24 meses (o 12)                                           | 124,20 €         | 124,20 €    | 611,52 €              |
| **Un pago por cliente**  | Una cuota, cuando paga su tercer mes. Si se va antes, nada             | 69,00 €          | 0,00 €      | 666,72 €              |
| **Pequeña para siempre** | 8 % mientras pague                                                     | 66,24 €          | 66,24 €     | 669,48 €              |
| Sin vendedor             |                                                                        | —                | —           | 735,72 €              |

«Nos queda» es quitando los 7,69 € al mes que cuesta un Pro con TPV ([coste por local](../coste-por-local.md)), y antes de los gastos fijos. Los dos primeros los pidió Richi; los otros dos se proponen: el tercero, para quien recomienda de vez en cuando, y el cuarto, para una gestoría o un distribuidor. **Los porcentajes son una propuesta** y se cambian en la pantalla.

**Quién paga el descuento: los dos, cada uno su parte.** Con «tres meses a mitad», el primer mes el bar paga 34,50 €: Marta gana el 40 % de eso, 13,80 €, y no de 69 €. Así a nadie le interesa regalar de más. Ese mes nos quedan 13,01 €.

| Qué pasa                             | Qué se hace                                                                              |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| **El restaurante se da de baja**     | La comisión se para con el último cobro. Lo ya ganado no se devuelve                     |
| **Cambia de plan o abre otro local** | La comisión sigue por el mismo mes, sobre lo nuevo que paga                              |
| **Se pone en Pausa**                 | Lo mismo, sobre los 9 €. Los meses siguen contando                                       |
| **No paga**                          | No hay comisión hasta que pague                                                          |
| **Se le devuelve un cobro**          | Se resta en el mes siguiente. Ejemplo: 69 € de su cuarto mes, al 25 %, son 17,25 € menos |
| **Paga el año entero**               | Se reparte en doce meses: 690 € son 57,50 € al mes, y cada mes con su porcentaje         |
| **Cambia la comisión del vendedor**  | Vale para los clientes que traiga desde ese día. Los de antes conservan la suya          |
| **Un admin cambia quién lo trajo**   | El nuevo gana desde el siguiente cobro. Lo pagado no se toca                             |
| **El vendedor se va**                | Es de Richi (apartado 9)                                                                 |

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

## 8 · En qué entregas se construiría

1. **El aspecto del admin y la Auditoría.** Sin migración.
2. **Las ofertas y el paso del código al crear la cuenta.** Con migración y API. Los descuentos de hoy pasan a la lista tal cual.
3. **Las comisiones y los pagos.** Con migración y API. Va después de las ofertas, porque la comisión sale de lo que se paga con ellas.
4. **La rentabilidad**, con lo que cuesta cada cliente. Con migración y API. La última, porque resta las comisiones.

**Al construir se mira** todo lo que lee esto (0186): Ventas y el correo del lunes, la ficha del cliente, la portada y «Elige tu plan», que hoy dicen «el primer mes», y Suscripción, que dice cuánto será el próximo cobro. Los clientes no ven nunca su vendedor ni la comisión.

## 9 · Lo que se le pregunta a Richi

1. **La maqueta**: ¿se construye así?
2. **¿Quién elige la oferta?** Recomendación: **el vendedor**, con el código que da. Si el restaurante viera la lista entera, elegiría siempre la más barata para él.
3. **Los porcentajes**: 40 % que baja a 5 %, 15 % dos años, una cuota y 8 %. Recomendación: empezar con estos.
4. **Cuando un vendedor se va, ¿sigue ganando por los clientes que trajo?** Recomendación: **sí, hasta doce meses como mucho**, escrito en su contrato y visto antes por un asesor.
5. **En tu pantalla, ¿el admin se ve tan claro como en la captura?**

## 10 · Lo comprobado y lo que no

- **La maqueta**, medida en cinco anchos (de 340 a 1.920 px), en claro y en oscuro: nada se sale, ningún texto cortado y ningún contraste de los textos por debajo de 4,5. Los colores de las gráficas se distinguen también con daltonismo. Las cifras salen de una sola cuenta: la suma de los vendedores es la del total.
- **Los clientes, los vendedores y las cifras son inventados.** El coste por local es el del documento, en parte supuesto.
- **Sin comprobar**: lo marcado [VERIFICAR] y cómo se ve hoy el admin en la pantalla de Richi. El plan de Gestión no está en los ejemplos: su coste por local no está calculado todavía.
