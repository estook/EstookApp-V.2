# 0260 · Un solo cobro, y la venta rápida con su número

**30 de diciembre de 2026.** La construcción de [la 0259](0259-un-solo-cobro-y-las-rapidas-la-propuesta.md), aprobada por Richi ese mismo día con [su maqueta](../maquetas/un-solo-cobro-y-las-rapidas.html). Lleva la **migración 0214** y la **API**.

## 1 · Lo que contestó Richi

1. **El PIN no se quita.** «Inicia sesión un gerente, pero no todos los cobros los hace él. Hay que identificarse al hacer un cobro en efectivo, porque se abre la caja y la mesa la puede cobrar otro.» La propuesta de la 0259 (que cobre quien ya está dentro) **queda descartada**.
2. **Un solo contador** para la rápida y para llevar: «no repetir jamás numeración».
3. **El almacén baja al cobrar, como estaba**; si se cancela, se pregunta qué estaba hecho.

## 2 · Qué cambia

| Dónde                     | Qué se ve                                                                                                                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cobrar, en la caja**    | Una sola ventana, venga de donde venga. Empieza por lo que falta por saber: «¿Cómo paga?», o directamente «¿Con cuánto paga?» si ya se dijo que en efectivo. Se toca el billete, sale el cambio en grande y el botón lo dice: «Cobrar y dar 10,00 €» |
| **El PIN**                | El último paso del efectivo: «Tu PIN para cobrar». Teclearlo cobra y abre el cajón, sin otro botón. El cobro queda a nombre de quien lo teclea. Con tarjeta o Bizum no se pide: no se abre nada                                                      |
| **Si cambian de idea**    | «Paga con tarjeta» o «Paga en efectivo», de un toque. El descuento, dividir y la cuenta, en «Más opciones»                                                                                                                                           |
| **El móvil del camarero** | «¿Con cuánto paga?», el cambio y «Llevar a la caja». Sale «Lleva 50 € a la caja», también en su «Ahora», y se puede decir «Al final paga con tarjeta»                                                                                                |
| **La caja, cuando llega** | «Lucía trae 50 €», con el cambio ya hecho. Solo queda el PIN                                                                                                                                                                                         |
| **La venta rápida**       | «Rápida 23», y el nombre si se puso: en «Ahora», al cobrarla, en la cocina, en la comanda y en los tickets. «Barra» solo es el sitio que prepara las bebidas                                                                                         |
| **«Ahora»**               | «Por hacer», «En cocina» y «En marcha». **Cada cuenta, una vez**, con su botón. Con mesas y rápidas a la vez salen «Todo», «Mesas» y «Rápidas»                                                                                                       |
| **Al tocar una rápida**   | La hora, quién la tomó, por dónde va (pagada, en cocina, lista, entregada), lo pedido y un botón: «Entregado» o «Cobrar»                                                                                                                             |
| **Lo de otro día**        | Una línea al pie: «1 pedido sin cerrar de otro día». Dentro, su día, y Cobrar, Anular o Entregado                                                                                                                                                    |

## 3 · Lo que no deja que pase

- **Nunca se cobra dos veces.** Al cobrar la cuenta entera en la caja, lo que esperaba de esa cuenta se da por hecho. Antes el servidor lo rechazaba y el botón fallaba siempre.
- **El dinero de otra persona no se quita solo.** Si uno paga su parte en efectivo y va de camino, al de al lado se le cobra con tarjeta sin esperar. Lo que ya está de camino sale marcado «Va a la caja».
- **Si ya se cobró una parte en el datáfono**, no se resuelve solo: esa tarjeta tiene que ir en su ticket.
- **El número lo pone Estook al abrir la venta**, de uno en uno aunque dos cajas la abran a la vez. Una venta deshecha no devuelve el suyo: puede faltar un número, **nunca repetirse en el día**. Al día siguiente, a la hora de corte, empieza en 1. El número único para siempre es el del ticket, que no se toca.
- **El PIN no se guarda** en el aparato ni sale en ningún registro. Al dividir una misma cuenta se teclea una vez y se olvida a los dos minutos. Los intentos fallidos cuentan como en la puerta.

## 4 · Lo que cambia de la maqueta

1. **«Cobra Ricardo · Cobra otra persona»** no está: en su sitio va el PIN, por lo que contestó Richi.
2. **«En marcha»**, una tercera parte de «Ahora», para las mesas que ya tienen todo o solo bebidas. En la maqueta no había ninguna así, y si no, no saldrían.
3. **El filtro sale solo si hay mesas y rápidas a la vez**, y en el móvil no está: lo primero son los pedidos.
4. **«Aún hay platos por servir: la mesa sigue abierta.»**, debajo del botón de cobrar. Antes iba dentro del botón y no se leía.
5. **El número sale al abrirse la venta**, un instante después que la ventana. Hasta entonces pone «Rápida».

## 5 · Lo que decidió la IA, y se puede cambiar

1. **El PIN va al final**, con el cambio ya hecho: si va delante, el cliente espera mirando un teclado.
2. **El servidor todavía acepta un cobro en efectivo sin PIN**, para no dejar tiradas las cajas de antes. Lo pide la pantalla. Cuando todas estén al día, se puede exigir.
3. **«Pedir», en una rápida, está en «Más opciones»**: casi nunca se le añade algo, y tapaba «Entregado».
4. **Sin internet**, la rápida se llama «Rápida» hasta que sube, y entonces recibe su número. Poner uno en el aparato podría repetirlo.
5. **Una mesa de otro día no va a esa línea**: se ve en el plano, donde está.

## 6 · Cómo está hecho

- **La migración 0214** añade dos datos a lo que espera en la caja: con cuánto paga y la propina. Y deja que esperen a la vez los de dos personas de la misma mesa. **La API puede ir antes que la migración**: hasta que llegue, lo deja y lo cobra como siempre, sin el cambio puesto (probado).
- **El número es el de para llevar** (`cuenta.numero_de_llevar`), sin columna nueva.
- **La regla de qué pide cada cuenta** vive en un solo sitio, el dominio: la usan «Ahora», su número y la entrada del TPV, así que no pueden contar distinto.
- **Las cajas de antes** (1.18 y 1.19 sin actualizar la pantalla) siguen cobrando con lo suyo.

## 7 · El efecto rebote, mirado

- **El cierre de caja y «Cómo va»**: lo esperado, el cambio y la propina salen del cobro, como antes. Las pruebas de la caja, enteras.
- **El almacén**: baja al cobrar. Al anular, se pregunta qué estaba hecho, también desde lo de otro día, y va a merma.
- **La facturación**: ningún ticket cambia, ni su número ni su forma. La migración no toca `facturacion`.
- **Para llevar y el reparto**: siguen en su tablero, cobran con la misma ventana, y lo que cobra quien reparte no cambia.
- **Sin internet**: se cobra en la caja con el PIN, y al volver sube a nombre de quien cobró.
- **La cocina y sus papeles**: «Rápida 23 · Laura». Lo que prepara la barra se sigue llamando barra.
- **Panel, Negocio y lo vendido**: leen el tipo de la venta, que no cambia. Solo cambia cómo se llama al enseñarla.
