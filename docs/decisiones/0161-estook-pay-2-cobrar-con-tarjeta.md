# 0161 · Estook Pay · 2 · Cobrar con tarjeta: la maqueta aprobada, lo que dice Tapaya y las tres entregas

**Fecha:** 2 de diciembre de 2026
**Estado:** la maqueta, aprobada por Richi el 2-dic («me encanta»). Se construye en tres entregas
en la rama `estook-pay-2-las-maquetas`; **Pay · 2 · 1 · El alta, hecha el 3-dic**.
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

**Lo que no está en su documentación** (buscado otra vez el 2-dic, en la guía entera y en su
OpenAPI). Richi se lo pregunta por WhatsApp a su contacto de Tapaya:

1. **Sus correos al dueño**: no dice si pueden llevar la marca del integrador.
2. **Su ficha de Google Play**: en su panel hay «Custom Google Play listing» (sale en una
   captura de «Settings › Application»), pero no explica qué hace ni hay nada en la API.
   **Resuelta el 3-dic** con el propio panel (abajo).
3. **Los céntimos en su enlace de pago**: dice literalmente «`amount=15` cobra 15,00». Solo
   afecta a cobrar en el mismo teléfono sin nuestra app de Android.
4. **La certificación MPoC**: no aparece. Publican PCI DSS y, en los Sunmi P3 certificados,
   una versión PCI PTS de su app en la tienda de Sunmi.

**Casi todo se comprueba sin preguntar** (Richi está negociando el precio y prefiere no
cargar a Tapaya): los correos se ven al hacer un alta de prueba en su entorno de pruebas; los
céntimos, cobrando en un Android de pruebas (Pay · 2 · 3: lo más probable es que su texto lo
simplifique, porque el pago ya se crea antes con su importe exacto); y lo de Google Play, en su
panel («Settings › Application»), que puede mirar Richi. La MPoC no corre prisa.

**Su panel, mirado por Richi el 3-dic** («Settings › Application», en el entorno de pruebas),
y lo que se hace con cada cosa:

| En su panel                      | Qué es                                                                                                                                                                       | Qué se hace                                                                                                                                                                                                                                                                                                                              |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mode of operations**           | Cómo usa el bar su app: «Application for merchants» (su app de cobro, suelta) o «Plugin» (dentro de una app nuestra). Se pueden marcar las dos. Estaba solo «Plugin».        | **Solo «Plugin»**, como estaba (corregido el 3-dic; antes decía marcar las dos). «Application for merchants» es la app de cobro de Tapaya usada sola, aparte de Estook; con «Plugin», Estook TPV abre el cobro y vuelve solo, que es lo que dibuja la maqueta (apartado 6). Lo más fácil para el hostelero y lo que deja a Estook libre. |
| **Custom Google Play listing**   | Una ficha de Google Play con nuestra marca para su app «plugin», en vez de la de Tapaya. **Se pide una sola vez**; ellos la preparan y la publican cuando Google la aprueba. | **No pedirla todavía.** Es para el plugin (T8), y al ser una sola vez se pide con el logo definitivo y en la cuenta real, no en la de pruebas. Responde a la duda 2.                                                                                                                                                                     |
| **Tipping**                      | Propina: apagada, en todos los bares o bar a bar.                                                                                                                            | **Apagada**, como en la maqueta aprobada (sin propina).                                                                                                                                                                                                                                                                                  |
| **Custom onboarding appearance** | El aspecto de **su** página de alta.                                                                                                                                         | Nada: el alta se hace con el formulario de Estook (apartado 5). Si algún correo suyo lleva a su página, se le pone el logo entonces.                                                                                                                                                                                                     |
| **App Theme**                    | Logo con texto, símbolo, símbolo con fondo, logo del recibo y colores (claro y oscuro) de su app y su SDK. Se aplica al momento.                                             | **Subir los logos de Estook y su naranja.** El **logo del recibo se deja sin poner**: así sale el nombre de cada bar, que es su ticket.                                                                                                                                                                                                  |
| **POS mode**                     | La pantalla de espera que ve el cliente (reloj, nombre del bar; «Powered by Tapaya» siempre).                                                                                | Dejarla como está («Ambient», con reloj y nombre).                                                                                                                                                                                                                                                                                       |

