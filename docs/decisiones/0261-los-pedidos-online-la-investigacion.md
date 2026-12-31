# 0261 · Los pedidos online: la investigación y la propuesta

**31 de diciembre de 2026.** Lo pidió Richi: que un restaurante reciba pedidos desde su propia web, pagados por internet, y que entren solos en Estook TPV. **Solo es investigación: no se ha tocado ni una línea de código, ni la base, ni el TPV.** Nada de esto está decidido: lo que falta por contestar está en el apartado 15.

Retoma lo que se aparcó el día antes ([0253](0253-el-reparto-del-local-la-propuesta.md), apartado 12). Lo que se leyó de Tapaya, con sus fuentes, está en [su documento](../estook-tpv-android-y-el-cobro.md), apartado 12; lo legal, en [lo investigado](../legal/lo-investigado.md), J.

## En corto

- **Se puede, y sin un sistema nuevo de pedidos.** Un pedido de la web acaba siendo una cuenta de «Para llevar» como las de hoy: la misma cocina, el mismo cobro, el mismo ticket y el mismo almacén. Lo nuevo es la página donde se pide y la bandeja donde se acepta.
- **Una página propia para pedir**, `estook.com/pedir/<local>`, hecha con las piezas de la carta online. La carta sigue siendo para verla, y puede llevar un botón «Pedir».
- **Un solo motor y varias puertas**: el enlace, el botón, el QR, Google, y un trozo de código para la web del local, igual que el de las reservas, que ya funciona.
- **Tapaya lo hace, y no hace falta esperar a la app de Android.** El dinero va directo al restaurante y Estook no lo toca ni cobra nada. Publican **0,90 % + 0,20 € por pago por internet**: en un pedido de 25 €, 0,43 €.
- **Se retiene al pedir y se cobra al aceptar.** Si el local rechaza o no contesta, se suelta: ni cobro, ni devolución, ni ticket que corregir. Hay que probarlo en su entorno de pruebas antes de darlo por bueno.
- **Lo que más lo condiciona no es el código**: la tarifa y unas respuestas de Tapaya, y una consulta a Hacienda sobre si Estook tendría que informar de lo que vende cada local.

## 1 · ¿Es viable con lo que hay?

**Sí.** Mirado en el código, casi todo el camino de un pedido ya existe:

| Lo que hace falta                                 | Cómo está hoy                                                                                            |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Una página pública de cada local                  | Hecha: la carta, las reservas y la factura (`apps/carta`)                                                |
| Meterla en la web de otro                         | Hecha para las reservas: `reservas.js`, dentro de la página o con un botón                               |
| Que un desconocido mande algo sin tener cuenta    | Hecho para las reservas: una sola vez aunque se repita, con topes y sin guardar de más                   |
| Una bandeja de pedidos que llegan de fuera        | Hecha para Uber Eats y Glovo: aceptar, rechazar con motivo, avisar hasta que alguien conteste, pausar    |
| Un pedido para recoger o a domicilio              | Hecho: «Para llevar», con su número del día, su hora, la calle, el envío y el mínimo (0181, 0254 a 0257) |
| Cocina, impresoras, ticket, IVA de llevar         | Hecho                                                                                                    |
| Bajar del almacén una sola vez, por el escandallo | Hecho (`lo-vendido.ts`)                                                                                  |
| Dar de alta la cuenta de cobro de cada local      | Hecho para cobrar en el local (0161). **Por internet hay que pedirlo también**: apartado 5               |
| **Elegir opciones, llevar un carrito y pagar**    | **No existe.** La carta online ni siquiera lleva las opciones de cada plato                              |

## 2 · La carta online: qué se aprovecha

**Una página aparte, no la misma.** Tres razones:

1. **Richi ya lo decidió** el 18-dic (0194): la carta es para verla. La abre quien está sentado en la mesa, con el QR, y ahí un carrito estorba.
2. **No enseñan lo mismo.** La carta va a precio de sala, y puede esconder los alérgenos. Quien compra por internet tiene que ver los alérgenos **antes de pagar** (lo legal, J2), y puede haber platos que no viajan bien o con otro precio.
3. **Un fallo en una no tira la otra.** El QR de las mesas no puede dejar de abrir por un cambio en los pedidos.

**Se aprovecha** el diseño y los colores que el local ya eligió, las fotos, el inglés, los alérgenos, lo agotado al momento y el horario. **Hay que añadir** las opciones de cada plato (la guarnición, los extras, el punto), que el TPV ya tiene con su mínimo, su máximo y su precio; el carrito; los datos de quien pide, y pagar.

