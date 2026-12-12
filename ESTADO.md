# ESTADO DEL PROYECTO

Última actualización: 12 de diciembre de 2026 · **En `main` todo hasta la #265** (`CLAUDE.md`, [0182](docs/decisiones/0182-claude-md-y-un-estado-ligero.md)). **Ahora**: **M29 · 1 · 2 · Uber Eats, los pedidos** ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md)), empezada en su rama. **Luego**: la auditoría de Estook TPV, que mira M29 · 1 entera, y Pay · 2.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); qué existe en la app y qué no, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md); **lo que decía antes, entero**, en [la historia](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe lo último, **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **M29 · 1 · 2 · Uber Eats, los pedidos** ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md)), en la rama `m29-1-2-uber-eats`, **sin PR todavía**. **Hecho**: la migración 0161, la API (con sus pruebas, en verde), Estook TPV (`llevar/LoDeUber.tsx`, el tablero, `ajustes/UberEatsEnAjustes.tsx` e Integraciones, el aviso en todo el aparato), la tarjeta de la app (`servicio/UberEatsEnEstook.tsx`), el Uber de mentira de la API de pruebas (`servidor/infraestructura/uber-de-mentira.ts`) y `erasableSyntaxOnly` en el servidor (la API de pruebas no carga `readonly` en un constructor). `pnpm tipos` en verde; la e2e de Uber en `pruebas/e2e/para-llevar.spec.ts` pasa en el escritorio sola.
- **Lo que falta de M29 · 1 · 2, por este orden**: (1) **la e2e de Uber choca consigo misma** cuando escritorio y móvil corren a la vez: las dos conectan la misma tienda de mentira. Arreglo pensado: en `uber-de-mentira.ts`, tiendas con un sufijo por conexión (del token), `activar` apunta local→tienda y `traerPedido` saca la tienda de un pedido `pedido-<localId>-<uuid>`; la e2e manda ese id y `meta.user_id` nulo (`unLocalConSuCaja` tiene que devolver `yo.local.id`); (2) `pnpm lint`, Prettier, revisa-textos, `npx vitest run` entero y **todas las e2e del escritorio**; (3) los documentos de la lista de CLAUDE.md, con lo que decidió la IA (en 0183, apartado 3: el token ≤15 min, «Aceptar solos» desde la caja, platos a 0 € y el total aparte, «Ya lo recogió», el reloj de cada minuto, el retraso que no se quita, Glovo y Just Eat en «Próximamente», `laDireccion` sin lo de detrás de `?`) y la lección del `readonly`; (4) la PR.
- **Uber, lo de Richi** (12-dic): `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET` **puestos** en Supabase; **la tienda de prueba, pedida** a su soporte («Test Entities» da `PERMISSION_DENIED`). **Falta**: que conteste Uber, y la dirección de los avisos cuando la API nueva esté desplegada.
- **M29 · 1 · 1 · Para llevar del local**, en `main` (#264, [0181](docs/decisiones/0181-m29-1-1-para-llevar-del-local.md)), migrada y **con la API desplegada** (`bd:comprobar-api`, 12-dic). **Falta**: probarla en IKATZ ([sus pasos](docs/pasos/pasos-de-para-llevar-del-local.md), del 4 al 10).
- **La caja 1.10.0**, en `main` (#263, [0179](docs/decisiones/0179-la-caja-1-10-0-impresoras-de-todas-las-marcas.md)): falta la prueba 51, con la Epson del amigo ([sus pasos](docs/pasos/pasos-de-la-caja-1-10-0.md)).
- **Propuesta sin construir**: las mesas compartidas sin internet ([0172](docs/decisiones/0172-la-web-primero-el-aviso-de-version-y-sin-internet.md)).
- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google».

---

## 1 · Dónde estamos

|            |                                                                                                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`main`** | Todo fusionado hasta la **#265** (12-dic). Lo de cada entrega, en [el mapa](docs/MAPA-de-modulos.md) y [la historia de los módulos](docs/historia-de-los-modulos.md); el camino, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md) |
| **Base**   | Supabase, **160 de 160** migraciones (hasta la 0160, el 11-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                                                                                      |
| **API**    | Leída con `bd:comprobar-api` el 12-dic: 159 consultas y 420 comandos, todo lo de `main`                                                                                                                                                  |
| **Sitio**  | `estook.com` (la web nueva), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar                                                                              |
| **GitHub** | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                                                                                             |
| **Copias** | Cada lunes, la base entera y los ficheros, cifrada y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md))                                                                                                         |

---

## 2 · Lo que es de Richi

**Ahora:**

- **IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso y los proveedores ya dan sus API. Giulietta (M28) es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173). Los textos legales ya lo nombran a él (`apps/web/src/Legal.tsx`). **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Pay · 2 y el piloto (0161).

