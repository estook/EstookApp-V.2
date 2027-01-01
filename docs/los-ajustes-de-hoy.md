# Los ajustes, uno a uno · el inventario

> **Para qué es esto.** El bloque 3 de [la pausa](decisiones/0270-la-pausa-del-1-ene.md) pide el inventario completo **antes** de diseñar los Ajustes nuevos, y comprobarlo al final uno a uno, para no perder nada. La propuesta que sale de aquí está en la [0271](decisiones/0271-los-ajustes-nuevos-la-propuesta.md).
>
> **Los Ajustes nuevos ya están construidos** ([0272](decisiones/0272-los-ajustes-nuevos.md)). Lo de aquí es lo que había antes, y la última columna dice **dónde está ahora** cada cosa. Ninguna se ha quitado. Se ha comprobado de tres maneras: cada ajuste, abierto en su hoja; cada orden que la app mandaba, que se sigue mandando; y cada texto de antes, que lo que decía se sigue diciendo.
>
> **Cómo se hizo el inventario**, el 1-ene-2027: leyendo el código de cada pantalla, el permiso de cada orden en el servidor, y los puestos en la base montada entera. Lo que no se ha mirado en un aparato se dice.

## 1 · De un vistazo

- **En Estook: 9 secciones y 25 ajustes.** La lista del código (`lasSeccionesDeAjustes.ts`) dice 24: el que falta es **Uber Eats**, que se ve en Conexiones y no está en ella. Por eso el buscador no lo encuentra.
- **En Estook TPV: 15 apartados**, más «Este aparato».
- **En otras pantallas de Estook: 11 sitios** más donde se configura algo (apartado 4).

**Quién es quién**, en las tablas:

| Se dice                  | Qué puestos son                                                                   |
| ------------------------ | --------------------------------------------------------------------------------- |
| **Todos**                | Cualquiera que entra en Estook                                                    |
| **Quien lleva el local** | Gerente, responsable de área, Dirección y administrador de cuenta (`app.ajustes`) |
| **Dirección**            | Dirección. Y quien ella elija, en lo fiscal                                       |
| **Quien paga**           | Dirección y administrador de cuenta (`dato.facturacion`)                          |
| **Quien ajusta el TPV**  | Gerente, responsable de área y Dirección (`accion.ajustes_del_tpv`)               |

**Qué se verá en cada plan**, con los nuevos: la tabla de la [0271](decisiones/0271-los-ajustes-nuevos-la-propuesta.md), apartado 3.

## 2 · En Estook, uno a uno

La columna «Hecho» se marca al construir los nuevos, cuando se ha visto funcionando en su sitio.

### 2.1 · Pantalla (`/ajustes/aparato`)

| Ajuste              | Qué hace y qué guarda                                                         | Quién | Plan  | Si no se toca  | Dónde está ahora |
| ------------------- | ----------------------------------------------------------------------------- | ----- | ----- | -------------- | ---------------- |
| **Tamaño de letra** | Cambia la letra de toda la app. Se queda **en el aparato**. Se puede deshacer | Todos | Todos | El normal      | ☑ Pantalla       |
| **Elige tu tema**   | Claro, oscuro o el del sistema. En el aparato                                 | Todos | Todos | El del sistema | ☑ Pantalla       |
| **Modo cocina**     | Botones grandes y más contraste, para tocar con guantes. En el aparato        | Todos | Todos | Apagado        | ☑ Pantalla       |

### 2.2 · Mi cuenta (`/ajustes/cuenta`)