**La unión entre las dos**: con los pedidos encendidos, la carta enseña «Pedir para llevar», y con ellos cerrados, no.

## 3 · Las formas de ponerlo en la web del restaurante

| Forma                                                     | Dificultad para el local     | Cómo lo ve el cliente                  | En qué webs vale                                                                                        | Lo que cuesta mantener          |
| --------------------------------------------------------- | ---------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Enlace** (Instagram, WhatsApp, un botón que ya tenga)   | Ninguna: copiar y pegar      | Página entera, la mejor en el móvil    | En todas, y sin web también                                                                             | Nada                            |
| **QR** para la puerta, la bolsa o el folleto              | Ninguna: descargar           | Igual                                  | —                                                                                                       | Nada                            |
| **«Pedir online» en Google**                              | Poca: pegar el enlace        | Desde el buscador y Maps               | En su ficha de Google, en «Comida por encargo», y se marca como la preferida                            | Nada                            |
| **Botón «Pedir online»** con los colores del local        | Poca: pegar un código corto  | Se abre la página entera               | En todas las que dejan poner un enlace con estilo                                                       | Muy poco                        |
| **Botón con ventana**, sin salir de la web                | Poca: pegar un código        | Una ventana encima de la web del local | WordPress propio, sí. WordPress.com, con plan de pago. Squarespace, desde su plan Core. **En Wix, mal** | Poco: es el de las reservas     |
| **La carta de pedir, dentro de una página**               | Media: hay que hacerle sitio | Parece parte de la web                 | Las mismas. En Wix entra, pero en una caja de tamaño fijo que no se adapta al móvil                     | Poco, y más dudas que contestar |
| **Una web que trae Estook, con el dominio del local**     | Ninguna                      | La mejor                               | —                                                                                                       | Mucho: es otro producto         |
| **Una API o un SDK** para que un programador haga la suya | Mucha                        | La que haga el programador             | En cualquiera                                                                                           | Mucho: claves, versiones, ayuda |

Lo de cada creador de webs está leído en su ayuda oficial (Fuentes), y falta probarlo en una de cada. **Tres límites que mandan sobre el diseño:**

- **Pagar no puede ir dentro de la web de otro.** La página de pago de Tapaya prohíbe que la metan en un marco (comprobado). Por eso, sea cual sea la puerta, **para pagar se pasa a página entera** y luego se vuelve.
- **Tapaya solo deja volver a direcciones apuntadas antes, una a una.** Se vuelve siempre a `estook.com`, y desde ahí hay un botón a la web del local. Así no hay que apuntar la web de cada restaurante.
- **El carrito no puede vivir en el navegador** si se empezó dentro de otra web: al pasar a página entera, algunos móviles no lo dejan leer. Se guarda en el servidor justo antes de pagar.

## 4 · Lo que propongo ofrecer

**Primero, cinco que salen del mismo motor**: el enlace, el QR, Google, el botón y el trozo de código (con ventana o dentro de la página). El local entra en «Pedidos online», elige con un dibujo cómo lo quiere, y Estook le da el enlace o el código ya hecho, con un botón de copiar y los pasos de su creador de webs. **La que se recomienda es el botón que abre la página entera**: funciona en todas partes, va mejor en el móvil y no da problemas al pagar.

**Más adelante, si alguien lo pide**: el dominio propio (`pedidos.sunombre.com`), que necesita la mudanza.

**No lo haría**: la API pública y el SDK. La API pública ya se descartó el 11-nov (0146), y un bar no tiene programador. Es lo que más cuesta mantener y lo que menos se usaría.

## 5 · Cómo funcionaría Tapaya

Lo leído, con el detalle y las preguntas, en [su documento](../estook-tpv-android-y-el-cobro.md), apartado 12. Lo que importa:

- **Tienen pago por internet, y está en marcha en España**: tarjeta, Apple Pay y Google Pay. No hace falta Android, ni terminal, ni app. **Bizum no sale en su documentación.**
- **Cada restaurante es un comercio suyo** (la modalidad «Platform», la que ya usa Estook). Estook pide cada pago diciendo de qué local es, y Tapaya lo apunta en la cuenta de ese local. **El dinero nunca pasa por Estook.**
- **Cómo se paga**: Estook crea el pago, el cliente va a la página de Tapaya, paga y vuelve. **Que vuelva no prueba nada**: Estook pregunta a Tapaya y comprueba el pedido, el importe y que está pagado. Si el cliente cierra el móvil antes de volver, el aviso de Tapaya hace lo mismo.
- **El restaurante lo recibe a los dos días** (D+2), directo en su banco. Tapaya le factura a él su comisión.
- **La página de pago no está confirmada en castellano.** Los campos sueltos, que se podrían meter en la nuestra, solo están en inglés, checo, eslovaco y lituano. Hay que preguntarlo: un cliente que ve la página de pago en otro idioma no paga.

