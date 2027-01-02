# 0283 · «No es este local», y el alta solo a quien lleva el local

**2 de enero de 2027.** Richi pidió repasar la entrada entera antes de «Locales y planes»: que se pueda cambiar el local si alguien se confunde al vincularlo, y que quien trabaja allí lo tenga claro desde que entra. Salieron tres fallos, y están arreglados. **Sin migración; con API.**

## 1 · Lo que fallaba

| Qué                                           | Antes                                                                                                                                                            | Ahora                                                                                                                                                                                       |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Equivocarse de local, en el alta**          | Al tocar otro restaurante y luego el suyo, lo que Google no trae del suyo se quedaba del otro: su teléfono, su código postal o el punto para fichar              | Cada elección parte de lo que había escrito. Y debajo, **«No es este local»**: vuelve lo suyo, y la lista, sin buscar otra vez                                                              |
| **Equivocarse, y verlo otro día**             | En Ajustes solo se podía cambiar por otro. Un local que no está en Google se quedaba con la nota, las reseñas y el punto de otro restaurante                     | En **Ajustes › Tu ficha de Google**, «Quitar el enlace». Se van su nota, sus reseñas, su horario y el punto que puso Google. Lo escrito a mano y el punto marcado desde el local, se quedan |
| **Trabajar en un local con el alta a medias** | A la camarera recién invitada le salían las preguntas del dueño («¿Qué tipo de local tienes?»), y no podía contestarlas: no tiene permiso. Se quedaba sin entrar | Entra a su Panel. El alta solo le sale a quien puede cambiar los Ajustes                                                                                                                    |

## 2 · Lo que decidió la IA

1. **Quitar el enlace no pregunta «¿seguro?»**: no borra nada suyo, y se vuelve a enlazar en dos toques.
2. **No llama a Google**: no gasta del tope del mes y funciona aunque Google no conteste.
3. **El teléfono y la dirección no se borran al quitar el enlace**: no se sabe si los puso Google o los corrigió alguien después. En el alta, que aún no ha guardado nada, sí vuelve lo que había.
4. **Si Google no trae el teléfono, se dice**, para que se mire el que hay.

## 3 · Lo que se miró alrededor

Todo lo que lee la ficha de Google, sin ella y con otra:

- **La gráfica de la nota, en Reseñas**: mezclaba la del restaurante equivocado con la del bueno. Ahora empieza el día en que se enlazó el de hoy; ese día ya estaba apuntado en el historial, así que vale también para quien se equivocó antes.
- **El teléfono** de la carta, las reservas, la tienda, el reparto y el cobro: el de Google solo se usa si el local no tiene el suyo. Sin ficha, no sale ninguno.
- **El horario** de la carta, la tienda, Uber, el APPCC y el Centro de control: queda como en un local que nunca estuvo en Google. Si la tienda usaba el de Google, se puede pedir mientras la caja esté abierta, y se pone uno a mano en Pedidos online.
- **Tu zona**: usa la dirección del local.
- **El repaso de la nota cada tres días**: sin ficha, no llama a Google.

## 4 · Lo que se propone, sin hacer

- **El primer día de quien trabaja**, con tres pasos según su puesto: está en la maqueta de [Locales y planes](../maquetas/locales-y-planes.html), pantalla 10, **sin aprobar**. Se construiría con M38.