| Ajuste                               | Qué hace y qué guarda                                                                                           | Quién | Plan  | Si falta                                                    | Dónde está ahora                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ----- | ----- | ----------------------------------------------------------- | ------------------------------------ |
| **Contraseña y acceso** · Contraseña | Cambiarla, o ponerse una quien entró con Google. Al cambiarla se cierran las demás sesiones                     | Todos | Todos | Quien no tiene, entra con Google o con su PIN               | ☑ Tu cuenta › Contraseña             |
| · PIN                                | El de Estook TPV, fichar y entrar. **Uno por local.** Se enseña una sola vez                                    | Todos | Todos | «Todavía no tienes PIN en este local», con «Ponerme un PIN» | ☑ Tu cuenta › Tu PIN                 |
| · Doble factor                       | Activarlo, los códigos de respaldo y quitarlo. Si el negocio lo exige, no se puede quitar                       | Todos | Todos | «Actívalo cuando puedas»                                    | ☑ Tu cuenta › Doble factor           |
| · Dónde tienes la sesión abierta     | La lista de aparatos, con «Cerrar las demás». Una a una no se puede, aunque el servidor ya lo admite            | Todos | Todos | —                                                           | ☑ Tu cuenta; ahora también una a una |
| **Idioma**                           | Se guarda en la cuenta y **hoy no cambia nada** ([0263](decisiones/0263-los-idiomas-en-toda-la-aplicacion.md))  | Todos | Todos | Castellano                                                  | ☑ Tu cuenta                          |
| **¿Dudas? Escríbenos**               | Abre el correo a `info@estook.com`                                                                              | Todos | Todos | —                                                           | ☑ Tu cuenta › Escríbenos o llámanos  |
| **Llámanos**                         | Llama al teléfono de ayuda. Debajo, el horario: de 9:00 a 22:00, de lunes a domingo. **No está en el buscador** | Todos | Todos | —                                                           | ☑ Tu cuenta › Escríbenos o llámanos  |
| **Salir de este aparato**            | Cierra la sesión aquí                                                                                           | Todos | Todos | —                                                           | ☑ Tu cuenta                          |

### 2.3 · Avisos (`/ajustes/avisos`)

| Ajuste                                      | Qué hace y qué guarda                                                                                 | Quién                                 | Plan  | Si falta                                                                                                   | Dónde está ahora                |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Este móvil** (o este ordenador)           | Recibir avisos aquí, probarlo, dejar de recibir, y quitar otros aparatos                              | Todos, con local                      | Todos | Dice qué hacer en cada caso: sin permiso, en un iPhone fuera de la pantalla de inicio, o sin poder recibir | ☑ Avisos › Este aparato         |
| **Cuándo suena el móvil**                   | Solo en mi turno, o siempre menos en las horas de silencio, con sus horas. **No está en el buscador** | Todos, con local                      | Todos | Como viene de fábrica                                                                                      | ☑ Avisos                        |
| **Notificaciones**                          | Cada aviso de los suyos, con tres interruptores: campana, móvil y correo. Cada uno con su «i»         | Todos, y cada uno ve los de su puesto | Todos | Como vienen de fábrica                                                                                     | ☑ Avisos › Qué avisos te llegan |
| **Desde cuánto avisa una subida de precio** | El porcentaje desde el que avisa. **Es del local entero**, aunque esté entre los avisos de cada uno   | Quien lleva el local y manda pedidos  | Todos | El de fábrica                                                                                              | ☑ Costes y objetivos            |

### 2.4 · Tu local (`/ajustes/local`)

