# 0220 · El ticket a partes iguales, el aviso y las licencias

**25 de diciembre de 2026.** Lo que decidió Richi de [la parte 5 de la auditoría](../auditorias/auditoria-2026-12-25-parte-5-legal-caidas-y-codigo.md) (apartado 4), y lo que él vio al abrir la caja. **Migración 0189, la API y la caja 1.15.0.**

## 1 · Lo que decidió Richi

- **A, sí, y sin maqueta**: debajo del ticket a partes iguales, «Lo consumido en la mesa».
- **B, sí**: un mensaje propio cuando lo caído es Estook y no el internet del local. Los textos son suyos.
- **C**: la copia, cada día **al pagar Supabase, antes del primer cliente**. Hasta entonces, la de los lunes. Lo de los jueves, descartado.
- **D, sí**: quitar el código que no se usa y poner al día React Router, en su entrega.
- **E, sí**: un enlace «Licencias» al pie de la web.
- **Verifacti ya se paga**, desde hace casi tres meses, con la oferta de startup. De la condición 5 del Anexo queda, **por cada restaurante real**, dar de alta su NIF y que firme su representación.
- **VeriFactu en real se enciende cuando estén la mudanza y las pruebas.** IKATZ se queda siempre con la empresa de pruebas; las demás usan la suya.
- **El Stripe de verdad se enciende en cuanto esté probado con el de prueba.** Richi se da de alta de autónomo cuando entre el primer cliente que pague. No se le vuelve a preguntar.

## 2 · Lo consumido en la mesa

Un ticket a partes iguales decía «Servicio de restauración · Mesa 12 · parte 1 de 2», y nada más. Debajo van ahora los platos de la mesa, con sus cantidades y sus precios.

- **Solo informa.** No va en las líneas del documento: el total, el impuesto, el QR, la huella y lo que se manda a Hacienda son los de siempre. Se guarda aparte (`facturacion.lo_consumido`), al cobrar, y no se cambia ni se borra.
- **Se entiende que es de todos**: va después del total, con su título y «Es lo de toda la mesa, solo como información: este ticket cobra el TOTAL de arriba». Su suma dice «Toda la mesa», nunca «total».
- **Igual en papel, en la pantalla y en el PDF**, y también sin internet, en el justificante y en el ticket que firma la caja.
- **Lo igual, junto**: «6 Cañas» y no seis líneas. El menú lleva sus platos debajo, y el suplemento, su precio. Lo invitado sale, a 0,00. Con descuento, los precios son los de la carta y lo dice. Lo pagado en una ronda de antes no sale, y también lo dice.
- **Un ticket de antes se reimprime como salió.** A uno emitido no se le añade nada.
- **Con la API desplegada y sin migrar** se cobra y se imprime como siempre. **Una caja sin actualizar** imprime lo que le manda Estook; lo que cobra ella sin internet, sin la lista hasta la 1.15.0.

## 3 · «Estook no responde»

- **Con la caja de centro**: «Estook no responde. Sigue trabajando: todo se guarda y se sube después.»
- **Sin ella**: «Estook no responde. Todo se guarda y se sube después, pero la cocina aún no lo recibe.»
- **Cómo se sabe.** Si contesta otro en lugar de Estook, es Estook. Si no contesta nadie, el TPV pregunta a la web, que está en otra casa: si ella contesta, internet va bien. Como mucho una vez cada diez segundos. Si no lo sabe, dice lo de siempre.
- **Los demás avisos del TPV** dicen lo mismo que la franja: la puerta, cobrar, la caja y la cocina.

## 4 · Licencias

La página `estook.com/licencias/`, en el pie de la web. **No hay una lista que mantener**: al construir la web se leen las librerías que usa cada parte de Estook, sus autores y sus licencias. No dice qué versión se usa, que es una pista para quien ataque. Los iconos, la letra, las fotos y los datos de códigos de barras, que no son librerías, van a mano. **Una licencia nueva que no esté entre las que dejan vender para las pruebas**: se lee antes de usarla.

## 5 · Abrir la caja, sin nada encima de nada

Al cobrar el efectivo que dejó un comandero con la caja cerrada, la lista de billetes se metía debajo del recuadro del total (lo vio Richi el 25-dic). La ventana era la estrecha, y dentro se repartía según el ancho de la pantalla. Ahora la ventana es la ancha y el reparto mira el sitio que hay. Medido de 360 a 1920 píxeles.

## 6 · El efecto rebote, mirado

- **Quién lee un ticket**: el papel, la pantalla de Tickets, el PDF, el correo y lo que se pide desde el QR. Las ventas, la caja y el almacén leen el documento y el cobro, que no cambian.
- **Quién marca que no hay conexión**: el cliente de la API y los envíos. Lo que hace el TPV sin conexión es lo mismo; solo cambia lo que dice.
- **Quién usa la ventana de cobrar y la pantalla de abrir caja**: cobrar una mesa, el efectivo pendiente y «Caja».

## 7 · Lo que decidió la IA

- Que lo consumido salga también en un pago **a cuenta** y en **el resto**: tampoco dicen platos.
- Que en la barra se llame «Lo consumido en la cuenta», y para llevar, «Lo que lleva el pedido».
- Que con más de 300 platos distintos no salga la lista.
- Preguntar a la web para saber qué falla, y cada cuánto.
- Nombrar también a Open Food Facts, que da el nombre de un producto por su código.
