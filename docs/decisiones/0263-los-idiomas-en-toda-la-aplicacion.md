# 0263 · Los idiomas, en toda la aplicación

**31 de diciembre de 2026.** Richi: «me refiero a toda la aplicación, tanto la app como el TPV, que se puedan cambiar desde los ajustes, y también que las cartas se vean en esos idiomas». Catalán, gallego, euskera, inglés y español. **Es un documento: no se ha tocado código.** La [0262](0262-pedir-online-lo-decidido-y-donde-encaja.md) lo había entendido mal, y solo hablaba de la página de pedir.

## En corto

- **Son dos obras distintas.** Las cartas que lee el cliente son pequeñas, y van con la primera entrega de «Pedidos online». La app y el TPV por dentro son una obra grande: **unas 14.000 frases por idioma**.
- **En la app lo elige cada persona; en el TPV, cada aparato.**
- **Traducir no es lo difícil. Lo que hace falta es una persona que hable cada idioma y lo repase.**
- **Su puesto**: al final, cuando las pantallas ya no cambien, y antes de la última auditoría y de vender. En dos entregas, primero el TPV.

## 1 · Cómo está hoy

Mirado en el código el 31-dic:

| Qué                                                                | Cómo está                                                                                                                                 |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **La base**                                                        | Admite los cinco: castellano, catalán, gallego, euskera e inglés                                                                          |
| **La app, en Ajustes › Idioma**                                    | **Deja elegir los cinco y lo guarda, pero la pantalla sigue en castellano.** Nada lo lee. Es un ajuste que promete algo que no está hecho |
| **Estook TPV**                                                     | No tiene el ajuste                                                                                                                        |
| **Los textos de las pantallas**                                    | Escritos en castellano dentro del código, uno a uno. No hay ningún sistema para cambiarlos                                                |
| **La carta del QR**                                                | En castellano y en inglés. Los platos los traduce Fogón y el local los corrige                                                            |
| **El [Manifiesto](../maestros/Estook-Manifiesto.md)**, capítulo 10 | Ya lo promete: los cinco, «por persona, no por local»                                                                                     |

## 2 · Cuánto es

Contado con un programa que lee el código. Cuenta también algún texto que no se ve, así que es el tamaño, no una cifra exacta:

| Dónde                                                 | Frases distintas |
| ----------------------------------------------------- | ---------------- |
| La app                                                | 7.000            |
| Estook TPV                                            | 2.400            |
| Lo que comparten las dos (botones, nombres, avisos)   | 3.400            |
| Lo que contesta el servidor (fallos, correos, avisos) | 2.200            |
| La carta que ve el cliente                            | 190              |

Quitando las repetidas, unas **14.000 frases y 90.000 palabras**, por cuatro idiomas. Además, **una de cada seis lleva un dato dentro** («Faltan 4,50 €», «3 platos»): esas no se cambian palabra por palabra, porque en euskera o en inglés el dato va en otro sitio.

## 3 · Cómo se propone

- **En la app, por persona.** En Ajustes › Idioma, como hoy. En la misma cocina, uno la quiere en castellano y otro en inglés.
- **En el TPV, por aparato.** En sus Ajustes, «Idioma». La caja la usan seis personas en una noche: si cambiara con cada PIN, nadie encontraría los botones. La pantalla de la cocina puede tener el suyo. **Esto añade algo a lo que dice el Manifiesto**, que se cambia cuando Richi lo apruebe.
- **Al cambiarlo, cambia al momento**, sin cerrar ni volver a entrar.
- **Cada aparato carga solo su idioma.** Los cinco a la vez harían la app más lenta para todos.
- **Si falta una frase, sale en castellano.** Nunca un hueco ni un código.
- **Una prueba vigila que ninguna pantalla nueva se quede sin traducir**, como la que hoy vigila las tildes.
- **Las palabras de hostelería, en una lista corta y decidida una vez**: comanda, marchar, escandallo, merma, cierre de caja. Así se llaman igual en todas las pantallas.

**Qué se queda en castellano**: lo que va a Hacienda, a Sanidad, a la gestoría y a la Inspección, y el contrato con Estook. Lo que escribe el local (una nota, el nombre de una mesa) no se toca.

**El ticket y la factura**: la ley deja expedirlos «en cualquier lengua» ([lo investigado](../legal/lo-investigado.md), J9). Se propone que salgan en el idioma principal del local, no en el de quien cobra: un cliente no debe recibir un ticket distinto según quién le atienda. Se mira con cuidado al construirlo, porque un ticket emitido no se toca.

## 4 · Quién lo traduce

> **Cambiado por Richi el 31-dic** ([0266](0266-las-cartas-en-catalan-gallego-y-euskera.md)): no hace falta que lo repase una persona. Lo traduce y lo comprueba la IA, con la lista de palabras delante. Lo de abajo queda como se escribió.

La primera versión la hace la IA con la lista de palabras delante. **Y no sale nada sin que lo repase alguien que lo hable y conozca un bar.** Un «marchar» mal dicho, un sábado a las diez, es un plato que no sale. El gallego y el euskera son los de más riesgo.

**No hace falta repasar las 14.000 a mano antes de empezar**: primero las del TPV y la cocina, que se leen con prisa; después, lo demás. **Cuesta tiempo o dinero, y no se ha pedido precio a nadie.** Un idioma sin repasar no se enseña en Ajustes.

## 5 · Su puesto, y por qué

En [el camino](../MAPA-de-modulos.md), en dos entregas, **justo antes de la última auditoría**:

1. **Estook TPV y lo que comparte con la app**: el sistema, la lista de palabras, el ajuste en el TPV y lo que contesta el servidor.
2. **La app**, los avisos, los correos y el ticket.

- **Por qué no ahora**: por delante quedan entregas que cambian pantallas enteras (los menús, los pedidos online, Android). Traducirlas hoy sería traducirlas dos veces.
- **Por qué no después de vender**: un restaurante de Girona o de Bilbao lo pregunta el primer día. Y la última auditoría tiene que repasarlo todo en los cinco: un texto más largo puede salirse de su botón.
- **Las cartas no esperan**: van en la primera entrega de «Pedidos online» (0262, apartado 5), que en Cataluña además lo pide la ley.
- **Si Richi lo quiere antes, se puede**, sabiendo que cada pantalla nueva costará más.

**Cómo se ve**: en la [maqueta](../maquetas/pedidos-online.html), «Los idiomas». Al tocar uno cambia la pantalla, en la app y en el TPV. Las traducciones de ahí son de muestra.

## 6 · Lo que decide Richi

- **En el TPV, un idioma por aparato.** Es lo que se recomienda.
- ~~**Quién repasa cada idioma.**~~ Decidido: la IA ([0266](0266-las-cartas-en-catalan-gallego-y-euskera.md)).
- **Ajustes › Idioma, mientras tanto.** Hoy deja elegir y no pasa nada. Se propone un arreglo pequeño: que solo salga el castellano hasta que haya otro terminado.