**Lo que hay que cambiar antes de dar de alta al primer restaurante de verdad.** Hoy Estook pide solo «cobrar en el local». Su documentación dice que, una vez mandada el alta, **no se puede añadir internet después**. Si se da de alta a alguien así, luego habría que hacerlo otra vez. Es un dato en una petición, pero hay que hacerlo a tiempo.

## 6 · Lo que cuesta de verdad

**Estook no cobra nada por pedido.** Lo que se lleva cada uno, con las tarifas que publican hoy (sin su cuota mensual):

| Pedido de | Tapaya (0,90 % + 0,20 €) | Square (1,4 % + 0,25 €) | SumUp (1,95 %) | Last.app (desde 4 % + 0,20 €) | Uber Eats (30 %, lo habitual) |
| --------- | ------------------------ | ----------------------- | -------------- | ----------------------------- | ----------------------------- |
| **10 €**  | **0,29 €** (2,9 %)       | 0,39 €                  | 0,20 €         | 0,60 €                        | 3,00 €                        |
| **15 €**  | **0,34 €** (2,3 %)       | 0,46 €                  | 0,29 €         | 0,80 €                        | 4,50 €                        |
| **20 €**  | **0,38 €** (1,9 %)       | 0,53 €                  | 0,39 €         | 1,00 €                        | 6,00 €                        |
| **25 €**  | **0,43 €** (1,7 %)       | 0,60 €                  | 0,49 €         | 1,20 €                        | 7,50 €                        |
| **50 €**  | **0,65 €** (1,3 %)       | 0,95 €                  | 0,98 €         | 2,20 €                        | 15,00 €                       |
| **100 €** | **1,10 €** (1,1 %)       | 1,65 €                  | 1,95 €         | 4,20 €                        | 30,00 €                       |

**Un mes, con un ejemplo**: 300 pedidos de 25 € son 7.500 €. Con Tapaya, 127,50 € de comisión; por Uber Eats, 2.250 €. La diferencia no es toda ganancia: Uber trae clientes nuevos y pone el reparto.

**Lo que esa tabla no asegura:**

- **La tarifa publicada puede no ser la nuestra.** Su web dice «un precio por pago, sea la tarjeta que sea», pero su panel de pruebas enseña otra cosa para cobrar en el local: 2,40 % con tarjeta de empresa y 2,90 % con las de empresa de fuera de Europa ([0160](0160-estook-pay-1-los-precios-y-tapaya.md)). Con un 2,40 % + 0,20 €, un pedido de 25 € costaría 0,80 €. **Hay que tenerlo por escrito.**
- **Los 0,20 € fijos pesan en lo pequeño**: en un café de 2 € son más del 10 %. Con un pedido mínimo de 10 o 12 € deja de importar.
- **Una reclamación al banco** (un cliente que dice que no pidió eso) le cuesta al restaurante el importe y una tasa que no se devuelve ni ganando. En el panel de pruebas va de 12,80 a 42,50, y lo pone en libras.

**Qué negociar con Tapaya**, por orden: el precio único para cualquier tarjeta y por escrito; que soltar una retención no cueste nada; que se devuelva la comisión al devolver un pedido; bajar los 0,20 € fijos; y un precio mejor cuando haya volumen.

**Lo que le cuesta a Estook**: dos o tres correos por pedido y unas consultas de más. Con el Resend de pago, que ya estaba previsto antes del primer cliente ([el coste por local](../coste-por-local.md)), casi nada.

## 7 · Cómo llegan al TPV y a la cocina

