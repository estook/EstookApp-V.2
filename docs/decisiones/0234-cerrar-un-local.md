# 0234 · Cerrar un local

**27 de diciembre de 2026.** Construye el apartado 1 de la [0233](0233-cerrar-un-local-y-la-pantalla-de-los-planes.md), con [su maqueta aprobada](../maquetas/cerrar-un-local.html). **Migración 0199 y la API.**

## 1 · Qué es

Quien lleva varios restaurantes deja de pagar uno, sin perder nada de lo suyo. Un ejemplo: con cinco de Pro se pagan 327,75 € al mes; al cerrar La Terraza, desde el día en que acaba lo pagado se pagan 262,20 €. Está en **Ajustes › Suscripción**, en la lista «Tus restaurantes».

| Momento              | Qué pasa                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Se pide**          | Se enseña antes lo que se paga ahora, lo de después y desde qué día. Hoy no se cobra ni se devuelve nada                    |
| **Hasta ese día**    | Se trabaja igual. Se quita con un toque, «No cerrarlo»                                                                      |
| **Ese día**          | La cuota baja. Si queda una mesa, una caja o alguien fichado, el local sigue hasta que acaben: se cierra solo con lo último |
| **Cerrado**          | Quien lleva la empresa ve y descarga todo lo suyo, y arregla sus facturas, pero no vende. No cuenta en el Centro de control |
| **Volver a abrirlo** | Se cobra ese día lo que falta hasta la renovación, como un local más. Las cajas siguen vinculadas y todo está como se dejó  |

## 2 · La cuenta

- **Es la de verdad**, la misma función que cobra: de tres a dos se pierde el 5 % de grupo, y de 196,65 € se pasa a 138,00 €. La hoja lo dice.
- **Baja al acabar lo pagado** ([0229](0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md)), también al año. Lo guarda Stripe en el calendario de la suscripción y lo hace él ese día.
- Comprobado contra el Stripe de prueba de verdad: lo que se enseña es lo que se cobra. `stripe:probar`, 34 de 34.

## 3 · Los casos difíciles

| Si…                                              | Entonces                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| Se cierran dos                                   | La segunda cuenta ya cuenta con la primera                                     |
| Es el único que queda                            | No se cierra: es darse de baja, y se dice                                      |
| Hay una baja pedida                              | No se cierra uno: acaba todo ese día. Primero, «Seguir con la suscripción»     |
| Se pide la baja con un cierre pedido             | El cierre se quita: ya no hace falta                                           |
| Hay una bajada de plan o una Pausa pedidas       | Entran las dos cosas el mismo día. Quitar el cambio de plan conserva el cierre |
| Se sube de plan o se suma un local               | Se cobra hoy, y el cierre sigue para su día                                    |
| Paga al mes, quiere pasar al año y cierra uno    | Primero se decide el cierre: si no, pagaría un año de un local que se va       |
| Está en los días gratis, o la cuenta no se cobra | Se cierra hoy, en cuanto no quede nada abierto                                 |
| La tarjeta falla ese día                         | Se cierra igual, y lo que se debe es ya lo de menos                            |
| El aviso de Stripe llega dos veces o desordenado | No cambia nada: la fecha la guarda el local, y el reloj lo repasa cada hora    |

## 4 · El día que se cierra

- **No se corta un servicio.** Se espera a la última mesa, la última caja y la última salida. Desde que acaba ese día de servicio no se abre una mesa nueva, pero lo abierto se cobra.
- **Una caja olvidada no lo deja abierto para siempre**: a los siete días se cierra solo, y queda apuntado qué quedaba.
- **Lo cobrado sin internet antes de cerrarse entra**, aunque suba después, con su ticket y su registro en Hacienda.
- **VeriFactu sigue**: lo que esperaba respuesta de Hacienda la recibe, y un cliente puede pedir su factura con el QR de su ticket.
- **La caja dice que el local está cerrado y no se desvincula**: si se vuelve a abrir, sigue igual.
- **Su carta online y sus reservas dejan de estar.** Desde que se pide, por la web no se reserva para el día del cierre ni después; y se avisa si ya hay reservas hechas.
- **Uber Eats y Glovo** se sueltan solos, y un pedido que llega tarde se rechaza en el momento.
- **Quien solo trabajaba ahí ya no entra**, y se le dice por qué. Quien trabaja en otro, sí.

## 5 · Quién puede

**Solo quien lleva la cuenta** (`dato.facturacion` en toda la empresa). Lo niegan la API y la base: un disparador no deja tocar `activo`, `cierra_el` ni `cerrado_en` a nadie más, y una prueba lo intenta a pelo. Cada cierre, cada vuelta atrás y cada vuelta a abrir quedan en la auditoría.

## 6 · Lo que decidió la IA, para que Richi lo sepa

- **Los siete días** de margen si alguien se olvida de cerrar la caja.
- **La tarjeta de arriba conserva sus botones** (la tarjeta y las facturas, cambiar de plan, cancelar) y «Al día», que la maqueta no dibujaba: sin ellos se perdía lo que ya se podía hacer.
- **Con un solo restaurante la lista no sale**: no hay nada que cerrar.
- **Cuatro pantallas que la maqueta no tenía**: la hoja de volver a abrirlo, con lo que se cobra hoy; el aviso «está cerrado desde el…» al ver lo suyo; lo que dice la caja; y el error si no se puede leer la cuenta, que no deja cerrarlo a ciegas.
- **Dos frases de más en la hoja, solo cuando tocan**: que se pierde el 5 % al bajar de tres, y cuántas reservas hay para después.
- **Una mesa cobrada y sin liberar cuenta como abierta**, igual que en el plano.

## 7 · Lo ya vendido se arregla sin volver a abrirlo

**Decidido por Richi el 27-dic**, si era lo legal. Lo es, y además es obligatorio: la factura rectificativa se hace «tan pronto como el obligado a expedirla tenga constancia», hasta **cuatro años** después ([RD 1619/2012, art. 15.3](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696), y lo mismo la [Ley del IVA, art. 89.Uno](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740); leídos el 27-dic-2026).

- **Se puede**: corregir los datos, devolver, anular lo que nunca debió existir, rehacer lo que rechazó Hacienda, hacer la factura de un ticket, mandarla y marcarla cobrada. Lo hace quien lleva la empresa, en «Ver lo suyo», y no se paga nada.
- **No se puede**: una venta nueva, ni una factura a mano.
- **Sin envío** (NO VERI\*FACTU), su caja sigue firmando lo que falte, aunque no deje trabajar en ella: un ticket sin firmar no vale. Hace falta que esté encendida.

**Un plan distinto en cada local** sigue siendo posible más adelante: el cierre se guarda en cada local, y no en la suscripción.

## 8 · Lo que se miró por el efecto rebote

Todo lo que cuenta locales o lee uno: lo que se paga, los avisos de Stripe, el reloj, el Centro de control, el cambio de local, el inicio de sesión, los aparatos y el fichaje en la caja, la carta con QR, las reservas, Uber Eats, Glovo, los avisos al móvil, la factura con QR, la ficha del cliente en el admin y las cifras de cada día. Una prueba abre **todas** las consultas de Estook dentro de un local cerrado, y ninguna se rompe. La API funciona igual antes de poner la migración: sin ella, la lista no sale.