**Sin oferta de precio por defecto no se da de alta a nadie** (3-dic, el primer alta de IKATZ):
Tapaya contesta 400 «Set a default commission profile for every requested processor». Se arregla
en su panel, en «Settings › Pricing offers»: una oferta en **In-store payments** (lo que paga el
bar: su tarifa base más la comisión de Estook, que hoy es 0). Se hace en el
de pruebas y otra vez en el real, con la tarifa negociada. Desde el arreglo del 3-dic Estook lo dice como «no
está listo de nuestro lado» (`tarjeta_sin_preparar`), no como «no ha contestado»; un dato del
dueño que no acepta se marca en rojo en su campo; y si el alta se hizo sin llegar la respuesta,
volver a darle recupera el comercio por nuestro identificador en vez de quedarse atascado.
**Su panel no deja marcar una oferta por defecto** (solo «Create new version» y «Retire»), así que
Estook lee las ofertas de tienda (`GET …/commission-profiles?pricingType=instore`) y manda en el
alta la marcada por defecto o, si no hay, la única activa (`commissionProfileIds`). Con varias y
ninguna por defecto no elige: es el precio de Richi, y decide Tapaya.

**Lo que Tapaya exige aunque su esquema lo deje en blanco** (3-dic, el segundo alta de IKATZ, una
sociedad): su OpenAPI marca estos campos como opcionales (`null`), pero al validar el alta contesta
422 con cada uno. Desde ese día el formulario los pide y Estook los manda:

| Lo que pidió su 422                             | Qué se pregunta al dueño                                                                                                                                       |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `identity.incorporationDate`                    | Sociedad: la fecha de constitución. Autónomo: su alta en Hacienda                                                                                              |
| `business.numberOfEmployees`, `annualTurnover`  | Cuántas personas trabajan y lo facturado el último año, sin IVA                                                                                                |
| `business.balanceSheetTotal`                    | Sociedad: el total del balance de sus últimas cuentas. Autónomo: lo que vale lo que tiene en el negocio (maquinaria, mobiliario, género y dinero), más o menos |
| `company.people[].title`, `ownershipPercentage` | El cargo de cada persona y, si es socio, qué parte tiene                                                                                                       |
| `kyb.bankAccount.bic`, `bankName`               | El banco y el BIC («Required by Shift4», dice su esquema)                                                                                                      |
| `productDescriptionAnswers.giftVouchers`        | Nada: lo pone Estook (un bar no vende tarjetas regalo, `false`)                                                                                                |

**El BIC lo escribe el dueño**: no hay una tabla oficial de los bancos de España que Estook
pueda dar por buena, y uno mal puesto lo rechaza el banco. **El autónomo**, además: su cargo
es «Titular» (lo pone Estook), su país de nacimiento (`placeOfBirthCountryId`, que su esquema
dice que se manda al banco) y, con pasaporte, dónde se expidió (`passportPlaceOfIssue`,
obligatorio con pasaporte).

**Comprobado contra el Tapaya de pruebas** (3-dic), con sus rutas que validan sin crear nada
(`POST …/onboarding/validate/identity`, `address`, `business` y `kyb`). Primero, el alta de
antes: repitió **los nueve campos del 422 de IKATZ**, así que esas rutas dicen lo mismo que el
alta. Después, con lo de ahora, pasan los diez casos: sociedad con una persona y con dos (una
que administra sin ser socia), autónomo con DNI, NIE y pasaporte, balance 0, BIC de 8 letras y
sin facturar todavía. **Al autónomo también le exige el balance** («Balance sheet total is
required for payment processor onboarding»). Acepta un 0, pero un autónomo con cosas en el
negocio no tiene por qué decir 0, así que se le pregunta. **Lo que estas rutas no prueban**: la
llamada entera del alta (la oferta de precio y nuestro identificador), que solo se ve haciendo
un alta de verdad.

