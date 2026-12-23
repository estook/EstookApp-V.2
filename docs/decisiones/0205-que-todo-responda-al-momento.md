# 0205 · Que todo responda al momento

**Fecha**: 23-dic-2026 · **Estado**: construido, en la parte 1 de [la auditoría a fondo](../auditorias/la-auditoria-a-fondo.md) · **Migración 0181, y con la API**

Lo pidió Richi el 22-dic: «el TPV va muy lento en casi todo; le doy a Cobrar y tarda un segundo en abrirse; en la app cambio de Almacén a otra pestaña y tarda
segundos; iniciar sesión también va lento». Lo medido, con su antes y su después, en [el informe](../auditorias/auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md).
**Ninguna pantalla cambia de aspecto ni hace otra cosa.**

## 1 · Por qué tardaba

1. **Cobrar repasaba todos los cobros.** La regla que deja apuntar los platos de un cobro hacía antes la lista de todos los de todas las empresas. La 0179 arregló la de leerlos, y no la de
   escribirlos. Habría ido a peor cada día y con cada cliente.
2. **El permiso se preguntaba en cada fila**: catorce mil veces para sumar lo cobrado hoy.
3. **Para ver hoy se leía el año entero**: el Panel, Jornadas, Ventas, la caja y Tickets.
4. **Cada pregunta a la base hacía dos viajes**, y ninguna salía hasta que volvía la anterior.
5. **Las funciones de permisos se preparaban desde cero en cada pregunta**: casi la mitad del trabajo de la base.
6. **El navegador pedía permiso antes de cada dirección nueva**, y ese permiso iba siempre a París, igual que la primera petición de cada vez que se abría la app.
7. **La pantalla esperaba de más**: al abrir una mesa o una venta rápida se volvía a leer la sala entera, las impresoras y Para llevar antes de seguir.

8. **Con varios restaurantes en la misma base, algunas pantallas leían lo de todos.** Con doce de un año, Movimientos tardaba 3 segundos, el food cost real 2,3, y el Panel, a la sexta vez, 10. Con
   uno solo no se notaba.

## 2 · Qué se ha hecho

- **La base (0181)**: las reglas buscan lo suyo por su índice; el permiso de la caja y de la sala se pregunta una vez por lectura (`locales_de_la_caja` y `locales_del_servicio`); seis
  índices; lo vendido se busca por sus fechas y cada ticket se mira una vez; y las funciones de permisos pasan a `plpgsql` **con el mismo contenido, copiado de la base letra a letra**.
- **El conector** (`un-solo-viaje.ts`): cada consulta va en un viaje, y las que no dependen una de otra salen juntas.
- **La API**: lo que se suma por días lee solo esos días (con dos de holgura antes de mirar la jornada exacta).
- **El cliente de la API**: la región de la base se recuerda en el aparato y va en la dirección, así que la primera petición también va a Irlanda; y todas las lecturas van a una sola
  dirección, sin más permisos previos.
- **Estook TPV**: al mandar o al abrir, primero llega la mesa y lo demás detrás; una mesa recién abierta se ve ya, vacía; la caja se lee al entrar en la mesa; y **la ventana de Cobrar de la venta rápida
  sale al momento**, con lo ticado, mientras la cuenta se abre por detrás.

- **Con muchos restaurantes**: Movimientos se lee por su local y su hora, con su índice; si algo está anulado se mira en su producto; un número que va dentro de un texto se saca antes de buscar por él, que
  es lo que dejaba a la base sin su índice; lo vendido entre dos fechas se busca siempre con esas fechas; y la base ya sabe lo que cuesta preguntar un permiso, y no lo pregunta por los productos de los demás.

## 3 · Lo que no se ha hecho, a propósito

- **Enseñar el Panel o el plano guardados mientras contesta el servidor**: es lo que se quitó el 1-oct ([0090](0090-el-repaso-del-16-oct.md)), porque se veía un momento el de antes. No ha hecho falta.
- **No esperar a Verifacti al cobrar**: con la facturación encendida, el cobro espera a que conteste, y como mucho 8 segundos, para imprimir el ticket con su código QR. Cambiarlo es de Richi.

## 4 · La seguridad, mirada

- **Nadie ve ni más ni menos.** Comparado con las reglas de antes, persona a persona: lo de la caja, lo de la sala y los tickets, fila a fila (`que-un-ano-no-pese.prueba.ts`); y las funciones de permisos, en
  53.459 respuestas: cada persona, cada local y cada permiso.
- **Ninguna cifra cambia**: lo vendido, comparado en 400, 30, 8, 1 y 0 días, línea a línea.
- **La venta rápida no cobra a ciegas**: el importe lo sigue comprobando el servidor contra la cuenta, y si no cuadra no cobra.
- **En cualquier orden**: la web, la API y la migración funcionan aunque falten las otras.

## 5 · El efecto rebote, mirado

- **El conector lo usan todas las operaciones**: la batería entera, y además contra la base de verdad por su agrupador, solo leyendo: contesta lo mismo que el de antes.
- **`usarAcciones`** la usan todas las acciones de la sala: quien no dice a qué espera sigue esperando a todo, como antes.
- **La venta que se cierra a medias**: si se cierra la ventana mientras la cuenta se abre, se espera a que esté y se deshace; si no se pudo abrir, el ticket sigue como estaba y dice por qué.
- **Sin internet, igual que antes**: la ventana sale con la venta ya guardada en el aparato.
- **Un local recién llenado**, que la base aún no ha contado: las pruebas de pantalla encontraron que el food cost real se quedaba parado con la primera versión de este arreglo. Corregido, y de paso baja de 3 segundos a 0,1.
- **Una región caída**: si contesta algo que no es Estook, se olvida la región y la siguiente petición va por donde diga Supabase.

## 6 · Lo que decidió la IA, para que Richi lo mire

1. **La ventana de Cobrar de la venta rápida sale antes de que la cuenta exista.** Es la misma ventana, con lo mismo dentro.
2. **Una mesa recién abierta se ve vacía al instante**, sin esperar a leerla. Si viene de una reserva sí se espera, porque trae sus comensales y sus alergias.
3. **La caja se guarda media hora en la memoria del aparato** y se pone al día por detrás. Al cobrar, el servidor mira la de verdad.

## 7 · Qué vigilar

**La vuelta atrás, probada**: con la 0181 puesta y quitada, la base queda igual que con la 0180, en sus 1.363 funciones, reglas, índices y vistas.

Que Cobrar siga por debajo del segundo con clientes de verdad. **Una regla de seguridad nueva busca por su índice, y sus funciones van en `plpgsql`**: lo vigila una prueba.
