# 0161 · Estook Pay · 2 · Cobrar con tarjeta: la maqueta aprobada, lo que dice Tapaya y las tres entregas

**Fecha:** 2 de diciembre de 2026
**Estado:** la maqueta, aprobada por Richi el 2-dic («me encanta»). Se construye en tres entregas
en la rama `estook-pay-2-las-maquetas`.
**Sigue:** la [0160](0160-estook-pay-1-los-precios-y-tapaya.md) (los precios y Tapaya), cuyo
apartado 7 (lo que había que confirmar con Tapaya) **queda casi entero resuelto aquí**, y la
[0134](0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md) (cobrar en el aparato).
**Cambia:** la investigación del cobro (apartado 11), la web pública, el mapa y ESTADO.

[La maqueta](../maquetas/estook-pay-2.html), con diez apartados, es lo que se construye. Richi la
revisó dos veces el 2-dic. Esta decisión recoge lo que pidió, lo que la IA comprobó en la
documentación de Tapaya y cómo se reparte el trabajo.

## 1 · Lo que pidió Richi (2-dic)

1. **Tapaya no se nombra en pantalla.** Estook habla como una sola empresa: «Estamos revisando tus
   datos», «Necesitamos una cosa más», «Ya cobras con tarjeta». Tapaya solo sale en la letra
   pequeña que se despliega («Quién procesa los pagos»), porque la ley obliga a decirlo.
2. **Vincular un aparato por QR, o por código si no tiene cámara.**
3. **La pantalla de cobro, con efecto de pago** y los colores de Estook: ondas y una tarjeta que se
   acerca mientras espera, un visto con confeti al cobrar y una equis que tiembla si la rechazan.
   El texto: **«Acerca la tarjeta al lector NFC»**.
4. **Las comisiones no van en Ajustes.** Ajustes enseña lo cobrado y cuándo llega. Las tarifas
   viven en una página de estook.com (`/tarifas-de-pago`), con su enlace en la letra pequeña al
   pasar a Pay y al activarlo.
5. **«Cobra con tarjeta con tu teléfono Android»**, en negrita y la primera línea de Pay: un dueño
   de 50 a 70 años no sabe qué es NFC. Debajo, «En iPhone, no».
6. **Un botón «Más información»** al pasar a Pay, que lleva a una página de estook.com con los tres
   planes en pestañas. **No se enseña hasta que esa página exista** (la web va justo después,
   [web-publica.md](../web-publica.md)).

**Las dos preguntas que no contestó** se toman de la maqueta aprobada: si Tapaya rechaza a un local,
**dos salidas** (pasar a Pro, sin pagar los días de Pay, o cancelar, con la devolución de lo no
usado); y **sin propina con tarjeta** por ahora (Tapaya la permite con `tipAmount`: se puede añadir
sin rehacer nada).

## 2 · Lo que dice la documentación de Tapaya (leída entera el 2-dic)

Richi preguntó si la IA podía averiguarlo sola. **Sí**: Tapaya publica toda su documentación
(`docs.tapaya.com`, con `llms-full.txt`, su servidor MCP y su OpenAPI). Lo que sale:

| Lo que había que saber             | Lo que dice Tapaya                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Su app con la marca de Estook**  | **Sí.** En su panel, «Settings › Application › App Theme»: logo, símbolo, logo del recibo y colores, en claro y en oscuro. Se aplica a toda su app de cobro. Hay también «Custom Google Play listing» y «Custom onboarding appearance»; cómo quedan en la tienda y en el alta se pregunta a `developers@tapaya.com`, que es lo que dicen para personalizarla.                                                                                                                                                                                                              |
| **El alta con la marca de Estook** | **Sí, si el formulario lo hace Estook** («Your Own UI»). Su página de alta es suya y, por lo publicado, no está en castellano (su pago online solo tiene inglés, checo, eslovaco y lituano). Con el formulario propio, **todo es Estook y en castellano**. Pide tres cosas: que el dueño acepte las condiciones y la privacidad de Tapaya (una casilla con sus enlaces), mandar la IP del dueño (`signerIp`) y **un justificante de domicilio de cada persona** (obligatorio desde hoy, 2-dic-2026).                                                                       |
| **Sus correos**                    | Tapaya manda al menos uno: al terminar el alta (`final: true`, «the KYB email») y, si hay contrato que firmar, el de la firma (`merchant.agreement.sent`). **No dice si llevan la marca del integrador**: se pregunta. Estook manda los suyos (la campana y el correo) en cada paso.                                                                                                                                                                                                                                                                                       |
| **Vincular por QR**                | **Sí.** Estook pide un código (`pairing-codes`, sirve una vez y dura 10 minutos) y enseña su `deepLink` como QR. Lo escanea la app de cobro del aparato.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Vincular sin cámara**            | **Abriendo el enlace en el propio aparato** («Opening `deepLink` on the device pairs it too»). En la app de Tapaya no hay sitio para escribir el código a mano: eso lo hace **nuestra app de Android** con su SDK (`Accept.ecr.pair(code)`). Hasta que exista (T8), el aparato sin cámara abre en su navegador `estook.com/tpv/`, toca «Vincular» y Estook abre el enlace.                                                                                                                                                                                                 |
| **Los avisos de Cloud Accept**     | **Ya existen** (en el panel ponían «Coming soon»). Van aparte de los de la organización: **una suscripción por local** (`POST /ecr/webhook-subscriptions`), cada una con **su propio secreto**, que solo se da al crearla. Eventos: el aparato se conecta, se desconecta o cambia de estado, la petición de cobro cambia, el pago cambia y la impresión. **Un aviso no es prueba de pago**: siempre se confirma contra su API, y si no llega, Estook pregunta.                                                                                                             |
| **Cobrar en el mismo teléfono**    | **Con Cloud Accept, no**: el cobro solo se abre si la app de cobro está en pantalla, y en segundo plano el aparato sale «no disponible». **Sí con su enlace de pago**: Estook crea el pago en su API y abre `tapaya-accept://pay?...` en el teléfono; la app cobra y Estook pregunta el resultado. Pero **ese enlace lleva el importe en euros enteros** («`amount=15` cobra 15,00»): con céntimos no sirve tal cual, y se pregunta. **Con nuestra app de Android (T8) sí, y bien**: su SDK cobra en céntimos y abre su pantalla con nuestros colores (`Accept.setTheme`). |
| **Imprimir en el aparato**         | **Sí**: Cloud Accept manda impresiones al aparato vinculado (`print-jobs`: líneas, columnas, imagen y QR). Sirve para el Sunmi con impresora.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Devolver**                       | Entera o en parte (`/integrator/organization/payment/{token}/refund`), con su aviso.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Lo que llega al banco**          | Ya sin la comisión (`netAmount`), a los dos días hábiles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