**Lo que sí está y no es pregunta, sino pedirlo:** encender los aparatos sin Google («request
GMS-free support… at developers@tapaya.com»). **Y lo que depende de lo que se negocie:** la
tarifa en euros (la oferta se crea en su panel, con lo acordado).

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
5. **Pay deja de ser «próximamente»** cuando las tres entregas estén en producción **y el piloto de Giulietta haya ido bien**
   (Richi, 3-dic): antes no se ofrece cobrar con tarjeta a nadie.

## 4 · Las tres entregas

| Entrega                              | Qué lleva                                                                                                                                                                                                                                                                                                                   | Cuándo se puede probar             |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Pay · 2 · 1 · El alta**            | La cuenta de cobro de cada local, el formulario propio (negocio, titular, IBAN, documentos), «Estamos revisando tus datos», los avisos firmados de Tapaya en `/tapaya/aviso` (alta aprobada, rechazada o falta algo), la campana y el correo, «Ya cobras con tarjeta» y el rechazo (sus dos salidas, aplazadas: apartado 5) | Con la cuenta de pruebas de Tapaya |
| **Pay · 2 · 2 · Vincular y cobrar**  | **La app de Android de Estook TPV** (lo justo de T8 · 1: Capacitor con el SDK de Tapaya, 0134), activar el cobro en el propio aparato, los aparatos con su estado, la suscripción de avisos de cada local, cobrar desde la caja y desde Estook TPV con las pantallas de la maqueta y el ticket al cobrar                    | Con un Android de pruebas          |
| **Pay · 2 · 3 · Devolver y cuadrar** | Devolver a la tarjeta, el cierre de caja con la tarjeta cobro a cobro, lo cobrado en Ajustes, imprimir en el Sunmi, y cobrar en el mismo teléfono si Tapaya confirma los céntimos                                                                                                                                           | Con la entrega 2                   |

Cada entrega tiene su PR, sus pruebas y sus pasos para Richi.

**Cambio del 3-dic** (Richi: «hasta que todo no esté acabado no vamos a cobrar con tarjeta… hazlo como para terminarlo»; «que Estook tenga libertad y sea lo más fácil para los hosteleros»): no hay un paso intermedio con la app de Tapaya. La entrega 2 se hace ya con **la app de Android de Estook TPV**, que lleva dentro el SDK de Tapaya: el hostelero solo usa Estook. La caja de Windows sigue mandando el cobro a ese teléfono por Cloud Accept, que lo admite («your own Android app with the Accept SDK»). La maqueta aprobada no cambia: ya dibuja la app de cobro con la marca de Estook, que se abre y vuelve sola, y vincular «desde el propio aparato».

## 5 · Cómo se construye el alta (Pay · 2 · 1), antes de escribir código

**El formulario de Estook** (Ajustes › Cobro con tarjeta › «Activar el cobro con tarjeta»), en
cuatro pasos cortos, y con todo lo que Estook ya sabe puesto de antemano:

