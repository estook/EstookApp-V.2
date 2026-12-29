# 0247 · Los códigos de cada vendedor y el descuento para todos

**29 de diciembre de 2026.** Construye la **entrega 2** de la [0245](0245-el-admin-los-vendedores-y-lo-que-nos-queda.md) (apartados 4, 8 y 9), con [su maqueta](../maquetas/el-admin-y-los-vendedores.html), **aprobada por Richi**. **Migración 0206 y la API.** Los códigos que ya existían siguen valiendo igual.

## 1 · Qué cambia

| Qué                      | Antes                                                 | Ahora                                                                                                                                           |
| ------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Los códigos**          | Un tanto por ciento del primer mes                    | Cuatro tipos: sin descuento, fijo, escalonado (hasta diez escalones) y días gratis. Los meses se escriben, y cada plan puede llevar lo suyo     |
| **El vendedor**          | Un panel estrecho, y su primer código se hacía aparte | Una pantalla entera. **El código sin descuento se crea con él**, y desde su ficha no se pregunta de quién es                                    |
| **El QR y el enlace**    | Abrían la portada                                     | El QR abre «Crea tu cuenta» con el código puesto. Los repartidos siguen valiendo                                                                |
| **Registrarse**          | La casilla, plegada al final                          | Lo primero: «¿Tienes un código de vendedor?», o «Continuar sin código»                                                                          |
| **Elige tu plan**        | Decía el descuento, con los precios sin rebajar       | Los precios salen rebajados, con lo que se paga después. Se puede poner el código **hasta el primer pago**, y si hay dos ofertas se elige una   |
| **El descuento general** | No había                                              | Se enciende en «Oferta general» y sale igual en la portada, en Precios (las tarjetas y la tabla), en «Elige tu plan», al pagar y en Suscripción |
| **Clientes**             | Con quién vino, en su ficha                           | Además, «De vendedores» y «De la web»                                                                                                           |

## 2 · Las reglas, y quién las impone

| Regla                                                                                                               | Dónde se impone                                    |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Lo que da un código **no se cambia**: se cierra y se hace otro                                                      | La base (`codigo_solo_se_cierra`)                  |
| La oferta se guarda **entera con el cliente** al pagar: cerrar el código o apagar el general no se la quita a nadie | La base (`plataforma.oferta_del_cliente`)          |
| **No se suman.** Con las dos, el cliente elige; elija la que elija, sigue siendo de su vendedor                     | El servidor (`laQueSeLleva`)                       |
| Un código sin descuento no quita el general, y no promete nada                                                      | El servidor y la pantalla                          |
| El código solo lo pone quien lleva la facturación, y solo antes de pagar por primera vez                            | La base (`poner_mi_codigo`)                        |
| De un código, desde fuera solo se sabe **lo que da**: ni de qué vendedor es ni su campaña                           | La base (`lo_que_da_el_codigo`)                    |
| **Pagando al año**, solo los descuentos de años enteros y los de siempre: uno de tres meses rebajaría el año        | El dominio (`valeAlAno`)                           |
| Se tacha siempre el **precio normal**                                                                               | El dominio (`elPrecioConOferta`), en las tres apps |
| Quien se va y vuelve empieza sin oferta: era de la suscripción que dejó                                             | El servidor                                        |

## 3 · Lo que se comprobó contra el Stripe de prueba

Lo marcado [VERIFICAR] en la 0245, mirado el 29-dic con cuarenta pruebas que hablan con Stripe de verdad, con dinero de mentira:

1. **El escalonado con las fases de Stripe se pisa con la bajada de plan.** La bajada (0229) ya usa el calendario de la suscripción, y Stripe rechaza un segundo. **Por eso no se usan fases**: Estook cambia el descuento en cada escalón, que es la salida que dejaba escrita la 0245.
2. **Cambiar el descuento vale desde la factura siguiente y no cobra nada.** Hay un mes entero para ponerlo: se hace con cada cobro que avisa Stripe, y el reloj lo repasa cada día por si un aviso no llegó.
3. **Al subir de plan** sigue en el mismo escalón, con el tanto por ciento del plan nuevo. **Al bajar**, la bajada entra con su descuento y los escalones siguen.
4. **Con días gratis, los meses cuentan desde el primer cobro.**
5. **Cambiar el descuento con un pago a medias anula ese pago** (cuando el banco pide confirmar). Por eso, si lo hay, se espera a que se resuelva.

## 4 · Lo que decidió la IA

1. **«Guardar» en cada mitad de Oferta general**, y solo si hay algo cambiado. Hasta entonces lo dice: «Sin guardar: todavía no lo ve nadie».
2. **La visita se cuenta una vez**: si alguien pasa de la web a la app, no suma dos.
3. **Con el código en la web**, el aviso de la portada dice lo que da el código, y los precios de la web siguen con el general, que es el que vale para todos. Los suyos, rebajados, salen en «Elige tu plan».
4. **La campaña de un código** ya no se escribe al hacerlo, como en la maqueta. Los que la tienen la conservan y se ve.
5. **Hasta las entregas 3 y 4**, donde la maqueta pone la comisión y lo que nos queda van las cifras que ya había: clientes, cuántos pagan y lo que dejan. Un hueco vacío no se enseña.
6. **La hoja de cada código** conserva «Bajar el QR», en imagen (PNG) y para imprenta (SVG), que la maqueta no dibujaba.
7. **En la tabla de Precios, en el móvil**, no se repite cuánto dura el descuento: en cuatro columnas no cabía, y lo dice el aviso de encima.
8. **Tocar «Vendedores» en el menú** estando dentro de uno vuelve a la lista.

## 5 · El efecto rebote, mirado

- **Lo que entra al mes** (Ventas, Clientes y el correo del lunes) sale de lo que cobra Stripe: ahora cuenta el descuento, y no el precio normal. Es lo cobrado de verdad.
- **Los correos** de la prueba y de la renovación dicen el importe con su descuento.
- **Subir, bajar y pasar a anual** (0223 y 0229) enseñan antes de confirmar el importe con el descuento de ese día.
- **Quien estaba en sus días gratis con un código de antes** conserva su primer mes rebajado: la migración se lo apunta.
- **La web y la app se publican al fusionar, y la API la despliega Richi**: con la API de antes, las pantallas nuevas enseñan los precios normales y el código sigue valiendo. **La API antes que la migración** también vale: el código da su primer mes, como hoy.
- **Las condiciones de uso no cambian**: ya dicen que los precios se enseñan antes de pagar, y ahí sale lo que se paga después del descuento.

## 6 · Lo que no hace

Ni comisiones, ni pagos, ni dar de baja a un vendedor con sus meses (entrega 3), ni la rentabilidad (entrega 4).
