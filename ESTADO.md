# ESTADO DEL PROYECTO

Última actualización: 14 de diciembre de 2026 · **En `main` todo hasta la #275** (el almacén, migrado y desplegado). **Cobrar primero, entregar sin marcar y la auditoría, hecha y en su PR** (rama `m29-cobrar-primero-y-la-auditoria`, [0187](docs/decisiones/0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md), sin migración). Lo siguiente, **la 1 · 4 · Reimprimir y los cafés y las copas al final**. **En pausa hasta acabar Glovo**: la auditoría de Estook TPV, M29 · 2 y Pay · 2. **Uber dio la tienda de prueba** (13-dic): se prueba al acabar el IVA de cada plato.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); qué existe en la app y qué no, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md); **lo que decía antes, entero**, en [la historia](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe lo último, **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **Cobrar primero, entregar sin marcar y la auditoría** ([0187](docs/decisiones/0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md)): **hecha, en su PR** desde la rama `m29-cobrar-primero-y-la-auditoria`, **sin migración**. La venta rápida va a la cocina al quedar pagada; «Entregado» sin marcar las bebidas, con la pregunta si la cocina no lo ha tachado; la comanda al tocar un pedido; «Por unidades» sin gramos; y Uber, que se cierra y lee las tiendas por las dos rutas. **Falta**: fusionar, desplegar la API y probarlo ([sus pasos](docs/pasos/pasos-de-cobrar-primero.md)); y la pregunta de la 0187, apartado 6, punto 1.
- **El IVA de cada plato · 1 · 3 · El almacén** ([0185](docs/decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 11): en `main` (#275), **la 0165 migrada y la API desplegada** (comprobado el 14-dic: 165 migraciones; la API, todo lo de `main`). **Falta**: probarla en IKATZ ([sus pasos](docs/pasos/pasos-del-almacen-en-tres-grupos.md), desde el 5) y mirar lo que decidió la IA (apartado 11, del 21 al 27).
- **Tres fallos ocultos** ([0186](docs/decisiones/0186-tres-fallos-ocultos-y-el-efecto-rebote.md)): en `main` (#274), sin migración. **Falta**: desplegar la API, si no está, y probarlo en IKATZ ([sus pasos](docs/pasos/pasos-de-los-tres-fallos-ocultos.md), del 4 al 8).
- **El IVA de cada plato · 1 · 2 · El IVA por modo**: en `main` (#273), **la API desplegada** (`bd:comprobar-api`, 13-dic: 160 consultas y 441 comandos) y **la caja 1.11.0 publicada** (13-dic). El IVA del papel, en dos líneas por letra (Richi, 13-dic: «como mejor quede y más profesional»). **Falta**: probarla en IKATZ ([sus pasos](docs/pasos/pasos-del-iva-por-modo.md), del 5 en adelante).
- **El IVA de cada plato · 1 · 1 · Qué es cada plato**: en `main` (#272), **la 0163 y la 0164 migradas y la API desplegada** (comprobado el 13-dic: 164 migraciones, 160 consultas y 441 comandos). **Falta**: que Richi la pruebe en IKATZ ([sus pasos](docs/pasos/pasos-de-que-es-cada-plato.md), del 5 al 8).
- **M29 · Glovo · 1 · Los pedidos** ([0184](docs/decisiones/0184-m29-glovo-los-pedidos.md)): en `main` (#271), **la 0162 migrada y la API desplegada** (`bd:comprobar-api`, 13-dic: 160 consultas y 440 comandos). **Queda a medias, pendiente de Glovo**: probarla cuando Glovo dé el acceso de integrador ([sus pasos](docs/pasos/pasos-de-glovo.md), del 6 en adelante). **El botón «Reimprimir»**, que no se puso: Richi dijo sí el 13-dic, y va en la entrega 1 de la 0185.
- **M29 · 1 · 2 · Uber Eats, los pedidos** ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md)): en `main` (#266), **la 0161 migrada y la API desplegada** (comprobado el 12-dic: 160 consultas y 431 comandos, el reloj `estook-uber` cada minuto y `/api/uber/aviso` vivo). **Los retoques** que vio Richi (la tarjeta de Uber cortada en Integraciones y «Para» en el móvil; 0183, apartado 4), en `main` (#267) y publicados. **Queda a medias**: probarla con la tienda de prueba que Uber dio el 13-dic ([sus pasos](docs/pasos/pasos-de-uber-eats.md), del 7 al 11; 0183, apartado 5), al acabar el IVA de cada plato; hasta entonces, la entrega no está cerrada.
- **Uber, lo de Richi** (12-dic): `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET` **puestos** en Supabase; **la tienda de prueba, pedida** a su soporte («Test Entities» da `PERMISSION_DENIED`). **Uber contestó el 13-dic**: la tienda «Estook Test Restaurant», unida al Client ID de Estook, con su cuenta y contraseña en el correo de Richi (**nunca en el repositorio ni en el chat**: en su gestor de contraseñas). No hay cliente de prueba: el pedido se hace como dice su guía «Testing orders», que se lee antes del paso 8.
- **M29 · 1 · 1 · Para llevar del local**, en `main` (#264, [0181](docs/decisiones/0181-m29-1-1-para-llevar-del-local.md)), migrada y **con la API desplegada** (`bd:comprobar-api`, 12-dic). **Falta**: probarla en IKATZ ([sus pasos](docs/pasos/pasos-de-para-llevar-del-local.md), del 4 al 10).
- **La caja 1.10.0**, en `main` (#263, [0179](docs/decisiones/0179-la-caja-1-10-0-impresoras-de-todas-las-marcas.md)): falta la prueba 51, con la Epson del amigo ([sus pasos](docs/pasos/pasos-de-la-caja-1-10-0.md)).
- **Propuesta sin construir**: las mesas compartidas sin internet ([0172](docs/decisiones/0172-la-web-primero-el-aviso-de-version-y-sin-internet.md)).
- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google».

---

## 1 · Dónde estamos

|            |                                                                                                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`main`** | Todo fusionado hasta la **#275** (14-dic). Lo de cada entrega, en [el mapa](docs/MAPA-de-modulos.md) y [la historia de los módulos](docs/historia-de-los-modulos.md); el camino, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md) |
| **Base**   | Supabase, **165 de 165** migraciones (hasta la 0165, comprobado el 14-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                                                                           |
| **API**    | Leída con `bd:comprobar-api` el 14-dic: 160 consultas y todos los comandos de `main`                                                                                                                                                     |
| **Sitio**  | `estook.com` (la web nueva), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar                                                                              |
| **GitHub** | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                                                                                             |
| **Copias** | Cada lunes, la base entera y los ficheros, cifrada y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md))                                                                                                         |

---

## 2 · Lo que es de Richi

**Ahora:**

- **IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso y los proveedores ya dan sus API. Giulietta (M28) es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173). Los textos legales ya lo nombran a él (`apps/web/src/Legal.tsx`). **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Pay · 2 y el piloto (0161).

1. **Cobrar primero (0187)**: fusionar la PR, desplegar la API y probarlo en IKATZ ([sus pasos](docs/pasos/pasos-de-cobrar-primero.md)). **Dos preguntas**: si «Para llevar del local» (el encargo por teléfono) se cobra también antes de la cocina, o al recogerlo como hoy; y si se adelanta M29 · 2, sin la que lo de Uber y Glovo no baja del almacén (0187, apartado 4).
2. **El almacén (1 · 3)**: fusionado, migrado y desplegado. **Falta probarlo en IKATZ** ([sus pasos](docs/pasos/pasos-del-almacen-en-tres-grupos.md), desde el 5); y mirar lo que decidió la IA (0185, apartado 11).
3. **Tres fallos ocultos**: en `main`; probarlo en IKATZ ([sus pasos](docs/pasos/pasos-de-los-tres-fallos-ocultos.md), del 4 al 8); y mirar lo que decidió la IA ([0186](docs/decisiones/0186-tres-fallos-ocultos-y-el-efecto-rebote.md), apartado 4).
4. **El IVA de cada plato · 1 · 2**: en `main`, desplegada y con la caja 1.11.0. **Falta probarla en IKATZ** ([sus pasos](docs/pasos/pasos-del-iva-por-modo.md), del 5 en adelante).
5. **El IVA de cada plato · 1 · 1**: fusionada, migrada y desplegada. **Falta probarla en IKATZ** ([sus pasos](docs/pasos/pasos-de-que-es-cada-plato.md), del 5 al 8). Y mirar lo que decidió la IA ([0185](docs/decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 9, del 9 al 11).
6. **Para llevar del local**: probarlo en IKATZ ([sus pasos](docs/pasos/pasos-de-para-llevar-del-local.md), del 4 al 10); la API ya está desplegada.
7. **Uber Eats (M29)** ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md)): fusionado, migrado y desplegado, con sus retoques (pasos 1 a 5, hechos el 12-dic). **La dirección de los avisos, puesta** el 12-dic ([sus pasos](docs/pasos/pasos-de-uber-eats.md), el 6). **Falta**, con la tienda de prueba que Uber dio el 13-dic, del 7 al 11, al acabar el IVA de cada plato (guarda su contraseña en tu gestor de contraseñas). **Y mirar dos cosas que cambian la maqueta** porque Uber no da lo que hacía falta (0183, apartado 3, puntos 6 y 8): «Espera al repartidor» con «Ya lo recogió», y el retraso que no se quita antes de su hora. «Verify Integration», al final.
8. **Glovo (M29)**: fusionado, migrado y desplegado (pasos 1 a 5, hechos). **Falta**, cuando Glovo dé el acceso de integrador (pedido con las direcciones de los avisos, `/api/glovo/pedido`, `/recogido` y `/cancelado`; **sin respuesta el 13-dic**), del 6 en adelante ([sus pasos](docs/pasos/pasos-de-glovo.md)). **Just Eat se queda en Próximamente** y fuera del tablero: el pedido se acepta en su tablet ([lo investigado](docs/legal/lo-investigado.md), F5). Solo se le pregunta, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin ella.
9. **El ticket sin internet** (0159): falta **la prueba 49** (con su paso 10, sin internet) y **la 48**. Y **la prueba 47** (M20C · 1). De la Auditoría 3, **las 44 y 46**. Siguen pendientes de la 27 a la 43, cada una con sus pasos en [`pruebas-pendientes.md`](docs/pruebas-pendientes.md); **quedan también la 5 (sin internet) y la 6 (el local del amigo, [sus pasos](docs/pasos/pasos-en-el-local-del-amigo.md))**; la 4 espera a la impresora.
10. **Estook Pay con Tapaya** ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)): **negociar la tarifa** (la oferta de precio de verdad se crea con lo acordado) y la prueba con el móvil de su madre. En su panel, solo «Plugin» y los logos y el naranja en «App Theme».
11. **Contestar lo que quedó de la pausa del 8-nov** (0142, sección 8): los cambios que la IA hizo a la maqueta sin preguntar. Poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase. **Y cuánto dura el logo al abrir Estook** (0130).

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

**Glovo, antes que todo lo demás** (Richi, 12-dic), en dos entregas ([0184](docs/decisiones/0184-m29-glovo-los-pedidos.md), apartado 3): **Glovo · 1 · Los pedidos, en producción** (#271), y **Glovo · 2 · La carta, el cobro y el ticket**, después del IVA de cada plato (su ticket, con el IVA de cada plato repartido como en la hoja: 0185, apartado 10, punto 18). **Uber Eats**: Uber dio la tienda de prueba el 13-dic; la prueba (pasos 7 a 11) se hace al acabar el IVA de cada plato; también lo que diga Richi de los dos cambios de su maqueta.

**Ahora, «El IVA de cada plato»** ([0185](docs/decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md)), maquetas aprobadas. **La entrega 1, en cuatro partes**, cada una con su rama y su PR: **1 · 1 · Qué es cada plato** (en producción), **1 · 2 · El IVA por modo** (en producción), **1 · 3 · El almacén** (en su PR, migración 0165) y **1 · 4 · Reimprimir y los cafés y las copas al final** (la siguiente: el fallo 1 y Reimprimir; 0185, apartados 7 y 8). Después, **2 · Las bebidas en su sitio** y **3 · La carta online**.

**Después**: **la auditoría de Estook TPV** (que mira también M29 · 1 entera), **M29 · 2 · La carta y lo agotado en Uber** (la de Glovo va en Glovo · 2), **Estook Pay · 2** (0161) y **la app de Android (T8)**.

**Aplazado a propósito** (la Auditoría 3, [el informe](docs/auditorias/auditoria-2026-11-27-la-auditoria-3.md)): pasar a zod 4 y a react-router 7, en una entrega propia; quitar `buscar_al_cliente` y `buscar_en_el_chat` cuando ninguna pantalla en caché las use; y leer la dirección de quien llama de la cabecera buena cuando se compruebe cómo la escribe Supabase. **Pendiente de T6 · 3**: que el asesor dé el texto de la declaración responsable (1.1) y se firme.

**Lo que decidió la IA por su cuenta**: en el almacén, en la 0185 (apartado 11); en los tres fallos ocultos, en la [0186](docs/decisiones/0186-tres-fallos-ocultos-y-el-efecto-rebote.md) (apartado 4); en las maquetas del IVA, en la [0185](docs/decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md) (apartado 9); los de Glovo · 1, en la [0184](docs/decisiones/0184-m29-glovo-los-pedidos.md); los de Uber Eats, en la [0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md) (sección 3), y los de Para llevar del local, en la [0181](docs/decisiones/0181-m29-1-1-para-llevar-del-local.md) (sección 4).
**Todo lo anterior**, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