| Paso                   | Lo que se le pregunta al dueño                                                                                                                                                                                                                                                                                                                                                                                                                       | Lo que pone Estook solo                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **1 · El negocio**     | Autónomo o sociedad; nombre fiscal; NIF o CIF; dirección fiscal; correo y teléfono; cuántos trabajan, lo facturado el último año y desde cuándo existe; de una sociedad, el total del balance                                                                                                                                                                                                                                                        | El nombre del local, que es el que sale en el banco del cliente (de 5 a 22 letras)                                                |
| **2 · Quién lo lleva** | Autónomo: él (nombre, apellidos, fecha de nacimiento, nacionalidad, país de nacimiento, DNI, NIE o pasaporte con su caducidad y, con pasaporte, dónde se expidió; domicilio). Sociedad: cada administrador y cada socio con más del 25 %; de cada uno, su correo, su cargo y, si es socio, su parte, y Tapaya le escribe para que ponga lo suyo                                                                                                      | —                                                                                                                                 |
| **3 · Dónde cobras**   | El IBAN y el titular de la cuenta; el banco y su BIC                                                                                                                                                                                                                                                                                                                                                                                                 | Lo que se cobra de media y al mes, **sacado de sus ventas en Estook** (o una estimación si es nuevo), que el dueño puede corregir |
| **4 · Los papeles**    | Autónomo: el DNI o NIE por las dos caras (o la hoja del pasaporte), **un justificante de domicilio** (factura, contrato de alquiler o extracto, de menos de seis meses), **que la cuenta es suya** (el certificado de titularidad o un extracto con el titular y el IBAN) y una foto del local o una factura a su nombre. Sociedad: que la cuenta es suya y, si la tiene, la escritura o el CIF; cada persona pone lo suyo desde el correo de Tapaya | —                                                                                                                                 |

Y la casilla, obligatoria: «Acepto las condiciones y la política de privacidad de nuestro
proveedor de pagos», con los dos enlaces de Tapaya. **Lo de hostelería no se pregunta**: qué
vende («comida y bebida servidas en el local»), a quién (particulares), cuándo lo recibe (en
el momento), sin señales, en un sitio fijo, cobrado al servir, y el código de actividad
(5812 restaurantes, 5813 bares, según el local).

**Lo que se guarda en Estook** (una tabla nueva, `estook.cobro_con_tarjeta`, una fila por
local): el identificador de Tapaya (`merchantId`), el nuestro (`merchantToken`, el del
local), el estado («sin empezar», «revisando», «falta algo», «activado», «rechazado»), el
motivo y lo que falta, y las fechas. **Los datos del DNI, el IBAN y los documentos no se
guardan en Estook**: se mandan a Tapaya y se olvidan (menos datos, menos riesgo). Del IBAN solo
se guardan **las cuatro últimas cifras**, para enseñar «Acabada en 1332», como hace un banco.

**Los avisos**: `/tapaya/aviso`, firmados como dice Tapaya (`X-Tapaya-Signature`, HMAC-SHA256
de `t.cuerpo` con el secreto `twhsec_…` entero, cinco minutos de margen), apuntados una sola
vez por su identificador, y **cada uno confirmado contra
`GET /integrator/merchant/{id}/onboarding/status`**: manda lo que dice la API, no el aviso.
De su `pipeline.onboardingTone` sale el estado de Estook: `actionRequired` es «falta algo»,
`inProgress` «revisando», `live` «activado» y `ended` «rechazado».

**Quién lo empieza**: quien lleva el plan y la facturación de la cuenta (`dato.facturacion`,
la dirección), como la suscripción. Con el Tapaya de pruebas, **solo las cuentas de
`TAPAYA_PRUEBAN_EN`** (los códigos de cuenta, separados por comas; hoy, IKATZ): así nadie más ve
el cobro con tarjeta mientras se prueba. Con el real, solo con el plan Pay. **La IP del dueño** (su consentimiento) va después del
alta, en la cuenta del procesador (`PUT …/processor` con `signerIp`, sin `final` para no mandar
correos de más): si esa llamada falla, el alta sigue hecha. **Si su aviso no llega**, «Mirar cómo
va» pregunta a su API. El aviso a la campana y al correo es `tarjeta.alta`.

**Lo que falta algo** se contesta desde Estook (sus `action-required/items`: un texto, un
documento o una persona), y se vuelve a mandar.

**Lo que falta, explicado** (3-dic, tras el alta de IKATZ; Richi: «tú y yo lo sabemos, pero ellos
no», y no sabía que tenía que salir de la app). Sus 16 códigos se dicen en castellano llano, cada
uno con qué hay que hacer y **cómo**: se sube un papel, se contesta un texto, se abre el
formulario de una persona, o se habla con Estook. Nada se queda en «Un dato más del negocio».

