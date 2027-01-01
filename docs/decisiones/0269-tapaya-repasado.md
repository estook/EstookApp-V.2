# 0269 · Tapaya, repasado entero contra su documentación

**1 de enero de 2027.** Richi pidió una pausa antes de «Los menús» para dejar perfecto lo más importante, y lo primero fue repasar lo de Tapaya campo a campo: el alta, los avisos y su firma, retener, cobrar, soltar y devolver. **Sin migración; con API.** Lo de la [0161](0161-estook-pay-2-cobrar-con-tarjeta.md) y la [0267](0267-pagar-online.md) no cambia: se arregla lo que no hacía lo que dicen.

## 1 · Lo que fallaba

| Qué                                                            | Antes                                                                                                                                   | Ahora                                                                                                              |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **El cliente paga y cancela** antes de que nos llegue el aviso | Su dinero se quedaba retenido hasta que lo soltaba su banco: Tapaya no deja cerrar una página ya pagada, y se esperaba a poder cerrarla | Se mira el pago aunque la página no se cierre, y se suelta al momento                                              |
| **La IP de quien da el alta**, que es su consentimiento        | Se mandaba sin lo que vende el local y sin lo de internet, que su API exige en cada canal                                               | Va con todo. Falta que Tapaya diga cuándo se puede mandar (apartado 4)                                             |
| **El alta se hizo y se cortó la conexión**                     | Al repetirla, el NIF salía en rojo y no se podía seguir                                                                                 | Se busca si ese NIF es el de este mismo local, y se sigue                                                          |
| **Cobrando ya en el local, piden algo solo para internet**     | «Activado», sin decir nada, y al subirlo contestaba que ya estaba hecho                                                                 | Se dice en Ajustes, en Carta online y en la campana, y se contesta                                                 |
| **El NIF ya está en otro local**                               | «Nuestro proveedor de pagos no acepta este dato»                                                                                        | «Este NIF ya está en el cobro con tarjeta de tu otro local, Bar Norte». Si es de otra empresa, no se dice de quién |
| **Aprueban o rechazan cobrar por internet**                    | No avisaba a nadie                                                                                                                      | A la campana, al móvil y al correo de quien lleva el plan                                                          |
| **Una devolución no sale**                                     | Solo lo sabía soporte                                                                                                                   | Se le dice a la dirección y al gerente, con cuánto es                                                              |

## 2 · Cada caso, con su prueba

| Caso                                               | Qué pasa                                                                                                         | Dónde se prueba                         |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Aviso repetido                                     | No hace nada                                                                                                     | `pagar-online` y `el-alta-con-tapaya`   |
| Avisos desordenados                                | Manda su API, no el aviso                                                                                        | `pagar-online`, nueva                   |
| Paga en el último segundo                          | Entra en la caja                                                                                                 | `pagar-online`, nueva                   |
| Cancela ya pagado, o desde la pantalla de su banco | Se suelta; en el segundo caso, en cuanto se sabe si pagó                                                         | `pagar-online`, dos nuevas              |
| No paga en media hora, u otro importe              | No entra en la caja                                                                                              | `pagar-online`                          |
| Tapaya no contesta, o contesta y se pierde         | Lo termina el reloj, sin cobrar dos veces                                                                        | `pagar-online`                          |
| Rechazado, caducado o cancelado                    | Se suelta                                                                                                        | `pagar-online`                          |
| Devolución a medias, o pendiente                   | Cada una se pide una vez                                                                                         | `pagar-online`                          |
| Devolución que no sale                             | Se avisa, y no cuenta como devuelta                                                                              | `pagar-online`, nueva                   |
| **Caja cerrada** al aceptar                        | Se cobra, y **el ticket sale al abrirla**. Por la ley tendría que salir en el momento: se decide con el bloque 2 | `pagar-online`, nueva                   |
| Alta rechazada, o con algo pendiente               | Se dice qué y por qué                                                                                            | `tapaya` y `el-alta-con-tapaya`         |
| NIF repetido                                       | Se dice en qué local suyo                                                                                        | `el-alta-con-tapaya` y `tapaya`, nuevas |
| El local deja el plan con pagos a medias           | Esos se terminan; nuevos, no                                                                                     | `pagar-online`, nueva                   |
| Sin la facturación puesta                          | Se cobraría sin ticket                                                                                           | Falta: es el bloque 2                   |

## 3 · Lo que decidió la IA

1. **Una devolución que no sale se avisa también a quien la ha hecho**, aunque a uno mismo no se le avise de lo suyo: que no haya salido no lo sabe.
2. **Y al gerente, no solo a la dirección**: es quien tiene delante al cliente.
3. **Las palabras de Tapaya ya no llegan a la pantalla**: vienen en inglés y pueden traer datos que no son de quien las lee.
4. **El Tapaya de las pruebas dice también que no** cuando lo diría el suyo (lección 448).

## 4 · Lo que no se ha podido comprobar

- **Cuándo se manda la IP.** Su documentación dice que mientras falte un papel la rechaza entera, y los papeles se suben después del alta. Está entre [lo que hay que preguntarles](../estook-tpv-android-y-el-cobro.md) (12.6, la 27).
- **Un alta con internet en su entorno de pruebas**: nadie ha hecho ninguna todavía. Es el punto C de lo que Richi probará al final.
- **Cobrar en la puerta del cliente.** El alta dice que se cobra en un sitio fijo, y su documentación distingue el que cobra fuera. No se cambia hasta que contesten (12.6, la 28).
