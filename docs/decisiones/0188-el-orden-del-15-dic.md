# 0188 · El orden del 15-dic: Uber primero, la auditoría antes de Pay y una ronda de pruebas

**Fecha:** 15 de diciembre de 2026
**Estado:** decidida por Richi el 15-dic. **Sin código**: los documentos, una prueba nueva y el arreglo de
`bd:comprobar-api`.
**Sale de:** Richi, 15-dic: «me he perdido», «quiero ordenarme a mí y al proyecto», con la respuesta de Uber
(13-dic) y las dos preguntas de la [0187](0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md),
contestadas el 14-dic.
**Cambia:** la [0180](0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md) (la auditoría de Estook TPV
iba «justo después de M29 · 1») y el orden de la [0185](0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md)
(la 1 · 4 iba antes que todo lo de Uber).

## 1 · Lo que se decide

1. **«Para llevar del local» se sigue cobrando después** (0187, apartado 6, punto 1): la venta rápida se paga
   antes de ir a la cocina; el encargo por teléfono, al recogerlo o en la puerta. Uber y Glovo, como diga su
   documentación. Lo que hace el sector, comprobado, en [lo investigado](../legal/lo-investigado.md), F6.
2. **M29 · 2 se adelanta** (la carta y lo agotado en Uber, y que lo vendido en Uber baje del almacén): hoy sus
   platos entran sin enlazar con los de Estook y no bajan (0187, apartado 4).
3. **El orden, hasta acabar Estook TPV:**

   | #   | Qué                                                                                                                                             |
   | --- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
   | 1   | Esta PR: el orden escrito, el rojo de `bd:comprobar-api` y la ronda única de pruebas                                                            |
   | 2   | **Conectar Uber** con la tienda de prueba (Richi, con sus pasos)                                                                                |
   | 3   | **M29 · 2 · La carta y lo agotado en Uber**, con una pieza común para Glovo                                                                     |
   | 4   | **El IVA 1 · 4** (Reimprimir, los cafés y las copas al final), **Glovo · 2** (con su acceso), **las bebidas en su sitio** y **la carta online** |
   | 5   | **La auditoría de Estook TPV**: el rediseño, M29 entero y el IVA de cada plato                                                                  |
   | 6   | **Estook Pay · 2** y **T8**                                                                                                                     |
   | 7   | **La Auditoría 2**, de todo Estook TPV, Pay · 2 incluido                                                                                        |

4. **Las pruebas de Richi, en una sola ronda** ([todas las pruebas en orden](../pasos/todas-las-pruebas-en-orden.md)),
   que crece con cada entrega. Lo único que va antes: **conectar Uber** y aprobar las maquetas.

## 2 · Por qué la auditoría ahí

Richi propuso dejarla para el final, después de Pay · 2, «así auditamos absolutamente todo». La IA propuso
otra cosa y Richi la aceptó («lo dejamos así»):

- **La Auditoría 2 ya está al final** y mira todo Estook TPV: con ella, Pay · 2 queda auditado.
- **Pay · 2 mueve el cobro con tarjeta**: mejor construirlo sobre lo ya revisado (el IVA, el almacén, Uber y
  Glovo), y no arrastrar un fallo de base.
- **La regla de una auditoría cada cuatro entregas** (`CLAUDE.md`, 11; Plan, E5) va con retraso: desde el
  29-nov se han fusionado 51 pull requests. Dejarla al final sumaba unas diez entregas más.

## 3 · Lo que se vio al ordenarlo (15-dic)

- **`bd:comprobar-api` daba en rojo una base que estaba bien**: esperaba 22 categorías en el catálogo de
  referencia y la 0165 las dejó en 26. Arreglado, con su prueba (lección 333).
- **La batería entera, en verde**: 314 ficheros y 4133 pruebas.
- **Uber, «se queda bloqueado» al entrar**: sin rastro en la base (lo a medias se borra a los 15 minutos) y
  ningún aviso de Uber recibido todavía. Lo más probable: el navegador recuerda la cuenta de Uber con la que
  se entró antes y Uber vuelve sin preguntar; Estook no puede obligarle a pedirla otra vez (su documentación
  no dice cómo). Se prueba borrando la sesión de Uber del navegador; si no es eso, con una captura.
- **Uber, cómo se hace el pedido de prueba**: su guía («Testing Orders», leída el 15-dic) dice entrar en Uber
  Eats con una cuenta de cliente, poner la dirección de la tienda de prueba, abrir la tienda en Uber Eats
  Orders con su cuenta y pedir; sin pago ni repartidor. Está en la ronda, punto G2. **El caso de Uber se puede
  reabrir hasta el 18-dic.**
- **A domicilio con repartidor propio** no hay «Ha salido» ni fondo del repartidor, como en Toast (F6): se
  cobra en la puerta o al volver, como pidió Richi. Queda como idea, sin fecha.

## 4 · Lo que decidió la IA

1. **La ronda junta lo de M29 y del IVA de cada plato** (las pruebas 56, 57 y de la 59 a la 63); las de antes
   siguen en su tabla y las que tocan dinero van después.
2. **Donde dos pasos dicen lo mismo, la ronda usa el más nuevo** y lo dice (por ejemplo, tocar un pedido del
   tablero enseña su comanda desde la 0187, y «Pedido recogido» en vez de «Ya lo recogió»).
3. **De Toast se escribe solo lo que dice cada página**: el resumen de la otra cuenta sobre su botón «Pay» no
   está tal cual en la página citada, y no se afirma.
