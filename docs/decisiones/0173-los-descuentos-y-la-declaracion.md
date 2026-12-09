# 0173 · Los descuentos al cobrar y la declaración responsable

**Fecha:** 9 de diciembre de 2026
**Estado:** en `los-descuentos-y-la-declaracion`, con la **migración 0158** y el sistema de facturación
en la **versión 1.2**, y la caja para Windows **1.9.0**. Hay que migrar, desplegar la API y publicar la
caja.
**Sale de:** Richi, 9-dic, con la [0172](0172-la-web-primero-el-aviso-de-version-y-sin-internet.md): «venga
vale hazlos ya» (los descuentos) y «la declaración de responsabilidad, no hay nadie mejor que tú para que
la redactes, mira la ley y redáctala y fírmala».
**Cambia:** R3 · 2 · 2 (la [0152](0152-r3-2-1-la-caja-segunda-parte.md) y [su
maqueta](../maquetas/r3-la-caja.html), pestaña «R3 · 2 · corregida»), la
[0126](0126-t6-1-el-alta-de-facturacion.md) (la declaración ya no espera al asesor) y el Anexo 4.14.

## 1 · Lo que dijo Richi (9-dic)

> «Con una opción en ajustes de descuentos en formas de pago agrega una opción que sea descuentos y que se
> pueda activar o desactivar, si se activa a la hora de cobrar que salga aplicar descuento y se despliega
> una zona con 5, 10, 20 y otro para poner tú el descuento. Elige un buen sitio que no ocupe mucho y en
> pequeño, la página de cobros tiene demasiadas opciones ahora y si no es un caos.»

## 2 · Los descuentos: cómo quedan

- **Ajustes del TPV › Formas de pago y propinas › Descuentos**: un interruptor, **apagado de fábrica**.
  Apagado, al cobrar no sale nada.
- **Al cobrar**, encendido: bajo el total, pequeño, **«Aplicar descuento»**. Al tocarlo se despliega una
  fila: **5 %**, **10 %**, **20 %** y **Otro** (un % o unos euros, escritos). Puesto, la línea dice
  «Descuento 10 % · −3,50 €» con su ✕ para quitarlo, y el total grande ya es lo que paga el cliente.
- **Sale cuando se cobra lo que queda de una vez** (efectivo, tarjeta, Bizum o cheque), en la caja,
  en el comandero y en la venta rápida. **No sale al dividir** (a partes, por platos, un importe o efectivo y tarjeta), como en
  la maqueta aprobada: cada parte es un ticket y el descuento de una cuenta repartida no se entiende.
- **Quién**: quien cobra. Queda apuntado a su nombre y **sale en «Cómo va», en el cierre de caja, en el
  papel de la X y de la Z y en su PDF**, con cuántos, cuánto y de quién
  (el Anexo: «el Z enseña lo que el dueño quiere vigilar»). Sin límites por puesto ni motivo obligatorio:
  Richi lo pidió sencillo, y Estook es un compañero, no un policía. La maqueta de noviembre tenía límites
  por puesto («el jefe de sala, hasta 10 %») y motivo; **cambia por lo que dijo Richi el 9-dic**.
- **Topes**: el % va del 1 al 99 y los euros, hasta lo que se cobra menos un céntimo. Invitar del todo
  (100 %) no es un descuento: es la invitación del Anexo (5.1, «Invitaciones y descuentos»), que no está hecha.

## 3 · El ticket y Hacienda

- **VERI\*FACTU no tiene campo de descuento** (Anexo 4.9): se refleja **ajustando los importes**. Estook
  reparte el descuento entre las líneas del ticket, en proporción y cuadrando al céntimo, y el desglose de
  impuestos sale de lo que de verdad paga el cliente. Así una devolución de un plato devuelve lo que se
  pagó por él, no su precio de carta.
- **En el papel**, cada plato con su precio de carta, debajo **«Descuento 10 % −3,50 €»** y el total. Cada
  línea guarda los dos importes: lo que se cobra (para Hacienda) y el de carta (para el papel).
