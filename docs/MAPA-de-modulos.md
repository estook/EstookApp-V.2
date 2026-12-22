# El camino · lo que queda hasta vender

> **El único sitio donde vive el orden** ([0201](decisiones/0201-el-camino-hasta-vender.md)). **Solo lo que queda**: cuando algo se
> termina, su fila sale de aquí. Rehecho el 22-dic-2026, mirando el código fila a fila; lo de antes, en
> [la historia](historia/MAPA-de-modulos-hasta-el-22-dic-2026.md).
>
> - **Qué entra en cada cosa y cuándo está terminada**: su ficha, en la parte D del [Plan](maestros/Estook-Plan-de-Desarrollo.md).
> - **Qué está a medias hoy**: [`ESTADO.md`](../ESTADO.md). **Qué existe ya**: [lo que hay en la app](lo-que-hay-en-la-app.md).
> - **Lo ya construido y sus reglas**: [las fichas de lo hecho](modulos-hechos.md).

**Cómo se avanza.** Una fila, una entrega o varias, cada una con su pull request. **Una pantalla nueva lleva su maqueta aprobada antes
del código.** No se empieza una con un fallo de la anterior. Las que esperan a una empresa de fuera no paran a las demás.

---

## 1 · Lo que queda, en orden

### A · Acabar la lista del 19-dic

Lo que pidió Richi usando la app. El detalle de cada una, en la [0199](decisiones/0199-la-lista-del-19-dic.md). **La 1, la 2 y la 3 van
seguidas** (Richi, 22-dic): las maquetas de las tres juntas, para aprobarlas de una vez, y después tres entregas, una detrás de otra,
cada una con su pull request (0201, apartado 8).

| N.º   | Qué                                              | Qué deja hecho                                                                                                                                                                                                                                                                                                         | Maqueta   | Dónde está escrito                 |
| ----- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------------- |
| **1** | **Lo que no cuadra en el almacén** (la B y la C) | Un producto en negativo dice **por qué** lo está y trae **un botón que lo arregla**; y una compra atrasada o un inventario con mesas abiertas **no cuentan dos veces**. **Y el pedido por WhatsApp, con su PDF** (0201, apartado 8)                                                                                    | Por hacer | 0199, apartado 27                  |
| **2** | **Movimientos y Ventas, aparte** (la D)          | Que lo vendido no tape lo demás en el historial del almacén; y **medir** con un local de un año qué tablas crecen y qué consultas tardan. Aquí se arregla «Tickets y facturas», que tarda medio segundo en abrir                                                                                                       | Por hacer | 0199, apartados 5 (punto 19) y 27  |
| **3** | **Equipo**                                       | Incidencias dentro de Fichajes; las propuestas de vacaciones en abiertas, en negociación y cerradas, **y poder cambiar o anular unas ya aprobadas** (hoy no puede nadie; 0201, apartado 7); «Subir una nómina», con todo el equipo mes a mes. **Y, si Richi dice que sí, el resumen de horas del mes** de cada persona | Por hacer | 0199, apartado 6; 0201, apartado 4 |
| **4** | **Los menús y el alta**                          | Descargar el menú con varios diseños y el logo del local; y el código de vendedor en su propio paso al crear la cuenta                                                                                                                                                                                                 | Por hacer | 0199, apartado 7 (puntos 23 y 25)  |
| **5** | **Revisión corta de seguridad** _(propuesta)_    | Lo construido desde el 27-nov, que fue la última auditoría: permisos, datos entre empresas y entrar con PIN. La regla es una cada cuatro entregas, y se ha pasado                                                                                                                                                      | —         | Plan, E5; 0201, apartado 7         |

### B · Servicio y Negocio

| N.º   | Qué                                 | Qué deja hecho                                                                                                                                                                                                                                                                                                      | Maqueta   | Dónde está escrito                                                   |
| ----- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------- |
| **6** | **Servicio y Negocio, por rehacer** | Entender el negocio entero sin repetir nada: el dinero, los platos, los trabajadores y **las reseñas que Fogón busca en internet** (el día 1 y cada semana, sin contestar). Y **la exportación para la gestoría**. Por fases: primero el inventario de cada dato, después las maquetas, y se construye por entregas | Por hacer | Plan, M21; [0191](decisiones/0191-servicio-y-negocio-por-rehacer.md) |
| **7** | **AUDITORÍA de Estook TPV**         | El TPV de cristal, área por área; para llevar, Uber y Glovo; el IVA de cada plato; y lo nuevo de la fila 6. **Antes de tocar el cobro con tarjeta**                                                                                                                                                                 | —         | Plan, E5; [las auditorías](auditorias/LEEME.md)                      |

