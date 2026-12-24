# 0212 · Lo vendido es lo cobrado

**Fecha**: 24-dic-2026 · **Estado**: construido · **Con la migración 0184 y la API**

Sale de la parte 3 de la auditoría a fondo, El dinero y las cifras ([su informe](../auditorias/auditoria-2026-12-24-parte-3-el-dinero-y-las-cifras.md)). La regla ya estaba aprobada en la [0156](0156-m20c-1-las-ventas-de-hoy-y-lo-cobrado.md): **la misma cifra en todas partes, lo cobrado menos lo devuelto**. Aquí se cumple también en los casos menos normales.

## 1 · Las reglas

- **Un plato vale lo que se cobró por él**: con su parte del descuento, y solo las unidades pagadas.
- **Una devolución llega siempre a su mesa**, se haga sobre el ticket, sobre su factura o sobre el que corrige a uno rechazado. Resta en las cifras, vuelve al almacén si no se hizo y sale del cajón si se pagó en efectivo.
- **Un ticket rechazado por Hacienda y hecho otra vez es una venta**: ni cero ni dos.
- **El IVA va con la jornada**, y cada día con el suyo.
- **Si se devuelve con el día cerrado, el cierre se corrige**: solo el que escribió la caja, y dice por qué. Uno hecho a mano no se toca.
- **Una suscripción acabada no pisa a la que se paga**. Dos vivas a la vez se avisan; ninguna se cancela sola.
- **«Hoy» es la jornada del local**, también para un sueldo y para un lote.
- **Ningún ticket ni factura cambia**: solo se leen.

## 2 · Dónde vive

- **En la base (0184)**: `las_lineas_vendidas` dice también lo cobrado y el descuento de cada plato; `la_venta_sigue_en_pie` sigue al que corrige; `lo_devuelto_de_lo_sustituido` dice de qué plato es lo devuelto sobre una factura.
- **En la API**: `de-que-ticket-es.ts` (de qué ticket es un documento) y `lo-corregido.ts` (lo anulado, lo devuelto y el descuento), una vez para todos.
- **La prueba**: `las-cifras-cuadran.prueba.ts`, con el bar de `un-bar-que-cobra.ts`.

## 3 · El efecto rebote, mirado

En [el informe](../auditorias/auditoria-2026-12-24-parte-3-el-dinero-y-las-cifras.md), apartado 4.

## 4 · Lo que decidió la IA

- **El descuento se reparte entre los platos por lo que vale cada uno**, y suma justo, al céntimo. Es como ya va en el ticket.
- **El cierre se vuelve a escribir solo si la devolución es de la misma jornada.** La de otro día resta el día en que se hace, como ya estaba.
- **Los cierres ya guardados con la cifra de antes no se tocan.**
