# Pasos · M20C · 1 · Las ventas de hoy y lo cobrado (prueba 47)

Lo que se ve con un aparato en la mano de [la 0156](../decisiones/0156-m20c-1-las-ventas-de-hoy-y-lo-cobrado.md)
y de [su maqueta](../maquetas/m20c-lo-que-queda-de-t7.html). Lo demás ya lo prueban solas las pruebas de cada
pull request.

**Antes:** fusionada la rama `m20c-lo-que-queda-de-t7`, migrada la **0144** y **desplegada la API**. En IKATZ,
la caja abierta.

## 1 · Tickets, con las ventas de hoy

1. En la caja de IKATZ, cobra dos mesas de prueba: una **en efectivo** y otra **con tarjeta**.
2. Arriba, toca **Tickets**.
3. Arriba tiene que salir **«Hoy · con IVA»** con el total de las dos, **«2 tickets»**, y debajo **Efectivo** y
   **Tarjeta**, cada una con lo suyo y su barra. **El total es la suma de las dos.**
4. En la lista, cada ticket dice **de quién era la mesa** (columna Camarero) y **cómo se pagó**, con su color.
5. Cambia **Pago** a «Efectivo»: sale solo el de efectivo, y arriba solo su importe. Vuelve a «Todas».
6. Toca **Míos**: salen solo las mesas que llevabas tú.

## 2 · Cambiar la forma de pago

1. Toca el ticket **en efectivo**. Arriba: **Reimprimir** (naranja), **Hacer factura** y **«⋯»**.
2. Toca **«⋯»** › **Cambiar la forma de pago**.
3. Tiene que poner «Se cobró en Efectivo», con **Tarjeta** elegida, los tres motivos y **«Así queda la caja de
   hoy»**: el efectivo baja y la tarjeta sube lo que vale el ticket.
4. Toca **Cambiar a tarjeta**. Vuelves al ticket: en **Su historia** sale «Forma de pago: de Efectivo a
   Tarjeta · Se marcó mal · tu nombre».
5. En **Caja › Cómo va**, lo que debería haber en el cajón ya no cuenta ese ticket.
6. Con la sesión de un **camarero** (sin permiso de la caja), haz lo mismo con otro ticket: al tocar «Cambiar a
   …» pide **el PIN de un encargado** en el mismo aparato.

## 3 · Estook cuenta lo cobrado

1. En la caja, **deja una mesa abierta** con algo pedido, sin cobrar.
2. En Estook, **Servicio › Jornadas › Información**: las ventas de hoy **no cuentan la mesa abierta**. Cuando la
   cobres, sí.
3. **Servicio › Empleados**: la venta es de quien llevaba la mesa, aunque la cobrara otro en la caja.
4. **Las ventas de Información, sin IVA, y el total de Tickets, con IVA, tienen que ser la misma venta**: el de
   Tickets entre 1,10 (si todo va al 10 %) da el de Información.

**Si algo falla**, dime en qué paso y qué salió en vez de lo que dice aquí.
