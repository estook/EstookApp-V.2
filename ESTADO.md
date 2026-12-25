# ESTADO DEL PROYECTO

Última actualización: 25 de diciembre de 2026 · **En `main` y en producción, todo hasta la #337: 188 migraciones y la API** (25-dic). **La caja para Windows 1.14.0, publicada.** Por fusionar, en este orden: el ticket a partes (la 0189), la cuenta de cada uno (la 0190) y Stripe, con la API y la caja 1.16.0.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en la historia: [hasta el 22-dic](docs/historia/ESTADO-hasta-el-22-dic-2026.md) y [hasta el 11-dic](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **La auditoría a fondo** (Richi, 22-dic), en seis partes, una por chat: [su lista](docs/auditorias/la-auditoria-a-fondo.md). **La parte 1, velocidad y capacidad, hecha** ([su informe](docs/auditorias/auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md), [0205](docs/decisiones/0205-que-todo-responda-al-momento.md)), **en producción** ([#322](https://github.com/estook/EstookApp-V.2/pull/322), la 0181 y la API).
- **La parte 2, Seguridad, hecha** ([su informe](docs/auditorias/auditoria-2026-12-23-parte-2-seguridad.md)) y en producción ([#324](https://github.com/estook/EstookApp-V.2/pull/324), [0207](docs/decisiones/0207-la-cuenta-es-de-la-persona.md); [#325](https://github.com/estook/EstookApp-V.2/pull/325), [0208](docs/decisiones/0208-los-topes-de-intentos.md)).
- **La parte 3, El dinero y las cifras, hecha** ([su informe](docs/auditorias/auditoria-2026-12-24-parte-3-el-dinero-y-las-cifras.md), [0212](docs/decisiones/0212-lo-vendido-es-lo-cobrado.md)) y en producción ([#330](https://github.com/estook/EstookApp-V.2/pull/330), la 0184 y la API). La vuelta con el Stripe de prueba de verdad, en la 0222.
- **Las cuentas finas** ([0213](docs/decisiones/0213-las-cuentas-finas.md), [#331](https://github.com/estook/EstookApp-V.2/pull/331)) y **el ticket, nada más cobrar** ([0214](docs/decisiones/0214-el-ticket-nada-mas-cobrar.md), [#332](https://github.com/estook/EstookApp-V.2/pull/332)), **en producción** desde el 24-dic, con la 0185 y la API. El ticket no se ha probado con Verifacti ni con una impresora de verdad.
- **«Mandar a cocina» y «Marchar», al momento** ([0215](docs/decisiones/0215-mandar-y-marchar-al-momento.md), [#333](https://github.com/estook/EstookApp-V.2/pull/333)), **en producción** desde el 24-dic. Falta que Richi la pruebe.
- **La parte 4, Un servicio de verdad, hecha** ([su informe](docs/auditorias/auditoria-2026-12-24-parte-4-un-servicio-de-verdad.md), [0216](docs/decisiones/0216-un-servicio-de-verdad.md)) y **en producción** ([#334](https://github.com/estook/EstookApp-V.2/pull/334), la 0186, la 0187, la API y la caja 1.13.0). Falta probarla con aparatos.
- **Las bebidas de Uber y Glovo a la barra** ([0217](docs/decisiones/0217-lo-que-decidio-richi-de-la-parte-4.md), [#335](https://github.com/estook/EstookApp-V.2/pull/335)), **en producción** desde el 25-dic, con la API. Falta que Richi la pruebe.
- **Los cambios llegan a la cocina** ([0218](docs/decisiones/0218-los-cambios-llegan-a-la-cocina.md), [#336](https://github.com/estook/EstookApp-V.2/pull/336)), **en producción** desde el 25-dic, con la 0188, la API y la caja 1.14.0. Falta que Richi la pruebe, y con una impresora de verdad.
- **La parte 5, Legal, caídas y código, hecha** ([su informe](docs/auditorias/auditoria-2026-12-25-parte-5-legal-caidas-y-codigo.md), [0219](docs/decisiones/0219-legal-caidas-y-codigo.md), [#337](https://github.com/estook/EstookApp-V.2/pull/337)) y **en producción** desde el 25-dic, con la API. El vigilante de Sentry mira `/salud/entera` cada minuto (Sentry incluye uno: antes miraba `estook.com`).
- **Lo que contestó Richi de la parte 5** (25-dic), en **cuatro entregas seguidas, cada rama sobre la anterior**. **El APPCC no se empieza en este chat.**
  - 1, el ticket, el aviso y las licencias ([0220](docs/decisiones/0220-el-ticket-a-partes-el-aviso-y-las-licencias.md), [#338](https://github.com/estook/EstookApp-V.2/pull/338)), **hecha y sin fusionar**.
  - 2, el código que sobra y la cuenta de cada uno ([0221](docs/decisiones/0221-el-codigo-que-sobra-y-la-cuenta-de-cada-uno.md), [#339](https://github.com/estook/EstookApp-V.2/pull/339)), **hecha y sin fusionar**.
  - 3, Stripe, listo para encender ([0222](docs/decisiones/0222-stripe-listo-para-encender.md), [#340](https://github.com/estook/EstookApp-V.2/pull/340)), **hecha y sin fusionar**. Falta pasar `stripe:probar`, que pide una clave de prueba de Richi.
  - 4, la parte 6, el informe final.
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

1. **El ticket a partes, el aviso y las licencias**: fusionar, migrar la 0189, desplegar la API, publicar la caja 1.15.0 y probar ([la 109](docs/pasos/pasos-del-ticket-a-partes.md)).
   - **Después, el código que sobra y la cuenta de cada uno**: fusionar, migrar la 0190, desplegar la API y publicar la caja 1.16.0, que lleva dentro la 1.15.0 ([la 110](docs/pasos/pasos-de-la-cuenta-de-cada-uno.md)). **Y mirar la maqueta** de cerrar Estook en un móvil perdido.
   - **Después, Stripe**: fusionar, desplegar la API, y [la 111](docs/pasos/pasos-de-stripe-de-verdad.md): la clave de prueba y `stripe:probar`, pagar con la tarjeta de mentira y, si todo sale, encender el de verdad.
   - **Los cambios en la cocina y la parte 5**, ya en producción: probar [la 107](docs/pasos/pasos-de-los-cambios-en-la-cocina.md), paso 5, y [la 108](docs/pasos/pasos-de-legal-caidas-y-codigo.md), pasos 5 y 6.
   - **Las bebidas a la barra**, ya en producción: probar [la 106](docs/pasos/pasos-de-las-bebidas-a-la-barra.md), paso 4.
   - **Lo del 24-dic**, ya en producción: probar [la 104](docs/pasos/pasos-de-mandar-al-momento.md), del apartado 4 en adelante, y [la 105](docs/pasos/pasos-de-un-servicio-de-verdad.md), del 5 en adelante.
   - **Las cuentas finas y el ticket nada más cobrar**, ya en producción: probar [la 102](docs/pasos/pasos-de-las-cuentas-finas.md) y [la 103](docs/pasos/pasos-del-ticket-nada-mas-cobrar.md). **Y decir sí o no** a restar lo devuelto con tarjeta al comparar con el datáfono.
   - **Las cifras cuadran**, ya en producción: probar [la 101](docs/pasos/pasos-de-las-cifras-cuadran.md), paso 4.
   - **La caja de centro, con permiso** ([la 100](docs/pasos/pasos-de-la-caja-de-centro-con-permiso.md)): la 1.12.0 ya está publicada; probarla (paso 5). **Y probar lo de seguridad ya en producción**: [la 98](docs/pasos/pasos-de-la-misma-regla-en-todas-las-puertas.md), paso 3, y [la 99](docs/pasos/pasos-de-quien-fue-y-los-topes.md), paso 3.
   - **Los topes de intentos**, ya en producción: probar [la 97](docs/pasos/pasos-de-los-topes-de-intentos.md), paso 3. De la cuenta de cada persona, ya en producción, probar [la 96](docs/pasos/pasos-de-la-cuenta-es-de-la-persona.md), paso 4. De la velocidad, probar [la 94](docs/pasos/pasos-de-la-velocidad.md), del 4 al 6, y **decidir cinco cosas** del [informe](docs/auditorias/auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md), apartado 6 (la B, que el cobro no espere a Verifacti, ya está hecha). De [el camino](docs/MAPA-de-modulos.md), sí o no a varios locales en dos partes ([0201](docs/decisiones/0201-el-camino-hasta-vender.md), apartado 7).
   - **De la parte 2 de la auditoría**: mirar [sus cuentas](docs/auditorias/auditoria-2026-12-23-parte-2-seguridad.md) (apartado 7). Para una empresa de seguridad no hay dinero ahora (Richi, 23-dic).
2. **Probar lo último**, ya en producción, en este orden. Sus pasos, en [las pruebas pendientes](docs/pruebas-pendientes.md):
   - **Lo del 22-dic**: lo que no cuadra ([la 91](docs/pasos/pasos-de-lo-que-no-cuadra.md)), Movimientos y Ventas ([la 92](docs/pasos/pasos-de-movimientos-y-ventas.md)) y Equipo ([la 93](docs/pasos/pasos-de-equipo.md)).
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

**Sin decidir, y es de Richi:**

1. **Fogón**: qué modelo es «el grande» y si se venden créditos de más, que hoy no caben en el tope de 1,65 €. Con la prueba final del coste (M27).
2. **Para Estook TPV** (Anexo, «Lo que sigue pendiente de Richi»): el soporte en horario de servicio, si el camarero cobra por defecto, y el tope de tickets dentro del precio. **Y el certificado de NO VERI\*FACTU**: dijo «el gratuito»; se comprueba en la fuente oficial.
3. **Las cosas pequeñas sin puesto** del camino (apartado 3): si quiere alguna.

**Cuando quiera:** quitar «Automatically expose new tables» en Supabase, regenerar las claves de Google que pasaron por un chat, y preguntar a Just Eat, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin su tablet.

---

## 3 · El siguiente paso

**La cuarta de las cuatro entregas** (apartado 0), y la última: **la parte 6, el informe final** ([su lista](docs/auditorias/la-auditoria-a-fondo.md)). Falta pasar el plugin Claude Security a las apps, **solo con el sí de Richi**. Lo siguiente del [camino](docs/MAPA-de-modulos.md), el APPCC, en otro chat.

**Lo que decidió la IA por su cuenta**: en Stripe, en la [0222](docs/decisiones/0222-stripe-listo-para-encender.md), apartado 6; en la cuenta de cada uno, en la [0221](docs/decisiones/0221-el-codigo-que-sobra-y-la-cuenta-de-cada-uno.md), apartado 6; en el ticket a partes, en la [0220](docs/decisiones/0220-el-ticket-a-partes-el-aviso-y-las-licencias.md), apartado 7; en legal, caídas y código, en la [0219](docs/decisiones/0219-legal-caidas-y-codigo.md), apartado 9; en los cambios en la cocina, en la [0218](docs/decisiones/0218-los-cambios-llegan-a-la-cocina.md), apartado 6. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
