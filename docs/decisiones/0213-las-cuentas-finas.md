# 0213 · Las cuentas finas

**Fecha**: 24-dic-2026 · **Estado**: construido, salvo la A y la C, que esperan el sí a su maqueta · **Con la migración 0185 y la API**

Sale de las doce cosas que decidía Richi en [la parte 3 de la auditoría a fondo](../auditorias/auditoria-2026-12-24-parte-3-el-dinero-y-las-cifras.md) (apartado 5). Su respuesta: **«arregla todas, los detalles son muy importantes para el buen funcionamiento»**.

## 1 · Las reglas

- **B · Un turno sin cerrar deja de sumar a las doce horas.** Sigue saliendo en Incidencias, «Sin fichar la salida», hasta que se corrige. En el registro de jornada pone «Sin salida» y cero horas: no se inventa una hora de salida. Un turno cerrado cuenta entero, dure lo que dure.
- **D · Cada día se paga con el sueldo que tenía.** Subir un sueldo cuenta desde ese día y no toca lo ya trabajado.
- **E · Lo devuelto resta de su forma de pago** en todas las pantallas: si se cobró con tarjeta y se devuelve, baja la tarjeta.
- **F · Lo devuelto al proveedor y lo llevado a otro local no es gasto** en ningún food cost.
- **H · Toda cifra de dinero dice si va con IVA o sin IVA.** Una vez por tarjeta, título o columna; no en cada fila. Los sueldos, las propinas y el dinero del cajón no lo llevan. **Una pantalla nueva lo cumple.**
- **I · El margen de un día se hace con lo que costaba el género aquel día**, en Servicio y en Por producto. Lo que no bajó del almacén usa el escandallo de hoy.
- **J · Un pedido para llevar vale lo que se cobró**, con su descuento.
- **K · Fogón dice lo vendido hoy** con la cifra del Panel, y solo a quien ve las ventas.
- **L · Lo devuelto resta en la hora en que se vendió.**
- **G · Una mesa que paga a partes se queda como estaba**: el Panel la cuenta al acabar de pagar.

**A y C, con su maqueta** ([cobrar sin esperar y anular](../maquetas/cobrar-sin-esperar-y-anular.html)) y sin código hasta el sí de Richi: la pantalla libre en cuanto se guarda el cobro, y al anular un ticket, su dinero restado de la caja.

## 2 · Dónde vive

- **En la base (0185)**: `segundos_trabajados`, con el tope de doce horas para lo abierto.
- **En el dominio**: `caja.ts` (`repartirLoDevuelto`: primero lo que salió del cajón y luego las demás formas, sin pasar de lo cobrado) y el sueldo de cada día; y `indicador.ts` (`vaSinIva`), qué cifras van sin IVA para las tarjetas, los informes y sus PDF.
- **En la API**: `lo-devuelto-por-forma.ts`, uno para todos; `lo-que-se-vende.ts`, con la hora de la venta y lo que costó cada plato.
- **Las pruebas**: `horas-y-sueldos-de-verdad.prueba.ts` y `las-cifras-cuadran.prueba.ts`.

## 3 · El efecto rebote, mirado

- **Las horas**: Fichajes, la ficha de la persona, el registro de jornada, el coste de personal, los objetivos, Hoy e Incidencias.
- **Lo devuelto**: el Panel, Servicio, los cobros, Tickets, el cierre del día y los cierres de caja. **Los cierres ya guardados no cambian.**
- **Dos fallos más, encontrados al mirarlo y arreglados**: devolver una factura a mano o un catering restaba de las ventas de la sala, aunque nunca había sumado; y «Cómo se vendió», en Servicio › Ventas, daba lo cobrado sin restar lo devuelto.

## 4 · Lo que decidió la IA

- **Doce horas**, las mismas a las que ya salía la incidencia.
- **Si una mesa se pagó con varias formas**, lo devuelto resta primero de lo que salió del cajón y después de la tarjeta, Bizum, el cheque y el efectivo.
- **En la carta se dice una vez arriba**, «Precios con IVA», y no en cada plato.

## 5 · Lo que queda sin tocar

- **Al cerrar la caja, la comparación con el datáfono** usa la tarjeta cobrada sin restar lo devuelto con tarjeta. Lo decide Richi.
- **El tablero de Para llevar** no enseña el importe de los que ya salieron: la J corrige el dato que da la API.
