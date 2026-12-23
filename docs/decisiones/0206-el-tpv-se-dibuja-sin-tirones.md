# 0206 · El TPV se dibuja sin tirones, y lo que estaba descuadrado

**Fecha**: 23-dic-2026 · **Estado**: construido · **Sin migración y sin desplegar la API**: solo Estook TPV

Lo pidió Richi el 23-dic, con la 0205 ya en producción: «el TPV va lento; los pulsos se ven lentos en las mesas y bugeados; paso el ratón a una mesa y tarda un huevo; al liberar una mesa también va muy
lento», con una foto de contar el cajón con los importes fuera de su caja. Y después: «fíjate en fallos de diseño, cosas que estén muy juntas o no bien puestas».

## 1 · Por qué iba lento, si la API ya contestaba antes

**No era la API: era dibujar.** La parte 1 de la auditoría midió cuánto tarda en contestar cada toque, en un navegador pequeño, y no cómo se mueve la pantalla. Medido ahora en Chrome, a 2560 × 1307, con 13
mesas abiertas:

- **Cada panel de cristal desenfocaba lo que tenía detrás**, y cada mesa libre también, dentro de un panel que ya lo hacía. El navegador lo vuelve a calcular en cada imagen.
- **Los pulsos piden una imagen nueva sin parar.** Varios, además, cambiaban una sombra, y eso obliga a pintar.
- Las dos cosas juntas: **con la pantalla quieta, el trabajo no paraba nunca**. Con una tarjeta gráfica que ayude se nota menos; sin ella (un TPV barato, o un Chrome sin aceleración) no llega.

| Imágenes por segundo (más es mejor)     | Antes | Ahora |
| --------------------------------------- | ----- | ----- |
| Sin tarjeta gráfica, la pantalla quieta | 5     | 60    |
| Sin tarjeta gráfica, moviendo el ratón  | 6     | 60    |

Con tarjeta gráfica ya se llegaba a las 180 de la pantalla, pero el trabajo de componer cada imagen baja a **la octava parte** (de 399 a 50 milésimas por segundo).

## 2 · Qué se ha hecho

- **El cristal no desenfoca.** Detrás de un panel solo está el fondo, que ya es liso: se ve igual, y el tono se ha corregido para que no cambie. Solo desenfoca la barra de abajo del móvil, que tiene las mesas
  pasando por detrás.
- **Lo que late solo cambia de tamaño y de transparencia**, que el navegador mueve sin volver a pintar.
- **Liberar o anular una mesa, y entregar una venta rápida**: la mesa sale libre en cuanto el servidor dice que sí. Antes se esperaba además a releer la sala entera. Con la red imitada a 350 ms, de 1,4 a
  0,85 segundos.

## 3 · Lo que estaba mal puesto

Recorriendo el TPV en 2560, 1366, 1024 y 390 píxeles de ancho:

1. **Contar el cajón desde Cobrar**: los importes se salían de su caja. La ventana es más ancha, las dos columnas salen solo si caben, y lo de la derecha empieza a la misma altura.
2. **Las ventanas se confundían con el fondo**: el velo aclaraba en vez de oscurecer. Ahora oscurece, y la ventana lleva su borde.
3. **Lo primero de cada ventana iba pegado a la raya del título.**
4. **El total de la mesa salía cortado** por los botones en un portátil: ahora va fijo encima de ellos.
5. **Al cerrar y al entregar la caja**, lo contado y «Seguir» quedaban fuera de la pantalla: van fijos abajo.
6. **En «Ahora»**: «min» se quedaba solo en una línea; en la tablet, «Bebida · 7 min de retraso» se metía debajo del botón; y las mesas salían 1, 10, 11, 2.
7. **«15 de 20 abiertas» con 13 mesas ocupadas**: sumaba las ventas de barra. Ahora cuenta solo mesas.
8. **En el móvil**, los pulsos ensanchaban la página y se movía de lado.
9. **En Editar sala**, «Rectangular» tocaba los bordes de su botón.

## 4 · El efecto rebote, mirado

- **`vidrio`** lo usan todas las pantallas del TPV, y la app de gestión, ninguna: se han mirado la sala, la mesa, la venta rápida, Para llevar, Tickets, Reservas, la caja, Ajustes y Editar sala.
- **`Hoja`** es de la app y del TPV: lo suyo del TPV va en `apps/tpv/src/estilos.css`, y la app no cambia.
- **`ContarElCajon`** lo usan abrir, entregar y cerrar la caja.
- **`usarAcciones`** no cambia: quien no libera una mesa espera a lo mismo que antes.
- **Si el servidor no deja liberar** (algo por cobrar o por servir), la mesa sigue ocupada y lo dice, igual que antes.

## 5 · Lo que decidió la IA, para que Richi lo mire

1. **Quitar el desenfoque** del cristal, que venía en la maqueta aprobada (0162). El aspecto se mantiene; lo que se va es lo que no se veía y costaba doce veces más.
2. **La mesa libre es un poco menos transparente**, para que los puntos del papel no pasen por detrás de la letra.
3. **El total de la mesa y lo contado del cajón, fijos abajo.**

## 6 · Qué vigilar

`apps/tpv/src/estilos.prueba.ts` no deja volver a desenfocar un panel ni animar una sombra. `el-tpv-fluido-y-cuadrado.spec.ts` mira que contar el cajón cuadre, que el total se vea entero y que la mesa se
libere sin esperar al plano. **Lo medido es de este ordenador**: en los aparatos de Richi, [la 95](../pasos/pasos-del-tpv-fluido.md).