1. **Para llevar del local**: probarlo en IKATZ ([sus pasos](docs/pasos/pasos-de-para-llevar-del-local.md), del 4 al 10); la API ya está desplegada.
2. **Uber Eats (M29), lo primero ahora** ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md)): las claves, puestas, y la tienda de prueba, pedida (12-dic). **Falta**: reenviar a la IA lo que conteste Uber y, con la API nueva desplegada, poner la dirección de los avisos en su panel; «Verify Integration», al final.
3. **El ticket sin internet** (0159): falta **la prueba 49** (con su paso 10, sin internet) y **la 48**. Y **la prueba 47** (M20C · 1). De la Auditoría 3, **las 44 y 46**. Siguen pendientes de la 27 a la 43, cada una con sus pasos en [`pruebas-pendientes.md`](docs/pruebas-pendientes.md); **quedan también la 5 (sin internet) y la 6 (el local del amigo, [sus pasos](docs/pasos/pasos-en-el-local-del-amigo.md))**; la 4 espera a la impresora.
4. **Estook Pay con Tapaya** ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)): **negociar la tarifa** (la oferta de precio de verdad se crea con lo acordado) y la prueba con el móvil de su madre. En su panel, solo «Plugin» y los logos y el naranja en «App Theme».
5. **Contestar lo que quedó de la pausa del 8-nov** (0142, sección 8): los cambios que la IA hizo a la maqueta sin preguntar. Poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase. **Y cuánto dura el logo al abrir Estook** (0130).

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

**M29 · 1 · 2 · Uber Eats, los pedidos** ([0180](docs/decisiones/0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md), con [la maqueta](docs/maquetas/m29-para-llevar-y-uber-eats.html) aprobada): conectar, recibir con su aviso sin duplicar, aceptar y rechazar, la cocina, «Listo» en Uber, pausar, el retraso, lo que cancela el cliente y las ventas con su canal. **Quién factura, ya averiguado**: Uber, en nombre del restaurante; un pedido de Uber no saca ticket de Estook ([0183](docs/decisiones/0183-m29-1-2-uber-eats-los-pedidos.md), apartado 1). Lo que ya hay y aprovecha, en la [0181](docs/decisiones/0181-m29-1-1-para-llevar-del-local.md).

**Después**: **la auditoría de Estook TPV**, que mira también M29 · 1; luego **M29 · 2 · La carta y lo agotado en Uber**, **Estook Pay · 2** (0161) y **la app de Android (T8)**.

**Aplazado a propósito** (la Auditoría 3, [el informe](docs/auditorias/auditoria-2026-11-27-la-auditoria-3.md)): pasar a zod 4 y a react-router 7, en una entrega propia; quitar `buscar_al_cliente` y `buscar_en_el_chat` cuando ninguna pantalla en caché las use; y leer la dirección de quien llama de la cabecera buena cuando se compruebe cómo la escribe Supabase. **Pendiente de T6 · 3**: que el asesor dé el texto de la declaración responsable (1.1) y se firme.

**Lo que decidió la IA por su cuenta**: los de Para llevar del local, en la [0181](docs/decisiones/0181-m29-1-1-para-llevar-del-local.md) (sección 4), y los de este cambio, en la [0182](docs/decisiones/0182-claude-md-y-un-estado-ligero.md). **Todo lo anterior**, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
