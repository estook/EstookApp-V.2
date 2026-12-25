# ESTADO DEL PROYECTO

Última actualización: 25 de diciembre de 2026 · **En `main` y en producción, todo hasta la #341: 190 migraciones y la API** (25-dic). **La caja para Windows 1.16.0, publicada.** Por fusionar, y en este orden: la #342 (Stripe), la #343 (Preparado para crecer), la #344 (el datáfono y el móvil perdido) y la de las maquetas (apartado 0).

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en la historia: [hasta el 22-dic](docs/historia/ESTADO-hasta-el-22-dic-2026.md) y [hasta el 11-dic](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **Cuatro entregas antes del APPCC** (Richi, 25-dic, [0224](docs/decisiones/0224-lo-que-decidio-richi-del-informe-final.md)), cada rama sobre la anterior:
  - 1, **Stripe cobra al momento, y el fallo de la sala** ([0223](docs/decisiones/0223-stripe-cobra-al-momento.md)): rama `stripe-cobra-al-momento`, [#342](https://github.com/estook/EstookApp-V.2/pull/342). Hecha. Con la API, sin migración.
  - 2, **Preparado para crecer** ([0225](docs/decisiones/0225-preparado-para-crecer.md)): rama `preparado-para-crecer`, [#343](https://github.com/estook/EstookApp-V.2/pull/343). Hecha. Con las migraciones 0191, 0192 y 0193, y la API.
  - 3, **el datáfono al cerrar la caja, y el móvil perdido** ([0226](docs/decisiones/0226-el-datafono-al-cerrar-y-el-movil-perdido.md)): rama `la-caja-y-el-movil-perdido`, [#344](https://github.com/estook/EstookApp-V.2/pull/344). Hecha. Con la migración 0194, la API y la caja 1.17.0.
  - 4, **solo maquetas**: el Centro de control y el plan de gestión, en Figma y en el repositorio, con sus cuentas y los textos que mejorar ([la propuesta](docs/centro-de-control-y-plan-de-gestion.md)). Rama `maquetas-del-centro-de-control`, sobre la anterior. Hechas: **esperan el sí de Richi, y no se construye nada sin él**.
- **La auditoría a fondo, hecha y en producción** (25-dic): [su lista](docs/auditorias/la-auditoria-a-fondo.md) y [el informe final](docs/auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), que dice qué falta para vender. Falta que Richi lo pruebe, y con aparatos.
- **La revisión con el plugin Claude Security**: hechos el servidor y la base, y en producción lo arreglado. **A las apps no se pasa** (Richi, 25-dic): no se vuelve a preguntar. Lo que queda sin arreglar, solo en la carpeta privada.
- Un fallo de seguridad sin arreglar no se escribe aquí: va en `C:\Users\rixy-\estook-auditoria-privada`, y **lo que haya apuntado se lee al empezar**.

**Lo que hay que saber al tocar algo:**

- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google», y sus reseñas serían las de otro.
- **La tienda de prueba de Uber**, «Estook Test Restaurant», conectada a IKATZ desde el 16-dic. Su contraseña está en el gestor de contraseñas de Richi.

---

## 1 · Dónde estamos

|             |                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`main`**  | Todo fusionado hasta la **#341** (25-dic). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                              |
| **Base**    | Supabase, **190 de 190** migraciones (25-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                            |
| **API**     | Con todo lo de `main`: conoce los 473 comandos (25-dic)                                                                                                      |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar        |
| **La caja** | Para Windows, la 1.16.0 (25-dic)                                                                                                                             |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                 |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **ensayada entera** (0219) y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Ahora:**

1. **Fusionar y desplegar la API de Stripe**, y seguir con [la 111](docs/pasos/pasos-de-stripe-de-verdad.md), que acaba con el Stripe de verdad encendido. Lo de la [109](docs/pasos/pasos-del-ticket-a-partes.md) y la [110](docs/pasos/pasos-de-la-cuenta-de-cada-uno.md), ya desplegado: falta probarlo. Y después, **Preparado para crecer**: fusionar, migrar y desplegar ([la 112](docs/pasos/pasos-de-preparado-para-crecer.md)); y **la caja 1.17.0** ([la 113](docs/pasos/pasos-de-la-caja-y-el-movil-perdido.md)).
2. **Probar, por orden**: una sola lista, en [las pruebas pendientes](docs/pruebas-pendientes.md), apartado 0. Las once primeras filas son lo que hace falta antes de vender.
3. **El correo de Estook**: verificado en Resend el 20-dic. Pedir «He olvidado mi contraseña» y ver que llega.
4. **Uber**: si no se hizo antes del 18-dic, contestar a su caso con el aviso de la pausa, cómo se quita un retraso, cómo se acaba un pedido de prueba y las ofertas (los textos, en la [0189](docs/decisiones/0189-conectar-uber-sin-quedarse-atascado.md), apartado 5, y en [la 69](docs/pasos/pasos-de-uber-en-carta-online.md)).
5. **Tapaya**: cerrar la tarifa, y la prueba con el móvil de su madre. En su panel, solo «Plugin», y los logos y el naranja en «App Theme» ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)).
6. **Mirar las maquetas** del Centro de control y del plan de gestión, y contestar lo del apartado 3 de [la propuesta](docs/centro-de-control-y-plan-de-gestion.md): si Gestión tiene un límite de personas, la web de precios sin carrusel, su precio al año y los textos.
7. **Pequeñas**: borrar la clave «Estook pruebas»; poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase; el logo de 1906 y la foto de las croquetas a 320 px o más, para Uber; y contestar los cambios que la IA hizo a la maqueta de la pausa del 8-nov (0142, sección 8) y cuánto dura el logo al abrir (0130).

**IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso. Giulietta (M28) es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173). **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Estook Pay · 2 y el piloto (0161).

**Con fecha o con condición:**

| Qué                                                                                                                                                 | Cuándo                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **La mudanza, todo junto** (Plan, M27)                                                                                                              | Antes del primer cliente que pague o de vender Estook TPV, lo que llegue antes                                     |
| **El contrato de encargado**, revisado y en el alta                                                                                                 | Antes del primer cliente que pague                                                                                 |
| **En Verifacti, que ya se paga** (la oferta de startup, [el precio](docs/el-precio-de-verifacti.md)): dar de alta el NIF y firmar la representación | Por cada restaurante real, al pasar a real                                                                         |
| **VeriFactu en real**                                                                                                                               | Cuando estén la mudanza y las pruebas. IKATZ se queda con la empresa de pruebas                                    |
| **La copia de cada día**, al pagar Supabase                                                                                                         | Antes del primer cliente. Hasta entonces, la de los lunes                                                          |
| **El Stripe de verdad**                                                                                                                             | **Ya**, con la entrega de Stripe desplegada y la 111, B2, bien (Richi, 25-dic: decidido, no se pregunta más)       |
| **El alta de autónomo**                                                                                                                             | Cuando entre el primer cliente que pague                                                                           |
| **Las facturas de la cuota conformes a VeriFactu**                                                                                                  | El 6 de octubre de 2028, como los restaurantes (Anexo 1.2). Falta ver en el BOE el acuerdo que confirma el decreto |

**Sin decidir, y es de Richi**: una sola lista, con su ejemplo y su recomendación, en [el informe final](docs/auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), apartado 5, **del 13 al 19**; y el saldo a favor de quien pasa de año a mes ([0224](docs/decisiones/0224-lo-que-decidio-richi-del-informe-final.md), apartado 3).

**Cuando quiera:** quitar «Automatically expose new tables» en Supabase, regenerar las claves de Google que pasaron por un chat, y preguntar a Just Eat, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin su tablet.

---

## 3 · El siguiente paso

**El sí de Richi a las maquetas** del Centro de control y del plan de gestión, y construirlos: el 1 y el 2 del [camino](docs/MAPA-de-modulos.md). El APPCC, después de las cuatro entregas y del Centro de control y el plan de gestión.

**Lo que decidió la IA por su cuenta**: en el datáfono y el móvil perdido, en la [0226](docs/decisiones/0226-el-datafono-al-cerrar-y-el-movil-perdido.md), apartado 5; en Preparado para crecer, en la [0225](docs/decisiones/0225-preparado-para-crecer.md), apartado 9; en Stripe, en la [0223](docs/decisiones/0223-stripe-cobra-al-momento.md), apartado 7. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
