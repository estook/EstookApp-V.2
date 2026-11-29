# 0155 · La Auditoría 3, lo medio y lo leve: las cifras sin lo devuelto y con su IVA dicho, Google pregunta y los clientes a los ocho meses

**29 de noviembre de 2026.** La parte 3 de los arreglos de la
[Auditoría 3](../auditorias/auditoria-2026-11-27-la-auditoria-3.md), con las tres respuestas de Richi del
28-nov. **Sustituye** a lo que decidió Richi el 21-nov para el Panel («con IVA, como la caja»), que está en
la [0148](0148-el-rediseno.md). Migraciones **0142** y **0143**. **Cambia:** ESTADO, el informe, lo legal
(los plazos de los clientes), las pruebas pendientes y las lecciones.

## 1 · Lo que contestó Richi (28-nov)

| Pregunta                                                                    | Su respuesta                                                                                                                   |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **El Panel y la lista de cierres** decían lo cobrado sin restar lo devuelto | **«1-a, no hagas el lío, el dígito final»**: una sola cifra, lo cobrado menos lo devuelto                                      |
| **Con IVA o sin IVA**: el Panel con IVA y Por producto sin IVA              | **«2-a exacto, e indicando con o sin IVA»**: el Panel y Negocio, sin IVA; la caja y sus cierres, con IVA; y cada cifra lo dice |
| **Conectar Google** copiaba solo su teléfono, su dirección y su posición    | **«3-a»**: que pregunte, con «Usar lo de Google» y «Dejar lo mío»                                                              |

Y de antes (27-nov): **borrar los clientes que no vuelven a los ocho meses**, **una sola regla de quién manda
más que quién** y **la prueba de Roles contra la base**.

## 2 · Lo vendido, sin lo devuelto (16.1 y 16.2)

- **Por producto** quita entero lo anulado y resta de cada plato las unidades y el dinero devueltos. **El
  coste solo baja con lo que volvió al almacén** («Se cobró de más», 0149): un plato «mal hecho» se cocinó y
  se gastó, aunque se devolviera el dinero.
- **El Panel** («Cómo va hoy»), **la lista de Cierres de caja** y **el cierre del día** que escribe la caja
  dicen lo cobrado menos lo devuelto ese día. El efectivo resta lo que salió del cajón al devolver.

## 3 · Con IVA o sin IVA, y dicho (16.3)

- **Sin IVA**: en el Panel, las ventas de hoy, el ticket medio, el objetivo y la previsión, «Cuándo se vende»,
  «Ventas según canal» y «Ventas y compras»; el semáforo de ventas de Objetivos; Tu día y Tu semana; y
  Negocio › Ventas › Resumen («Facturado», el ticket medio y el día a día).
- **Con IVA**, porque es el dinero de la caja: «Cómo se cobra», Negocio › Ventas › Cobros, «Cómo se cobró»,
  la tabla de los cierres del Resumen y la lista de Cierres de caja.
- **El objetivo de ventas se sigue escribiendo con IVA** (lo que dice la caja, y lo que propone Estook con las
  últimas cuatro semanas) y se compara sin él: el color del semáforo no cambia, porque se quita el mismo IVA a
  los dos.
- Sin el tipo del local, el 10 %, como en Por producto.

## 4 · Google pregunta (M3)

Al elegir el local en Google (Ajustes › Dónde está tu local), en vez de la casilla encendida de fábrica:
**«¿Usar el teléfono, la dirección y la posición de Google?»**, con **«Usar lo de Google»** y **«Dejar lo
mío»**. Con «Dejar lo mío» se enlaza la ficha (la nota, el horario, las reseñas) y no cambia nada del local.
El alta sigue igual: rellena las casillas y se guarda lo que se ve. Y Ajustes ya decía de dónde salió la
posición («desde esta ubicación» o «marcada a mano»).

## 5 · Seguridad y RGPD

- **M1 · Vincular un aparato**: además del tope de veinte códigos por hora y dirección, **un tope de toda
  Estook**: trescientos fallos en diez minutos lo paran diez minutos. La dirección de quien llama se puede
  inventar; este tope no depende de ella.
- **M5 · El sí de las alergias, demostrable** (RGPD, art. 7.1): cuándo y quién lo apuntó, puestos por la base
  al guardar las primeras alergias y quitados al quitarlas todas (0142).
- **Los ocho meses** (0142): la ficha del cliente que lleva ocho meses sin reservar se borra sola (antes, dos
  años); y **las reservas de hace más de ocho meses se quedan sin nombre, teléfono, correo ni nota**, para
  seguir contando cuántos vinieron, a qué hora y en qué mesa.
- **6.1**: el registro de fallos de Supabase va sin datos personales, como Sentry.
- **6.3**: buscar al cliente por su teléfono y buscar en el chat van en el cuerpo de la petición y no se
  guardan (`encontrar_al_cliente`, `encontrar_en_el_chat`). **Las consultas viejas se quedan sin uso** para
  las pantallas que sigan en la caché de algún aparato, y se quitan en una entrega de después.

## 6 · Una sola regla de quién manda más (mejora 1, 0143)

El rango de cada persona lo dice **una función de la base, `estook.su_amplitud`** (el rol más alto de sus
puestos vivos), y la usan la ficha (`manda_mas_que`), quitar el acceso, invitar y el sueldo. Las dos
excepciones, donde se deciden y con su nombre: **la dirección puede con la dirección** para quitar el acceso
(dos socios, uno se va), y **RRHH lleva la ficha de todos menos la del propietario** (0139). **Era un fallo**:
el sueldo contaba los puestos ya acabados, y quien había sido dirección podía poner el sueldo del area
manager. `a_quien_lleva` (0027) no es esta regla: dice de qué locales y zonas es cada uno.

## 7 · Lo leve

- **8.1**: el redondeo lleva la mitad hacia fuera en los dos signos; una devolución es siempre lo cobrado con
  el signo cambiado (0,13 € al 4 %: IVA 0,00 en los dos).
- **Una sola forma de repartir** a partes iguales (apartado 9): los céntimos sueltos, de uno en uno. 10,01 €
  entre 3 son 3,34 + 3,34 + 3,33.
- **8.2**: el gasto medio del cliente es lo cobrado menos lo devuelto.
- **7.2**: «Poner en la carta» con un plato de otro local dice «no está en tu carta».
- **El teléfono del local**, en el alta: «Es el que se usa para las reservas».
- **10.2**: la prueba de pantalla que cambia el Panel de Rosa corre solo en el escritorio.

## 8 · Lo que decidió la IA por su cuenta

- **Negocio › Ventas › Resumen**, sin IVA («Negocio, sin IVA»), y dentro de él la tabla de los cierres y
  «Cómo se cobró», con IVA, porque son la caja. Cada cifra lo dice.
- **Lo anulado** no se resta en el Panel: el Panel cuenta lo pedido en las mesas, y anular un ticket no cambia
  lo pedido. Por producto, sí (cuenta lo cobrado).
- **M1**: la cabecera de la dirección se deja como estaba. Leer la última en vez de la primera solo vale si se
  comprueba contra Supabase cómo la escribe su proxy, y eso no se puede probar desde aquí: si fuera la de un
  proxy interno, el tope de crear cuenta lo compartiría todo el mundo. Lo cubre el tope de toda Estook.
- **Los ocho meses de las reservas** cuentan desde el día de la reserva; los del cliente, desde su última
  reserva hecha.