```mermaid
flowchart TB
  subgraph Fuera["Donde está el cliente"]
    A["Web del restaurante<br/>botón o código"]
    B["Google, Instagram, QR"]
    C["Carta online<br/>«Pedir para llevar»"]
  end
  P["estook.com/pedir/local<br/>elige, opciones, datos"]
  T["Tapaya<br/>retiene el importe"]
  N["Bandeja de pedidos web"]
  L["Estook TPV · Para llevar<br/>«WEB» · Nuevos"]
  K["Cocina y barra<br/>comanda de siempre"]
  M["Cobro, ticket e IVA<br/>de siempre"]
  S["Almacén<br/>por el escandallo"]
  E["El cliente ve<br/>por dónde va"]
  A --> P
  B --> P
  C --> P
  P -->|"paga online"| T --> N
  P -->|"paga al recoger<br/>o en su puerta"| N
  N -->|"suena"| L
  L -->|"Aceptar"| K
  L -->|"al aceptar si está pagado,<br/>si no, al recogerlo"| M --> S
  L --> E
```

- **Entra en «Para llevar», en «Nuevos»**, donde ya entran los de Uber Eats y Glovo: late y suena hasta que alguien contesta. Lleva la etiqueta **«WEB»**, con su icono y su color, y dice si lo recoge o va a domicilio y si está pagado.
- **No es un sistema paralelo.** Hay una bandeja, como la de Uber, que solo guarda el pedido hasta decidir. Al **aceptar nace una cuenta de «Para llevar»** con los mismos platos, opciones, número del día, hora, calle, envío y teléfono que si lo hubieran apuntado por teléfono. Desde ahí, todo es lo de hoy: «Pedido listo», «Cobrar» o «¿Quién lo lleva?», el móvil de quien reparte y los papeles.
- **Se distingue siempre**: el apuntado a mano nace en el TPV y no tiene bandeja; el de la web guarda de cuál viene. En las ventas sale como «Tu web», al lado de sala, Uber Eats y Glovo.
- **Es distinto de Uber en una cosa importante.** A Uber lo factura Uber, y por eso en Estook sus platos van a cero y sin ticket. **El de la web lo vende el restaurante**: lleva sus precios, su cobro y su ticket.
- **«Aceptar solos»**, apagado de fábrica, como con Uber. Lo que no está pagado lo acepta siempre una persona: es donde caben las bromas.
- **Los precios los pone el servidor.** La página manda qué se ha elegido, nunca cuánto vale. Si algo cambió de precio o se agotó mientras tanto, se dice antes de pagar.

### Si el TPV no está conectado

Es el caso que más daño puede hacer: un cliente que paga y nadie que lo vea. **La tienda solo está abierta si hay alguien para recibir el pedido**: una caja encendida, con su turno abierto y que haya dado señales en los últimos minutos (los aparatos ya las dan). Si no, la página dice «Ahora no podemos recibir pedidos por internet» y enseña el teléfono. Toast, un TPV de Estados Unidos, hace lo mismo y corta a los cinco minutos.

El que entre justo antes del corte espera su plazo. Si nadie contesta, se rechaza solo, se suelta el dinero y se le dice al cliente. **Nunca se cobra un pedido que nadie ha aceptado.** De refuerzo, un aviso al móvil del encargado si pasan un par de minutos sin respuesta.

## 8 · Pagar, aceptar, rechazar y cancelar

```mermaid
sequenceDiagram
  autonumber
  participant C as Cliente
  participant E as Estook
  participant T as Tapaya
  participant L as Estook TPV
  C->>E: Manda el pedido (con su propio número)
  E->>E: Pone los precios, mira lo agotado y el horario
  E->>T: Crea el pago, solo para retener
  E-->>C: Lleva a la página de pago
  C->>T: Paga
  T-->>E: Aviso: retenido
  E->>T: Lo comprueba (pedido, importe, estado)
  E->>L: Pedido nuevo, suena
  alt Se acepta
    L->>E: Aceptar, en 30 minutos
    E->>L: Sale la comanda en cocina
    E->>T: Cobrar lo retenido (por detrás)
    T-->>E: Cobrado
    E->>E: Cobro, ticket y almacén, una vez
    E-->>C: «Aceptado, listo a las 21:15»
  else Se rechaza o nadie contesta
    E->>T: Soltar lo retenido
    E-->>C: «No han podido aceptarlo. No se te ha cobrado»
  end
```

**Por qué retener y no cobrar y devolver.** Cobrando primero, cada rechazo deja un cobro, un ticket y otro documento que lo corrige, y el cliente ve un cargo y su devolución. Reteniendo, no ha pasado nada. **[VERIFICAR]** Su documentación lo describe para «pedidos que se preparan al momento», pero una parte de ella solo nombra las tarjetas guardadas. Se prueba en su entorno de pruebas **antes de programar**. Si no fuera posible con su página, el plan B es cobrar y devolver.