**Lo que queda por preguntar a Tapaya** (lo hace la IA por escrito a `developers@tapaya.com`
cuando Richi lo diga; enviar un correo en su nombre necesita su sí):

1. Si sus correos al dueño y su ficha de Google Play pueden llevar la marca de Estook.
2. Si su enlace de pago acepta céntimos.
3. La certificación MPoC, los Sunmi sin Google, y el alta de autónomos y sociedades españoles.
4. La tarifa en euros (Richi la negocia).

## 3 · Lo que decidió la IA (lo lógico no se pregunta)

1. **El alta, con formulario propio de Estook**, en castellano y con la marca: es lo que pidió
   Richi, y la página de Tapaya no lo cumple. Cuesta más (Estook mantiene el formulario cuando
   cambien las normas, que Tapaya publica), pero es la única forma de que el dueño no salga de
   Estook. Lleva la casilla de las condiciones de Tapaya, la IP y los documentos.
2. **Los secretos de cada local** (el de sus avisos de Cloud Accept) **se guardan cifrados** en la
   base, nunca en claro ni en el navegador.
3. **Un aviso nunca cierra un cobro**: Estook lo confirma en la API de Tapaya. Si no llega aviso en
   unos segundos, pregunta.
4. **Detrás de una sola pieza** (`ProveedorDatafono`, Anexo 10.7): si mañana se cambia de proveedor
   o llega la app de Android, cambia el cómo, no las pantallas.
5. **Pay deja de ser «próximamente»** cuando la entrega 2 esté en producción: no se cobra por lo que
   no funciona.

## 4 · Las tres entregas

| Entrega                              | Qué lleva                                                                                                                                                                                                                                                                                              | Cuándo se puede probar                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| **Pay · 2 · 1 · El alta**            | La cuenta de cobro de cada local, el formulario propio (negocio, titular, IBAN, documentos), «Estamos revisando tus datos», los avisos firmados de Tapaya en `/tapaya/aviso` (alta aprobada, rechazada o falta algo), la campana y el correo, «Ya cobras con tarjeta» y el rechazo con sus dos salidas | Con la cuenta de pruebas de Tapaya                     |
| **Pay · 2 · 2 · Vincular y cobrar**  | Vincular por QR (y por enlace sin cámara), los aparatos con su estado, la suscripción de avisos de cada local, cobrar desde la caja y desde Estook TPV con las pantallas de la maqueta, el ticket al cobrar, y Pay se puede contratar                                                                  | Con un Android de pruebas y su app de cobro de pruebas |
| **Pay · 2 · 3 · Devolver y cuadrar** | Devolver a la tarjeta, el cierre de caja con la tarjeta cobro a cobro, lo cobrado en Ajustes, imprimir en el Sunmi, y cobrar en el mismo teléfono si Tapaya confirma los céntimos                                                                                                                      | Con la entrega 2                                       |

Cada entrega tiene su PR, sus pruebas y sus pasos para Richi.

## 5 · Lo siguiente

1. **Pay · 2 · 1 · El alta.**
2. **La web de estook.com**, justo después de Pay · 2 ([web-publica.md](../web-publica.md)).
3. **Uber Eats** (M29) y la app de Android (T8), que trae el código a mano, cobrar en el mismo
   teléfono en céntimos y la pantalla de cobro con nuestros colores.
