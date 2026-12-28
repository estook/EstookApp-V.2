# 0244 · Las reseñas: lo medido, y lo que falta de Google

**28 de diciembre de 2026.** La **entrega 4** de la [0240](0240-servicio-y-negocio-la-propuesta.md) tenía dos condiciones escritas antes de programar nada: medir con diez locales de verdad lo que se encuentra en internet, y que Google contestara por escrito. **La medida está hecha. La respuesta de Google hay que pedirla, y la pide Richi.** Hasta entonces no se construye: aquí no hay código, ni migración, ni API.

## 1 · Lo que se midió

Diez restaurantes de verdad de siete ciudades: desde bares de barrio de menú del día hasta sitios conocidos. De cada uno se buscaron sus opiniones en internet, como lo haría Fogón. No se ponen sus nombres: este documento es público.

| Qué se miró           | Qué salió                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| ¿Se encuentra algo?   | **En los diez**                                                                                                                            |
| ¿De dónde?            | En nueve, de webs que juntan **las de Google**. En ocho, de Tripadvisor. Con algo propio (un foro, una guía, un periódico), **solo tres**  |
| ¿Son de ahora?        | Casi nunca. En una web «actualizada en junio de 2026», las últimas eran de 2023. En Tripadvisor, varias de los pequeños son de 2015 a 2021 |
| ¿Se ponen de acuerdo? | No. Al mismo bar una web le da un 2,6 y Google un 4,3. A la misma pizzería, una le cuenta 3.930 reseñas y otra 601                         |
| ¿Son del local?       | No siempre: en dos de los diez salían mezcladas las de otro restaurante con un nombre parecido                                             |

Se abrieron las páginas para ver de dónde sacan las suyas: una pone «Más comentarios en Google»; otra, «on Google» en cada una; y la tercera lista Google y Tripadvisor entre sus fuentes.

**Lo que cuesta no se ha medido** con Fogón: la cuenta sigue siendo de unos 35 céntimos al mes por local, supuestos ([el coste por local](../coste-por-local.md)). No se ha gastado en medirlo porque lo de arriba decide antes.

## 2 · Lo que quiere decir

El segundo camino de la 0240, **«el resto de internet», no aporta lo que se esperaba**:

- **Lo que se encuentra es de Google o de Tripadvisor.** Google no deja sacar sus reseñas ni hacer algo nuevo con ellas, y Tripadvisor no deja usarlas con una IA sin un acuerdo ([lo investigado, F10](../legal/lo-investigado.md)). Leerlas en la web que las copia no cambia de quién son.
- **Y engañaría al dueño**: viejas, con notas que no cuadran y a veces de otro restaurante. «Las reseñas de otro hacen más daño que ninguna» (Plan, M21).

## 3 · Lo decidido

**Decidido por Richi el 28-dic: solo el camino de Google.** El dueño conecta su ficha una vez y salen **todas** sus reseñas, con su fecha, sus estrellas y su texto, y seguro que son las suyas. Se quita del plan buscar en el resto de internet. La maqueta aprobada no cambia: cambia de dónde salen los datos, y sale siempre «Google».

Quien no conecte Google sigue viendo su nota y su evolución, como hoy.

La 0240 decía dos caminos: queda este. Tampoco hay ya una primera búsqueda sola al crear la cuenta: la primera lectura es al conectar la ficha.

**Lo que cuesta.** Google no cobra: «available to registered users at no charge», en [su página de precios](https://developers.google.com/my-business/content/pricing), que usa el nombre antiguo de la API. Lo único que se paga es que Fogón las lea. **Calculado, no medido**: con 50 reseñas a la semana y el modelo económico, menos de un céntimo al mes por local; con el grande, unos diez. Se mide al construirlo.

## 4 · Lo que hay que pedir a Google

Comprobado el 28-dic en [sus requisitos](https://developers.google.com/my-business/content/prereqs) y [sus normas](https://developers.google.com/my-business/content/policies):

- **Una ficha de Google verificada y activa desde hace 60 días o más**, y que el correo que la pide sea propietario o administrador de ella. Puede ser la de un cliente. **La de IKATZ no sirve**: está unida a otro restaurante.
- **Una web** que sea la de ese negocio.
- **Un proyecto en Google Cloud**, y su número.
- **El formulario de contacto**, eligiendo «Application for Basic API Access». Contestan en unos 14 días. Aprobado se sabe porque la cuota pasa de 0 a 300 por minuto.

**La pregunta que hay que hacer en la solicitud**, porque sus normas dicen que lo leído se guarda 30 días como mucho y que «no se puede manipular ni agregar de ninguna forma»: si el resumen semanal que hace una IA para el propio dueño entra en eso. Sin un sí por escrito, el resumen no se construye. El texto, ya escrito, está en [los pasos](../pasos/pasos-de-servicio-y-negocio-4.md).

## 5 · Lo que no se toca mientras tanto

- **La pantalla de Reseñas sigue como hoy**, con la nota de Google. Pegar una reseña para contestarla **se quita el mismo día que llegue lo nuevo**, también de la web, de los planes y de la tabla de créditos, como dice el Plan.
- **No se paga a nadie que copie las reseñas de Google.**