### C · Cobrar con tarjeta y Android

| N.º    | Qué                                         | Qué deja hecho                                                                                                                                      | Maqueta   | Dónde está escrito                                                                    |
| ------ | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------- |
| **8**  | **Estook Pay · 2 · 2 · Vincular y cobrar**  | La primera app de Android de Estook TPV, con el cobro de Tapaya dentro: vincular el teléfono y cobrar desde la caja y desde el propio aparato       | Aprobada  | Plan, «Estook Pay»; [0161](decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)        |
| **9**  | **Estook Pay · 2 · 3 · Devolver y cuadrar** | Devolver a la tarjeta y que el cierre de caja cuadre la tarjeta cobro a cobro                                                                       | Aprobada  | Lo mismo                                                                              |
| **10** | **T8 · Estook TPV para Android, entero**    | El TPV portátil que imprime en el propio aparato, el cajón, el lector, en Google Play; y una caja Android que haga de centro del local sin internet | Por hacer | Plan, M20D; [0134](decisiones/0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md) |
| **11** | **AUDITORÍA 2**                             | Todo lo que cobra: la caja, sin internet, las apps y la facturación en sus dos formas, con Estook Pay dentro                                        | —         | Plan, E5                                                                              |

### D · Lo que le falta a un restaurante

| N.º    | Qué                        | Qué deja hecho                                                                                                                                                               | Maqueta   | Dónde está escrito |
| ------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------ |
| **12** | **APPCC**                  | Los controles de sanidad como tareas rápidas (temperaturas, limpieza, recepción…), la hoja de alérgenos y todo listo para enseñárselo a Sanidad. **Lo más grande que queda** | Por hacer | Plan, M16          |
| **13** | **La carta para imprimir** | La carta en PDF de imprenta, en cinco diseños, y el QR para la mesa                                                                                                          | Por hacer | Plan, M11          |
| **14** | **Varios locales**         | Quien lleva varios ve la lista, el resumen de todos con sus ingresos, y entra en cada uno como su gerente. Cerrar un local, y que baje la cuota                              | Por hacer | Plan, M24          |
| **15** | **AUDITORÍA 4, la última** | Entera, antes de vender                                                                                                                                                      | —         | Plan, E5           |

### E · Vender

| N.º    | Qué                                | Qué deja hecho                                                                                                                                                                                                | Dónde está escrito                              |
| ------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **16** | **Contratar solo**                 | Las facturas de la cuota de Estook, como manda la ley; que nadie encadene pruebas gratis; lo que cuesta cada cliente, en el admin; y las páginas de la web que falten                                         | Plan, M26; [la web](web-publica.md)             |
| **17** | **La mudanza y el endurecimiento** | Cloudflare y Supabase Pro, cada app en su dirección, **el repositorio en privado**, borrar solo lo que la ley manda borrar, llevarse los datos al irse, la prueba de carga y lo que cuesta de verdad un local | Plan, M27                                       |
| **18** | **El visto bueno del amigo**       | Su restaurante trabajando con Estook y Estook TPV, sin pagar. **Cuando diga que sí, se vende**                                                                                                                | Plan, M28; [las pruebas](pruebas-pendientes.md) |

---

## 2 · Lo que espera a otros

No tiene puesto: se hace cuando contesten, sin parar lo demás.

| Qué                                                                         | A quién se espera                                                                     | Dónde está escrito                                                    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Las ofertas de Uber** (2x1, tanto por ciento) desde Estook                | A que Uber conteste                                                                   | Plan, M29; [0192](decisiones/0192-m29-2-uber-eats-en-carta-online.md) |
| **Glovo**: probar los pedidos, y Glovo · 2 (la carta, el cobro y el ticket) | A que Glovo dé el acceso de integrador                                                | Plan, M29; [0184](decisiones/0184-m29-glovo-los-pedidos.md)           |
| **La tarifa de Tapaya**                                                     | A cerrar el precio con ellos (Richi). Sin eso se construye, pero no se ofrece a nadie | [0160](decisiones/0160-estook-pay-1-los-precios-y-tapaya.md)          |
| **El registro horario digital**                                             | Al BOE. A 22-dic no está publicado y no obliga                                        | [Lo investigado](legal/lo-investigado.md), D2                         |

## 3 · Cosas pequeñas, sin puesto

**No se hace ninguna sin que Richi la pida.** Están aquí para no perderlas.