**La cocina no espera a Tapaya** ([0214](0214-el-ticket-nada-mas-cobrar.md)): al aceptar, la comanda sale ya, y lo retenido se cobra por detrás en un momento. Si ese cobro fallara, el pedido sale como «Falta cobrar» y se cobra al recogerlo o en la puerta, como uno normal.

| Qué pasa                                             | Qué se hace                                                                                                          |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **La tarjeta no pasa**                               | Prueba con otra en la misma página, durante 30 minutos. En el TPV no ha entrado nada                                 |
| **Paga y cierra el móvil**                           | El aviso de Tapaya lo mete igual. Y un repaso cada minuto pregunta por los que quedaron a medias                     |
| **El local rechaza**                                 | Dice por qué (falta un plato, la cocina no da más, vamos a cerrar, otro), se suelta el dinero y se avisa             |
| **Nadie contesta**                                   | A los 10 minutos se rechaza solo. Uber da 11 y medio                                                                 |
| **El cliente se arrepiente antes de que lo acepten** | Lo cancela él, desde la página de su pedido. Se suelta                                                               |
| **Se arrepiente después**                            | Llama al local. Si el local lo anula, se devuelve a su tarjeta y se corrige el ticket, y se pregunta si se hizo algo |
| **Falta un plato, ya aceptado**                      | Se le llama, se quita y se le devuelve esa parte                                                                     |
| **No viene a por él**                                | Está pagado. Lo decide el local                                                                                      |
| **Pide dos veces sin querer**                        | El pedido lleva un número que nace en su móvil: repetirlo no hace otro, y Tapaya no cobra dos veces el mismo         |
| **Dos cajas aceptan a la vez**                       | La segunda recibe «ya lo ha aceptado la otra». Es como se hace hoy con Uber                                          |

**Los avisos al cliente**: una página de su pedido, con un enlace que solo tiene él (recibido, aceptado con su hora, listo o de camino, entregado), y el correo de lo importante. Sin WhatsApp ni SMS, que se pagan por mensaje.

**Pagar al recoger o en la puerta** no necesita Tapaya: es el «Para llevar» de hoy, y puede ir en el plan Pro. El local elige qué deja: solo online, solo allí, o las dos.

## 9 · El almacén y los escandallos

**No hay que inventar nada.** Hoy el almacén baja **al cobrar**, no al pedir, con el escandallo de cada plato y de cada opción. Cada línea se apunta una vez, y la base no deja apuntarla dos aunque el trabajo se repita.

- **Pagado por internet**: baja al aceptar, cuando se confirma el cobro, segundos después.
- **Se paga al recoger o en la puerta**: baja al cobrarlo, como hoy.
- **Rechazado o caducado**: no baja nada, porque no hubo cuenta.
- **Anulado después de aceptar**: la pregunta que ya existe, «¿Se llegó a hacer algo?». Si se cocinó, no vuelve al almacén.

**Lo agotado**, al revés: marcar un plato como agotado en el TPV lo quita de la página al momento, como en la carta.

## 10 · Qué se reutiliza y qué hay que hacer

| Se reutiliza tal cual                                                                      | Se amplía                                                                                                     | Es nuevo                                                         |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| La cuenta de «Para llevar», su número, su hora y sus fases (`para-llevar.ts`, 0160 y 0211) | La carta online: que dé también las opciones y el precio de llevar (`la-carta-online.ts`)                     | La página de pedir, con carrito y datos                          |
| La cocina, las impresoras y los papeles                                                    | El aviso y la bandeja del TPV (`LoDeUber.tsx`): una más, con «WEB»                                            | La página de «por dónde va tu pedido»                            |
| El ticket, la factura y el IVA de llevar                                                   | La carta en cada canal (`carta_en_plataforma`, `plato_en_plataforma`): hoy solo admite Uber, Glovo y Just Eat | La tabla de los pedidos de la web y sus avisos                   |
| El almacén (`lo-vendido.ts`)                                                               | Las formas de pago: una nueva, «Pagado en la web»                                                             | Los comandos de crear, aceptar, rechazar, cancelar y caducar     |
| La calle, el envío y el mínimo (0257)                                                      | El alta en Tapaya: pedir también internet (`tapaya.ts`)                                                       | Crear, comprobar, cobrar, soltar y devolver un pago por internet |
| El reparto y el móvil de quien reparte (0255, 0256)                                        | `reservas.js`, copiado a `pedidos.js`                                                                         | La pantalla «Pedidos online»                                     |
| La comprobación de los avisos de Tapaya                                                    | El reloj de cada minuto                                                                                       | El horario propio de pedir                                       |

