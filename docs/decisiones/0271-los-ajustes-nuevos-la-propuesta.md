# 0271 · Los Ajustes nuevos: la propuesta

**1 de enero de 2027. Aprobada por Richi, con cambios, y construida en la [0272](0272-los-ajustes-nuevos.md)**, que dice lo que contestó y lo que quedó distinto. Es el bloque 3 de [la pausa](0270-la-pausa-del-1-ene.md). La maqueta está en [`los-ajustes-nuevos.html`](../maquetas/los-ajustes-nuevos.html) y lo que hay hoy, uno a uno, en [los ajustes de hoy](../los-ajustes-de-hoy.md).

**Rediseñar cambia el aspecto, no lo que hace**: no se pierde ningún ajuste. La maqueta lleva, en «Antes y ahora», de dónde sale y dónde queda cada uno.

## 1 · Qué cambia

**Tres grupos, de lo tuyo a lo de todos:**

| Grupo                       | Secciones                                                                                          | Quién las ve                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Tú**                      | Tu cuenta · Pantalla · Avisos                                                                      | Todos                                            |
| **El local**, con su nombre | Datos y marca · Fichajes · Costes y objetivos · Ventas y canales · Facturación · Cobro con tarjeta | Quien lleva el local. Las dos últimas, Dirección |
| **Tu empresa**              | Plan y locales · Empresa y seguridad                                                               | Dirección y quien administra la cuenta           |

**Tres cosas nuevas:**

1. **De un vistazo.** Lo primero que se ve: cuántas cosas están listas, qué te toca a ti y qué está en marcha sin que hagas nada (la revisión de la tarjeta, que Glovo active la tienda). A un empleado no le sale.
2. **Cada cosa dice cómo está**, sin entrar: Listo, Falta, En marcha o Revisar. Estook TPV ya lo hace a su manera: «1 aviso», «Sin alta».
3. **El buscador encuentra también lo que está en otro sitio.** «Impresora» enseña «Impresoras y cajón · Estook TPV › Ajustes» y lleva allí.

## 2 · Qué se junta, qué se mueve y qué sobra

| Hoy                                                                   | Queda                                                                                      | Por qué                                                                                                    |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| «Tu local», con ocho tarjetas                                         | Cuatro secciones cortas: Datos y marca, Fichajes, Costes y objetivos, Ventas y canales     | El logo estaba entre las pausas y los menús                                                                |
| La contraseña, el PIN, el doble factor y las sesiones, en una tarjeta | Una fila cada una                                                                          | Se ve qué tienes puesto y se abre solo eso                                                                 |
| «Desde cuánto avisa una subida de precio», entre tus avisos           | Costes y objetivos                                                                         | Es de todo el local: quien lo cambiaba creyendo que era suyo se lo cambiaba a todos                        |
| Estook TPV, dos veces: el botón de arriba y Conexiones                | Una, la primera de Ventas y canales, con su color                                          | Cada cosa en un solo sitio. **Lo aprobó Richi en la [0120](0120-estook-tpv-es-de-pro.md): se le pregunta** |
| «Conexiones»                                                          | Ventas y canales, con la carta online, los pedidos online, Uber Eats, Glovo y las reservas | Todo por donde entra una venta, junto. Los que se configuran en otro sitio llevan a él                     |
| «Tu carta»: un interruptor y un botón que lleva a otra pantalla       | El interruptor de los menús del día, en Ventas y canales                                   | Era una tarjeta entera para irse                                                                           |
| «Facturación» en Esencial y en Pausa, que solo decía «es de Pro»      | No sale                                                                                    | Nadie ve lo que no es suyo. Quien ya facturó con Pro la sigue viendo, para sus documentos                  |
| «Suscripción» y «Organización»                                        | «Plan y locales» y «Empresa y seguridad»                                                   | Dicen qué hay dentro. «Añadir un local» tiene ya su sitio (bloque 4)                                       |
| El idioma                                                             | No sale hasta que funcione. **Se le pregunta**                                             | Se elige catalán y la app sigue en castellano                                                              |

**No se toca**: los ajustes de Estook TPV (su diseño está aprobado), Carta online, Pedidos online ni Configurar del APPCC. Se encuentran desde aquí, y se ajustan donde están.

## 3 · Qué sale en cada plan

