# ESTADO DEL PROYECTO

Última actualización: 25 de diciembre de 2026 · **En `main` y en producción, todo hasta la #337: 188 migraciones y la API** (25-dic). **La caja para Windows 1.14.0, publicada.** Por fusionar, en este orden: las cuatro entregas del 25-dic (apartado 0).

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en la historia: [hasta el 22-dic](docs/historia/ESTADO-hasta-el-22-dic-2026.md) y [hasta el 11-dic](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **La auditoría a fondo, hecha** (25-dic), en seis partes: [su lista](docs/auditorias/la-auditoria-a-fondo.md) y [el informe final](docs/auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), que dice si Estook se puede vender y qué falta. Lo de las partes 1 a 5, hasta la [#337](https://github.com/estook/EstookApp-V.2/pull/337), **en producción**. Falta que Richi lo pruebe, y con aparatos.
- **Cuatro entregas sin fusionar**, del 25-dic, **cada rama sobre la anterior**: se fusionan, migran y despliegan en este orden.
  - 1, el ticket, el aviso y las licencias ([0220](docs/decisiones/0220-el-ticket-a-partes-el-aviso-y-las-licencias.md), [#338](https://github.com/estook/EstookApp-V.2/pull/338)): la 0189, la API y la caja 1.15.0.
  - 2, el código que sobra y la cuenta de cada uno ([0221](docs/decisiones/0221-el-codigo-que-sobra-y-la-cuenta-de-cada-uno.md), [#339](https://github.com/estook/EstookApp-V.2/pull/339)): la 0190, la API y la caja 1.16.0.
  - 3, Stripe, listo para encender ([0222](docs/decisiones/0222-stripe-listo-para-encender.md), [#340](https://github.com/estook/EstookApp-V.2/pull/340)): la API. **No se ha podido pasar `stripe:probar`**: pide una clave de prueba de Richi.
  - 4, el informe final ([#341](https://github.com/estook/EstookApp-V.2/pull/341)): solo documentos.
- **La segunda revisión, con el plugin Claude Security**: hechos el servidor y la base de datos, en modo rápido. La [0209](docs/decisiones/0209-la-misma-regla-en-todas-las-puertas.md) (#326) y la [0210](docs/decisiones/0210-quien-fue-y-topes-que-no-dependen-de-la-direccion.md) (#327), en producción. La [0211](docs/decisiones/0211-la-caja-de-centro-con-permiso.md) (#328), la caja de centro con permiso, también, con la 0183 y la API. **La caja 1.12.0, publicada** el 24-dic.
- **Lo que queda de esa revisión**: los informes y lo que está sin arreglar, solo en la carpeta privada. De la base (23-dic), nada crítico; cinco cosas, los números 14 y 25 a 28, arregladas en la 0221; lo que queda de ellas va con la mudanza o con su maqueta. Faltan las apps, con su sí por lo que gasta.
- Un fallo de seguridad sin arreglar no se escribe aquí: va en `C:\Users\rixy-\estook-auditoria-privada`, y **lo que haya apuntado se lee al empezar**.

**Lo que hay que saber al tocar algo:**

- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google», y sus reseñas serían las de otro.
- **La tienda de prueba de Uber**, «Estook Test Restaurant», conectada a IKATZ desde el 16-dic. Su contraseña está en el gestor de contraseñas de Richi.

---

## 1 · Dónde estamos

|             |                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`main`**  | Todo fusionado hasta la **#337** (25-dic). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                              |
| **Base**    | Supabase, **188 de 188** migraciones (25-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                            |
| **API**     | Con todo lo de `main`: conoce los 473 comandos (25-dic)                                                                                                      |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar        |
| **La caja** | Para Windows, la 1.14.0 (25-dic)                                                                                                                             |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                 |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **ensayada entera** (0219) y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Ahora:**

1. **Fusionar, migrar y desplegar las cuatro entregas**, en su orden: [la 109](docs/pasos/pasos-del-ticket-a-partes.md), [la 110](docs/pasos/pasos-de-la-cuenta-de-cada-uno.md) y [la 111](docs/pasos/pasos-de-stripe-de-verdad.md), que acaba con el Stripe de verdad encendido.
2. **Probar, por orden**: una sola lista, en [las pruebas pendientes](docs/pruebas-pendientes.md), apartado 0. Las once primeras filas son lo que hace falta antes de vender.
3. **El correo de Estook**: verificado en Resend el 20-dic. Pedir «He olvidado mi contraseña» y ver que llega.
4. **Uber**: si no se hizo antes del 18-dic, contestar a su caso con el aviso de la pausa, cómo se quita un retraso, cómo se acaba un pedido de prueba y las ofertas (los textos, en la [0189](docs/decisiones/0189-conectar-uber-sin-quedarse-atascado.md), apartado 5, y en [la 69](docs/pasos/pasos-de-uber-en-carta-online.md)).
5. **Tapaya**: cerrar la tarifa, y la prueba con el móvil de su madre. En su panel, solo «Plugin», y los logos y el naranja en «App Theme» ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)).
6. **Pequeñas**: borrar la clave «Estook pruebas»; poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase; el logo de 1906 y la foto de las croquetas a 320 px o más, para Uber; y contestar los cambios que la IA hizo a la maqueta de la pausa del 8-nov (0142, sección 8) y cuánto dura el logo al abrir (0130).

**IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso. Giulietta (M28) es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173). **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Estook Pay · 2 y el piloto (0161).

**Con fecha o con condición:**

| Qué                                                                                                                                                 | Cuándo                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **La mudanza, todo junto** (Plan, M27)                                                                                                              | Antes del primer cliente que pague o de vender Estook TPV, lo que llegue antes                                     |
| **El contrato de encargado**, revisado y en el alta                                                                                                 | Antes del primer cliente que pague                                                                                 |
| **En Verifacti, que ya se paga** (la oferta de startup, [el precio](docs/el-precio-de-verifacti.md)): dar de alta el NIF y firmar la representación | Por cada restaurante real, al pasar a real                                                                         |
| **VeriFactu en real**                                                                                                                               | Cuando estén la mudanza y las pruebas. IKATZ se queda con la empresa de pruebas                                    |
| **La copia de cada día**, al pagar Supabase                                                                                                         | Antes del primer cliente. Hasta entonces, la de los lunes                                                          |
| **El Stripe de verdad**                                                                                                                             | **En cuanto esté probado con el de prueba** (Richi, 25-dic: decidido, no se pregunta más)                          |
| **El alta de autónomo**                                                                                                                             | Cuando entre el primer cliente que pague                                                                           |
| **Las facturas de la cuota conformes a VeriFactu**                                                                                                  | El 6 de octubre de 2028, como los restaurantes (Anexo 1.2). Falta ver en el BOE el acuerdo que confirma el decreto |

**Sin decidir, y es de Richi**: una sola lista, con su ejemplo y su recomendación, en [el informe final](docs/auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), apartado 5.

**Cuando quiera:** quitar «Automatically expose new tables» en Supabase, regenerar las claves de Google que pasaron por un chat, y preguntar a Just Eat, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin su tablet.

---

## 3 · El siguiente paso

**El APPCC**, el 1 del [camino](docs/MAPA-de-modulos.md), en otro chat: primero su maqueta. Falta pasar el plugin Claude Security a las apps, **solo con el sí de Richi**, porque gasta mucho.

**Lo que decidió la IA por su cuenta**: en Stripe, en la [0222](docs/decisiones/0222-stripe-listo-para-encender.md), apartado 6; en la cuenta de cada uno, en la [0221](docs/decisiones/0221-el-codigo-que-sobra-y-la-cuenta-de-cada-uno.md), apartado 6; en el ticket a partes, en la [0220](docs/decisiones/0220-el-ticket-a-partes-el-aviso-y-las-licencias.md), apartado 7; en legal, caídas y código, en la [0219](docs/decisiones/0219-legal-caidas-y-codigo.md), apartado 9; en los cambios en la cocina, en la [0218](docs/decisiones/0218-los-cambios-llegan-a-la-cocina.md), apartado 6. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