**«Pagado en la web» toca mucho más de lo que parece.** No es efectivo ni sale en el datáfono: si se apuntara como «tarjeta», el cierre de caja no cuadraría con el papel del banco. Lo leen la caja y su cierre, el reparto, lo devuelto, la gestoría, Los cobros y la caja sin internet: son 26 ficheros los que hoy nombran las formas de pago, y hay que mirarlos uno a uno (el efecto rebote, [0186](0186-tres-fallos-ocultos-y-el-efecto-rebote.md)).

## 11 · Problemas, dependencias y lo que hay que resolver antes

| Qué                                                                                                                                                                                                        | Cómo se resuelve                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **La tarifa y las dudas de Tapaya**                                                                                                                                                                        | En la reunión de hacia el 8 de enero, con las preguntas ya escritas (su documento, 12.6)                                                        |
| **Su pago por internet es muy nuevo.** El paquete para meterlo en una web va por la versión 0.7                                                                                                            | Se empieza por su página, que es lo más sencillo y no depende de ese paquete                                                                    |
| **Hacienda y las plataformas (DAC7).** Quien pone un programa para que otros vendan puede tener que informar cada enero de lo que vende cada uno. **La definición es tan amplia que Estook podría entrar** | **Hay que preguntarlo antes de ofrecerlo a nadie** (lo legal, J5). Si toca, es una declaración al año, con datos que casi todos tiene ya Estook |
| **Un cobro necesita una caja abierta**                                                                                                                                                                     | Encaja con el apartado 7: sin caja abierta, la tienda no recibe                                                                                 |
| **El horario.** Hoy la carta solo sabe el de Google, y la cocina no abre a la vez que el bar                                                                                                               | Un horario propio para pedir, como el que ya tiene la carta en Uber                                                                             |
| **Los alérgenos.** La carta deja esconderlos                                                                                                                                                               | En la página de pedir salen siempre. Y antes de encenderla, Estook dice qué platos no los tienen puestos                                        |
| **El alcohol.** No se vende a menores, y en Madrid no se puede vender a distancia de noche, de 22:00 a 8:00 si el ayuntamiento no dice otra cosa                                                           | Preguntar la edad al pedirlo y una hora límite para el alcohol, que pone el local                                                               |
| **Los envases de plástico de un solo uso** se cobran aparte y salen en el ticket, desde 2023. **Le pasa ya a lo de «Para llevar» de hoy**, y Estook no tiene dónde ponerlo                                 | Una línea «Envase», igual que la del envío. Vale para lo de hoy y para la web                                                                   |
| **A domicilio, sin nadie al teléfono**, alguien puede pedir desde muy lejos                                                                                                                                | Hace falta decir hasta dónde se reparte: por códigos postales, lo más sencillo. Por eso va después de lo de recoger                             |
| **Demasiados pedidos a la vez** en plena cena                                                                                                                                                              | «Pausar 20 o 40 minutos» y «Hoy vamos con más retraso», como con Uber. El tope de pedidos por franja, más adelante                              |
| **No convertirse en un portal.** Una página de Estook con todos los restaurantes para buscar sería un mercado en línea, con más obligaciones                                                               | Cada local tiene su página y no hay buscador. Se dice claro quién vende: el restaurante, con sus datos                                          |

## 12 · Lo que recomiendo

**Una página de pedir hecha por Estook, con el pago en la página de Tapaya, que retiene al pedir y cobra al aceptar, y que entra en «Para llevar» como un pedido más.** Es lo que da mejor experiencia en el móvil, vale para el que tiene web y para el que no, y es lo que menos hay que mantener.

### Las fases

```mermaid
flowchart LR
  F0["0 · Dejarlo atado<br/>sin código de Estook"] --> F1["1 · Pedir para recoger<br/>se paga en el local"]
  F1 --> F2["2 · Pagar online<br/>Tapaya"]
  F2 --> F3["3 · A domicilio"]
  F3 --> F4["4 · Lo fino"]
  R["Reunión con Tapaya<br/>hacia el 8 de enero"] -.-> F2
  H["Consulta DAC7"] -.->|"antes de ofrecerlo"| F2
```

