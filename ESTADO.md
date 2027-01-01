# ESTADO DEL PROYECTO

Última actualización: 1 de enero de 2027 · **En producción, todo hasta la #391: 216 migraciones y la API** (mirado el 1-ene). La caja para Windows, en la 1.19.0.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en la historia: [hasta el 22-dic](docs/historia/ESTADO-hasta-el-22-dic-2026.md) y [hasta el 11-dic](docs/historia/ESTADO-hasta-el-11-dic-2026.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **La pausa antes de «Los menús»** (1-ene, [0270](docs/decisiones/0270-la-pausa-del-1-ene.md), con el encargo entero de Richi): seis bloques, y **entre uno y otro se le espera**. El 1 está hecho; el 2 espera su sí; el 3 está construido y espera que lo pruebe; los demás, por hacer. **Al acabar el 6 se le recuerda [lo que queda para el final](docs/lo-que-queda-para-el-final.md)**: los puntos B, C y D con una cuenta nueva, no en Pizzeriacazzo.
- **Los Ajustes nuevos, construidos** (1-ene, [0272](docs/decisiones/0272-los-ajustes-nuevos.md), bloque 3 de la pausa): la maqueta la aprobó Richi, con cambios. En la rama `los-ajustes-nuevos`, sin fusionar. Llevan **la migración 0217 y la API**. Falta que los fusione y los pruebe, con [sus pasos](docs/pasos/pasos-de-los-ajustes-nuevos.md) (la 146).
- **Tapaya, repasado contra su documentación** (1-ene, [0269](docs/decisiones/0269-tapaya-repasado.md), #389, en producción): siete fallos arreglados, el peor con dinero del cliente retenido, y las pruebas que faltaban. Lleva también el arreglo de la prueba que dejó `main` en rojo el día 1 (lección 447).
- **Los pedidos online, parte 1, en producción** (31-dic, [0265](docs/decisiones/0265-pedidos-online-parte-1.md), #384, con la migración 0215 y la API): la tienda de cada local, para recoger y a domicilio, pagando en el local o en la puerta. **Falta que Richi los pruebe**, con [sus pasos](docs/pasos/pasos-de-los-pedidos-online-1.md) desde el apartado 2 (la 142).
- **Volver al pedido** (31-dic, [0268](docs/decisiones/0268-volver-al-pedido.md)): en producción desde el 1-ene (#387), sin migración ni API. Falta que Richi lo pruebe, con [sus pasos](docs/pasos/pasos-de-volver-al-pedido.md) (la 145).
- **Las cartas y la tienda, en catalán, gallego y euskera** (31-dic, [0266](docs/decisiones/0266-las-cartas-en-catalan-gallego-y-euskera.md), #385): en producción. Falta que Richi lo pruebe, con [sus pasos](docs/pasos/pasos-de-las-cartas-en-cinco-idiomas.md) desde el apartado 2 (la 143).
- **Pagar los pedidos online con tarjeta** (31-dic, [0267](docs/decisiones/0267-pagar-online.md), #386): en producción, con la migración 0216 y la API. **En pruebas.** El panel de Tapaya, preparado y mirado el 1-ene: a Richi le falta quitar el «Receipt logo». **El pago de prueba (la 144) se hace al acabar la pausa, con una cuenta nueva**: IKATZ no admite internet.
- **Tapaya no deja repetir un CIF** (su documentación, visto el 1-ene): con lo de hoy, una empresa con dos locales solo podría cobrar con tarjeta en uno. **Es lo primero que hay que preguntar en la reunión** de hacia el 8-ene ([pregunta 23](docs/estook-tpv-android-y-el-cobro.md)); no afecta a un restaurante con un solo local.
- **No se puede abrir otro local una vez acabado el alta** (visto el 1-ene): `crear_local` solo se usa en el alta, que dice «se añade desde Ajustes», y en Ajustes no está. Es el bloque 4 de la pausa.
- **Pagar online sin la facturación puesta** (visto el 1-ene en `cobrar-lo-online.ts`): el dinero se cobra antes de hacer el ticket, así que a un local sin facturación se le cobraría al cliente y no habría ni ticket ni apunte en la caja. Hoy no le pasa a nadie. Es el bloque 2 de la pausa: **falta que Richi elija**, con las opciones de la [0270](docs/decisiones/0270-la-pausa-del-1-ene.md), apartado 4.
- **La madrugada del día 1 de mes** (1-ene, #388, solo la app): «Todo lo comprado» se abría en el mes anterior, sin lo de hoy, y el botón «Ver las de diciembre» abría noviembre. Arreglado, con sus pruebas (lección 445).
- **Los idiomas en toda la app y el TPV** (31-dic, pedido por Richi): estudiado en la [0263](docs/decisiones/0263-los-idiomas-en-toda-la-aplicacion.md), con su puesto casi al final. **Hoy, Ajustes › Idioma guarda lo elegido y no cambia nada**: Richi quiere que siga a la vista hasta que funcione (1-ene, 0272).
- **Los logos de Uber Eats y Glovo, los de verdad** ([0264](docs/decisiones/0264-los-logos-de-uber-eats-y-glovo.md), #382): fusionados el 31-dic, sin migración ni API. Falta que Richi los mire.
- **Un solo cobro y la venta rápida con su número** ([0260](docs/decisiones/0260-un-solo-cobro-y-la-rapida-con-su-numero.md), aprobada por Richi con [su maqueta](docs/maquetas/un-solo-cobro-y-las-rapidas.html)): en producción desde el 31-dic (#379), con la migración 0214 y la API. Falta que Richi lo pruebe. El servidor todavía acepta un efectivo sin PIN, por las cajas sin actualizar (0260, apartado 4).
- **Las librerías, al día** ([0258](docs/decisiones/0258-las-librerias-al-dia.md)): en producción desde el 31-dic (#378), con la caja 1.19.0 publicada. Falta que Richi lo pruebe.
- **El reparto del local** ([0253](docs/decisiones/0253-el-reparto-del-local-la-propuesta.md)). **En producción, las cuatro primeras** (#373 a #377; [0254](docs/decisiones/0254-para-llevar-claro-y-en-orden.md), [0255](docs/decisiones/0255-quien-lo-lleva-y-su-dinero.md), [0256](docs/decisiones/0256-el-movil-que-solo-reparte.md) y [0257](docs/decisiones/0257-lo-que-ahorra-teclear.md)), por probar. **La 5 no se empieza**: espera a Tapaya, y la reunión se ha aplazado a hacia el 8 de enero (0253, apartado 13).
- **Servicio y Negocio** ([0240](docs/decisiones/0240-servicio-y-negocio-la-propuesta.md), aprobada por Richi con [su maqueta](docs/maquetas/servicio-y-negocio.html)), en cuatro entregas. **En producción, la 1, la 2 ([0242](docs/decisiones/0242-el-resumen-el-dinero-y-los-platos.md)) y la 3** ([0243](docs/decisiones/0243-la-gestoria.md)) (#360 a #362). Falta que Richi las pruebe.
- **Las reseñas**, la entrega 4 ([0244](docs/decisiones/0244-las-resenas-lo-medido.md), fusionada en la #363, solo documentos): medida, y decidido solo el camino de Google. Falta que Google conteste.
- **El admin y los vendedores** ([0245](docs/decisiones/0245-el-admin-los-vendedores-y-lo-que-nos-queda.md), aprobada por Richi con [su maqueta](docs/maquetas/el-admin-y-los-vendedores.html)), en cuatro entregas. En producción, la 1, el aspecto y la Auditoría ([0246](docs/decisiones/0246-el-aspecto-del-admin-y-la-auditoria-en-frases.md), #365), y la 2, los códigos y el descuento para todos ([0247](docs/decisiones/0247-los-codigos-y-el-descuento-general.md), #367). Falta que Richi las pruebe.
- **Lo demás de los vendedores, también en producción y por probar** (mirado el 30-dic): la comisión y los pagos ([0248](docs/decisiones/0248-la-comision-y-los-pagos.md), #368), el contrato en PDF ([0249](docs/decisiones/0249-el-contrato-de-cada-comision.md), #369), el cliente que se va y vuelve ([0250](docs/decisiones/0250-el-cliente-que-se-va-y-vuelve.md), #370) y la rentabilidad ([0251](docs/decisiones/0251-la-rentabilidad.md), #371). No queda nada por construir.
- **El alta del vendedor sin código, la tarjeta de Pay y el carrusel de la web sin borroso** ([0252](docs/decisiones/0252-el-alta-sin-codigo-y-la-tarjeta-de-pay.md)), en producción desde el 30-dic (#372). Falta que Richi lo pruebe.
- **Las ventas por horas, de madrugada** (#366), en producción.
- **El APPCC, entero y en producción** ([0237](docs/decisiones/0237-el-appcc-el-dia-a-dia.md), [0238](docs/decisiones/0238-el-appcc-la-cocina.md) y [0239](docs/decisiones/0239-el-appcc-para-sanidad.md); #356 a #358). La caja 1.18.0, la que imprime pegatinas, está publicada (29-dic). Falta que Richi lo pruebe.
- **Cerrar un local** ([0234](docs/decisiones/0234-cerrar-un-local.md)) y **elegir plan** ([0235](docs/decisiones/0235-elegir-plan-rehecha.md)): fusionadas (#353 y #354), con la migración 0199 y la API puestas (mirado el 27-dic). Falta que Richi las pruebe.
- Las cinco entregas de la 0227 (#347 a #351) están en producción desde el 27-dic, con su [auditoría](docs/auditorias/auditoria-2026-12-27-los-planes-y-el-dinero.md). **Gestión ya se puede contratar**, con Stripe en modo prueba. Falta que Richi las pruebe.
- Las cuatro entregas del 25-dic (#342 a #345), también en producción y por probar.
- **La auditoría a fondo, hecha y en producción** (25-dic): [su lista](docs/auditorias/la-auditoria-a-fondo.md) y [el informe final](docs/auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), que dice qué falta para vender. Falta que Richi lo pruebe, y con aparatos.
- **La revisión con el plugin Claude Security**: hechos el servidor y la base, y en producción lo arreglado. **A las apps no se pasa** (Richi, 25-dic): no se vuelve a preguntar. Lo que queda sin arreglar, solo en la carpeta privada.
- Un fallo de seguridad sin arreglar no se escribe aquí: va en `C:\Users\rixy-\estook-auditoria-privada`, y **lo que haya apuntado se lee al empezar**.

**Lo que hay que saber al tocar algo:**

- **El alta en Tapaya pide el local e internet a la vez** (0267), porque después no se puede añadir. IKATZ se dio de alta antes, solo para el local. **Al primer restaurante de verdad se le da de alta con la tarifa ya hablada** ([lo leído](docs/estook-tpv-android-y-el-cobro.md), 12.4).
- **Los envases de plástico de lo de llevar** se cobran aparte y salen en el ticket, por ley ([lo investigado](docs/legal/lo-investigado.md), J3). Con la 0265 ya se puede, en Carta online › Pedidos online › Envase; **en la venta rápida, todavía no**.
- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google», y sus reseñas serían las de otro.
- **La tienda de prueba de Uber**, «Estook Test Restaurant», conectada a IKATZ desde el 16-dic. Su contraseña está en el gestor de contraseñas de Richi.

---

## 1 · Dónde estamos

|             |                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`main`**  | Todo fusionado hasta la **#391** (1-ene). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                               |
| **Base**    | Supabase, **216 de 216** migraciones (31-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                            |
| **API**     | Con todo lo de `main` (1-ene)                                                                                                                                |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar        |
| **La caja** | Para Windows, la 1.19.0 (31-dic), con las librerías al día                                                                                                   |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                 |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **ensayada entera** (0219) y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Lo que hace falta para seguir con la pausa**: fusionar los Ajustes nuevos, poner la 0217, desplegar la API y probarlos, con [sus pasos](docs/pasos/pasos-de-los-ajustes-nuevos.md); y decir si «pagar online» exige la facturación puesta ([0270](docs/decisiones/0270-la-pausa-del-1-ene.md), apartado 4). Lo demás puede esperar: está en [lo que queda para el final](docs/lo-que-queda-para-el-final.md).

**Cuando quiera:** probar «Volver al pedido» (la 145) y los pedidos online, con [los suyos](docs/pasos/pasos-de-los-pedidos-online-1.md) desde el apartado 2 (la 142), y las cartas en cinco idiomas (la 143).

**Y lo ya desplegado:**

0. **Probar el cobro**, ya desplegado, con [sus pasos](docs/pasos/pasos-de-un-solo-cobro.md) desde el apartado 2 (la 140), y **que lo demás sigue igual con las librerías nuevas**, con [los suyos](docs/pasos/pasos-de-las-librerias-al-dia.md) desde el 4 (la 139). Y **probar el reparto**, ya desplegado y por orden: [la 1](docs/pasos/pasos-del-reparto-1.md) (la 135), [la 2](docs/pasos/pasos-del-reparto-2.md) (la 136), [la 3](docs/pasos/pasos-del-reparto-3.md) (la 137) y [la 4](docs/pasos/pasos-del-reparto-4.md) (la 138). La 2 viene apagada: se enciende en Ajustes › Reparto.
1. **Probar Servicio y Negocio**, ya desplegado y por orden: [la 1](docs/pasos/pasos-de-servicio-y-negocio-1.md) (la 124), [la 2](docs/pasos/pasos-de-servicio-y-negocio-2.md) (la 125) y [la 3](docs/pasos/pasos-de-servicio-y-negocio-3.md) (la 126). Y **pedir a Google las reseñas**, con [estos](docs/pasos/pasos-de-servicio-y-negocio-4.md) (la 127).
2. **Probar el APPCC**, ya puesto y por orden: [el día a día](docs/pasos/pasos-del-appcc-el-dia-a-dia.md) (la 121), [la cocina](docs/pasos/pasos-del-appcc-la-cocina.md) (la 122) y [Sanidad](docs/pasos/pasos-del-appcc-para-sanidad.md) (la 123).
3. **Probar lo del 27-dic**, ya desplegado y por este orden: [el PIN de un gerente](docs/pasos/pasos-del-pin-de-quien-lleva-un-local.md) (la 114), [Stripe con dinero de mentira](docs/pasos/pasos-de-stripe-de-verdad.md) (la 111, desde B2; si la página no pide el NIF, no se enciende el de verdad), [subir y bajar de plan](docs/pasos/pasos-de-subir-y-bajar-de-plan.md) (la 115), [el Centro de control](docs/pasos/pasos-del-centro-de-control.md) (la 116), [que la caja sigue igual](docs/pasos/pasos-de-gestion-por-dentro.md) (la 117) y [contratar Gestión](docs/pasos/pasos-del-plan-de-gestion.md) (la 118).
4. **Probar lo del 25-dic**, ya desplegado: [la 112](docs/pasos/pasos-de-preparado-para-crecer.md) y [la 113](docs/pasos/pasos-de-la-caja-y-el-movil-perdido.md). También la [109](docs/pasos/pasos-del-ticket-a-partes.md) y la [110](docs/pasos/pasos-de-la-cuenta-de-cada-uno.md).
5. **Probar lo último**, ya desplegado: [cerrar un local](docs/pasos/pasos-de-cerrar-un-local.md) (la 119) y [elegir plan](docs/pasos/pasos-de-elegir-plan.md) (la 120).
6. **El admin**: seguir [los pasos de lo último](docs/pasos/pasos-del-alta-sin-codigo-y-la-tarjeta-de-pay.md) (la 134). Y probar lo ya desplegado: [el aspecto](docs/pasos/pasos-del-aspecto-del-admin.md) (la 128), [los códigos](docs/pasos/pasos-de-los-codigos-y-el-descuento.md) (la 129), [la comisión](docs/pasos/pasos-de-la-comision-y-los-pagos.md) (la 130), [el contrato](docs/pasos/pasos-del-contrato-de-la-comision.md) (la 131), [el cliente que vuelve](docs/pasos/pasos-del-cliente-que-vuelve.md) (la 132) y [la rentabilidad](docs/pasos/pasos-de-la-rentabilidad.md) (la 133). Desde el 1 de enero, pagar y confirmar los gastos de diciembre.
7. **Probar, por orden**: una sola lista, en [las pruebas pendientes](docs/pruebas-pendientes.md), apartado 0. Las once primeras filas son lo que hace falta antes de vender.
8. **El correo de Estook**: verificado en Resend el 20-dic. Pedir «He olvidado mi contraseña» y ver que llega.
9. **Uber**: si no se hizo antes del 18-dic, contestar a su caso con el aviso de la pausa, cómo se quita un retraso, cómo se acaba un pedido de prueba y las ofertas (los textos, en la [0189](docs/decisiones/0189-conectar-uber-sin-quedarse-atascado.md), apartado 5, y en [la 69](docs/pasos/pasos-de-uber-en-carta-online.md)).
10. **Tapaya**, en la reunión de hacia el 8 de enero: cerrar la tarifa, **también la de internet**, y preguntarles [lo que falta](docs/estook-tpv-android-y-el-cobro.md) (11.4, del 8 al 13, y 12.6, del 14 al 28), y la prueba con el móvil de su madre. En su panel, solo «Plugin», y los logos y el naranja en «App Theme» ([0160](docs/decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), [0161](docs/decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)).
11. **Pequeñas**: borrar la clave «Estook pruebas»; poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase; el logo de 1906 y la foto de las croquetas a 320 px o más, para Uber; y contestar los cambios que la IA hizo a la maqueta de la pausa del 8-nov (0142, sección 8) y cuánto dura el logo al abrir (0130).

**IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso. Giulietta (M28) es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173). **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Estook Pay · 2 y el piloto (0161).

**Con fecha o con condición:**

| Qué                                                                                                                                                 | Cuándo                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **La mudanza, todo junto** (Plan, M27)                                                                                                              | Antes del primer cliente que pague o de vender Estook TPV, lo que llegue antes                       |
| **El contrato de encargado**, revisado y en el alta                                                                                                 | Antes del primer cliente que pague                                                                   |
| **En Verifacti, que ya se paga** (la oferta de startup, [el precio](docs/el-precio-de-verifacti.md)): dar de alta el NIF y firmar la representación | Por cada restaurante real, al pasar a real                                                           |
| **VeriFactu en real**                                                                                                                               | Cuando estén la mudanza y las pruebas. IKATZ se queda con la empresa de pruebas                      |
| **La copia de cada día**, al pagar Supabase                                                                                                         | Antes del primer cliente. Hasta entonces, la de los lunes                                            |
| **El Stripe de verdad**                                                                                                                             | **Ya**, en cuanto la 111, B2, salga bien (Richi, 25-dic: decidido, no se pregunta más)               |
| **Que un asesor vea el contrato de los vendedores** (0245, apartado 7)                                                                              | Antes del primer pago a un vendedor                                                                  |
| **El alta de autónomo**                                                                                                                             | Cuando entre el primer cliente que pague                                                             |
| **Las facturas de la cuota conformes a VeriFactu**                                                                                                  | El 6 de octubre de 2028, como los restaurantes (Anexo 1.2): decreto confirmado, en el BOE del 24-dic |

**Sin decidir, y es de Richi**: en una sola lista, con su ejemplo y su recomendación, en [el informe final](docs/auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), apartado 5, **del 13 al 19**.

**Cuando quiera:** quitar «Automatically expose new tables» en Supabase, regenerar las claves de Google que pasaron por un chat, y preguntar a Just Eat, en `integrations@justeattakeaway.com`, si en España se puede trabajar sin su tablet.

---

## 3 · El siguiente paso

**La pausa** ([0270](docs/decisiones/0270-la-pausa-del-1-ene.md)): el bloque 2, en cuanto Richi elija, y la propuesta y la maqueta del bloque 4, añadir un local. Los menús van después de los seis bloques ([el camino](docs/MAPA-de-modulos.md)).

**La auditoría de cada cuatro entregas (Plan, E5), aplazada por Richi** (29-dic): iban cinco entregas de código desde la última, y con la 3 del admin, el contrato, el cliente que vuelve, la rentabilidad, las cuatro del reparto y la del cobro son catorce; con los pedidos online, las cartas en cinco idiomas, pagar online y volver al pedido, dieciocho, y con Tapaya y los Ajustes nuevos, veinte. No se hace hasta que él la pida.

Las reseñas se construyen cuando Google conteste. Si Richi cuenta un fallo de sus pruebas (de la 111 a la 146), va antes.

**Lo que decidió la IA por su cuenta**: en los Ajustes nuevos, en la 0272, apartados 5 y 6; en las cartas en cinco idiomas, en la 0266, apartado 3; en los pedidos online, en la 0265, apartados 4 y 5; en el cobro, en la 0260, apartados 4 y 5; en las librerías, en la 0258, apartado 3; en el reparto, en la 0257 y la 0256, apartado 4, y en la 0255, apartado 5; en Para llevar, en la 0254, apartado 4; en el admin, de la 0246 a la 0252; en Servicio y Negocio, en la 0243, la 0242 y la 0241, apartado 4; en el APPCC, en la 0239 y la 0238, apartados 3 y 4, y en la 0237, apartados 4 y 6. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
