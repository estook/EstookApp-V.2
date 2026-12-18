# ESTADO DEL PROYECTO

Última actualización: 18 de diciembre de 2026 · **En producción todo hasta la #294** (la carta online, la 0194, y los avisos al momento; **170 migraciones** y la API desplegada, comprobado el 18-dic). **En su PR, lo que vio Richi en la carta online** (la 0195, sin migración). **Lo siguiente** (apartado 3): la 1 · 4 con Glovo · 2, Servicio y Negocio y **la auditoría de Estook TPV, antes de Pay · 2**; la Auditoría 2, al final. **Sus pruebas, en una sola ronda** ([todas en orden](docs/pasos/todas-las-pruebas-en-orden.md)).

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); qué existe en la app y qué no, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md); **lo que decía antes, entero**, en [la historia](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe lo último, **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **M12 · La carta online** ([0194](docs/decisiones/0194-la-carta-online.md); la 0185, apartado 6): **en producción** (#294, la 0170 migrada, 18-dic). **Lo que vio Richi** ([0195](docs/decisiones/0195-la-carta-online-el-menu-y-el-logo.md)), **en su PR** (rama `la-carta-online-el-menu-y-el-logo`, sin migración): el menú del día aparte, con sus dos botones y sus títulos; su nombre en inglés; el logo apaisado entero; la foto del plato abierto; y el logo en la pestaña. **Falta**: fusionar, desplegar la API y probar la 72 y la 73. **Pregunta para Richi**: la letra de la Clásica (0194, apartado 4, punto 9).
- **Los avisos de las plataformas, al momento** ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md), apartado 6; lección 341): **en producción** (#293, sin migración; la API desplegada el 18-dic). Lo que vio Richi el 18-dic: el pedido nuevo de Uber no avisaba hasta recargar (la caja no recibía el toque) y el «listo» de la cocina llegaba a Uber casi un minuto tarde. **Arreglados los dos.** Que el pedido no se acabe en la página de Uber no es de Estook: se le pregunta a Uber. **Falta**: probarlo (la 71).
- **M29 · 2 · 3 · Lo vendido por las plataformas** ([0193](docs/decisiones/0193-lo-vendido-por-las-plataformas.md)): **en producción** (#290, la 0169 migrada y la API desplegada; comprobado el 18-dic: 169 migraciones, la API con todo lo de `main`). El plato de Uber y Glovo baja del almacén; el cancelado, en rojo en la cocina y con su hoja en la caja; y **Cierres de caja y Ventas, rehechas como la maqueta v3** (la 0193, apartado 8). **Falta**: probarla en IKATZ (la 70, desde el paso 5).
- **M29 · 2 · Uber Eats en Carta online** ([0192](docs/decisiones/0192-m29-2-uber-eats-en-carta-online.md)): **en `main`** (#287), **la 0168 migrada** y la carta de IKATZ subida a la tienda de prueba (17-dic). **Y lo que vio Richi**, también en `main` (#288, sin migración; la 0192, apartado 5): el mismo «te quedan» en la ficha y en Carta online (con el envase), la ficha que dice el precio con la regla, y «Foto pequeña» para las fotos de menos de 320 px. **Falta**: la parte 4 (las ofertas, cuando Uber conteste); la 3 es lo vendido por las plataformas.
- **La Carta en su sitio** ([0190](docs/decisiones/0190-la-carta-en-su-sitio-y-a-domicilio.md)): **entera en `main`** (#280 a #286), la 0167 migrada. **Falta**: desplegar la API, si no está, y probarla (la 67 y la 68).
- **Las maquetas aprobadas y sin construir**: Glovo, de la 0190 (puesto 4).
- **Conectar Uber sin quedarse atascado** ([0189](docs/decisiones/0189-conectar-uber-sin-quedarse-atascado.md)): en `main` (#278 y #279) y **la API desplegada** (16-dic, con todo lo de `main`; el despliegue que falló fue por escribir «publicar» en vez de «desplegar»). La tienda de prueba, conectada. **Falta** (Richi): volver a pausar con el aviso nuevo y contestar al caso de Uber antes del 18-dic. «Quitar el retraso», sin programar (0183): se pregunta a Uber.
- **El orden del 15-dic** ([0188](docs/decisiones/0188-el-orden-del-15-dic.md)): en `main` (#277), sin migración: la ronda única de pruebas y el rojo de `bd:comprobar-api` (22 categorías → 26), con su prueba. Su orden lo cambia la 0190.
- **Cobrar primero** ([0187](docs/decisiones/0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md)): en `main` (#276), sin migración, con la API que conoce sus comandos (`bd:comprobar-api`, 14-dic). Sus respuestas, dadas (14-dic): el encargo por teléfono se sigue cobrando después, y M29 · 2 se adelanta. **Falta**: probarlo, en la ronda (A, B y E).
- **El IVA de cada plato · 1 · 3 · El almacén** ([0185](docs/decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 11): en `main` (#275), **la 0165 migrada y la API desplegada** (comprobado el 14-dic: 165 migraciones; la API, todo lo de `main`). **Falta**: probarla en IKATZ ([sus pasos](docs/pasos/pasos-del-almacen-en-tres-grupos.md), desde el 5) y mirar lo que decidió la IA (apartado 11, del 21 al 27).
- **Tres fallos ocultos** ([0186](docs/decisiones/0186-tres-fallos-ocultos-y-el-efecto-rebote.md)): en `main` (#274), sin migración. **Falta**: desplegar la API, si no está, y probarlo en IKATZ ([sus pasos](docs/pasos/pasos-de-los-tres-fallos-ocultos.md), del 4 al 8).
- **El IVA de cada plato · 1 · 2 · El IVA por modo**: en `main` (#273), **la API desplegada** (`bd:comprobar-api`, 13-dic: 160 consultas y 441 comandos) y **la caja 1.11.0 publicada** (13-dic). El IVA del papel, en dos líneas por letra (Richi, 13-dic: «como mejor quede y más profesional»). **Falta**: probarla en IKATZ ([sus pasos](docs/pasos/pasos-del-iva-por-modo.md), del 5 en adelante).
- **El IVA de cada plato · 1 · 1 · Qué es cada plato**: en `main` (#272), **la 0163 y la 0164 migradas y la API desplegada** (comprobado el 13-dic: 164 migraciones, 160 consultas y 441 comandos). **Falta**: que Richi la pruebe en IKATZ ([sus pasos](docs/pasos/pasos-de-que-es-cada-plato.md), del 5 al 8).
- **M29 · Glovo · 1 · Los pedidos** ([0184](docs/decisiones/0184-m29-glovo-los-pedidos.md)): en `main` (#271), **la 0162 migrada y la API desplegada** (`bd:comprobar-api`, 13-dic: 160 consultas y 440 comandos). **Queda a medias, pendiente de Glovo**: probarla cuando Glovo dé el acceso de integrador ([sus pasos](docs/pasos/pasos-de-glovo.md), del 6 en adelante). **El botón «Reimprimir»**, que no se puso: Richi dijo sí el 13-dic, y va en la entrega 1 de la 0185.
- **M29 · 1 · 2 · Uber Eats, los pedidos** ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md)): en `main` (#266), **la 0161 migrada y la API desplegada** (12-dic), con sus retoques (#267). **Queda a medias**: **conectar ya** la tienda de prueba que Uber dio el 13-dic (la ronda, G1; [sus pasos](docs/pasos/pasos-de-uber-eats.md), el 7) y probarla (del 8 al 11, la ronda G2); hasta entonces, la entrega no está cerrada. **Conectada el 16-dic** (0189).
- **Uber, lo de Richi** (12-dic): `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET` **puestos** en Supabase; **la tienda de prueba, pedida** a su soporte («Test Entities» da `PERMISSION_DENIED`). **Uber contestó el 13-dic**: la tienda «Estook Test Restaurant», unida al Client ID de Estook, con su cuenta y contraseña en el correo de Richi (**nunca en el repositorio ni en el chat**: en su gestor de contraseñas). No hay cliente de prueba: el pedido se hace como dice su guía «Testing Orders», leída el 15-dic (la ronda, G2). **El caso se puede reabrir hasta el 18-dic.**
- **M29 · 1 · 1 · Para llevar del local**, en `main` (#264, [0181](docs/decisiones/0181-m29-1-1-para-llevar-del-local.md)), migrada y **con la API desplegada** (`bd:comprobar-api`, 12-dic). **Falta**: probarla en IKATZ ([sus pasos](docs/pasos/pasos-de-para-llevar-del-local.md), del 4 al 10).
- **La caja 1.10.0**, en `main` (#263, [0179](docs/decisiones/0179-la-caja-1-10-0-impresoras-de-todas-las-marcas.md)): falta la prueba 51, con la Epson del amigo ([sus pasos](docs/pasos/pasos-de-la-caja-1-10-0.md)).
- **Propuesta sin construir**: las mesas compartidas sin internet ([0172](docs/decisiones/0172-la-web-primero-el-aviso-de-version-y-sin-internet.md)).
- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google».

---

## 1 · Dónde estamos

|            |                                                                                                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`main`** | Todo fusionado hasta la **#294** (18-dic). Lo de cada entrega, en [el mapa](docs/MAPA-de-modulos.md) y [la historia de los módulos](docs/historia-de-los-modulos.md); el camino, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md) |
| **Base**   | Supabase, **168 de 168** migraciones (hasta la 0168, comprobado el 17-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                                                                           |
| **API**    | Desplegada el 16-dic con todo lo de `main` (GitHub, «Desplegar la API», en verde). La última lectura con `bd:comprobar-api`, el 14-dic: 160 consultas                                                                                    |
| **Sitio**  | `estook.com` (la web nueva), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar                                                                              |
| **GitHub** | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                                                                                             |
| **Copias** | Cada lunes, la base entera y los ficheros, cifrada y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md))                                                                                                         |

---

## 2 · Lo que es de Richi

**Ahora:**

- **IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso y los proveedores ya dan sus API. Giulietta (M28) es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173). Los textos legales ya lo nombran a él (`apps/web/src/Legal.tsx`). **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Pay · 2 y el piloto (0161).

1. **La carta online** (0194 y 0195): fusionar la PR de la 0195 (sin migración), desplegar la API y probarla en IKATZ ([la 72](docs/pasos/pasos-de-la-carta-online.md), desde el 5, y [la 73](docs/pasos/pasos-del-menu-y-el-logo-de-la-carta.md)); y decir qué letra quiere para la Clásica.
2. **Los avisos de las plataformas, al momento** (0183, apartado 6): en producción (#293, la API desplegada el 18-dic); probarlo; y preguntar a Uber cómo se acaba un pedido de prueba ([sus pasos](docs/pasos/pasos-de-los-avisos-al-momento.md), la 71).
3. **Lo vendido por las plataformas** (0193): en producción (#290; la 0169 migrada y la API desplegada, 18-dic). **Falta** probarla en IKATZ ([sus pasos](docs/pasos/pasos-de-lo-vendido-por-las-plataformas.md), la 70, desde el 5).
4. **Los tres caminos** (0190, parte 3): fusionada (#286) y la 0167 migrada. **Falta** probarla en IKATZ ([sus pasos](docs/pasos/pasos-de-los-tres-caminos.md), la 68, desde el 5).
5. **Uber Eats en Carta online** (0192): en producción y probada en parte (17-dic). **Falta**: desplegar la API con la #288 y su paso 11; ponerle a las croquetas una foto de 320 px o más; y mandar a Uber, antes del 18-dic, el correo de las ofertas ([sus pasos](docs/pasos/pasos-de-uber-en-carta-online.md), la 69).
6. **Los tipos de bebida**: fusionados y **la 0166 migrada** (comprobado el 16-dic: 166 migraciones). **Falta** desplegar la API, si no está, y probarla en IKATZ ([sus pasos](docs/pasos/pasos-de-los-tipos-de-bebida.md); la 67, que se lleva la 66). Su paso 10 («Monta tus bebidas», como hoy) ya no vale con la parte 3: en su lugar, el 12 de la 68.
7. **Volver a pausar la tienda de Uber** y copiar el aviso entero si falla; **contestar al caso de Uber antes del 18-dic** con ese aviso y la pregunta de cómo quitar el retraso (el texto, en la 0189, apartado 5).
8. **La ronda única de pruebas** ([todas en orden](docs/pasos/todas-las-pruebas-en-orden.md), la 64): junta qué es cada plato, el IVA por modo, el almacén, tres fallos ocultos, para llevar del local, cobrar primero y Uber, sin repetir pasos. Y, al final de la ronda, mirar lo que decidió la IA en cada una.
9. **Uber, dos cosas de la maqueta** que Uber no deja hacer (0183, apartado 3, puntos 6 y 8): «Esperando al repartidor» con «Pedido recogido», y el retraso que no se quita antes de su hora. «Verify Integration», al final.
10. **Glovo (M29)**: fusionado, migrado y desplegado (pasos 1 a 5, hechos). **Falta**, cuando Glovo dé el acceso de integrador (pedido con las direcciones de los avisos, `/api/glovo/pedido`, `/recogido` y `/cancelado`; **sin respuesta el 13-dic**), del 6 en adelante ([sus pasos](docs/pasos/pasos-de-glovo.md)). **Just Eat se queda en Próximamente** y fuera del tablero: el pedido se acepta en su tablet ([lo investigado](docs/legal/lo-investigado.md), F5). Solo se le pregunta, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin ella.
11. **El ticket sin internet** (0159): falta **la prueba 49** (con su paso 10, sin internet) y **la 48**. Y **la prueba 47** (M20C · 1). De la Auditoría 3, **las 44 y 46**. Siguen pendientes de la 27 a la 43, cada una con sus pasos en [`pruebas-pendientes.md`](docs/pruebas-pendientes.md); **quedan también la 5 (sin internet) y la 6 (el local del amigo, [sus pasos](docs/pasos/pasos-en-el-local-del-amigo.md))**; la 4 espera a la impresora.
12. **Estook Pay con Tapaya** ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)): **negociar la tarifa** (la oferta de precio de verdad se crea con lo acordado) y la prueba con el móvil de su madre. En su panel, solo «Plugin» y los logos y el naranja en «App Theme».
13. **Contestar lo que quedó de la pausa del 8-nov** (0142, sección 8): los cambios que la IA hizo a la maqueta sin preguntar. Poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase. **Y cuánto dura el logo al abrir Estook** (0130).

**Con fecha o con condición:**

| Qué                                                                                                                                                         | Cuándo                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **La mudanza, todo junto**: Cloudflare Pages, Supabase Pro, el repositorio en privado y [cada app en su subdominio](docs/web-publica.md) (`tpv.estook.com`) | Antes del primer cliente que pague o de vender Estook TPV, lo que llegue antes                                                                   |
| **El contrato de encargado**, revisado y en el alta                                                                                                         | Antes del primer cliente que pague                                                                                                               |
| **Contratar Verifacti con la oferta de startup** (14,99 € + 1,99 € por NIF, [el precio](docs/el-precio-de-verifacti.md))                                    | Antes de pasar a real, con las once condiciones                                                                                                  |
| **La sociedad o el alta de autónomo**, y Stripe de verdad                                                                                                   | Para cobrar de verdad                                                                                                                            |
| **Las facturas de la cuota conformes a VeriFactu**                                                                                                          | Hoy, 1-ene-2027 si es sociedad y 1-jul-2027 si es autónomo. **Hacienda anunció el 5-oct pasarlo a octubre de 2028, sin BOE todavía** (Anexo 1.2) |

**Sin decidir, y es de Richi:**

1. **Fogón**: qué modelo es «el grande» (con el tope de 1,65 € no llega a la mitad de los 500 créditos de Pro) y si se venden créditos de más, que tendrían que subir el tope. Se decide en M22, con lo medido ([0135](docs/decisiones/0135-r4-precios-ia-y-papeles.md), [el coste](docs/coste-por-local.md)).
2. **Para Estook TPV** (Anexo, «Lo que sigue pendiente de Richi»): el soporte en horario de servicio, si el camarero cobra por defecto, y el tope de tickets dentro del precio. **Y el certificado de NO VERI\*FACTU**: Richi dijo «el gratuito»; se comprueba en la fuente oficial.
3. **Si VeriFactu se aplaza de verdad a 2028** (cuando salga en el BOE): si el orden de la 0061 se mantiene. Hasta entonces, no cambia nada.

**Cuando quiera:** las alertas de Dependabot, quitar «Automatically expose new tables» en Supabase y regenerar las claves de Google que pasaron por un chat.

---

## 3 · El siguiente paso

**El orden de la 0190**, con el cambio de la [0193](docs/decisiones/0193-lo-vendido-por-las-plataformas.md) (Richi, 17-dic: Servicio y Negocio antes de la auditoría), hasta acabar Estook TPV:

1. **La Carta en su sitio**: hecha, entera en `main` (#281 a #286).
2. **M29 · 2 · Uber Eats en Carta online** (0192): **las partes 1 y 2, en `main`** (#287 y #288); **la parte 3, lo vendido por las plataformas, en producción** (#290) (0193: que cuente entero, las comisiones como gasto, baja del almacén y el pedido cancelado); y **la 4, las ofertas de Uber**, cuando Uber conteste.
3. **La carta online** (la entrega 3 de la 0185; la [0194](docs/decisiones/0194-la-carta-online.md)): **en producción** (#294, la 0170 migrada), con sus cuatro diseños, Para llevar y el inglés; lo que vio Richi, en la PR de la [0195](docs/decisiones/0195-la-carta-online-el-menu-y-el-logo.md).
4. **La 1 · 4** (Reimprimir, y los cafés y las copas al final) y **Glovo · 2**, con la pestaña de Glovo, cuando Glovo dé el acceso.
5. **Servicio y Negocio** ([0191](docs/decisiones/0191-servicio-y-negocio-por-rehacer.md), Richi, 17-dic: **antes de la auditoría**): el inventario de cada dato, las maquetas y construirlo, por fases.
6. **La auditoría de Estook TPV**: el rediseño, M29 entero y el IVA de cada plato. **Antes de Pay · 2**: lo que toca dinero, sobre lo auditado.
7. **Estook Pay · 2** (0161), **la app de Android (T8)** y, al final, **la Auditoría 2**, Pay · 2 incluido.

**Aplazado a propósito** (la Auditoría 3, [el informe](docs/auditorias/auditoria-2026-11-27-la-auditoria-3.md)): pasar a zod 4 y a react-router 7, en una entrega propia; quitar `buscar_al_cliente` y `buscar_en_el_chat` cuando ninguna pantalla en caché las use; y leer la dirección de quien llama de la cabecera buena cuando se compruebe cómo la escribe Supabase. **Pendiente de T6 · 3**: que el asesor dé el texto de la declaración responsable (1.1) y se firme.

**Lo que decidió la IA por su cuenta**: en la carta online, en la [0194](docs/decisiones/0194-la-carta-online.md) y la [0195](docs/decisiones/0195-la-carta-online-el-menu-y-el-logo.md) (apartado 4 de las dos); en los avisos al momento, en la [0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md) (apartado 6); en lo vendido por las plataformas, en la [0193](docs/decisiones/0193-lo-vendido-por-las-plataformas.md) (apartados 5 y 8); en Uber Eats en Carta online, en la [0192](docs/decisiones/0192-m29-2-uber-eats-en-carta-online.md) (apartado 3). Todos juntos, en [lo que decidió la IA](docs/lo-que-decidio-la-ia.md).
**Todo lo anterior**, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