| Ajuste                     | Qué hace y qué guarda                                                                                                                                                                                              | Quién                                                                        | Plan  | Si falta                                              | Dónde está ahora                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ----- | ----------------------------------------------------- | ----------------------------------------------------------- |
| **Datos del local**        | Nombre, dirección, código postal, población, provincia, teléfono y cuándo acaba el día. Salen en los tickets nuevos: los ya hechos no cambian                                                                      | Quien lleva el local                                                         | Todos | El ticket sale sin ese dato                           | ☑ Datos y marca                                             |
| **Tu marca**               | El logo y el color, en la app, los documentos, el ticket y la carta. Y «Usar mi color en toda la aplicación»                                                                                                       | **Lo ve cualquiera, y lo cambia quien lleva el local** (apartado 6, fallo 1) | Todos | La letra del nombre y el naranja de Estook            | ☑ Datos y marca; ya no a un empleado                        |
| **Dónde está tu local**    | La ficha de Google: buscarla, elegirla, traerla otra vez, y usar o no su teléfono, su dirección y su posición. De ella salen el horario y la nota. Dentro, **marcar a mano el punto exacto** desde el que se ficha | Quien lleva el local                                                         | Todos | Sin ubicación, los fichajes no dicen a cuántos metros | ☑ Datos y marca › Google, y Fichajes › Desde dónde se ficha |
| **Cuándo es llegar tarde** | Los minutos de margen antes de contar un retraso                                                                                                                                                                   | Quien lleva el local                                                         | Todos | El margen de fábrica                                  | ☑ Fichajes                                                  |
| **Las pausas de descanso** | Si se fichan, y si cuentan como trabajo. Cambiarlo vuelve a contar las horas de antes                                                                                                                              | Quien lleva el local                                                         | Todos | Se fichan, y no cuentan como trabajo                  | ☑ Fichajes                                                  |
| **Tus objetivos**          | Food cost, personal, merma y ventas de la semana: lo que pinta el semáforo del Panel                                                                                                                               | Gerente, responsable de área y Dirección                                     | Todos | Los de tu tipo de local                               | ☑ Costes y objetivos                                        |
| **Tu carta**               | «Tu local sirve menús» (enciende Carta › Menús), y un botón que lleva a Carta online                                                                                                                               | Quien lleva el local; los menús, quien edita la carta                        | Todos | Apagado, «Menús» no sale en Carta                     | ☑ Ventas y canales › Menús del día, y Carta online y QR     |
| **Precios de compra**      | Si se escriben con IVA. Y «Quitar el IVA a los que ya tengo», que se hace una vez                                                                                                                                  | Quien cambia el precio de compra y ve el Almacén                             | Todos | Sin IVA                                               | ☑ Costes y objetivos                                        |

### 2.5 · Conexiones (`/ajustes/conexiones`)

| Ajuste                     | Qué hace y qué guarda                                                                                                                                                  | Quién                | Plan                                           | Si falta                     | Dónde está ahora                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------- | ---------------------------- | ------------------------------------------------- |
| **Cómo entran tus ventas** | Sin Estook TPV: a mano, o con qué TPV (la conexión aún no existe). Con Estook TPV: descargarlo, abrirlo, cómo se vincula y **«Vincular un aparato»**, que da el código | Quien lleva el local | Esencial, Pro, Pay y Pausa. En Gestión no sale | Lo pregunta también el Panel | ☑ Ventas y canales › Estook TPV, o Conecta tu TPV |
| **Uber Eats**              | Entrar en Uber, elegir la tienda y desconectarla. **No está en el buscador**                                                                                           | Quien ajusta el TPV  | Pro y Pay, y si Uber está abierto en ese local | No sale nada                 | ☑ Ventas y canales                                |

### 2.6 · Facturación (`/ajustes/facturacion`)

