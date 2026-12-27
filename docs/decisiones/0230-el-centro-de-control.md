# 0230 · El Centro de control

**26 de diciembre de 2026.** Qué hace y cómo se ve lo aprobó Richi en la [0227](0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md): [la propuesta](../centro-de-control-y-plan-de-gestion.md), apartado 1, y [su maqueta](../maquetas/centro-de-control.html). Aquí está cómo queda, lo que se midió y lo que decidió la IA. Lleva la migración 0196 y la API.

## 1 · Cómo queda

Quien lleva más de un restaurante entra en el **Centro de control**. Sustituye a «¿Dónde estás hoy?» y a la lista del conjunto. **Quien tiene uno solo no nota nada.**

| Pantalla     | Qué responde                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Resumen**  | Si el grupo va bien, a cuál hay que entrar **y por qué**, y cómo va cada uno. Hoy, la semana o el mes. Con dos, cara a cara; desde nueve, con buscador y filtro por zona |
| **Comparar** | Una pregunta cada vez: género, ventas, personal, los dos juntos, ticket medio o merma, frente a la media del grupo y a la suya de siempre                                |
| **Avisos**   | Cada uno debajo de su restaurante. Tocarlo entra en él y abre lo que toca                                                                                                |
| **Chat**     | Las conversaciones, agrupadas por restaurante. Al escribir siempre se ve en cuál                                                                                         |
| **Mi ficha** | Lo que es tuyo en todos (nombre, PIN, avisos) y lo de cada restaurante                                                                                                   |

- **Volver**: dentro de un restaurante, el botón está en el mismo sitio en todas las pantallas, y lleva a la pantalla del Centro desde la que se entró. Dice cuántos avisos hay en los otros.
- **Cada persona ve lo que su puesto permite.** Un cocinero con dos restaurantes ve dónde trabaja hoy y ningún importe. Un encargado sin permiso para los costes no tiene esas columnas: no salen vacías, no salen.

**Un ejemplo.** Lucía lleva cinco. Un viernes a las 14:20 ve primero que La Marina vende un 22 % menos que un viernes normal a esa hora, y que han fichado dos de las cuatro personas del horario. Entra, lo arregla y vuelve.

## 2 · Cuándo «necesita atención»

Siempre comparado **consigo mismo**, y con el porqué a la vista:

- Vende un 10 % menos, o peor, que lo suyo ese día de la semana a esa hora. «Lo suyo» sale de los ocho últimos días iguales; con menos de tres no se compara. Tampoco cuando lo normal a esa hora no llega a 100 €: a las 12:05, dos cafés menos son un 60 %.
- El género o el personal pasa de su objetivo en más de tres puntos, con al menos tres días de caja en la semana. Si la semana acaba de empezar se mira la anterior, y se dice.
- La caja no cuadró por más de lo que ese local dijo que avisara, o falta gente del horario por fichar.

**Un restaurante que aún no ha abierto no cuenta en las medias.** Si la caja de uno lleva más de diez minutos sin dar noticias, se dice desde qué hora, y los demás se ven igual.

## 3 · Por debajo

- **Lo de cada cuarto de hora**, guardado con las cifras de cada día ([0225](0225-preparado-para-crecer.md)): así se sabe «un viernes a esta hora» sin leer ocho viernes plato a plato.
- **El género de cada día**, ya sumado con las mismas cuentas que el semáforo de los objetivos. Lo que cambia un día se apunta, y ese día se vuelve a sumar antes de enseñarlo. Lo deja hecho el reloj de la noche.
- **Los avisos y los chats de todos, en una sola lectura.**
- **El mismo producto a dos precios** sale solo si tiene el mismo código de barras y la misma unidad, y desde 5 € de diferencia. Si no es seguro que es el mismo, no sale. «Es del mismo proveedor» se dice cuando se llama igual en los dos.
- **Lo que no puede ver lo niega la base**, restaurante a restaurante. Una prueba lo intenta con uno ajeno y con uno en el que tiene un puesto menor.
- **La app aguanta una API sin desplegar**: dice que no ha podido leerlos y deja entrar en cada uno. Y la API, sin la migración, suma como antes.

## 4 · Lo que tarda

Con **20 restaurantes y un año de datos**, en la base de las pruebas y con el ordenador sin otra carga (`DIAS_DEL_ANO=365`, `veinte-restaurantes.prueba.ts`):

| Qué                                            | Milisegundos          |
| ---------------------------------------------- | --------------------- |
| El Resumen: hoy, la semana y el mes            | 207 · 204 · 239       |
| Comparar, la semana y el mes                   | de 51 a 352           |
| Comparar el año: ventas, ticket, merma, género | 338 · 315 · 255 · 542 |
| Comparar el año: personal · los dos juntos     | 812 · **995**         |

Todo, en menos de un segundo. Lo último va justo: con el ordenador cargado se ha visto llegar a 1,7. **En la base de verdad no está medido**: se mira al tener un grupo grande de clientes.

## 5 · Cerrar un local, por construir

No salía en la maqueta, así que se ha dibujado aparte y **Richi dijo que sí el 27-dic** ([0233](0233-cerrar-un-local-y-la-pantalla-de-los-planes.md)): [cerrar un local](../maquetas/cerrar-un-local.html). Cómo es: se cierra al acabar lo pagado, se puede echar atrás hasta ese día, no se borra nada y la cuota baja sola ([0229](0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md)).

## 6 · Lo que decidió la IA por su cuenta

1. **Un cambio en la maqueta**: en Mi ficha pone «Nombre, **correo** y foto», no «teléfono». El teléfono está en la ficha que rellena cada restaurante, no en la de la persona.
2. **En el móvil, dentro de un restaurante, el botón de volver ocupa el sitio de la cara**, como en la maqueta. Tu cuenta se abre desde Ajustes o desde el Centro.
3. **El contrato y las nóminas salen en todos los restaurantes** de la lista de Mi ficha: son de la empresa y se abren igual desde cualquiera.
4. **Los colores y las iniciales de cada restaurante** los pone Estook, distintos entre sí mientras hay colores.
5. **El orden de la lista tiene cuatro opciones**: los que necesitan atención, los que peor van, los que más venden y por nombre.
6. **«Marcar todo como leído» también sale en el móvil**, donde la maqueta no lo tenía.
7. Las cifras de la sección 2 que no estaban en la propuesta: tres días iguales, 100 €, tres días de caja y diez minutos sin noticias.

**Cambia** la [0146](0146-la-reorganizacion-del-11-nov.md) (2.3) en cómo entra el area manager, y la [0199](0199-la-lista-del-19-dic.md) en el punto que avisaba de los otros locales, que en el ordenador pasa a ser el número del botón de volver.
