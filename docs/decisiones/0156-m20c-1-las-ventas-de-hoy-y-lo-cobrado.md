# 0156 · M20C · 1 · Las ventas de hoy y lo cobrado

**29 de noviembre de 2026.** Lo primero de lo que queda de T7 (M20C), con
[su maqueta](../maquetas/m20c-lo-que-queda-de-t7.html), aprobada por Richi el mismo día («Aprobada,
empieza»). Migración **0144**. **Cambia:** el Plan (M20C), el plan de Estook TPV (T7), el Anexo (11.7), el
mapa, ESTADO y las pruebas pendientes.

## 1 · Qué queda de T7, y en cuántas entregas

Antes de dibujar se miró el código: **lo vendido ya baja del almacén** (M20 · 1, 0149), **devolver con el
género de vuelta ya está** («Se cobró de más», 0149) y **la venta rápida ya está** (0148). Quedan tres
cosas, en dos entregas:

| Entrega                                              | Qué                                                                                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **M20C · 1 · Las ventas de hoy y lo cobrado** (esta) | Tickets con sus totales y sus filtros, cambiar la forma de pago, e Información, Informes, Empleados y el Panel con lo cobrado              |
| **M20C · 2 · Cobrar sin internet**                   | La caja para Windows guarda los cobros y sus justificantes en su disco y los sube al volver, en orden; el comandero cobra a través de ella |

## 2 · Las ventas de hoy, en Tickets (Anexo 11.7)

- **Arriba, lo que importa**: el total del día **con IVA**, como en la caja (Richi, 28-nov: «indicando con o
  sin IVA»), **lo cobrado menos lo devuelto** (0155), con cuántos tickets y devoluciones; y debajo **lo de
  cada forma de pago** con su parte (efectivo y tarjeta siempre; Bizum y cheque, si hay algo).
- **El día es la jornada del local, con su hora de corte** (M16a): lo de la una de la madrugada es de hoy,
  como en la caja y el Panel. Hasta ahora Tickets usaba el día del reloj.
- **Filtros**: Hoy o Ayer (y fechas, quien ve todo), **Todos o Míos** (en Estook TPV), **Camarero** y
  **Pago**; el tipo de documento, como estaba.
- **Cada ticket dice de quién era la mesa y cómo se pagó**. **La venta es de quien llevó la mesa**, aunque
  el efectivo lo cobrara otro en la caja (como Toast y Square).
- **El camarero ve arriba solo lo suyo** («Lo tuyo, hoy»), como su X: el dinero del local es del gerente
  (0145). La lista, como estaba: hoy y ayer.
- **Lo devuelto va por donde se pagó**: la única forma, el efectivo si salió del cajón, o si no la tarjeta.

## 3 · Cambiar la forma de pago

El error de todos los días: se marcó efectivo y pagó con tarjeta.

- **Mueve la caja, nunca el ticket**: Hacienda no guarda cómo se pagó, así que el ticket emitido sigue
  siendo correcto y reimprimirlo sale igual.
- **Lo cobrado solo se añade** (0144): el pago no se cambia; se apunta el cambio
  (`cambio_de_forma_de_pago`) con de qué a qué, quién, cuándo, por qué y quién lo aprobó, y la caja, el
  Panel y Tickets leen **cómo quedó cada pago** (`pago_vigente`).
- **Tres motivos**, como las devoluciones: «Se marcó mal», «El cliente cambió» y «Otro» (que pide qué pasó).
- **Lo hace quien lleva la caja**; si quien está no la lleva, **lo aprueba un encargado con su PIN** ahí
  mismo (como abrir el cajón).
- **Solo se puede** con la caja de ese cobro abierta (cerrada, el arqueo ya está hecho), un solo pago (pagado
  de dos formas, se devuelve y se vuelve a cobrar), nada devuelto y el ticket sin anular; y a las formas
  encendidas en Ajustes del TPV › La caja.
- **Solo en Estook TPV**: en el «⋯» del ticket. Sale en su historia: «Forma de pago: de Efectivo a Tarjeta ·
  Se marcó mal · Ane».

**En Estook TPV, el ticket abierto** sigue «Lo más sencillo gana»: **Reimprimir** como botón principal,
**Hacer factura** al lado, lo que lleva a otro documento a la vista, y lo demás en **«⋯»**, con «Cambiar la
forma de pago» el primero. **En Estook se queda como estaba.**

## 4 · Estook cuenta lo cobrado (0142, punto 3)

Información, Informes, Empleados y el Panel **dejan de sumar lo pedido** en las mesas y suman **lo cobrado**:

- **Un plato cuenta si se cobró** y su ticket sigue en pie. **Una mesa cobrada a partes iguales** (esos
  cobros son dinero, no platos) cuenta cuando se cobra la última parte y queda libre. **Una mesa abierta no
  cuenta todavía**; un ticket anulado, nunca.
- **Lo devuelto resta el día y la hora en que se devolvió**, como en la caja y en Tickets: la misma cifra en
  los cuatro sitios. Los platos devueltos dejan de contar como platos.
- **Empleados**: la venta es de quien llevó la mesa, y lo devuelto le resta a él. Lo que ve cada camarero de
  lo suyo (`lo_que_he_vendido`) cuenta igual.
- **La cocina sigue saliendo de las comandas**, se cobren o no: los tiempos, lo que espera, lo que se tuerce
  y «lo que pasa ahora».
- Sin IVA, como en todo Estook; el ticket medio, con IVA, que es lo que paga la mesa.

## 5 · Cómo está hecho

- **Migración 0144**: la tabla `cambio_de_forma_de_pago` (solo se añade, con seguridad por filas: la lee
  quien ve la caja y la escribe quien la lleva o el sistema con los dos nombres); la vista `pago_vigente`
  (con los permisos de quien la lee); y las tres funciones de lo vendido (`las_lineas_vendidas`,
  `las_mesas_del_servicio` y `lo_que_he_vendido`), **copiadas enteras** de la 0112 y la 0113 con lo cobrado
  añadido. **No borra nada que lea la API de antes**: las dos primeras devuelven dos columnas más, y la API
  de antes las ignora.
- **API**: el comando `cambiar_la_forma_de_pago` (de la caja, solo en Estook TPV); `tickets_y_facturas` con
  `camarero` y `pago`, y con las cifras, quién y cómo se pagó; `un_documento` con `laFormaDePago` y el cambio
  en su historia. **402 comandos** (uno más) y las mismas 152 consultas.
- **La app nueva con la API de antes** (entre fusionar y desplegar): Tickets se ve como antes, sin las
  cifras nuevas ni los filtros.

## 6 · Las pruebas que lo vigilan

- `base-de-datos/pruebas/las-ventas-de-hoy.prueba.ts`: un servicio de verdad (efectivo, tarjeta y una mesa
  sin cobrar), los totales y los filtros, lo que ve la camarera, cambiar la forma de pago (el PIN, repetir,
  «Otro», en Estook no sale, solo se añade, con la caja cerrada no), y **la misma cifra** en Tickets,
  Información y Empleados con una devolución.
- `un-servicio-entero.prueba.ts` (la mesa a partes iguales) y las de Información, Empleados y el Panel, que
  ahora cobran sus mesas (`un-cobro-escrito.ts`).
- La prueba de pantallas de la caja abre Tickets, mira los totales y abre «Cambiar la forma de pago».
- `packages/dominio/src/caja.prueba.ts`: cuándo se puede cambiar y a qué.