- **Los datos de cada persona no se pueden poner desde Estook**: el banco pide que los ponga ella,
  en la página segura de Tapaya, con su enlace (su API no deja rellenarlos por ella). Lo más cerca
  posible: el botón «Poner mis datos» (o «Abrir sus datos», si es otra persona) abre una hoja con
  tres pasos y «Abrir el formulario», que es su enlace. Se pide cada vez a
  `POST …/stakeholder/{personId}/invite/resend?sendEmail=false`, que da el enlace sin mandar
  correo y sin la espera de 10 minutos. **No se guarda**: quien lo tiene rellena lo de esa
  persona (es `conSecreto`). Solo se abre si es de `tapaya.com` por `https`.
- **«Mandarle el correo otra vez»**, para otra persona: la misma ruta con correo. Antes de 10
  minutos Tapaya contesta 409 `API-0032`, y se dice «espera un poco», sin fallo.
- **Una línea por persona**: la invitación (`stakeholderInvite`), sus datos (`stakeholderKyb`) y
  los de su documento (`identityDetails`, `passportDetails`) son lo mismo para el dueño. Con en qué
  va (sus `stakeholders[].state`: sin empezar, datos, documentos, aceptada o rechazada con su
  motivo) y hasta cuándo vale el enlace del correo.
- **Tapaya no devuelve el nombre de la persona hasta que pone sus datos**: mientras, se enseña su
  correo; si es el de quien mira, «tus datos».
- **La cabeza dice lo que hay**: con solo datos de personas, «Falta un paso: tus datos» (no
  «Contéstalo aquí»); con varias cosas, cuántas.
- **«¿Te has atascado?»** en cada estado donde uno se puede quedar parado (revisando con algo
  pendiente, falta algo y rechazado): llamar al **672 29 62 26** o escribir a **info@estook.com**
  (`TELEFONO_DE_AYUDA`, `CORREO_DE_AYUDA`). Lo que no se puede hacer desde la app (la cuenta,
  los socios, cuánto tardas en servir…) lleva su botón «Llamar».

Comprobado contra el Tapaya de pruebas con el alta de IKATZ: una sola línea en vez de dos y el
enlace de `platform.tapaya.com`, sin mandar ningún correo. **Sin confirmar**: qué pide
exactamente su formulario a cada persona (su documentación no lo describe); por eso los pasos
dicen «si te los pide, sube tus documentos».

**Los papeles, tal como los pide su API** (leída otra vez el 3-dic, al construirlo; esto
corrige lo de arriba, que no los nombraba bien): se suben uno a uno a
`POST /integrator/merchant/{id}/document`, en `multipart/form-data`, en JPEG, PNG o PDF de hasta
10 MB. Sus tipos: **2 el DNI o NIE** (dos caras), **6 el pasaporte**, **3 el domicilio**, **5 la
cuenta, obligatorio para todos** (faltaba aquí), **8 la prueba de negocio** del autónomo y **4 la
sociedad**. Los de una persona llevan el número de su documento (`relatedOfficialIdNumber`), que
es como Tapaya los casa con ella. Lo que pide además (`action-required/items`) se contesta con un
texto o con su papel, y después `…/action-required/submit`. La app hace las fotos más ligeras
antes de subirlas (JPEG de 2.400 px) y comprueba que un PDF lo es de verdad.

**El rechazo, sin sus dos salidas por ahora**: la maqueta dibuja «Pasar a Pro» o «Cancelar»
con la devolución calculada, pero eso solo tiene sentido con el plan Pay, y hoy nadie puede
tenerlo (apartado 3, punto 5). Se enseñan el motivo y «¿Te has atascado?», y las dos salidas llegan
cuando Pay se pueda contratar. **Tampoco hay enlace a las tarifas** hasta que exista la web.