| Ajuste                      | Qué hace y qué guarda                                                                                                                                       | Quién                         | Plan                                                           | Si falta                                                       | Dónde está ahora                            |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------- |
| **1 · Tu empresa**          | NIF, comprobado en Hacienda; razón social, nombre comercial y domicilio; y quién la autoriza. O elegir una que ya está en la cuenta. Y quitarla, en pruebas | Dirección, y quien ella elija | Pro y Pay. En Gestión, solo si ya se dio de alta con otro plan | **No se puede cobrar en la caja**: el ticket no se puede hacer | ☑ Facturación                               |
| **2 · Dónde tributa**       | Si lleva el SII y si su domicilio es foral                                                                                                                  | Lo mismo                      | Lo mismo                                                       | El alta se para aquí                                           | ☑ Facturación                               |
| **3 · Las series**          | Las letras de tickets, facturas y correcciones, y si el local factura también con otro programa                                                             | Lo mismo                      | Lo mismo                                                       | Lo mismo                                                       | ☑ Facturación                               |
| **4 · Alta en Verifacti**   | Se hace con un botón, y se mira cómo está                                                                                                                   | Lo mismo                      | Lo mismo; no hace falta con el SII ni sin envío                | Lo mismo                                                       | ☑ Facturación › Alta para enviar a Hacienda |
| **5 · La autorización**     | Firmarla con el móvil (una persona) o subir el modelo firmado (una sociedad)                                                                                | **Solo el titular**           | Lo mismo                                                       | «Esperando la firma»                                           | ☑ Facturación                               |
| **Sin envío**               | El certificado, los registros firmados, las copias, comprobar las firmas y lo que pide Hacienda                                                             | Lo mismo que el 1             | Solo con esa forma de facturar                                 | Dice qué falta en la caja                                      | ☑ Facturación, con esa forma de facturar    |
| **Quién la lleva**          | Dar o quitar la facturación a otra persona                                                                                                                  | Dirección                     | Lo mismo                                                       | Solo Dirección                                                 | ☑ Facturación                               |
| **Quién hace qué**          | Quién puede hacer facturas, devolver, corregir y anular, persona a persona                                                                                  | Dirección                     | Lo mismo                                                       | Lo que trae cada puesto                                        | ☑ Facturación                               |
| **Probar el papel**         | Imprime un ticket de prueba por la impresora de la caja, sin validez                                                                                        | Lo mismo que el 1             | Lo mismo, con el alta lista y en pruebas                       | No sale                                                        | ☑ Facturación                               |
| **«Pide tu factura»**       | El QR del ticket con el que el cliente pide su factura                                                                                                      | Lo mismo que el 1             | Lo mismo                                                       | No sale el QR                                                  | ☑ Facturación                               |
| **Declaración responsable** | Leerla y descargarla en PDF                                                                                                                                 | Lo mismo                      | Lo mismo                                                       | —                                                              | ☑ Facturación                               |
| **Pasar a real**            | Explica cuándo se podrá. Hoy no se puede                                                                                                                    | Lo mismo                      | Lo mismo                                                       | En pruebas                                                     | ☑ Facturación                               |

### 2.7 · Cobro con tarjeta (`/ajustes/cobro-con-tarjeta`)

| Ajuste        | Qué hace y qué guarda                                                                                                                 | Quién      | Plan                                                          | Si falta                                  | Dónde está ahora    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------- | ----------------------------------------- | ------------------- |
| **Activarlo** | El formulario por pasos. Los datos del DNI, el IBAN y los papeles van al proveedor, **no se quedan en Estook**                        | Quien paga | Pay, o una cuenta que lo prueba. A los demás no se les enseña | «Cobra con tu datáfono o en efectivo»     | ☑ Cobro con tarjeta |
| **En qué va** | Datos, documentos y revisión; contestar lo que pidan, subir papeles, las personas que faltan, mirar cómo va y el motivo si se rechaza | Lo mismo   | Lo mismo                                                      | Dice qué falta, con su ayuda por teléfono | ☑ Cobro con tarjeta |
| **Activado**  | Cuándo llega el dinero, a qué cuenta y si vale para los pedidos online                                                                | Lo mismo   | Lo mismo                                                      | —                                         | ☑ Cobro con tarjeta |

### 2.8 · Suscripción (`/ajustes/suscripcion`)

