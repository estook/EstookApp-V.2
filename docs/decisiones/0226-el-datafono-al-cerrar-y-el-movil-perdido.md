# 0226 · El datáfono al cerrar la caja, y el móvil perdido

**25 de diciembre de 2026.** Dos cosas **decididas por Richi** en la [0224](0224-lo-que-decidio-richi-del-informe-final.md): que el cierre reste lo devuelto con tarjeta, y cerrar Estook en un móvil perdido, con su maqueta aprobada. **Con una migración (la 0194), la API y la caja 1.17.0.**

## 1 · El datáfono, al cerrar la caja

**Qué pasaba.** Se cobran 500 € con tarjeta y se devuelven 20 €. El datáfono dice 480 €, y Estook, «Con tarjeta, 500 €». Quien los comparaba creía que faltaban 20.

**Cómo queda.** Si se ha devuelto algo con tarjeta, debajo salen dos líneas más; si no, todo sigue igual:

| Con tarjeta          | 500,00 € |
| -------------------- | -------- |
| Devuelto con tarjeta | −20,00 € |
| **En el datáfono**   | 480,00 € |

- **Dónde**: en «Cómo va» y al cerrar la caja, en el papel (el X y el Z), en Cierres de caja y en el Z en PDF. «Hoy, en vivo» dice lo que debería decir el datáfono.
- **Sin pasos nuevos para nadie**: el TPV ya no pide escribir el total del datáfono (Richi, 11-nov), y sigue sin pedirlo.
- **Cuenta cuándo se devolvió, no cuándo se cobró.** Un ticket de ayer devuelto hoy resta hoy, que es lo que hace el datáfono. Si hoy solo ha habido esa devolución, sale en negativo.
- **Con varias cajas, cada devolución cuenta en una sola**: la del cajón donde se hizo. Si se hizo en un comandero o en Estook, la que cobró ese ticket; y si esa ya se cerró, la que se abrió antes.
- **Solo lo pagado con tarjeta.** Lo devuelto en efectivo sale del cajón, como hasta hoy, y lo de Bizum no pasa por el datáfono.
- **Los cierres ya hechos no se tocan** ni se vuelven a calcular: se enseñan como salieron.

**Lo que no hace**: un ticket **anulado con su caja ya cerrada** no aparece en ninguna caja, solo resta del día (0214). No se sabe si se devolvió por el datáfono o fue un error, y no se inventa.

## 2 · Cerrar Estook en un móvil perdido

**Qué pasaba.** Sara pierde el móvil con Estook abierto. Para cerrárselo había que retirarle el acceso y volver a dárselo.

**Cómo queda**, igual que la maqueta: en Equipo › Personas › Acceso hay un botón más, **«Cerrar Estook en sus aparatos»**. Pregunta antes y dice qué pasa. Al hacerlo:

- Se cierra **al momento** en todos los sitios donde lo tuviera abierto.
- **Ese móvil deja de recibir los avisos**: un móvil perdido no enseña los mensajes del chat.
- Para volver a entrar en un aparato con el PIN se pide otra vez el código del correo.
- **Sigue en el equipo**, con su puesto, su PIN y su contraseña. **El TPV del local no se toca**: ni su turno ni su fichaje.

Lo hace quien puede darle un PIN o retirarle el acceso, y solo a quien está por debajo. A uno mismo no le sale. Queda apuntado quién lo hizo.

**Quien trabaja en dos empresas**: se cierra en todas partes, también lo de la otra. El móvil perdido es uno, y volver a entrar es escribir la contraseña. Su puesto y sus datos de la otra empresa ni se ven ni se tocan (0221).

## 3 · De paso, lo que se añade al Panel nada más abrirlo

**Qué pasaba.** El Panel se pinta al momento y lo guardado llega uno o dos segundos después. Si Marta añadía una tarjeta en ese rato, se guardaba un Panel con solo esa, o salía «Lo cambiaste en otro aparato» y la tarjeta desaparecía. Lo cazó una prueba en GitHub, que falló dos veces seguidas.

**Cómo queda**: la tarjeta se ve al momento, y se guarda junto a las que ya tenía en cuanto se sabe cuáles eran, también si sale del Panel antes. Si no hay conexión, se dice.

## 4 · El efecto rebote, mirado

- **El efectivo del cajón**: no cambia ni lo que debería haber ni la diferencia.
- **El total del día y Negocio**: ya restaban lo devuelto (0213). Siguen igual.
- **Entregar la caja** a media tarde: cada mano, con lo devuelto mientras la llevó.
- **La caja sin internet**: se cierra con lo último que supo, y al subir se cuenta hasta la hora en que se cerró.
- **Una caja sin actualizar** cobra, cierra e imprime. En su pantalla no salen las dos líneas nuevas; en el papel sí, porque lo hace la API.
- **La API antes que la migración**: la caja se cierra igual y no apunta lo devuelto.
- **Los avisos al móvil**: al volver a entrar, el móvil que sí tiene se apunta otra vez.

## 5 · Lo que ha decidido la IA

- Cómo se llaman las líneas: «Devuelto con tarjeta» y «En el datáfono».
- Que con varias cajas mande el cajón donde se hizo la devolución.
- Que al cerrar en sus aparatos se paren también los avisos a esos móviles, y que valga para las dos empresas.