**La revisión final** (3-dic, noche, antes de Pay · 2 · 2; leídos otra vez su OpenAPI y su guía, y
el estado de IKATZ en su entorno de pruebas):

- **El contrato.** En real, cuando Tapaya ha revisado el alta, a quien firma por el negocio
  (`isAuthorizedSignatory`) le llega el contrato por correo, y su etapa es `waitingForSignature`
  (paso `agreementSigned`). **Estook no lo trataba**: habría salido «Necesitamos una cosa más» con
  la lista vacía, o «revisando» sin decir nada. En pruebas no se ve porque la firma se da por hecha
  (`done` con `inferred: true`, lo que tiene IKATZ). Ahora esa etapa es «falta algo» con la línea
  **«Firma el contrato»** y a quién le ha llegado (su correo), sin botón: se firma en el correo.
  Sus avisos `merchant.agreement.sent`, `.signed`, `.declined` y `.canceled` ya entraban (Estook
  confirma en su API todo aviso `merchant.*`); ahora además cuentan en qué va el contrato: enviado,
  **rechazado** o **caducado** («El contrato caducó sin firmar · Llámanos y te mandamos otro», con
  su botón «Llamar» y aviso a la campana). Firmado, pasa a «Estamos revisando tus datos» mientras su
  API se pone al día: un aviso nunca enciende el cobro.
- **Reenviar el contrato: su API no tiene forma.** No hay ninguna ruta para ello en su OpenAPI ni en
  su guía; solo dice que tras un rechazo o una caducidad el comercio puede recibir otro. Por eso se
  pide hablando (Estook se lo pide a Tapaya). **Tampoco dice cuánto dura** antes de caducar.
- **La IP del dueño**: si Tapaya no la acepta, el alta sigue hecha (se queda con la de nuestro
  servidor), pero ahora se apunta como fallo para soporte, sin la IP.
- **La política de privacidad de estook.com no nombraba a Tapaya**, y su guía lo exige («list
  Tapaya as a data processor in your own privacy policy»). Añadido en «Quién nos ayuda a darte el
  servicio» (versión del 3-dic).
- **Sus avisos, en menos de 10 segundos** («answer 2xx within 10 seconds»): la confirmación en su
  API dentro de un aviso espera 6 como mucho; si no contesta, el aviso queda apuntado y «Mirar cómo
  va» lo recoge.
- **«Ya cobras con tarjeta» confunde**: con el alta aprobada aún no se puede cobrar con ningún
  aparato (falta Pay · 2 · 2) y la campana decía «Vincula el teléfono… en Ajustes», que no existe.
  Propuesto a Richi «Tu cuenta de cobro está lista · Falta vincular el teléfono con el que cobras»;
  **sin cambiar hasta que lo apruebe**, porque la maqueta está aprobada. Lo contestó esa misma noche: abajo.

**Lo que contestó Richi (3-dic, noche)**: que el texto no lie a nadie y que dependa de lo que tiene cada
uno: «si es TPV y cobran con datáfono, la app lo sepa y diga ya cobrado con tarjeta, y si es Pay
con dispositivo de pago y tienes que cobrar desde Estook, que ponga cobrar con tarjeta… el rol, el
plan que tienen contratado, la interfaz para cada plan». Hecho así:

| Dónde                                       | Lo que se ve                                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ajustes, activado y **sin aparatos**        | «**Cobro con tarjeta activado** · Falta vincular el teléfono con el que cobras». En «Los aparatos que cobran»: llega con la app de Android; mientras, el datáfono. |
| Ajustes, activado y **con un aparato**      | «**Ya cobras con tarjeta** · Con 1 aparato vinculado» (`laCabezaDelActivado`, lista para Pay · 2 · 2).                                                             |
| La campana y el correo, al activarse        | «Cobro con tarjeta activado · Falta vincular el teléfono con el que cobras: llega con la app de Estook TPV para Android».                                          |
| El botón de tarjeta de la caja, **Pro**     | «**Cobrado con tarjeta**», como hoy: apunta lo cobrado con el datáfono de siempre.                                                                                 |
| Ese botón, **Pay con el aparato vinculado** | «**Cobrar con tarjeta**»: abre el cobro en el teléfono. Se construye en Pay · 2 · 2; en un aparato sin vincular sigue «Cobrado con tarjeta».                       |