| Sección              | Gestión                    | Esencial                        | Pro | Pay | Pausa          |
| -------------------- | -------------------------- | ------------------------------- | --- | --- | -------------- |
| Tu cuenta y Pantalla | Sí                         | Sí                              | Sí  | Sí  | Sí             |
| Avisos               | Sí                         | Sí                              | Sí  | Sí  | Para mirar     |
| Datos y marca        | Sí                         | Sí                              | Sí  | Sí  | Para mirar     |
| Fichajes             | Sí                         | Sí                              | Sí  | Sí  | Para mirar     |
| Costes y objetivos   | Sí                         | Sí                              | Sí  | Sí  | Para mirar     |
| Ventas y canales     | La carta y los menús       | «Conecta tu TPV», carta y menús | Sí  | Sí  | Para mirar     |
| Facturación          | No, salvo que ya facturara | No, salvo que ya facturara      | Sí  | Sí  | Para consultar |
| Cobro con tarjeta    | No                         | No                              | No  | Sí  | No             |
| Plan y locales       | Sí                         | Sí                              | Sí  | Sí  | Sí             |
| Empresa y seguridad  | Sí                         | Sí                              | Sí  | Sí  | Para mirar     |

«Conecta tu TPV» y «Estook TPV» **no salen nunca juntos**.

## 4 · Qué se ha copiado de las grandes, y qué no

Mirado el 1-ene en su documentación:

| De quién    | Qué hace                                                                                                                                                                                                                                                                    | Aquí                                                                                               |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Stripe**  | Tres grupos: lo personal, la cuenta y cada producto ([guía](https://docs.stripe.com/dashboard/basics))                                                                                                                                                                      | **Se copia**: tú, el local y la empresa                                                            |
| **Notion**  | Separa tu cuenta del espacio de todos, y eso solo lo ven sus dueños ([guía](https://www.notion.com/help/workspace-settings))                                                                                                                                                | **Se copia**: un empleado ve tres secciones, todas suyas                                           |
| **Shopify** | Una lista larga, con permiso página a página ([guía](https://help.shopify.com/en/manual/your-account/users/roles/permissions/settings-permissions))                                                                                                                         | Los permisos, sí. **La lista larga, no**                                                           |
| **Square**  | Los aparatos, aparte de los datos del negocio ([guía](https://squareup.com/help/us/en/article/8339-set-up-device-codes))                                                                                                                                                    | **Ya es así**: impresoras y aparatos están en Estook TPV                                           |
| **Toast**   | Se copian los ajustes de un local a otro ([guía](https://doc.toasttab.com/doc/platformguide/platformSettingsCopyCopyingSettings.html)), pero hay que «publicar» los cambios ([guía](https://doc.toasttab.com/doc/platformguide/publishingChangesForMultipleLocations.html)) | Copiar de un local a otro, sí, en el bloque 4. **«Publicar», no**: aquí se guarda y ya está puesto |
| **Apple**   | Pocos ajustes y buenos valores de fábrica; lo de una tarea, en su pantalla ([guía](https://developer.apple.com/design/human-interface-guidelines/settings))                                                                                                                 | **Se copia**: lo de la carta se ajusta en Carta                                                    |

## 5 · Lo que tiene que decir Richi

1. **¿Se quita «Idioma» hasta que funcione?** Se recomienda que sí.
2. **¿Se quitan «Logo y color» a los empleados?** Hoy ven el botón, lo tocan y les dice que no pueden. Se recomienda que sí.
3. **¿Estook TPV, una sola vez, dentro de Ventas y canales?** Quita el botón de arriba que aprobó en la 0120. Se recomienda que sí.
4. **¿Que Glovo se conecte también desde Estook**, como Uber Eats? Hoy el servidor solo lo deja desde la caja. Se recomienda que sí: lo hace el dueño desde su móvil.

Y **si la maqueta vale**, o qué cambiaría.

## 6 · Lo que hay que cuidar al construir

- **Las direcciones de antes siguen llevando a su sitio.** Van escritas en avisos y correos ya enviados: están todas en [los ajustes de hoy](../los-ajustes-de-hoy.md), apartado 5, y una prueba las recorrerá.
- **Las frases que nombran una sección** («Se hace en Ajustes › Suscripción») cambian con ella: unas sesenta, en la app, el TPV y el servidor.
- **«De un vistazo» tiene que salir al momento**: lee el estado de varias cosas, y se pide de una vez, no de una en una.
- **Lo de «desde cuándo está desconectado Uber Eats»** hay que empezar a guardarlo: hoy, si la tienda se suelta en Uber, Estook borra la conexión y nadie se entera. Lleva su migración y su aviso.
- **Un plan por local** (bloque 4): qué sale se decide por el plan de ese local, no por el de la empresa.

## 7 · Lo que decidió la IA

- **El grupo del local lleva su nombre** («La Marina»), no «Tu local»: con tres restaurantes se ve en cuál estás tocando.
- **Las filas se abren encima**, en una ventana, y no en otra página: al guardar sigues donde estabas.
- **Lo que depende de otros no cuenta como tarea tuya.** La firma ante Hacienda sí, porque es del titular.
- **En Pausa se ve todo, y solo se cambia lo tuyo para entrar, la pantalla y el plan.** Es lo que ya deja el servidor.
