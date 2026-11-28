# 0154 · Las propinas, al bote, y los Ajustes del TPV ordenados

**28 de noviembre de 2026.** Salió de la [Auditoría 3](../auditorias/auditoria-2026-11-27-la-auditoria-3.md):
Richi quitó el reparto de las propinas («fuera, lo quitamos del todo») y dijo cómo las quiere; y que Ajustes
«se está llenando y está algo desorganizado». **La [maqueta](../maquetas/ajustes-del-tpv-y-las-propinas.html),
aprobada el 28-nov** («la maqueta me gusta, que esté optimizada en PC, tablets y móviles»).
**Sustituye** a la [0152](0152-r3-2-1-la-caja-segunda-parte.md) en las propinas (E5), y a la
[0148](0148-el-rediseno.md) en los grupos de Ajustes del TPV. Migración **0140**.
**Cambia:** el Anexo (5.1 y 11.6), el mapa, las pruebas pendientes y ESTADO.

## 1 · Lo que dijo Richi

- **«Al cobrar en efectivo, botón "Han dejado propina" y poner o todo el cambio o una cantidad X.»**
- **«Normalmente separan la propina en otro bote; si no, agregamos opción a Ajustes, y que lo tenga en cuenta
  o no dependiendo de si está activado.»**
- **El reparto entre los que han fichado, fuera.**
- Ajustes, «algo desorganizado»: se propuso ordenarlo con maqueta antes de tocarlo, y la aprobó.

## 2 · Las propinas

- **Al cobrar en efectivo**, bajo el cambio, un botón que no estorba: **«Han dejado propina»**. Al tocarlo,
  **«Todo el cambio»** o **«Otra cantidad»** (1, 2 o 5 €, los que quepan en el cambio, o «Escribir»). Debajo,
  «Cambio a dar» y «Propina, al bote» (o «en el cajón»). «Sin propina» lo deshace. También al cobrar el
  efectivo que dejó pendiente un camarero.
- **De fábrica, al bote**: la caja **no la cuenta** y al cerrar espera el dinero sin las propinas. En Ajustes
  del TPV › La caja, **un solo interruptor, «Las propinas se quedan en el cajón»**, apagado: encendido, la caja
  sí las cuenta, como hasta ahora.
- **Cada propina dice a dónde fue** (`movimiento_de_caja.al_bote`), porque el ajuste puede cambiar a mitad del
  día y el Z de ese día no puede cambiar con él. El Z guarda las dos: las del cajón (`propinas`, suman en lo que
  debería haber) y las del bote (`propinas_al_bote`, solo para que se vean).
- **Al cerrar, «Propinas del día»** en su recuadro, solo para que se vea: «Fueron al bote. No cuentan en la
  caja» o «Están en el cajón: sácalas al retirar». En el X, en el Z de papel y en PDF, y en Estook › Cierres de
  caja: «Propinas en el cajón» suma; «Propinas al bote» va aparte y no suma.
- **Fuera:** «Quédate el cambio» como ajuste (el botón sale siempre) y el reparto (`repartir_las_propinas`). La
  tabla `reparto_de_propinas`, la función `fichados_del_dia` y los dos ajustes de la 0124 **se quedan sin usar y
  se borran en una migración de después** (lección 276): la API de antes los lee hasta que se despliega la nueva.
  Borrados en la **0141**, con la API de la #219 ya desplegada.
  En producción no había ni un reparto ni una propina el 28-nov: nada que perder.
- **Lo de antes en la caché no rompe:** un TPV con la página vieja aún manda `propina_al_cobrar` y
  `repartir_propinas` al guardar los ajustes; se aceptan y no hacen nada.
- **No cambia:** la propina **no va en el ticket** ni a Hacienda (Anexo 5.1, A9); solo del cambio del efectivo y
  en la caja; la de tarjeta la lleva el datáfono.

## 3 · Los Ajustes del TPV, por para qué sirven

Antes: «El local», con siete cosas mezcladas (los agotados con las impresoras y el PIN), y «El dinero», con
los aparatos dentro. Ahora, con su línea pequeña al lado del título:

| Grupo            | Qué lleva                                                                    |
| ---------------- | ---------------------------------------------------------------------------- |
| **Tú**           | Cambiar de persona, el tema y desvincular este aparato (sin cambios)         |
| **El servicio**  | Agotados, La sala y las mesas, Productos y precios, Cocina y barra, Reservas |
| **El dinero**    | La caja (con las propinas) y Facturación                                     |
| **Los aparatos** | Aparatos del local, Impresoras y cajón, PIN y bloqueo                        |

- **La declaración responsable baja al pie**: se mira una vez, pero tiene que estar a mano de todos los de la
  caja (la ley la pide a quien usa el programa). Sale también a quien no ajusta nada.
- **Dentro de un apartado**, la barra de al lado lleva los mismos grupos en la tablet y el ordenador; en el
  móvil, una fila que se desliza.
- **La caja dice cómo está**: «Propinas al bote · recuento al abrir».
- Nada desaparece ni cambia de permiso: cada apartado lo sigue viendo quien podía.
- **La barra de arriba, en la tablet de pie**: en una fila solo desde 1024 px. A 820 px (una tablet en
  vertical) no cabía y se salía por la derecha; ahora va en dos filas, como en el móvil. Lo vieron las fotos
  de esta entrega en PC, tablet y móvil.

## 4 · Comprobado

- `la-caja-segunda-parte.prueba.ts`: la propina en el cajón suma; al bote no suma y sale aparte en el X, en el
  cierre, en lo congelado del Z y en Estook; el reparto ya no existe; un TPV viejo puede guardar los ajustes.
- `migraciones.prueba.ts`: la 0140 se aplica, se deshace y se vuelve a aplicar.
- Las pruebas de pantalla de la caja y de Ajustes, en el ordenador y en el móvil pequeño.
