# ESTADO DEL PROYECTO

Última actualización: 22 de diciembre de 2026 · **En `main` todo hasta la #318, y en producción**: 178 migraciones y la API entera (comprobado el 22-dic).

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en la historia: [hasta el 22-dic](docs/historia/ESTADO-hasta-el-22-dic-2026.md) y [hasta el 11-dic](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **Lo que no cuadra en el almacén, construido** ([0202](docs/decisiones/0202-los-pasos-1-2-y-3-y-lo-que-no-cuadra.md)), en la rama `almacen-lo-que-no-cuadra`, con su pull request ([#319](https://github.com/estook/EstookApp-V.2/pull/319)). Sin migración, con la API. Lleva dentro [las maquetas de las tres entregas](docs/maquetas/los-pasos-1-2-y-3.html), **aprobadas por Richi**.
- **Movimientos y Ventas, aparte, y que un año no pese, construido** ([0203](docs/decisiones/0203-movimientos-y-ventas-y-que-un-ano-no-pese.md)), en la rama `almacen-movimientos-y-ventas`, con su pull request ([#320](https://github.com/estook/EstookApp-V.2/pull/320)). **Con la migración 0179** y con la API. Sale de la rama anterior: **se fusiona después de la #319**.
- **Equipo, construido** ([0204](docs/decisiones/0204-equipo-fichajes-vacaciones-y-nominas.md)): incidencias en Fichajes, vacaciones que se cambian, nóminas y horas del mes. En la rama `equipo-incidencias-vacaciones-y-nominas`, con su pull request ([#321](https://github.com/estook/EstookApp-V.2/pull/321)). **Con la migración 0180** y con la API: **va después de la #319 y la #320**.

**Lo que hay que saber al tocar algo:**

- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google», y sus reseñas serían las de otro.
- **La tienda de prueba de Uber**, «Estook Test Restaurant», conectada a IKATZ desde el 16-dic. Su contraseña está en el gestor de contraseñas de Richi.

---

## 1 · Dónde estamos

|             |                                                                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`main`**  | Todo fusionado hasta la **#318** (22-dic). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                                   |
| **Base**    | Supabase, **178 de 178** migraciones (22-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                                 |
| **API**     | Con todo lo de `main`: conoce los 467 comandos (22-dic, `bd:comprobar-api`)                                                                                       |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar             |
| **La caja** | Para Windows, la 1.11.0 (13-dic)                                                                                                                                  |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                      |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **restaurada para comprobarla** y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Ahora:**

1. **Fusionar, en este orden**: lo que no cuadra en el almacén, y desplegar la API ([la 91](docs/pasos/pasos-de-lo-que-no-cuadra.md)); Movimientos y Ventas, **migrar la 0179** y desplegar la API ([la 92](docs/pasos/pasos-de-movimientos-y-ventas.md)); y Equipo, **migrar la 0180** y desplegar la API ([la 93](docs/pasos/pasos-de-equipo.md)). Y **de [el camino](docs/MAPA-de-modulos.md)**, sí o no a dos cosas ([0201](docs/decisiones/0201-el-camino-hasta-vender.md), apartado 7): la revisión corta de seguridad al acabar la lista del 19-dic, y varios locales en dos partes.
2. **Probar lo último**, ya en producción, en este orden. Sus pasos, en [las pruebas pendientes](docs/pruebas-pendientes.md):
   - **Compras**: [la 84](docs/pasos/pasos-de-registrar-compra.md) a [la 89](docs/pasos/pasos-de-precios.md), y antes el lector en un iPhone ([la 82](docs/pasos/pasos-del-lector-de-codigos.md)) y un albarán de verdad ([la 83](docs/pasos/pasos-de-la-lectura-del-albaran.md)).
   - **«¿Ya estaba hecho?»** ([la 90](docs/pasos/pasos-de-ya-estaba-hecho.md)), **entrar con PIN** ([la 81](docs/pasos/pasos-de-entrar-con-pin.md)) y el servicio sin tropiezos ([la 78](docs/pasos/pasos-del-servicio-sin-tropiezos.md)).
   - **La carta y las plataformas**: de la 67 a la 77 y «Nuestras fotos» (la 80).
   - **La ronda única** de M29 y el IVA ([todas en orden](docs/pasos/todas-las-pruebas-en-orden.md), la 64).
3. **El correo de Estook**: verificado en Resend el 20-dic. Pedir «He olvidado mi contraseña» y ver que llega.
4. **Uber**: si no se hizo antes del 18-dic, contestar a su caso con el aviso de la pausa, cómo se quita un retraso, cómo se acaba un pedido de prueba y las ofertas (los textos, en la [0189](docs/decisiones/0189-conectar-uber-sin-quedarse-atascado.md), apartado 5, y en [la 69](docs/pasos/pasos-de-uber-en-carta-online.md)).
5. **Tapaya**: cerrar la tarifa, y la prueba con el móvil de su madre. En su panel, solo «Plugin», y los logos y el naranja en «App Theme» ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)).
6. **Las pruebas con aparatos**: el ticket sin internet (la 47, la 48 y la 49), la caja 1.10.0 con la Epson del amigo ([la 51](docs/pasos/pasos-de-la-caja-1-10-0.md)) y su local ([la 6](docs/pasos/pasos-en-el-local-del-amigo.md)). De la Auditoría 3, la 44 y la 46.
7. **Pequeñas**: borrar la clave «Estook pruebas»; poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase; el logo de 1906 y la foto de las croquetas a 320 px o más, para Uber; y contestar los cambios que la IA hizo a la maqueta de la pausa del 8-nov (0142, sección 8) y cuánto dura el logo al abrir (0130).

**IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso. Giulietta (M28) es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173). **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Estook Pay · 2 y el piloto (0161).

**Con fecha o con condición:**

| Qué                                                                                                                      | Cuándo                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **La mudanza, todo junto** (Plan, M27)                                                                                   | Antes del primer cliente que pague o de vender Estook TPV, lo que llegue antes                                                                   |
| **El contrato de encargado**, revisado y en el alta                                                                      | Antes del primer cliente que pague                                                                                                               |
| **Contratar Verifacti con la oferta de startup** (14,99 € + 1,99 € por NIF, [el precio](docs/el-precio-de-verifacti.md)) | Antes de pasar a real, con las once condiciones                                                                                                  |
| **La sociedad o el alta de autónomo**, y Stripe de verdad                                                                | Para cobrar de verdad                                                                                                                            |
| **Las facturas de la cuota conformes a VeriFactu**                                                                       | Hoy, 1-ene-2027 si es sociedad y 1-jul-2027 si es autónomo. **Hacienda anunció el 5-oct pasarlo a octubre de 2028, sin BOE todavía** (Anexo 1.2) |

**Sin decidir, y es de Richi:**

1. **Fogón**: qué modelo es «el grande» y si se venden créditos de más, que hoy no caben en el tope de 1,65 €. Con la prueba final del coste (M27).
2. **Para Estook TPV** (Anexo, «Lo que sigue pendiente de Richi»): el soporte en horario de servicio, si el camarero cobra por defecto, y el tope de tickets dentro del precio. **Y el certificado de NO VERI\*FACTU**: dijo «el gratuito»; se comprueba en la fuente oficial.
3. **Las cosas pequeñas sin puesto** del camino (apartado 3): si quiere alguna.

**Cuando quiera:** las alertas de Dependabot, quitar «Automatically expose new tables» en Supabase, regenerar las claves de Google que pasaron por un chat, y preguntar a Just Eat, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin su tablet.

---

## 3 · El siguiente paso

**La 1 de [el camino](docs/MAPA-de-modulos.md): los menús y el alta** ([0199](docs/decisiones/0199-la-lista-del-19-dic.md), apartado 7): descargar el menú con varios diseños y el logo del local, y el código de vendedor en su propio paso al crear la cuenta. **Primero, la maqueta.**

**Lo que decidió la IA por su cuenta**: en Equipo, en la [0204](docs/decisiones/0204-equipo-fichajes-vacaciones-y-nominas.md), apartado 6; en Movimientos y Ventas, en la [0203](docs/decisiones/0203-movimientos-y-ventas-y-que-un-ano-no-pese.md), apartado 5; en lo que no cuadra, en la [0202](docs/decisiones/0202-los-pasos-1-2-y-3-y-lo-que-no-cuadra.md), apartado 6; al ordenar el camino, en la [0201](docs/decisiones/0201-el-camino-hasta-vender.md), apartado 7. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