| Ajuste                        | Qué hace y qué guarda                                                                                                                  | Quién      | Plan                | Si falta                                           | Dónde está ahora                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------- | -------------------------------------------------- | --------------------------------------- |
| **Cómo está**                 | Al día, en prueba, cobro fallido, solo lectura, en Pausa, cancelada o de la casa; y cuándo se renueva                                  | Quien paga | Todos               | Cobro fallido: «Pagar ahora» y los días que quedan | ☑ Plan y locales                        |
| **Cambiar de plan**           | Subir, bajar y pasar de mes a año, con lo que se cobra hoy y qué día entra. Y quitar el cambio pedido                                  | Lo mismo   | Todos               | —                                                  | ☑ Plan y locales › Tu plan              |
| **Tarjeta y facturas**        | Abre la página de Stripe                                                                                                               | Lo mismo   | Todos               | —                                                  | ☑ Plan y locales                        |
| **Pausar**, y quitar la Pausa | Por temporada                                                                                                                          | Lo mismo   | Todos menos Gestión | —                                                  | ☑ Plan y locales › Pausar por temporada |
| **Cancelar**, y seguir        | Con lo que pasa y hasta cuándo                                                                                                         | Lo mismo   | Todos               | —                                                  | ☑ Plan y locales                        |
| **Fogón, este mes**           | Las fotos leídas y las preguntas gastadas, de las que entran en el plan                                                                | Lo mismo   | Gestión             | —                                                  | ☑ Plan y locales                        |
| **Pasa a Pro**                | La invitación a Estook TPV, con lo que se gana                                                                                         | Lo mismo   | Gestión y Esencial  | —                                                  | ☑ Plan y locales, arriba                |
| **Cómo funciona el pago**     | Renovación, subir, bajar, cancelar y qué pasa si falla un cobro                                                                        | Lo mismo   | Todos               | —                                                  | ☑ Plan y locales                        |
| **Tus restaurantes**          | Entrar en uno, cerrarlo, ver lo de uno cerrado y volver a abrirlo ([0234](decisiones/0234-cerrar-un-local.md)). **No se puede añadir** | Lo mismo   | Todos               | —                                                  | ☑ Plan y locales › Tus locales          |

### 2.9 · Organización (`/ajustes/organizacion`)

| Ajuste                                     | Qué hace y qué guarda                                        | Quién                                                          | Plan  | Si falta         | Dónde está ahora      |
| ------------------------------------------ | ------------------------------------------------------------ | -------------------------------------------------------------- | ----- | ---------------- | --------------------- |
| **Nombre del negocio**                     | El que ven los locales y el equipo. No es la razón social    | Quien lleva el local y tiene un puesto de toda la organización | Todos | El del alta      | ☑ Empresa y seguridad |
| **Exigir el doble factor a todo el mundo** | Nadie entra sin su código. Dice a cuántas personas les falta | Lo mismo                                                       | Todos | Apagado          | ☑ Empresa y seguridad |
| **Correo de recuperación**                 | Para volver a entrar si no queda nadie que administre        | Lo mismo                                                       | Todos | Lo pide el Panel | ☑ Empresa y seguridad |

### 2.10 · El botón de Estook TPV

Arriba de la lista, oscuro y con el borde naranja ([0120](decisiones/0120-estook-tpv-es-de-pro.md)). **Con Pro o Pay**, abre Estook TPV o descarga la caja para Windows. **Sin ellos**, lo vende y lleva a cambiar de plan. En Gestión no sale. Lo ve quien vincula los aparatos: gerente, responsable de área, Dirección y administrador de cuenta. ☑ Ahora, lo primero de Ventas y canales, con la descarga para Windows y la de Android (próximamente).

## 3 · En Estook TPV, uno a uno

En la caja. En un comandero o una cocina, solo «Tu sesión» y los colores; lo demás dice «Lo demás, en la caja».

