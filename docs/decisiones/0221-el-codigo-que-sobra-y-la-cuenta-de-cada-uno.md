# 0221 · El código que sobra y la cuenta de cada uno

**25 de diciembre de 2026.** La D de la parte 5 de [la auditoría a fondo](../auditorias/la-auditoria-a-fondo.md) y lo que quedaba de seguridad en la base, con el sí de Richi. **Con la migración 0190, la API y la caja 1.16.0.** Ninguna pantalla cambia.

## 1 · Lo que no usaba nadie

- Fuera `usarElHorario.ts` e `Indicador.tsx`: comprobado que nadie los importa, y que lo que ellos usaban lo usan otros.
- **React Router, de la 6 a la 7.** Las direcciones son las mismas, con su almohadilla, y las antiguas siguen llevando a las de hoy. La 7 deja puesta la pantalla de antes hasta que llega la nueva; **se ha apagado**: se cambia al momento, como siempre. De los avisos de librerías que llegan a los clientes quedan dos, mirados y sin alcance.

## 2 · Una cuenta en dos empresas

Una persona puede trabajar en dos empresas con la misma cuenta. Cada empresa lleva **su** acceso y nada más:

- **La contraseña que puso una empresa no vale en la siguiente.** Al darle acceso otra, deja de valer con sus sesiones, y le llega un correo para poner la suya. Quien puso la suya con el enlace del correo no nota nada, y **Estook TPV tampoco**: su PIN sigue.
- **Una empresa no ve lo que hace en la otra.** «En línea» y «la última vez» cuentan solo lo de sus empresas. Y hasta que esa persona entra, se ve **el nombre que se escribió al invitarla**, sin su foto.
- **La foto es una para todas**: la cambia ella, o quien manda más en la única empresa donde trabaja.

## 3 · Los PIN fallados

- Se cuentan **por aparato y día**, aunque entre medias se acierte. Hasta cincuenta, como siempre. Desde ahí, cada fallo hace esperar diez segundos; pasados ciento cincuenta, un minuto. **No para el servicio**: lo que no pide PIN sigue, y la cocina no lo pide. Lo de diez seguidos, cinco minutos, no cambia. La caja de centro cuenta igual.
- **Si en dos horas fallan cien o más en todo Estook**, un aviso al móvil de quien lo administra, uno al día.

## 4 · Quién contesta al conectar con la base

`bd:migrar`, `bd:comprobar` y los demás comprueban el certificado de Supabase antes de decir la contraseña. Si no cuadra, no se conectan. La raíz caduca en abril de 2031, y una prueba lo recuerda un año antes.

## 5 · El efecto rebote, mirado

- **Quién lee la foto y el nombre del equipo**: «Quién tiene acceso», «Equipo ahora», la ficha y las caras del chat.
- **Quién da acceso**: invitar, importar el equipo y devolver el acceso. Los tres pasan por el mismo sitio.
- **La API antes que la migración**: todo sigue como hoy, y sus pruebas se han pasado también sin ella.
- **Una caja sin actualizar** sigue comprobando los PIN como hasta ahora.
- **El aviso de que el correo no sale** (0200) va ahora por la misma función que el nuevo.

## 6 · Lo que decidió la IA

- Los números: cincuenta, ciento cincuenta y cien, y las esperas.
- La frase del aparato: «Se han fallado muchos PIN en este aparato, así que hay que esperar un momento», porque ya no son siempre cinco minutos.
- El correo «Pon tu contraseña de Estook», sin enlace que caduque.
- Que a un igual ya no se le pueda cambiar la foto: antes podía cualquiera que diera accesos.
