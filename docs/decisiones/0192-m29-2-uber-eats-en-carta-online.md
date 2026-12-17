# 0192 · M29 · 2 · Uber Eats en Carta online: la carta, lo agotado y el horario

**Fecha:** 17 de diciembre de 2026
**Estado:** **hecha, en su PR** (rama `m29-2-uber-en-carta-online`, **migración 0168**).
**Sale de:** la [0190](0190-la-carta-en-su-sitio-y-a-domicilio.md), apartados 4 y 8, con su maqueta aprobada
([`la-carta-en-su-sitio-y-a-domicilio.html`](../maquetas/la-carta-en-su-sitio-y-a-domicilio.html), escenas
«Uber Eats», «Traer», «Subir» y «Móvil»), y las respuestas de Richi del 17-dic (apartado 2).
**Lo de Uber**, leído en su documentación oficial: [lo investigado](../legal/lo-investigado.md), F7.

## 1 · Qué hace

En **Carta › Carta online**, una pestaña **Uber Eats** (sale solo con la tienda conectada en Estook TPV):

1. **La lista**, por secciones: un interruptor por plato (va a Uber o no), su precio en sala, **su precio en
   Uber** (la regla del tanto por ciento; o uno fijo, escrito en la lista, en naranja), **lo que te queda**
   (el precio menos la comisión), su IVA de llevar y cómo está ahora: Subido, Sin subir, Agotado o Fuera.
2. **«Subir a Uber Eats»**, a mano, con los cambios que faltan; la hoja dice cuáles (nuevo, precio, sale,
   otro, horario), avisa de lo que sube sin foto y sube la carta entera (`PUT …/menus`).
3. **La primera vez, «Trae tu carta de Uber Eats»**: Estook lee la carta que ya hay en Uber
   (`GET …/menus`) y la junta con la suya por el nombre; lo dudoso, en ámbar, se elige a mano.
4. **Lo agotado, al momento**: agotar o volver a vender un plato en Estook o en la caja se lo dice a Uber
   (`POST …/menus/items/{id}`), sin subir nada. Si Uber no contesta, lo vuelve a intentar el reloj.
5. **La comisión, a la vista y sin cambiarla** («Uber se lleva un 30 % · se cambia en Estook TPV»).
6. **El horario en Uber**, en Estook TPV › Ajustes › Integraciones, plegado en la tarjeta de Uber
   ([su maqueta](../maquetas/m29-2-el-horario-en-uber.html)): «Usar el horario de Google» (de serie) o el
   tuyo, con uno o dos turnos por día. Sube con la carta: Uber saca el horario de la tienda de ella.

## 2 · Lo que respondió Richi (17-dic)

- **Las partes**: «Juntar la 1 y la 2»: esta PR lleva la pestaña, traer, subir, lo agotado, la comisión y el
  horario. **La parte 3** (el plato del pedido de Uber, que baja del almacén) va en la PR siguiente; **la
  parte 4** (las ofertas), cuando Uber conteste.
- **La comisión**: «Sí, así»: en la caja «Precio en Uber», y «te quedan X €» bajo cada precio.
- **Las ofertas**: se escribe a Uber (lo manda Richi, en el caso abierto que se cierra el 18-dic) con dos
  preguntas: qué permiso pide `POST /v1/delivery/stores/{store_id}/promotion`, y cómo llega un 2x1 en el
  pedido. Hasta entonces, **[VERIFICAR]**: no se programa.
- **El horario**: en Integraciones, con «Usar el horario de Google» que, encendido, deja los días opacos;
  apagado, cada día es tuyo. «Hay que dar libertad siempre, pero con un orden.»
- **Las maquetas**: «Sí, las dos» (la del horario, nueva; y la aprobada, con la comisión y «te quedan»).

## 3 · Lo que decidió la IA, para que Richi lo mire

1. **El plato es el mismo en Uber**: su `id` y su `external_data` en Uber son el id del plato de Estook. Así
   el pedido de Uber trae el plato (para la parte 3) y lo agotado se manda a ese plato.
2. **El IVA de cada plato**, el de llevar de su tipo (10 % la comida, 21 % los refrescos y el alcohol). **Las
   opciones** llevan el más alto de los platos que las usan: un grupo es uno solo en Uber.
3. **La regla del precio vale también para las opciones que suman** (un extra de 1 € con +15 % sube a
   1,20 €, redondeado). **Las opciones que restan no van**: Uber no deja precios negativos.
4. **Al traer la carta**: lo de Estook que no estaba en Uber queda **Fuera** (la carta de Uber sigue como
   estaba); lo de Uber que no está en Estook **se crea** sin precio de sala, con el de Uber fijo, **en la
   sección que tiene en Uber** (que se crea si no la hay). La foto de Uber no se trae.
5. **«Empezar de cero»**: todo lo de la carta va, con la regla.
6. **Las fotos** van firmadas 30 días: Uber las descarga al subir. **No se manda `in_store_price`**: el precio
   de sala no es de Uber.
7. **Lo agotado sin fecha** va hasta 8 640 000 000, el «sin fecha» del ejemplo de Uber; **volver a vender**,
   con un momento pasado (nulo o pasado: «se vende», dice Uber).
