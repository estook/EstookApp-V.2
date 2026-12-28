# 0245 · El admin: los vendedores, las ofertas y lo que nos queda, la propuesta

**28 de diciembre de 2026.** Lo pidió Richi: ofertas para cada restaurante, varios tipos de comisión, saber cuánto se paga a cada vendedor y cuánto queda, la rentabilidad y un admin que se lea bien. **Es una propuesta: falta el sí de Richi** (apartado 9), y hasta entonces no se programa ninguna pantalla.

**Segunda versión, 29 de diciembre.** Richi: «no has entendido del todo, los descuentos no son generales». La primera ponía una lista común de ofertas y cuatro tipos de comisión fijos. Son **tres cosas distintas**, y ahora van separadas: un **descuento general** que se enciende y sale en los precios de la web y de la app; **los códigos de cada vendedor**, cada uno con su oferta; y **la comisión de cada vendedor, a medida**, porque se negocia con cada uno.

La maqueta: [`el-admin-y-los-vendedores.html`](../maquetas/el-admin-y-los-vendedores.html), navegable, en claro y oscuro, con «Verlo en el móvil» y «Qué cambia aquí».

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

| Dónde              | Qué pasa                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Todo el admin**  | **Se modifica**: menú a la izquierda por grupos (en el móvil, abajo), todo el ancho, letras más grandes y oscuras. **Se agrega** el tema oscuro                                 |
| **Vendedores**     | **Se modifica** la lista: su comisión, lo que hay que pagarle y lo que nos queda. **Se agregan** su comisión al darlo de alta, todos los códigos juntos y los pagos de cada mes |
| **La ficha**       | **Se modifica**: de un panel estrecho a una pantalla, con sus códigos, su comisión, la cuenta de cada cliente y sus pagos                                                       |
| **Oferta general** | **Se modifica** la sección «Oferta»: sigue con los días gratis para todos y **se agrega** el descuento para todos                                                               |
| **Rentabilidad**   | **Se agrega**                                                                                                                                                                   |
| **Clientes**       | **Se agregan** lo que cuesta cada uno, la comisión y lo que nos queda                                                                                                           |
| **Auditoría**      | **Se modifica**: cada línea es una frase, por días, con filtros. Se guarda lo mismo                                                                                             |
| **Crear cuenta**   | El código de vendedor, **en su propio paso** (0199, punto 25). Va con las ofertas, porque enseña la oferta                                                                      |
| **Lo demás**       | Ventas, Fogón, Facturación, Administradores y Sistema de diseño hacen lo mismo, con el aspecto nuevo                                                                            |

## 4 · Los descuentos: el general y los códigos

### El general, para todo el mundo

Se enciende en «Oferta general» y **sale en los precios de la web y de la app**, sin código: el precio normal tachado, el de la oferta y lo que se paga después. Se elige cuánto, durante cuánto (un mes, unos meses, un año o siempre), en qué planes y hasta qué día se ofrece. Al lado se ve cómo queda. Los días gratis para todos, que ya existen, siguen ahí.