- **El sistema de facturación sube a la versión 1.2** (cambia el papel y lo que se registra), y la
  declaración responsable dice 1.2.

## 4 · Sin internet

- **El descuento va igual sin internet**: el aparato reparte el descuento con la misma cuenta que el
  servidor (`@estook/dominio`), la caja firma el ticket o da el justificante con lo que de verdad se paga,
  y al volver sube con su descuento.
- **El efectivo dejado en el comandero con descuento**, sin internet, lo guarda la caja de centro. Lo
  sabe hacer desde la **1.9.0**: una caja de antes no lo acepta, y el comandero lo dice («necesita la
  versión 1.9.0: actualiza la caja, o quita el descuento»). Cobrar con descuento en la propia caja, o con
  tarjeta en el comandero, va también con una caja de antes.
- **Lo dejado con descuento y cobrado luego sin internet**: la caja cobra lo que queda con ese mismo
  descuento, sin ponerle otro.
- **La 1.9.0 se la llevan los descuentos.** Las impresoras de todas las marcas y el aviso de versión
  nueva, que la [0172](0172-la-web-primero-el-aviso-de-version-y-sin-internet.md) ponía en la 1.9.0, van
  en la **1.10.0**, la entrega siguiente, antes de la web.

## 5 · La declaración responsable

- **Redactada por la IA el 9-dic**, leído el artículo 15 de la Orden HAC/1177/2024 en el BOE: el título
  que manda la ley («DECLARACIÓN RESPONSABLE DEL SISTEMA INFORMÁTICO DE FACTURACIÓN»), **las letras a) a
  l) en su orden**, cada dato con el texto que lo describe delante, y un anexo con lo recomendado (otras
  formas de contacto, la web, cómo cumple y Verifacti, que tiene la suya, art. 15.4).
- **Lo que estaba mal en la de antes**: no llevaba el título de la ley, los componentes iban después de
  decir si era solo VERI\*FACTU (la ley los pone antes), y el texto de cumplimiento no nombraba la sede
  electrónica de la AEAT. Faltaba decir que no lleva hardware propio.
- **El texto de cumplimiento (letra k) está en el código**, con las palabras de la orden. Si un asesor
  escribe otro en el admin, manda el suyo.
- **Firmarla**: en el admin, Facturación › «Quién produce Estook», con el nombre, el NIF, la dirección
  postal completa y el lugar (localidad y país). **El NIF no va en el código, que es público en GitHub**:
  lo escribe Richi en el admin, y sale en la declaración que ve quien usa Estook, que es lo que pide la
  ley. Al poner la fecha, deja de ser un borrador.

## 6 · Lo que decidió la IA al construirlo

- **El cobro salda lo de la carta y apunta el descuento aparte** (`cobro.importe` de carta y
  `cobro.descuento`), y lo pagado suma lo que paga el cliente. Así la cuenta de la mesa queda saldada
  igual que siempre y todo lo que cuenta dinero cobrado resta el descuento.
- **El reparto entre las líneas**, en proporción y por el resto mayor, para que cuadre al céntimo: 10 %
  de 18 € y 22 € son 1,80 y 2,20 exactos; el céntimo que sobra de una división va a la línea a la que más
  le faltaba, y a igualdad, a la primera.
- **Con lo dejado en el comandero, el descuento lo pone quien lo deja**: la caja, al cobrarlo, no puede
  poner otro. Si hiciera falta, se cobra en el comandero.
- **El tope de un ticket (3.000 €) mira lo de la carta**, antes del descuento: es lo que salda la cuenta.
- **Las devoluciones devuelven lo que se pagó** por el plato, no su precio de carta.
- **Al apagar los descuentos**, lo que ya se dejó con descuento se cobra con él.

## 7 · Lo que no entra

- **La invitación** (100 %, consumo interno; Anexo 5.1), con su pregunta al asesor.
- **Los descuentos en los informes de ventas** (cuánto se descontó por semana): hoy salen en el cierre de
  caja de cada día.