| Apartado                    | Qué se ajusta                                                                                                                                                                                             | Quién                             | Sigue igual |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ----------- |
| **Este aparato**            | Cambiar de persona, el tema, la letra y desvincularlo                                                                                                                                                     | Todos; desvincular, quien vincula | ☑           |
| **Agotados**                | Qué platos no quedan                                                                                                                                                                                      | Casi todos                        | ☑           |
| **La sala y las mesas**     | El plano, las zonas y las mesas; cuáles se juntan y cuáles salen en la web de reservas                                                                                                                    | Quien ajusta el TPV               | ☑           |
| **Productos y precios**     | La botonera, las bebidas, sus tipos y sus precios                                                                                                                                                         | Lo mismo                          | ☑           |
| **Cocina y barra**          | Cómo sale la cocina, el color del tiempo, el sonido y quién marca lo servido                                                                                                                              | Lo mismo                          | ☑           |
| **Reservas**                | Encenderlas, los servicios y sus días, cuánto tarda una mesa, los topes, los avisos al cliente y el enlace de la web                                                                                      | Lo mismo                          | ☑           |
| **Integraciones**           | Uber Eats (conectar, aceptar solos, su horario, comisión y envase), Glovo (conectar, aceptar solos), Just Eat «Próximamente», el tiempo de preparación, cuándo avisa y dónde suena, e imprimir al aceptar | Lo mismo                          | ☑           |
| **Reparto**                 | Apuntar quién lleva cada pedido, lo que se tarda, los códigos postales, el envío, desde cuándo es gratis, el mínimo y añadir un móvil que solo reparte                                                    | Lo mismo                          | ☑           |
| **La caja**                 | Quién la abre y la cierra, el fondo, el recuento, contar a ciegas, los avisos de retirar y de descuadre, los descuentos y liberar la mesa al cobrar                                                       | Lo mismo                          | ☑           |
| **Formas de pago**          | Bizum, cheque restaurante y las propinas en efectivo. Efectivo y tarjeta van siempre                                                                                                                      | Lo mismo                          | ☑           |
| **Facturación**             | Elegir VERI\*FACTU, sin envío o el SII, y el certificado de la caja. El alta se hace en Estook                                                                                                            | Dirección, y quien ella elija     | ☑           |
| **Aparatos del local**      | Añadir uno, su nombre, dónde imprime, la caja de centro, pasarlo a la app, volver a vincular y desvincular                                                                                                | Quien vincula los aparatos        | ☑           |
| **Impresoras y cajón**      | Añadirlas, probarlas, qué imprime cada una, cuál la sustituye, el cajón, las etiquetas y qué sale en papel o en pantalla                                                                                  | Quien ajusta el TPV               | ☑           |
| **PIN y bloqueo**           | Los minutos hasta bloquearse, al acabar cada cobro, el móvil de cada camarero y «solo entra quien ha fichado»                                                                                             | Lo mismo                          | ☑           |
| **Colores**                 | Lo que significa cada color de la sala. Los minutos, quien ajusta el TPV                                                                                                                                  | Todos                             | ☑           |
| **Declaración responsable** | Leerla                                                                                                                                                                                                    | Todos: la ley la pide a mano      | ☑           |

## 4 · Lo que se configura en otras pantallas de Estook

| Dónde                                      | Qué se configura                                                                                                      | Quién                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| **Carta › Carta online · Tu QR y tu web**  | Qué abre el QR, los botones, los idiomas, el diseño y ponerla en la web                                               | Quien edita la carta     |
| **Carta › Carta online · Pedidos online**  | Qué se vende, cuánto sube el precio, recoger y a domicilio, el envío, el mínimo, el envase, cómo se paga y el horario | Quien edita la carta     |
| **Carta › Carta online · Uber Eats**       | Qué se vende, cuánto sube el precio y subir la carta                                                                  | Quien edita la carta     |
| **Carta › Carta online · Tu carta subida** | El PDF o las fotos de una carta que ya tenías                                                                         | Quien lleva el local     |
| **Servicio › APPCC › Configurar**          | Los equipos de frío, las freidoras, la limpieza, sencillo o completo, quién se encarga y los días que se abre         | Quien lleva el APPCC     |
| **Servicio › Reservas**                    | El código y el color para ponerlas en su web. Encenderlas, en el TPV                                                  | Quien ve las reservas    |
| **Negocio › Dinero › Gestoría**            | El correo, el formato y las cuentas de su gestoría                                                                    | Dirección                |
| **Negocio › Dinero**, los gastos fijos     | Alquiler, seguros y demás, al mes                                                                                     | Quien pone los objetivos |
| **Equipo › Con acceso**                    | Invitar, el puesto, el PIN, la contraseña, cerrar sus aparatos y retirar el acceso                                    | Quien está por encima    |
| **Equipo › Personas › Objetivos**          | El objetivo de cada persona                                                                                           | Quien pone los objetivos |
| **El Panel**, editar                       | Qué widgets y en qué orden. Es de cada persona                                                                        | Gerente y jefes          |

## 5 · Desde dónde se llega a un ajuste

**Las direcciones que ya están escritas en avisos, correos y pantallas.** Al construir, todas siguen llevando a su sitio, con una prueba que las recorre:

