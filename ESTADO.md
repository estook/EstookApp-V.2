# ESTADO DEL PROYECTO

Última actualización: 27 de diciembre de 2026 · **En `main` y en producción, todo hasta la #346: 194 migraciones, la API y la caja para Windows 1.17.0** (mirado el 26-dic). En camino, cinco entregas seguidas: el apartado 0.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en la historia: [hasta el 22-dic](docs/historia/ESTADO-hasta-el-22-dic-2026.md) y [hasta el 11-dic](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **Cinco entregas, una detrás de otra** (Richi, 26-dic; [0227](docs/decisiones/0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md)). Cada rama sale de la anterior, y se fusionan por ese orden:
  1. **El PIN de quien lleva un local, la contraseña nueva y los textos** ([0228](docs/decisiones/0228-quien-tiene-pin-entra-con-su-pin.md)), rama `el-pin-la-contrasena-y-los-textos`. **Hecha**: esperando a que Richi la fusione y despliegue la API. Con su [auditoría](docs/auditorias/auditoria-2026-12-26-las-cuatro-del-cobro-al-pin.md).
  2. **Subir y bajar de plan, sin saldo** ([0229](docs/decisiones/0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md)), rama `subir-y-bajar-de-plan-sin-saldo`. **Hecha**: esperando a que Richi fusione la primera y esta, ponga la migración 0195 y despliegue la API.
  3. **El Centro de control** ([0230](docs/decisiones/0230-el-centro-de-control.md)), rama `el-centro-de-control`. **Hecha**: esperando a que Richi fusione las dos primeras y esta, ponga la migración 0196 y despliegue la API. **Falta cerrar un local**: [su maqueta](docs/maquetas/cerrar-un-local.html) espera su sí.
  4. **Gestión, por dentro** ([0231](docs/decisiones/0231-gestion-por-dentro.md)), rama `gestion-por-dentro`. **Hecha**: esperando a que Richi fusione las tres primeras y esta, ponga la migración 0197 y despliegue la API. No se puede contratar todavía.
  5. **Gestión, por fuera, y encendido** ([0232](docs/decisiones/0232-gestion-por-fuera-y-encendido.md)), rama `gestion-por-fuera`. **Hecha**: esperando a que Richi fusione las cuatro primeras y esta, ponga la migración 0198 y despliegue la API. Con su [auditoría](docs/auditorias/auditoria-2026-12-27-los-planes-y-el-dinero.md) de las entregas 2 a 5.
- **Richi las fusiona las cinco al final** (27-dic), y dice que ha visto fallos: cuando los cuente, van antes que nada.
- **Las cuatro entregas del 25-dic** (#342 a #345), en producción. Falta que Richi las pruebe.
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
| **`main`**  | Todo fusionado hasta la **#346** (26-dic). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                              |
| **Base**    | Supabase, **194 de 194** migraciones (26-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                            |
| **API**     | Con todo lo de `main`: conoce los 474 comandos y las 181 consultas (26-dic)                                                                                  |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar        |
| **La caja** | Para Windows, la 1.17.0 (26-dic)                                                                                                                             |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                 |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **ensayada entera** (0219) y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Ahora:**

1. **Entrar en Estook con el PIN de un gerente** ([la 114](docs/pasos/pasos-del-pin-de-quien-lleva-un-local.md)): fusionar, desplegar la API y probarlo. Después, **subir y bajar de plan** ([la 115](docs/pasos/pasos-de-subir-y-bajar-de-plan.md)): fusionar, la migración 0195, la API y probarlo. Y **el Centro de control** ([la 116](docs/pasos/pasos-del-centro-de-control.md)), igual, con la 0196. Después, **Gestión por dentro** ([la 117](docs/pasos/pasos-de-gestion-por-dentro.md)), con la 0197. Y **el plan de gestión, encendido** ([la 118](docs/pasos/pasos-del-plan-de-gestion.md)), con la 0198. **Decir sí o no a [la maqueta de cerrar un local](docs/maquetas/cerrar-un-local.html).**
2. **Probar lo del 25-dic**, ya desplegado: Stripe con dinero de mentira ([la 111](docs/pasos/pasos-de-stripe-de-verdad.md), desde B2; si la página no pide el NIF, no se enciende el de verdad), [la 112](docs/pasos/pasos-de-preparado-para-crecer.md) y [la 113](docs/pasos/pasos-de-la-caja-y-el-movil-perdido.md). También la [109](docs/pasos/pasos-del-ticket-a-partes.md) y la [110](docs/pasos/pasos-de-la-cuenta-de-cada-uno.md).
3. **Probar, por orden**: una sola lista, en [las pruebas pendientes](docs/pruebas-pendientes.md), apartado 0. Las once primeras filas son lo que hace falta antes de vender.
4. **El correo de Estook**: verificado en Resend el 20-dic. Pedir «He olvidado mi contraseña» y ver que llega.
5. **Uber**: si no se hizo antes del 18-dic, contestar a su caso con el aviso de la pausa, cómo se quita un retraso, cómo se acaba un pedido de prueba y las ofertas (los textos, en la [0189](docs/decisiones/0189-conectar-uber-sin-quedarse-atascado.md), apartado 5, y en [la 69](docs/pasos/pasos-de-uber-en-carta-online.md)).
6. **Tapaya**: cerrar la tarifa, y la prueba con el móvil de su madre. En su panel, solo «Plugin», y los logos y el naranja en «App Theme» ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)).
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
| **El Stripe de verdad**                                                                                                                             | **Ya**, en cuanto la 111, B2, salga bien (Richi, 25-dic: decidido, no se pregunta más)                             |
| **El alta de autónomo**                                                                                                                             | Cuando entre el primer cliente que pague                                                                           |
| **Las facturas de la cuota conformes a VeriFactu**                                                                                                  | El 6 de octubre de 2028, como los restaurantes (Anexo 1.2). Falta ver en el BOE el acuerdo que confirma el decreto |

**Sin decidir, y es de Richi**: una sola lista, con su ejemplo y su recomendación, en [el informe final](docs/auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), apartado 5, **del 13 al 19**.

**Cuando quiera:** quitar «Automatically expose new tables» en Supabase, regenerar las claves de Google que pasaron por un chat, y preguntar a Just Eat, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin su tablet.

---

## 3 · El siguiente paso

1. **Lo que cuente Richi** de los fallos que ha visto, y lo que salga al probar.
2. **Cerrar un local**, en cuanto diga sí a su maqueta: el 1 del [camino](docs/MAPA-de-modulos.md).
3. **El APPCC**, el 2 del camino.

**Lo que decidió la IA por su cuenta**: en Gestión, en la 0232, apartados 6 y 7, y en la 0231, apartado 6; en el Centro de control, en la 0230, apartado 6; en subir y bajar de plan, en la 0229, apartado 6; y en el PIN y la contraseña, en la 0228, apartado 6. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