8. **Sin horario no se sube**: Uber no abriría la tienda nunca. El turno que pasa de medianoche se parte en
   dos días, porque Uber pide cada turno dentro de su día («finishes at 23:59»).
9. **El horario de Google se guarda por tramos** (`local.google_tramos`, la migración 0168) cuando se lee la
   ficha: antes se pedía y no se guardaba. **Llega la próxima vez que se lea** (el reloj, cada 3 días, o
   Ajustes › Tu local); hasta entonces «Usar el horario de Google» dice que el local no está en Google.
10. **Lo agotado se copia en la fila de Uber del plato** al marcarlo: el reloj trabaja como el sistema y no
    lee los agotados del local, que son de su gente.
11. **Lo que deja cada plato en Uber** (Escandallos) usa la misma regla del precio: si no, decía una cosa en
    Escandallos y otra en Carta online (el efecto rebote).
12. **Sin la migración 0168, nada se rompe** (lección 225): la pestaña no sale, lo agotado y Ajustes van como
    hoy y el reloj late. Lo mira `la-carta-en-uber-antes-de-migrar.prueba.ts`.
13. **Glovo** tendrá su pestaña con Glovo · 2; **las ofertas**, con la respuesta de Uber.

## 4 · Lo que se tocó y se miró (el efecto rebote)

- **Lo agotado** (`marcar_agotado`, `quitar_agotado`): se manda a Uber después de avisar al equipo; si Uber
  falla, se apunta y no para a quien lo marca. El recordatorio «Quítalo también de tu TPV» deja de nombrar
  Uber Eats solo cuando la carta está subida por Estook.
- **El reloj de Uber** (`repasarUber`): además repasa lo agotado que Uber no sabe; un fallo ahí no para lo
  demás.
- **La ficha de Google** (`ponerLaFicha`): guarda los tramos solo si la columna existe.
- **Escandallos**: el precio de Uber con la regla, leída solo si el local vende en Uber (la sala y la caja
  también leen esa cuenta).
- **Integraciones** de la caja: lleva el horario; una API de antes no lo manda y la tarjeta sale como hoy.

## 5 · Lo que vio Richi en IKATZ (17-dic), y su arreglo

Con la #287 en producción, Richi subió la carta de IKATZ a la tienda de prueba. Todo funcionaba, salvo:

1. **Dónde se mira**: los pasos decían Uber Eats Manager, y no. La guía de la carta de Uber: con la cuenta
   de prueba se entra en **Uber Eats**, donde solo el desarrollador ve su tienda de prueba. Sin crear
   «Test Entities». Corregido en sus pasos (el 8).
2. **Dos sitios para el precio de Uber**: la ficha del plato y la columna «En Uber». **Son el mismo dato**
   (el precio por canal, 0086, como dijo la 0190), y se queda así. Pero la ficha decía «Igual que sala»
   aunque la regla subiera el precio, y su «te quedan» (13,20 €) no cuadraba con el de Carta online
   (13,30 €), que se olvidaba del envase. **Ahora las dos usan las mismas cuentas del dominio**
   (`precioEnLaPlataforma` y `loQueTeQueda`, con la comisión y el envase), y `mi_carta` lleva la regla.
3. **Las croquetas, sin foto en Uber**: su foto mide 480 × 269 px y Uber pide 320 como mínimo. La 0190 decía
   que una foto pequeña avisa, y solo avisaba la que faltaba. **Ahora la lista la mide** (en el navegador,
   con la foto que se sube) y dice «Foto pequeña»; la hoja de subir las cuenta con las que faltan.
4. **La portada de la tienda** no se puede poner por la API (de la tienda solo se escriben el contacto,
   la dirección y las instrucciones de recogida, según la guía de tiendas de Uber): la pone Uber.
5. **El horario cambiado en la caja** no llega a Uber hasta pulsar «Subir a Uber Eats», como se aprobó.
   Se vio en la tienda: Richi abrió el jueves a las 19:00 en la caja (guardado), no lo subió, y Uber seguía
   con las 20:00.
6. **Mirado en la tienda de prueba** (17-dic, con la cuenta de Richi en el navegador de la app): la carta
   de IKATZ con sus secciones, sus precios (los fijos, como el Parmentier a 12,00 €), sus descripciones y
   sus fotos, salvo las croquetas; la tienda en Torrelodones (la hora es la de España); y la portada, una
   foto de Uber, no de Estook.
7. **Los gastos de envío los pone Uber**: «dynamic based on market conditions», dice su página de precios
   para restaurantes (lo investigado, F7). El local no los pone ni hay API para ello; solo podrá pagarlos
   con una oferta de envío gratis (`FREE_DELIVERY`, en la API de ofertas: la parte 4).

## 6 · Las pruebas

- `packages/dominio/src/la-carta-en-las-plataformas.prueba.ts` (el precio, el horario, juntar por el nombre
  y los cambios), `servidor/infraestructura/uber-la-carta.prueba.ts` (lo que se manda a Uber),
  `base-de-datos/pruebas/la-carta-en-uber.prueba.ts` (todo el camino con la base de verdad) y
  `la-carta-en-uber-antes-de-migrar.prueba.ts`.
- `pruebas/e2e/la-carta-en-uber.spec.ts`: el horario en la caja, traer la carta, la lista y subirla, en el
  ordenador y en el móvil.
