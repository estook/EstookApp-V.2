# 0222 · Stripe, listo para encender

**25 de diciembre de 2026.** Richi: «Stripe de verdad, sí, ya, en cuanto esté probado con el de prueba» ([0220](0220-el-ticket-a-partes-el-aviso-y-las-licencias.md)). Esta entrega deja el código listo y los pasos escritos. **Con la API, sin migración.** Ninguna pantalla cambia. Se apoya en la [0048](0048-el-pago-con-stripe.md).

## 1 · Qué les pasa a las cuentas que pagaron con una tarjeta de prueba

Se guardaba con qué clave pagó cada cuenta, y no se miraba al decidir si está al día. Con la clave real puesta, quien hubiera pagado con una tarjeta de prueba **se quedaba dentro gratis para siempre**. Ahora:

| Cuenta                                | Al poner la clave real                                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **De la casa** (IKATZ) y los ejemplos | Igual que hoy: no pagan                                                                                                       |
| **Pagó con una tarjeta de prueba**    | Elige plan otra vez y empieza de cero: con sus días gratis, su descuento y su Pausa. **Sus datos no se tocan**                |
| **Sin pagar todavía**                 | Igual que hoy: elige plan y paga, ya de verdad                                                                                |
| **Pagó de verdad y se vuelve atrás**  | Sigue trabajando. Ni paga dos veces ni un aviso de prueba le cambia la suya. Los cambios de plan esperan a que vuelva la real |

En producción, el 25-dic, la única cuenta con una suscripción de prueba es IKATZ. El admin tampoco intenta alargar o cancelar en Stripe una suscripción que la clave puesta no conoce.

## 2 · Lo que se crea solo con la clave real

La primera vez que alguien va a pagar, o esa mañana a las ocho: los productos, los precios (sin IVA, y el de grupo), el **IVA del 21 % aparte**, el portal y el aviso. Es el mismo código que lo hizo con la de prueba. Los descuentos se crean al usarse. **Lo que no se crea solo son los ajustes de la cuenta**: el NIF en las facturas, la numeración y qué correos manda Stripe; van en los pasos.

## 3 · La comprobación contra el Stripe de prueba de verdad

`.\estook.cmd stripe:probar` habla con Stripe, no con el de mentira: crea todo en un entorno vacío, que es lo que pasa el primer día con la clave real, y mueve el reloj de pruebas de Stripe. Alta con días gratis, cobro y recibo, más locales, tarjeta rechazada y arreglada, Pausa, mensual a anual, devolución, baja y vuelta, con sus avisos. **Solo admite claves de prueba.**

**No se ha podido pasar todavía**: hace falta una clave de prueba en el ordenador, y la pone Richi. Lo que tampoco hace es teclear la tarjeta en la página de Stripe ni recibir los avisos por la dirección pública: eso se ve en `estook.com`, con [sus pasos](../pasos/pasos-de-stripe-de-verdad.md).

## 4 · Qué recibe el cliente

Una **factura de Stripe** en PDF, con su número, sus datos, el 21 % aparte y, si está puesto, el NIF de Estook. La ve en Ajustes → Suscripción → «Tarjeta y facturas». Por correo solo le llega si se enciende en Stripe. **El NIF del cliente se puede escribir al pagar, pero no se obliga**: Richi decide si se obliga.

## 5 · El efecto rebote, mirado

- **Quién pregunta si una cuenta está al día**: la puerta de cada petición, entrar, cambiar de empresa, quién soy, el aparato de fichar, el reloj y sus correos, y los clientes del admin. Todos pasan por la misma cuenta.
- **Las ventas del admin** ya separaban lo de prueba y lo real (0077).
- **Un aviso de prueba con la clave real puesta** se rechaza por la firma: Stripe lo reintenta y lo deja.

## 6 · Lo que decidió la IA

- Que quien pagó de prueba elija plan otra vez, en vez de darle unos días.
- Que al volver a la clave de prueba nadie que pague de verdad se quede fuera.
- Que la comprobación pida una clave de un entorno de prueba aparte, para no tocar el aviso de la API de hoy.