| Fase                                 | Qué lleva                                                                                                                                                                                                                                                                     | Terminada cuando                                                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **0 · Dejarlo atado**                | Las respuestas de Tapaya; probar en su entorno de pruebas que se puede retener y cobrar después; la consulta de Hacienda; y **la maqueta** de la página, del TPV y de los ajustes, que aprueba Richi                                                                          | Se sabe si se retiene o se cobra y se devuelve, y la maqueta está aprobada                                                 |
| **1 · Pedir para recoger**           | La página con las opciones y el carrito, pagando en el local; «WEB» en «Para llevar», con aceptar, rechazar, pausar y caducar; la página del pedido y sus correos; «Pedidos online» con lo básico; y las puertas: enlace, QR, Google, botón y código. **No depende de nadie** | Un pedido hecho desde una web de prueba sale en cocina, se cobra al recogerlo y baja del almacén una vez, aunque se repita |
| **2 · Pagar online**                 | Tapaya por internet: el alta con los dos canales, retener, cobrar, soltar y devolver; «Pagado en la web» en la caja, el cierre y la gestoría                                                                                                                                  | Cortar internet en cualquier punto no cobra dos veces, no pierde un pedido y no cobra uno que nadie aceptó                 |
| **3 · A domicilio**                  | Hasta dónde se reparte, el envío, el mínimo y el envío gratis desde un importe. Lo demás ya está hecho en el reparto                                                                                                                                                          | Un pedido pagado llega al móvil de quien reparte, y no le pide cobrarlo                                                    |
| **4 · Lo fino, según lo que se use** | Pedir con la cocina cerrada para más tarde, tope por franja, repetir el último pedido, sugerir algo más, y pedir desde la mesa con el móvil, que aprovecharía casi todo                                                                                                       | —                                                                                                                          |

Lo del envase (apartado 11) se puede hacer suelto y antes, porque le hace falta a lo de hoy.

### Cuándo

El orden lo decide Richi y vive en [el camino](../MAPA-de-modulos.md). Lo que propongo: **la 1 después de «Los menús», y la 2 en cuanto Tapaya cierre la tarifa, antes que la app de Android**. Comparten el alta y la caja, pero la de internet no necesita ningún aparato, y así el primer cobro con Tapaya es el más fácil de probar. **Todo antes de la Auditoría 2**, que es la que revisa lo que toca dinero, para no hacerla dos veces.

**A favor de no dejarlo para después de vender**: los cinco de la competencia mirados en España lo tienen, y GloriaFood, uno de los botones de pedidos más conocidos (su complemento está en más de 6.000 webs de WordPress), **cierra el 30 de abril de 2027**, según su propia web. Quien lo use tendrá que cambiarse a algo. **En contra**: alarga el camino hasta vender.

## 13 · «Pedidos online», la pantalla de Estook

En **Carta › Carta online**, en una pestaña junto a la de Uber Eats: la misma idea y en el mismo sitio. Lo del momento (pausar, avisar de retraso, aceptar solos) va en Estook TPV, donde está lo de Uber. Con su maqueta antes del código.

- **Lo que se ve al entrar**: encendido o apagado, y «Ponlo en tu web».
- **Qué se vende**: todo lo de la carta, y se quitan categorías o platos. El precio de llevar, el mismo que en sala si no se toca.
- **Cuándo**: el horario de pedir, lo que se tarda y con cuánta antelación.
- **Cómo**: para recoger, a domicilio, y qué pagos se aceptan. Pagar online, solo con la cuenta de Tapaya aprobada.
- **Cómo se ve**: el diseño y los colores de la carta, sin elegirlos otra vez.

**Se enciende con lo mínimo ya puesto**: la carta, el horario de Google y los 15 minutos de preparación que ya usa «Para llevar».

## 14 · Lo que hace la competencia

Leído el 31-dic en sus webs. Son precios publicados, y pueden cambiar.