**El precio tachado tiene que ser el de verdad.** Al anunciar una rebaja, el precio anterior es el más bajo de los treinta días de antes ([Ley 7/1996, art. 20](https://www.boe.es/buscar/act.php?id=BOE-A-1996-1072)). Esa ley habla de artículos para el destinatario final, y Estook vende un servicio a negocios: **es dudoso que obligue**, pero engañar en el precio tampoco se puede entre empresas ([Ley 3/1991, art. 5](https://www.boe.es/buscar/act.php?id=BOE-A-1991-628)). Así que se tacha siempre el precio normal, y si se vuelve a encender antes de treinta días, el admin avisa, sin impedirlo.

### Los códigos, de cada vendedor

**Cada código es de un vendedor y lleva su propia oferta.** Los que quiera Richi para cada uno, y con ellos se sabe quién trajo a cada cliente. Un Pro son 69 € al mes:

| Ejemplo          | Lo que da                                  | Lo que paga el restaurante                   | En 12 meses de pago |
| ---------------- | ------------------------------------------ | -------------------------------------------- | ------------------- |
| `MARTA20-1M`     | 20 % menos el primer mes                   | 55,20 € un mes, y después 69 €               | 814,20 €            |
| `MARTA5-SIEMPRE` | 5 % menos para siempre                     | 65,55 € siempre                              | 786,60 €            |
| `IKER10-12M`     | 10 % menos todo el primer año              | 62,10 € doce meses, y después 69 €           | 745,20 €            |
| `MARTA-30DIAS`   | 30 días gratis para probar                 | Nada 30 días, y después 69 €                 | 828,00 €            |
| `IKER20-15DIAS`  | 15 días gratis, y 20 % menos el primer mes | Nada 15 días, 55,20 € un mes, y después 69 € | 814,20 €            |
| `MIRADOR-7QF`    | Para un solo local: vale una vez           | Lo que se acuerde                            | —                   |

- **Generar uno**: se elige el vendedor, qué ofrece (un descuento, días gratis o las dos cosas), cuánto y durante cuánto. El nombre del código sale solo y se puede cambiar. Debajo se ve lo que paga el restaurante, lo que se le regala, lo que gana el vendedor y lo que nos queda. Plegado: que valga una sola vez, y hasta cuándo se puede usar.
- **Lo escribe el restaurante al crear la cuenta**, en su propio paso (0199, punto 25). Con el enlace o el QR ya viene escrito.
- **Los dos descuentos no se suman.** Con el general encendido, quien llega con un código ve los dos y elige uno. **Elija el que elija, es cliente de su vendedor**, que gana su comisión.
- **Lo prometido no cambia**: se cierra un código, y quien lo usó conserva su oferta.
- **Los días gratis para todos sí van con el descuento de un código**, como hoy. Si el código trae sus días, cuentan los del código.

### Lo que dice Stripe

- Un descuento dura una vez, unos meses o siempre ([su documentación](https://docs.stripe.com/api/coupons/create)). Borrarlo no se lo quita a quien ya lo tiene.
- **Los descuentos de unos meses, solo pagando al mes**, como hoy. Sobre un pago anual, uno de tres meses **rebaja el año entero** ([su guía](https://docs.stripe.com/billing/subscriptions/coupons)). Los de todo el año, los de siempre y los días gratis valen también para el anual.
- **[VERIFICAR] al construir, contra el Stripe de prueba**: que el descuento sigue igual al cambiar de plan, y que con días gratis los meses cuentan desde el primer cobro.

## 5 · La comisión de cada vendedor

**Se escribe al darlo de alta, por tramos de meses, y es solo suya.** «Del mes 1 al 12, 20 %; del 13 al 24, 10 %; desde el 25, 5 %». Los tramos que se quieran, y un último tanto por ciento para lo que queda, que puede ser cero. Para no empezar en blanco hay cinco puntos de partida, y todo se cambia:

| Punto de partida       | Por ejemplo                             | Con un Pro, 1.er año | 2.º año  | 3.er año |
| ---------------------- | --------------------------------------- | -------------------- | -------- | -------- |
| **Siempre igual**      | 20 % siempre                            | 165,60 €             | 165,60 € | 165,60 € |
| **Baja cada año**      | 20 %, 10 % y se queda en 5 %            | 165,60 €             | 82,80 €  | 41,40 €  |
| **Baja hasta cero**    | 15 % tres meses, 10 % nueve, 5 % un año | 93,15 €              | 41,40 €  | 0,00 €   |
| **Solo el primer año** | 20 % doce meses                         | 165,60 €             | 0,00 €   | 0,00 €   |
| **Un solo pago**       | La cuota entera del tercer mes          | 69,00 €              | 0,00 €   | 0,00 €   |

**Los tantos por ciento de esta tabla y de la maqueta son ejemplos.** Los que Richi pacte con cada uno no se escriben aquí: el repositorio es público.

**Mientras se escribe, se ve lo que cuesta**: lo que gana con cada plan, cada mes y cada año, y lo que se le pagaría en total si vende uno, tres o diez al mes, vendiendo sin parar o solo el primer año, con lo que nos queda.

**Sale siempre de lo que el restaurante ha pagado de verdad, sin IVA.** Si con su código el bar paga 55,20 € en vez de 69 €, un 20 % son 11,04 €, y no 13,80 €. El descuento lo pagan los dos, cada uno su parte.

| Qué pasa                             | Qué se hace                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| **Se renegocia su comisión**         | Vale para los clientes que traiga desde ese día. Los de antes conservan la suya  |
| **Días gratis**                      | No hay comisión, porque no hay cobro. El mes 1 es el del primer cobro            |
| **El restaurante se da de baja**     | La comisión se para con el último cobro. Lo ya ganado no se devuelve             |
| **Cambia de plan o abre otro local** | La comisión sigue por el mismo mes, sobre lo nuevo que paga                      |
| **Se pone en Pausa**                 | Lo mismo, sobre los 9 €. Los meses siguen contando                               |
| **No paga**                          | No hay comisión hasta que pague                                                  |
| **Se le devuelve un cobro**          | Se resta en el mes siguiente. Ejemplo: 69 € al 20 % son 13,80 € menos            |
| **Paga el año entero**               | Se reparte en doce meses: 759 € son 63,25 € al mes, y cada mes con su porcentaje |
| **Un admin cambia quién lo trajo**   | El nuevo gana desde el siguiente cobro. Lo pagado no se toca                     |
| **El vendedor se va**                | Se cierran sus códigos y se elige ahí qué pasa con sus clientes (apartado 9)     |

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
2. **Los códigos de cada vendedor, con su paso al crear la cuenta, y el descuento general.** Con migración y API. Los códigos de hoy siguen valiendo tal cual.
3. **La comisión de cada vendedor y los pagos.** Con migración y API. Va después, porque sale de lo que se paga con los descuentos.
4. **La rentabilidad**, con lo que cuesta cada cliente. Con migración y API. La última, porque resta las comisiones.

**Al construir se mira** todo lo que lee esto (0186): cada sitio que enseña un precio (la portada y la tabla de Precios de la web, que está escrita a mano; «Elige tu plan», Suscripción y el alta), porque el general tiene que salir en todos igual; Ventas y el correo del lunes; la ficha del cliente; y la portada, que hoy dice «el primer mes». Los clientes no ven nunca su vendedor ni la comisión.

## 9 · Lo que contestó Richi, y lo que falta

**Contestado el 29-dic**: la oferta la lleva el código, y el código se lo da el vendedor. Los porcentajes no son fijos: cada vendedor, los suyos.

**Falta:**

1. **La maqueta**: ¿se construye así?
2. **Cuando un vendedor se va, ¿sigue ganando por los clientes que trajo?** Recomendación: elegirlo al darlo de baja (sigue unos meses, se para, o sigue como estaba), con **doce meses** ya puestos. Tiene que decir lo mismo que su contrato, visto antes por un asesor.
3. **En tu pantalla, ¿el admin se ve tan claro como en la captura?**

## 10 · Lo comprobado y lo que no

- **La maqueta**, medida en cinco anchos (de 340 a 1.920 px), en claro y en oscuro: nada se sale, ningún texto cortado y ningún contraste de los textos por debajo de 4,5. Los colores de las gráficas se distinguen también con daltonismo. Las cifras salen de una sola cuenta: la suma de los vendedores es la del total.
- **Los clientes, los vendedores y las cifras son inventados.** El coste por local es el del documento, en parte supuesto.
- **Sin comprobar**: lo marcado [VERIFICAR] y cómo se ve hoy el admin en la pantalla de Richi. El plan de Gestión no está en los ejemplos: su coste por local no está calculado todavía.