Ajustes › Cobro con tarjeta solo lo ve quien lleva la suscripción en un local (hoy, solo las
cuentas de `TAPAYA_PRUEBAN_EN`); la plantilla no ve nada de esto.

**Lo que necesita el teléfono que cobra** (su documentación, «Supported devices» y «Device
security»; para Pay · 2 · 2, pero se sabe ya):

| Qué                              | Lo que dice Tapaya                                                                                                                                                                                                                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Su app de cobro, una vez**     | Todo cobro pasa por su app «Tapaya Terminal» (el plugin). **Se instala una vez y se activa una vez por aparato** (`Accept.plugin.install()`, `activateTerminal()`): lo hace nuestra app, que lleva a la tienda. **No hay que abrirla nunca a mano**: en cada cobro nuestra app la abre sola y, al acabar, vuelve sola. |
| **Con la marca de Estook**       | Su pantalla de cobro sale con nuestros colores (`Accept.setTheme` y «App Theme») y, pidiendo «Custom Google Play listing» una vez (T8), su ficha de la tienda también.                                                                                                                                                 |
| **El teléfono**                  | Android 11 o más, con NFC, con el parche de seguridad de hace menos de 1.000 días, almacén de claves por hardware, el arranque bloqueado, sin root y que no sea un emulador. En iPhone, no.                                                                                                                            |
| **La depuración USB, apagada**   | Si está encendida, no cobra. Y la comprobación es continua: si un día deja de cumplir algo, ese aparato deja de cobrar.                                                                                                                                                                                                |
| **La ubicación**                 | Nuestra app tiene que tener el permiso de ubicación: sin él, no cobra.                                                                                                                                                                                                                                                 |
| **Los cobros que manda la caja** | Los de la caja de Windows (Cloud Accept) solo se abren con nuestra app en pantalla (o con su pantalla de espera); unos 30 segundos después de salir de ella, el aparato se desconecta, y vuelve al volver.                                                                                                             |

**La clave de la API** (`TAPAYA_CLAVE_SECRETA`) y **el entorno** (`TAPAYA_ENTORNO`: «pruebas»
usa `api.sandbox.tapaya.com`, «real» `api.tapaya.com`; sin poner, pruebas) van en los secretos
de Supabase. Sin clave, «Activar» dice que el cobro con tarjeta todavía no está abierto, en vez
de romperse, como Stripe.

**Las pruebas**: la firma (buena, de otro secreto, caducada, mal escrita), la traducción del
formulario a lo que pide Tapaya, la del estado de Tapaya al de Estook, y el alta entera con
un Tapaya de mentira, como el Stripe de mentira.

## 6 · Lo siguiente

1. **Pay · 2 · 1 · El alta**: en `main` (#232 a #236, la migración 0150), con su revisión final
   y los textos que contestó esa noche (arriba). Luego **Pay · 2 · 2 · Vincular y cobrar**, que **solo se
   puede probar con un Android con NFC de verdad**: su entorno de pruebas no funciona en un
   emulador («Sandbox mode still requires a physical, NFC-capable device; only the funds movement
   is simulated»). Se cobra con una tarjeta de verdad sin mover dinero, y el importe decide lo que
   pasa: 1,01 € aprobado, 1,07 € rechazado, 6,05 € caducada, 6,06 € PIN mal.
2. **La web de estook.com**, justo después de Pay · 2 ([web-publica.md](../web-publica.md)).
3. **Uber Eats** (M29) y la app de Android (T8), que trae el código a mano, cobrar en el mismo
   teléfono en céntimos y la pantalla de cobro con nuestros colores.