| Qué                                                                                     | Cómo está                                                                                          |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Las mesas compartidas sin internet**: que cada comandero vea también las de los demás | Propuesta ([0172](decisiones/0172-la-web-primero-el-aviso-de-version-y-sin-internet.md))           |
| **La invitación**: quitar el 100 % de una cuenta                                        | Con una pregunta fiscal pendiente ([0173](decisiones/0173-los-descuentos-y-la-declaracion.md))     |
| $1                                                                                      | **Del chat al servicio**: que «se ha terminado el pulpo» se pueda marcar como agotado con un toque | Pensado (Manifiesto, 23), sin construir |

**Y de código, para cuando se toque lo suyo:** pasar a zod 4 y a react-router 7 (con `BrowserRouter`, [0008](decisiones/0008-enrutado-con-almohadilla.md)); quitar
`buscar_al_cliente` y `buscar_en_el_chat` cuando ninguna pantalla guardada las use; leer la dirección de quien llama de la cabecera
buena; las filas del «horario de siempre», que ya no cuentan (0081); `usarListaLarga` en Pedidos y Facturas cuando crezcan; que la carta online sepa lo agotado sin preguntar cada 20 segundos, si algún día pesa; y las
máquinas de GitHub en Ubuntu 26, todas a la vez y con las capturas rehechas.

## 4 · Después de vender

| Qué                                                                      | Por qué después                                                                          | Dónde está escrito       |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------ |
| **Conectar otros TPV** (el plan Esencial)                                | Hasta entonces Esencial está en «próximamente» y no se contrata. Se cobra con Estook TPV | Plan, M18                |
| **Just Eat**                                                             | Hoy obliga a seguir usando su tablet                                                     | Plan, M29                |
| **Estook TPV para iPhone y iPad**                                        | Solo si el mercado lo pide. Mientras, entran por la web                                  | Plan, M31                |
| **Lo demás de varios locales**                                           | Las visitas, el catálogo de la marca y la clasificación, cuando una cadena lo pida       | Plan, M24                |
| **Comparar tus precios con los de otros locales de Estook**, sin nombres | Hacen falta clientes suficientes para que no se sepa de quién es cada precio             | —                        |
| **El presupuesto por mes** y **la propuesta del menú del día** de Fogón  | Lo segundo necesita un local con cuatro semanas de menús                                 | Plan, M21; 0103          |
| **De las reservas**, la garantía con tarjeta y el botón de Google        | La primera necesita Estook Pay; el segundo, hacerse socio de Google                      | [M32](modulos-hechos.md) |

## 5 · Lo que no se hace

Para que nadie lo vuelva a proponer sin saberlo. Si algún día vuelve, vuelve con su decisión.

| Qué                                                                                                                                                                                                  | Cuándo y por qué                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Avisos por WhatsApp o SMS**                                                                                                                                                                        | 24-nov y 22-dic. Están la campana, el móvil y el correo. Mandar el pedido por WhatsApp sí, y ya funciona                                               |
| **Fogón 2**: «¿cuánto preparo mañana?», la previsión de ventas, el análisis de cada cierre                                                                                                           | 22-dic. No es rentable y complica la app                                                                                                               |
| **Contestar reseñas**, y la API de Google para reseñas (Business Profile)                                                                                                                            | 22-dic. Copiar y pegar no ahorra nada. Fogón las lee en internet                                                                                       |
| **Equipo**: festivos de cada pueblo, bolsa de horas, cambiar un turno con un compañero, fichar solo en los aparatos del local, contratos con fechas que manden, unir dos personas que son la misma$1 | 22-dic. Mucha complicación para lo que ayuda (0201, apartado 4)                                                                                        |
| **Del chat**: llamadas, un canal de toda la cadena, y hablar con el proveedor                                                                                                                        | 22-dic (0201, apartado 7). El proveedor, por WhatsApp o por correo                                                                                     |
| **Calendario**: arrastrar para crear turnos, plantillas, recordatorios que se repiten, suscripción, la historia del Tablón                                                                           | 22-dic (0201, apartado 7). Está «Copiar la semana anterior»; las limpiezas, en APPCC                                                                   |
| **Cuaderno, Estook Pulse, Negocio › Costes, Calendario › Tareas y la API pública**                                                                                                                   | 11-nov ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md)). Lo que valía está en el Tablón, las notas del Calendario, Ventas, Consumo y el APPCC |
| **El modo cocina de Escandallos** y **el aprovechamiento**                                                                                                                                           | 16-oct (0090) y 22-nov ([0150](decisiones/0150-fuera-el-aprovechamiento.md))                                                                           |