| Quién                      | Cómo lo hace                                                                                                                                                                | Lo que cobra                                                                                    |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Qamarero**               | Web o carta propias, con el pedido en el TPV con su origen («NUEVO · TU WEB»). Horarios, franjas, zonas con su mínimo y su envío. Con el restaurante apagado, no entra nada | Plan Delivery: 169 € al mes, 141 € pagando el año. Sin comisión suya; no dicen la de la tarjeta |
| **Last.app**               | Tienda online enlazada desde la web                                                                                                                                         | Desde 50 € al mes y 500 € de instalación. La tienda, **desde 4 % + 0,20 € por venta**           |
| **Square**                 | Página de pedidos propia o enlazada, Google, Instagram y QR. Se ajustan la preparación y las recogidas a la vez, y se pausa                                                 | Plan gratis. **1,4 % + 0,25 €** (2,9 % + 0,25 € las de fuera)                                   |
| **SumUp**                  | Pedir y pagar con QR, enlace o desde la web, con franja de recogida                                                                                                         | **49 € al mes y 1,95 %**                                                                        |
| **Cegid Revo (Solo)**      | Tienda propia que entra en su TPV como un pedido de sala                                                                                                                    | «Sin comisiones por pedido». El precio no lo publican                                           |
| **GloriaFood**             | Un botón de código que abre la carta encima de la web                                                                                                                       | **Cierra el 30 de abril de 2027**                                                               |
| **Toast** (Estados Unidos) | Aceptar a mano o solo, pausar 20 o 40 minutos, y corta si el aparato se desconecta                                                                                          | No se ha mirado: es de Estados Unidos                                                           |

**Lo que más se repite, y se copia**: una página propia antes que un programa metido en otra web; el pedido entra en el TPV sin teclearlo; se puede pausar; y, en Qamarero y en Toast, la tienda se cierra si no hay nadie al otro lado. **Dónde gana Estook**: la comisión es la del pago y nada más. Con la tarifa publicada, y sin contar cuotas, es la más baja de las miradas desde unos 20 € de pedido; por debajo, la de SumUp.

## 15 · Lo que tiene que decidir Richi

1. **Cuándo.** Recomiendo la fase 1 después de «Los menús», y la 2 antes que la app de Android.
2. **En qué plan.** Recomiendo que **pedir y pagar en el local vaya en Pro (69 €)** y **pagar online en Pay (79 €)**, que es el que lleva Tapaya. Pay podría estrenarse antes de tener la app de Android, si Richi cambia lo que dice la 0161 (no ofrecerlo hasta acabar las tres entregas).
3. **La página aparte de la carta** (apartado 2). Recomiendo que sí.

Lo demás de esta propuesta (los 10 minutos, los colores, los textos) se ve en la maqueta.

## 16 · Qué se ha comprobado y qué no

- **Leído en el código**: la carta, las reservas, «Para llevar», Uber Eats y Glovo, el cobro, el almacén, el reparto, las opciones, los aparatos y el alta de Tapaya.
- **Comprobado por internet, sin claves**: que la página de pago de Tapaya no se deja meter en otra web, que `www.estook.com/carta/…` lleva a `estook.com` y que `reservas.js` se sirve bien a otras webs.
- **Solo leído, sin probar**: todo lo demás de Tapaya. **No se ha hecho ningún pago de prueba.**
- **Sin confirmar**: la tarifa real, retener con su página, el castellano, y si a Estook le toca informar a Hacienda.

## Fuentes

Leídas el 31 de diciembre de 2026. Las de Tapaya, en [su documento](../estook-tpv-android-y-el-cobro.md); las leyes, en [lo investigado](../legal/lo-investigado.md), J.

- Qamarero · [Pedidos online](https://qamarero.com/pedidos-online-restaurantes/) · [Precios](https://www.qamarero.com/precios/)
- Last.app · [Precios](https://www.last.app/en/pricing)
- Square · [Pedidos online en España](https://squareup.com/es/es/online-ordering) · [La recogida](https://squareup.com/help/es/es/article/6866-in-store-and-curbside-pickup-with-square-online-store)
- SumUp · [Pedir y pagar](https://www.sumup.com/es-es/pedir-y-pagar/)
- Cegid Revo · [Gestión de pedidos](https://www.cegid.com/ib/es/productos/tpv-hosteleria-software-restaurantes/gestion-de-pedidos/)
- GloriaFood · [El cierre](https://www.gloriafood.com/) · [Su botón](https://www.gloriafood.com/online-ordering-button)
- Toast · [Sin conexión](https://support.toasttab.com/en/article/Outages-and-Disruptions-Toast-Online-Ordering) · [Pausar y retrasar](https://support.toasttab.com/en/article/Managing-Online-Order-Volume-Throttling-Orders-1492627940253)
- Google · [Gestionar las opciones de pedidos online](https://support.google.com/business/answer/10842217?hl=es)
- Las webs · [Wix](https://support.wix.com/en/article/wix-editor-embedding-a-site-or-a-widget) · [Squarespace](https://support.squarespace.com/hc/en-us/articles/206543167-Code-blocks) · [WordPress.com](https://wordpress.com/support/code/)
