# 0278 · Lo que se informa, corto: se acepta al unirse y ya

**2 de enero de 2027.** La fila 1, parte 3, del [camino](../MAPA-de-modulos.md), con el logo del ticket de la [0277](0277-sin-modo-sin-declarar-el-sii-y-el-logo-del-ticket.md), 3. **[La maqueta](../maquetas/lo-que-se-informa.html), aprobada por Richi ese día tal como está dibujada.** Todavía sin código: aquí está lo decidido y lo que hay que mirar al construirlo.

## 1 · Lo que dijo Richi

La primera maqueta llevaba un papel para el equipo, una ventana para preguntar por la ubicación y un correo con «lo que has aceptado». Dijo que no: **asusta, y la gente no lo entiende**. Lo legal va en las condiciones, se acepta una vez y no se pone delante de nadie. **Solo se enseña lo que la ley obliga a enseñar, y entonces se dice que lo pide la ley, y cuál.**

## 2 · Lo que se construye

| Qué                                  | Cómo                                                                                                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **El equipo, al unirse**             | Una pantalla la primera vez que alguien entra en la app: una frase, con la ubicación dentro, y «Aceptar y entrar». Una vez por persona, también a quien ya está. **Nunca en Estook TPV ni en la tablet.** Después, fichar es como hoy |
| **El correo**                        | De bienvenida, al crear la cuenta: el botón para entrar y, al final y en pequeño, los tres enlaces. Sin contar lo aceptado ni adjuntar nada                                                                                           |
| **El logo en los correos**           | Todos los de Estook llevan el logo, no «ESTOOK» escrito. Los de reservas y pedidos los manda el local y siguen con su nombre                                                                                                          |
| **Si cambian las condiciones**       | Una línea en el Panel de quien lleva la cuenta: «Hemos actualizado las condiciones · Con «Vale» las aceptas», con «Ver» y «Vale». Las cuentas de antes ven la misma. No abre ventanas ni cierra nada                                  |
| **El cartel de los envases**         | Un aviso en el Panel de quien lleva el local, una sola vez; el cartel con su logo y su color, en A4 y A5; y una fila en Ajustes › Ventas y canales. Con la ley en la pantalla y al pie del cartel                                     |
| **«¿Ves algo raro en esta página?»** | En pequeño, lo último de la carta, la tienda y las reservas, también dentro de la web del local. Lleva al punto 22 de las condiciones. En los idiomas de cada página. No sale mientras se paga                                        |
| **El logo en el ticket**             | En Ajustes › Datos y marca: tamaño, sitio y papel, con el ticket cambiando delante. **En el ticket y en la factura; no en la cuenta, ni en la cocina, ni en las devoluciones.** El QR de Hacienda va siempre el primero               |
| **El punto exacto de cada fichaje**  | Se deja de guardar y se borran los que hay. Quedan la hora y los metros, que es lo que dicen nuestros textos                                                                                                                          |

## 3 · Por qué el cartel sí

El Reglamento (UE) 2025/40, art. 32, obliga desde el **12 de febrero de 2027** a quien vende comida o bebida para llevar: el cliente puede traer su táper o su vaso, al mismo precio, y hay que decirlo con «letreros claramente visibles». No libra a los locales pequeños. Obliga al restaurante, no a Estook. Leído en la fuente oficial: [lo investigado](../legal/lo-investigado.md), J3.

## 4 · Por qué basta con una frase para la ubicación

La ley pide informar antes, de forma «expresa, clara e inequívoca» (Ley Orgánica 3/2018, art. 90.2). No pide un papel ni una firma. Por eso **la frase de la ubicación no se quita de esa pantalla ni se esconde en un enlace**. [Lo investigado](../legal/lo-investigado.md), K5.

## 5 · Lo que hay que mirar al construirlo

- **Lo que acepta un empleado**: las condiciones están escritas para el restaurante que contrata. Hay que leerlas, con la privacidad, y añadir lo que falte para quien usa la app como empleado, corto. Si cambian, cambia su versión, y la línea del Panel sale a todos.
- **Lo que se guarda**: quién, qué versión y qué día. Lo del alta va hoy al registro (`crear-cuenta.ts`).
- **Las coordenadas**: `fichar.ts`, las restricciones de la migración 0027 (piden la latitud o el motivo), las consultas, lo que se descarga para la Inspección y los textos que hablan de ellas. Borrarlas no se puede deshacer: la migración lo dice.
- **Con la API nueva y sin la migración**, entrar y fichar siguen funcionando (lección 225).
- **El logo de los correos**: un PNG en la web, porque los programas de correo no pintan un SVG, y con «Estook» de texto alternativo. Lo saca `herramientas/iconos-de-marca.mjs`, no se hace a mano.
- **El correo de bienvenida, por detrás**: si falla, la cuenta se crea igual.
- **«No pagas el envase»** sale solo si el local lo cobra.
- **El logo del ticket**: la caja lo tiene guardado y sale también sin internet. Si falla o la impresora no imprime imágenes, el ticket sale sin él y a tiempo. Las cajas sin actualizar siguen imprimiendo.
- **[El papel del equipo](../legal/informacion-para-el-equipo.md)** se queda en los documentos. En la app no se enseña.

## 6 · En dos pull requests

1. Todo menos el logo del ticket: con migración, API, app, carta y web.
2. El logo del ticket: lleva versión nueva de la caja, la 1.20.0.