| Dirección                                                                      | Quién lleva a ella                                                                              |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `/ajustes`                                                                     | El menú, el buscador, el Centro de control y la vista de la gestoría                            |
| `/ajustes/cuenta#mi-acceso`                                                    | El menú, el Centro de control, mi ficha y el buscador de acciones                               |
| `/ajustes/avisos` y `#subida-de-precio`                                        | La campana, el chat, mi ficha y el aviso de prueba del móvil                                    |
| `/ajustes/local`                                                               | «Hoy», para quien lleva el local                                                                |
| `/ajustes/local#datos-del-local`                                               | Enviar un pedido, si falta el teléfono o la dirección                                           |
| `/ajustes/local#tu-marca`                                                      | «Pon en marcha tu local» e Integrar en tu web                                                   |
| `/ajustes/local#google` y `#donde-esta-el-local`                               | Reseñas y Equipo › Hoy                                                                          |
| `/ajustes/local#objetivos`                                                     | El Panel, el Resumen de Negocio y los avisos                                                    |
| `/ajustes/cobro-con-tarjeta`                                                   | Los avisos del cobro con tarjeta                                                                |
| `/ajustes/suscripcion`                                                         | El menú, el aviso de la cuenta, el Centro de control, el botón de Estook TPV y Stripe al volver |
| `ajustes/aparatos`, `/impresoras`, `/reservas`, `/integraciones`, `/productos` | En el TPV: sus avisos, el tablero de llevar, las reservas y la mesa                             |

**Y las frases** que mandan a un sitio por su nombre («Se hace en Estook › Ajustes › Facturación»). Hay unas sesenta en pantallas y mensajes de la app, el TPV y el servidor, y las que más se repiten nombran Integraciones, Suscripción, Avisos, Reparto, Tu local y Facturación. Si una sección cambia de nombre, cambian con ella.

**Las pruebas de pantalla** que pasan por Ajustes: 48 ficheros, contando los del TPV.

## 6 · Lo que se encontró mal

**Arreglado con los Ajustes nuevos**, menos tres cosas: el idioma, que se queda a la vista aunque todavía no cambie nada (la 4, lo pidió Richi); añadir un local, que es el bloque 4 de la pausa (la 13); y la dirección, que se sigue pudiendo traer de Google o escribir a mano (la 9), ahora en la misma sección.

1. **Un camarero ve los botones del logo y del color, y no puede usarlos.** «Tu marca» sale a cualquiera, con «Subir un logo» y «Guardar este color». Si lo toca, el servidor le dice «Esto no está en tu acceso». No se guarda nada, pero no debería verlo.
2. **Uber Eats, el teléfono de ayuda y «Cuándo suena el móvil» no salen en el buscador.**
3. **Buscar «impresora», «Bizum» o «reservas» en Ajustes no encuentra nada**: están en Estook TPV, y Estook no lo dice.
4. **El idioma se elige y no cambia nada.**
5. **Uber Eats se conecta en dos sitios**, y Glovo solo en el TPV.
6. **Estook TPV sale dos veces**: el botón de arriba y la sección Conexiones.
7. **«Desde cuánto avisa una subida de precio» es de todo el local**, y está entre los avisos de cada persona: quien lo cambia creyendo que es suyo se lo cambia a todos.
8. **«Tu carta» es un interruptor y un botón que lleva a otro sitio.**
9. **La dirección se cambia en dos sitios**: «Datos del local» y «Dónde está tu local».
10. **Con Esencial y en Pausa sale «Facturación»**, y dentro solo dice que es de Pro.
11. **Nada dice qué falta.** Hay que entrar en cada sección para saber si está hecha. En el TPV sí: cada fila lleva a la derecha cómo está.
12. **Si Uber Eats suelta la tienda, nadie se entera.** Cuando otro programa se la queda, o se quita en Uber, Estook borra la conexión: en Conexiones vuelve a salir «Entrar en Uber Eats», sin avisar y sin decir desde cuándo no entran pedidos.
13. **El alta dice «se añade desde Ajustes»** al preguntar cuántos locales hay, y en Ajustes no se puede.
