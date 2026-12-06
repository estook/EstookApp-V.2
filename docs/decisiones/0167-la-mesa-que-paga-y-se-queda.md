# 0167 · La mesa que paga y se queda

**Fecha:** 6 de diciembre de 2026
**Estado:** hecho en `la-mesa-que-paga-y-se-queda`, con la migración 0154. Hace falta migrar la base y
desplegar la API.
**Sale de:** Richi, tras la #248, con dos capturas: «Cobrar» en la Mesa 6 mandaba a cocina lo que no se
había mandado, y la Mesa 11, con dos tónicas, llevaba tres horas «Bebidas» sin avisar.

## 1 · Lo que se deshace de la 0166

En la #248, «Cobrar» con platos sin mandar los mandaba a cocina y abría el cobro (0166, punto 3). **En
sala estaba mal**: se manda a cocina y se paga al final; cobrar no puede mandar nada. Richi: «en venta
rápida no toques nada, ahí cobrar sí lo manda».

- **En una mesa, «Cobrar» cobra lo mandado.** Lo que está sin mandar no entra en el cobro ni en la
  precuenta: no se ha servido. La pantalla de cobrar lo dice («1 sin mandar: no entra en este cobro»).
- **En la venta rápida, en la barra y para llevar, nada cambia**: cobrar manda y cobra a la vez.
- Con la API de antes (entre fusionar y desplegar), «Cobrar» en una mesa con algo sin mandar en el
  aparato vuelve a pedir que se mande antes, como antes de la #248.

## 2 · Cobrar sin liberar, como Revo XEF

Richi pidió **desacoplar el cobro de una mesa de su liberación**, como los TPV profesionales.

1. **La casilla «Liberar mesa después del cobro»**, en la pantalla de cobrar de una mesa, **marcada de
   fábrica**. Se cambia para todo el local en Ajustes del TPV › Formas de pago y propinas › «Al cobrar
   una mesa». Sin marcar, la mesa pagada sigue ocupada con la misma cuenta.
2. **Varios cobros en la misma mesa**: por platos, con **unidades sueltas** («de 4 Cañas, paga 1»), a
   partes iguales, o **un importe** («yo pongo 20 €»). Cada cobro es su ticket.
3. **Lo pagado, atenuado y con «Pagado» en dorado**, en la comanda, en la hoja de la mesa y en el cobro;
   unas unidades, «1 de 4 pagadas». Se distingue de lo que falta por servir y de lo servido sin pagar.
4. **Consumido, pagado y pendiente**, al pie de la mesa y en la pantalla de cobrar.
5. **Sin nada pendiente, «Cobrar» pasa a ser «Liberar mesa».** Si piden algo más y se manda, vuelve
   «Cobrar» con lo nuevo: es otra ronda, y lo de antes no se vuelve a repartir.
6. **En el plano**, la cifra de la mesa es lo pendiente, y una mesa pagada y abierta lleva «Pagada» en
   dorado. **Los estados, los colores y los latidos siguen igual**; lo único es que una mesa pagada no
   sale en «Cobro» (ya no espera la cuenta).
7. **Nunca se libera con algo pendiente**, esté como esté la casilla. «Liberar la mesa» (en «⋯») lo
   dice: «Quedan 5,00 € por cobrar», con «Cobrar» y, para un jefe, «Se fueron sin pagar», que la anula
   con su motivo y queda apuntado.

## 3 · VERI\*FACTU y los tickets

- **Cada cobro es su ticket (F2)**, con su número, su huella y su QR, enviado a Hacienda y guardado.
  Un pago a cuenta se factura al cobrarse: el IVA se devenga con el pago anticipado (art. 75.Dos de la
  Ley 37/1992 del IVA).
- **Lo que lleva cada ticket:** por platos, sus platos (o sus unidades, «1 Caña»); a partes, «Servicio
  de restauración · Mesa 4 · parte 1 de 3»; un importe, «… · a cuenta», y el último, «… · el resto».
- **Lo cobrado no se cobra dos veces.** La cuenta y la precuenta nunca llevan lo ya facturado; la
  precuenta lleva todo lo pendiente mandado y, si hubo pagos sin platos, «Ya pagado» y «PENDIENTE».
- **Liberar la mesa no hace ningún ticket ni ningún documento**: cada cobro ya tiene el suyo.
- La base lo vigila aunque la API fallara: una unidad se cobra una vez, lo cobrado no pasa de lo
  pedido, y una línea cobrada no se toca (tres guardianes en la 0154).
- **Informes y Empleados** cuentan cada plato una vez aunque se pague en varios cobros.

## 4 · La bebida que no llega

Una mesa **solo con bebidas** no tenía minutos ni avisaba nunca. Ahora:

- Lleva sus minutos desde la bebida que espera («Bebidas · 6 min»).
- **Una bebida sin servir a los 5 minutos pone la mesa en rojo** (retraso) y sale en «Ahora» como «6 min
  sin servir». Al marcarla servida, se quita. Vale en «Bebidas» y en «Listo»; en «Cocina» manda el
  retraso de la cocina.
- Los 5 minutos se cambian en Ajustes del TPV › Colores de la sala › «Bebida sin servir» (de 1 a 60).

## 5 · Lo que arregla de paso

Venían de antes y salieron al revisar el cobro:

- **«Liberar la mesa» liberaba una mesa sin cobrar.** El texto decía «cóbrala en tu TPV de siempre»
  (de cuando Estook no cobraba). Ahora se cobra o la anula un jefe.
- **Juntar mesas movía lo ya cobrado de otra mesa.** Ahora una mesa con algo cobrado no se junta a
  otra (se junta al revés).
- **Un plato cobrado se podía quitar o cambiar.** Ahora no: se devuelve desde Tickets.
- **La precuenta imprimía lo ya pagado.**
- **Lo mandado después de pedir la cuenta dejaba la mesa en «Cobro».** Ahora vuelve a su estado (y
  sale «Cobro» otra vez cuando pidan la cuenta).

## 6 · Lo que queda dicho

- Anular una mesa con algo cobrado la quita de Informes (como antes): sus tickets siguen y se
  rectifican desde Tickets.
- Devolver «se cobró de más» un ticket de unas unidades no devuelve el género al almacén solo: se
  descontó entero con el primer cobro de la línea.
- Sin internet se cobra la cuenta, a partes o por platos enteros; un importe o unas unidades, no (lo
  dice y se espera a la conexión).

## 7 · Comprobado

Las pruebas de la base (una caña de cuatro y luego las otras tres; pagada sin liberar y la ronda
siguiente; un importe a cuenta y el resto; liberar con y sin pendiente; la casilla de los ajustes; los
guardianes; lo sin mandar; la bebida a los 5 minutos), las del dominio y las del TPV. En el navegador,
con una mesa de prueba: «Cobrar» con una caña sin mandar (no la manda), «Paga 1 de 4», un importe de
20 €, el resto sin liberar («Mesa pagada · sigue abierta»), otra caña que devuelve «Cobrar», el plano
con «Pagada» y la mesa de bebidas en rojo a los 5 minutos, y liberar sin ticket. En el móvil pequeño,
la pantalla de cobrar.
