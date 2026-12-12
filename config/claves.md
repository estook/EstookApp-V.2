# Las claves, y donde vive cada una

Regla unica: **ninguna clave se escribe en el repositorio**. Ni en un fichero de
configuracion, ni en un comentario, ni en un ejemplo. Este documento dice como se
llama cada una y en que panel se pone, nunca cuanto vale.

## Variables del repositorio · GitHub → Settings → Secrets and variables → Actions

Son publicas por naturaleza: acaban dentro del JavaScript que descarga el
navegador. Van en **Variables**, no en Secrets.

| Nombre                   | Que es                                     |
| ------------------------ | ------------------------------------------ |
| `VITE_SUPABASE_URL`      | La URL del proyecto de Supabase            |
| `VITE_SUPABASE_ANON_KEY` | La clave publicable (`sb_publishable_...`) |
| `VITE_APP_URL`           | La direccion publica de la aplicacion      |
| `VITE_BASE`              | La raiz bajo la que se publica             |
| `VITE_ENTORNO`           | `produccion`, `demostracion` o `pruebas`   |
| `VITE_SENTRY_DSN`        | El DSN del proyecto `estook-app` en Sentry |
| `VITE_API_URL`           | Donde vive la API (M4)                     |

El DSN de Sentry **tambien es publico**: viaja dentro del JavaScript, igual que la
clave publicable de Supabase. Por eso va aqui y no en Secrets. Lo unico que
permite es enviar errores a ese proyecto; no da acceso a leer nada.

`VITE_VERSION` no se declara: el flujo de publicacion la rellena solo con el
commit exacto que se esta publicando.

`VITE_API_URL` es publica igual que las demas: es una direccion a la que llama el
navegador. Mientras no este declarada, la aplicacion publicada **lo dice** en la
pantalla de entrar —«todavia no hay servidor al que preguntar»— en vez de quedarse
cargando para siempre.

## Secretos del repositorio · misma pantalla, pestana Secrets

**Dos, desde M4**, y son los primeros. Los dos son para desplegar la API, no del
producto: no acaban en el navegador de nadie.

| Nombre                 | Que es                                           |
| ---------------------- | ------------------------------------------------ |
| `TOKEN_DE_SUPABASE`    | Se saca en supabase.com/dashboard/account/tokens |
| `PROYECTO_DE_SUPABASE` | El identificador del proyecto                    |

**Van en castellano a proposito.** La primera version se llamaban
`SUPABASE_ACCESS_TOKEN` y `SUPABASE_PROJECT_REF`, y con esos nombres acabaron
donde no iban: en la consola de Supabase, que **reserva el prefijo `SUPABASE_`**
y los rechaza con un error que no explica por que. Un nombre que se parece al de
otro sitio es un nombre que acabara en otro sitio.

Sin ellos, el flujo `Desplegar la API` se para y dice que faltan. Se lanza a mano
desde la pestana Actions, escribiendo «desplegar»: poner los datos de verdad al
alcance de cualquiera con un navegador se hace mirando, no de paso.

**Y los de la copia de seguridad, cuando se encienda** (aplazada hasta la mudanza, decisión 0065;
[`docs/copias-de-seguridad.md`](../docs/copias-de-seguridad.md)):

| Nombre                    | Que es                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `URL_DE_LA_COPIA`         | La misma direccion de la base que `DATABASE_URL` en tu `.env.local` (la del agrupador, puerto 5432)                              |
| `CLAVE_DE_LA_COPIA`       | Una contrasena larga solo para cifrar la copia. **Se guarda tambien en el gestor de contrasenas**: sin ella, la copia no se abre |
| `CLAVE_DE_SERVICIO_COPIA` | Opcional: la clave de servicio, para copiar tambien los logos, las fotos y las cartas                                            |

**Y cuando se publique en Cloudflare Pages** (antes del primer cliente de pago, 0061),
dos mas: `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`. Ninguna otra clave se mueve.

## Secretos de Supabase · Project Settings → Edge Functions → Secrets

Los que no pueden pisar el navegador jamas.

| Nombre                       | Que es                                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| `CLAVE_DE_SERVICIO`          | La clave secreta del proyecto                                                                         |
| `GOOGLE_MAPS_KEY`            | Google Places (New) · **ya la lee la API** (0040)                                                     |
| `RESEND_API_KEY`             | El correo que manda Estook (0017) · **ya la lee la API** (0042)                                       |
| `CORREO_REMITENTE`           | Quién firma. **De un dominio verificado, nunca de Gmail** (abajo)                                     |
| `GOOGLE_OAUTH_CLIENT_ID`     | Entrar y crear cuenta con Google (0042)                                                               |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Su secreto: solo lo tiene el servidor (0042)                                                          |
| `AI_API_KEY`                 | La clave de la API de Anthropic, para Fogón (0097)                                                    |
| `AI_MODELO_RAPIDO`           | Opcional: el modelo de Fogón 1. Sin ponerlo, `claude-haiku-5-5` (0097)                                |
| `AI_MODELO_ZONA`             | Opcional: el que busca en internet si el de siempre no puede. Sin ponerlo, `claude-sonnet-5-5` (0104) |
| `AI_MODELO_ANALISIS`         | El modelo bueno para el analisis nocturno                                                             |
| `APP_URL`                    | La direccion publica, para los enlaces                                                                |
| `DATABASE_URL`               | La cadena del **agrupador** (M4); la API entra por el modo transaccion sola                           |
| `ORIGENES_PERMITIDOS`        | Origenes de mas, si alguno hace falta (M4)                                                            |
| `ENTORNO`                    | `produccion` (M4)                                                                                     |
| `CLOUDFLARE_ACCOUNT_ID`      | La cuenta de Cloudflare, para los PDF (0068). No es secreta, pero va aquí                             |
| `CLOUDFLARE_PDF_TOKEN`       | La clave de Cloudflare **solo con «Browser Rendering - Edit»** (0068)                                 |
| `VAPID_CLAVE_PUBLICA`        | Los avisos al móvil (0070). La hace `.\estook.cmd movil:claves`                                       |
| `VAPID_CLAVE_PRIVADA`        | Su pareja. **Secreta**: ni al chat ni a ningún documento (0070)                                       |
| `SENTRY_DSN`                 | Los fallos de la API, a Sentry: el DSN del proyecto `estook-api` (0082)                               |

### Las que faltan, cuál usa ya el código y dónde van

Revisado el 16 de septiembre de 2026. **Ninguna frena lo que hay construido**: lo
que depende de una clave está hecho y apagado con su motivo (0022), y se enciende al
ponerla.

| Qué                              | Nombre exacto                                                                                                                                                        | Dónde se pone                                                            | ¿La usa ya el código?                                                                                                                                                                                                                            |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Google Places (New)**          | `GOOGLE_MAPS_KEY`                                                                                                                                                    | Secretos de Supabase (Edge Functions)                                    | **Sí** · Ajustes → Tu local en Google (0040)                                                                                                                                                                                                     |
| **Google Business Profile**      | **No es una clave**: acceso aprobado + OAuth                                                                                                                         | —                                                                        | No · espera a que Google apruebe                                                                                                                                                                                                                 |
| **Resend** (correo)              | `RESEND_API_KEY`, `CORREO_REMITENTE` y el dominio verificado                                                                                                         | Secretos de Supabase + DNS en Hostinger                                  | **Sí** · el código de crear cuenta (0042)                                                                                                                                                                                                        |
| **Entrar con Google**            | `GOOGLE_OAUTH_CLIENT_ID` y `GOOGLE_OAUTH_CLIENT_SECRET`                                                                                                              | Secretos de Supabase                                                     | **Sí** · entrar y crear cuenta (0042)                                                                                                                                                                                                            |
| **Stripe** (el pago)             | `STRIPE_SECRET_KEY` (de prueba, empieza por `sk_test_`)                                                                                                              | Secretos de Supabase · **puesta 25-sep**                                 | **Sí** · E2, desde que se despliegue (0048)                                                                                                                                                                                                      |
| **IA** (Fogón)                   | `AI_API_KEY` (y, si se cambia el modelo, `AI_MODELO_RAPIDO`)                                                                                                         | Secretos de Supabase                                                     | **Sí** · Fogón 1 · 1, sin ella dice que no está conectado (0097)                                                                                                                                                                                 |
| **Verifacti** (facturación)      | `VERIFACTI_CLAVE_DE_CUENTA`: la de la cuenta (`vfn_…`), no la de un NIF                                                                                              | Secretos de Supabase · **puesta 4-nov**                                  | **Sí** · T6 · 1, desde que se despliegue; las de cada NIF se piden a Verifacti, no se guardan (0126)                                                                                                                                             |
| **Los avisos de Verifacti**      | `VERIFACTI_SECRETO_DE_LOS_AVISOS`: una frase larga que te inventas tú                                                                                                | Secretos de Supabase                                                     | **No** · T6 · 2 · 1: sin él no se piden avisos y el reloj pregunta el estado cada hora (0136)                                                                                                                                                    |
| **Tapaya** (cobro con tarjeta)   | `TAPAYA_CLAVE_SECRETA` (su «Secret key», de APIs) y `TAPAYA_ENTORNO` (sin poner: pruebas; `real` para cobrar de verdad)                                              | Secretos de Supabase · **puesta 2-dic**                                  | **Sí** · Pay · 2 · 1, desde que se despliegue; sin ella, Ajustes no enseña el cobro con tarjeta (0161)                                                                                                                                           |
| **Uber Eats** (los pedidos, M29) | `UBER_CLIENT_ID` (el «Application ID» de su panel), `UBER_CLIENT_SECRET` (su «Client Secret») y `UBER_ENTORNO` (sin poner: pruebas; `real` con la app de producción) | Secretos de Supabase · **las dos primeras, puestas 12-dic**              | **Sí** · M29 · 1 · 2, desde que se despliegue; sin ellas, Integraciones dice que Uber Eats todavía no está abierto (0183). **El mismo «Client Secret» es la «Signing Key» del webhook** en el panel de Uber: si se cambia uno, se cambia el otro |
| **Glovo** (los pedidos, M29)     | `GLOVO_TOKEN` (la clave que da Glovo al dar el acceso de integrador) y `GLOVO_ENTORNO` (sin poner: pruebas; `real` con el acceso de producción)                      | Secretos de Supabase · **sin poner**: Glovo todavía no ha dado el acceso | **Sí** · Glovo · 1, cuando Glovo la dé; sin ella, Integraciones dice que Glovo todavía no está abierto (0184). **La misma clave llega en sus avisos**: es como se sabe que son de Glovo                                                          |
| **Los avisos de Tapaya**         | `TAPAYA_SECRETO_DE_LOS_AVISOS`: el `twhsec_…` que da su panel al encender los avisos                                                                                 | Secretos de Supabase · **puesto 2-dic**                                  | **Sí** · Pay · 2 · 1: sin él no se acepta ningún aviso y el estado se mira con «Mirar cómo va» (0161)                                                                                                                                            |
| **Quién prueba la tarjeta**      | `TAPAYA_PRUEBAN_EN`: los códigos de las cuentas que lo prueban, separados por comas (hoy, el de IKATZ)                                                               | Secretos de Supabase                                                     | **Sí** · Pay · 2 · 1: con el Tapaya de pruebas, solo esas cuentas ven el cobro con tarjeta (0161)                                                                                                                                                |
| **Los PDF** (Cloudflare)         | `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_PDF_TOKEN`                                                                                                                     | Secretos de Supabase                                                     | **Sí** · los informes y el registro (0068)                                                                                                                                                                                                       |
| **Los avisos al móvil**          | `VAPID_CLAVE_PUBLICA` y `VAPID_CLAVE_PRIVADA` (sin cuenta)                                                                                                           | Secretos de Supabase                                                     | **Sí** · I, desde que se despliegue (0070)                                                                                                                                                                                                       |
| **Sentry de la API**             | `SENTRY_DSN` (un proyecto `estook-api`, plataforma Deno)                                                                                                             | Secretos de Supabase                                                     | **Sí** · desde que se despliegue (0082)                                                                                                                                                                                                          |

**Tapaya (0160)**: la clave se crea en platform.tapaya.com → Settings → APIs → «Create key». Da acceso a **todo** lo de la organización (Tapaya no permite limitarla), así que solo la tiene la API: ni al chat, ni a un documento, ni a la app. Si se escapa, se borra en esa misma página y se crea otra. El secreto de los avisos **Tapaya lo enseña una sola vez**, al guardar la dirección de los avisos (si se pierde, se pide otro, «rotate»). **La dirección de los avisos es `https://efgtzujwjztihyiwgpwg.supabase.co/functions/v1/api/tapaya/aviso`** (como la de Stripe, `/api/stripe/aviso`), con los eventos de «In-store card payments» y «Merchants» marcados y **«Send webhooks» apagado** hasta que Estook Pay · 2 · 1 esté desplegado: apagado, Tapaya no guarda ni manda nada. Desplegado, se enciende, y el estado del alta llega solo.

**La oferta de precio de Tapaya (0161)**: antes del primer alta, en platform.tapaya.com → Settings → Pricing offers, una oferta de **In-store payments** (con una sola activa basta: Estook la elige en cada alta, porque su panel no deja marcarla por defecto). Sin ninguna, Tapaya no da de alta a ningún bar (400, «default commission profile») y Estook dice «no está listo de nuestro lado». Una en el entorno de pruebas y otra en el real.

**Quién prueba la tarjeta (0161)**: con el Tapaya de pruebas, el cobro con tarjeta **solo sale en las cuentas de `TAPAYA_PRUEBAN_EN`**, por su código (el que enseña el panel de admin en Clientes → la ficha → «Código»). A nadie más se le ofrece hasta acabar Pay · 2 y el piloto. Sin poner, no lo ve nadie. Con el Tapaya real (`TAPAYA_ENTORNO=real`) no se mira: lo ve quien tiene el plan Pay.

**Los PDF (0068)** los hace Cloudflare Browser Run. La clave de los PDF es **una aparte**, con un solo permiso («Browser Rendering - Edit»): si se escapa, solo sirve para imprimir páginas, no para tocar la cuenta. No es la misma que `CLOUDFLARE_API_TOKEN`, la de publicar la web en la mudanza, que va en GitHub. Sin las dos de aquí, pedir un PDF dice que todavía no están encendidos y todo lo demás funciona.

**Entrar con Google (0042)** usa el cliente de OAuth «Estook»: el identificador es público (lo enseña la pantalla de entrar) y **el secreto solo lo tiene la API**, que canjea el código. Sin los dos, el botón de Google no sale. Las direcciones de vuelta son `https://estook.com/app/` y `https://www.estook.com/app/`, y están escritas también en el código (`VUELTAS_DE_GOOGLE`). Sin `RESEND_API_KEY`, crear cuenta con correo dice que se abre pronto. Los pasos, en [`docs/historia/pasos/pasos-antes-de-m8.md`](../docs/historia/pasos/pasos-antes-de-m8.md), «E1».

> **Dos cosas que parecen una, y costaron un día.** Tener el dominio **verificado** en
> Resend y **enviar desde ese dominio** no es lo mismo, y se puede tener lo primero y
> fallar en lo segundo.
>
> El 21 de septiembre de 2026 `estook.com` llevaba verificado desde el 17, y crear
> cuenta no funcionaba: `CORREO_REMITENTE` estaba puesto a `estookapp@gmail.com` —el
> correo de la cuenta, que es lo que parece razonable— y Resend contestaba **«The
> gmail.com domain is not verified»**. **Desde Gmail no se envía**: ese dominio no es
> tuyo y no hay forma de verificarlo.
>
> Se escribe `Estook <info@estook.com>`, con un dominio que salga **verificado** en
> Resend → Domains. Desde entonces el servidor lo comprueba antes de llamar a Resend:
> si el remitente es de un correo gratuito, lo dice en el registro y usa el de siempre
> en vez de quedarse sin mandar nada (`servidor/infraestructura/correo.ts`).

**El correo de los clientes es `info@estook.com`** (Richi, 2-dic): es un buzón de verdad. Lo
enseñan Ajustes → Mi cuenta («¿Dudas? Escríbenos»), la web y los mensajes que dicen «escríbenos»,
y **responder a cualquier correo de Estook llega ahí**, firme quien firme. Hasta el 2-dic se
firmaba con `hola@estook.com`, que no tiene buzón. `estookapp@gmail.com` es solo para entrar en
el admin y no se enseña a nadie.

**Business Profile no funciona con una clave**, y el nombre `GOOGLE_BUSINESS_KEY`
que había aquí era un error: esa API exige que **el dueño de la ficha autorice con
su cuenta de Google** (OAuth), y que Google **apruebe el acceso** del proyecto. Lo
que hará falta cuando lo aprueben es el mismo cliente de OAuth, con el permiso de
Business Profile añadido, y su propia vuelta; se decide al construirlo (E3).

**Cómo está (16 de septiembre de 2026):** el cliente de OAuth «Estook» (aplicación web)
**ya existe** en Google Cloud y la API está habilitada con **cuota 0** hasta la
aprobación. Su secreto **pasó por un chat**, así que al construir la conexión se crea
otro y se borra ese. **No va en el login de Supabase** (Authentication → Providers →
Google): Estook no usa ese login (0010), y ese interruptor tiene que quedar apagado.
Los pasos, en [`docs/historia/pasos/pasos-antes-de-m8.md`](../docs/historia/pasos/pasos-antes-de-m8.md), al final.

**Places ya está construido y probado.** Al poner la clave en los secretos de
Supabase se enciende sin desplegar otra vez: la API la lee al arrancar cada función.
Lleva **tope por local**: 40 fichas y 400 búsquedas al mes, contadas antes de llamar
(0040). Los pasos para sacarla, con la cuota diaria y el aviso de presupuesto, en
[`pasos-para-cerrar-m7.md`](../docs/historia/pasos/pasos-para-cerrar-m7.md), paso 6.

`GOOGLE_MAPS_KEY` la lee la API desde M7 (0040). El paso 4 del alta se sigue
escribiendo a mano: la búsqueda en Google vive en Ajustes hasta que esté conectada
y probada en un local de verdad.

`CLAVE_DE_SERVICIO` la estrena M5, y es la mas delicada de todas: **es la
unica que se salta la seguridad por filas**. La usa la API para firmar los enlaces
del logo, y `pnpm almacen:preparar` para crear el cubo. No va al navegador jamas.

Los tres ultimos los necesita la API desplegada. `DATABASE_URL` tiene que ir por
el **agrupador** (`pooler`), no por la conexion directa: la directa de los
proyectos nuevos solo funciona por IPv6. Se pone la cadena de siempre, la del
puerto `5432`, y **la API cambia sola al `6543`**, el modo transaccion
(`laPuertaDeLaApi`, en `servidor/infraestructura/postgres.ts`): el de sesion admite
quince clientes a la vez, y el 24-sep una recarga doble en el movil los agoto.

Y `ORIGENES_PERMITIDOS` **ya no hace falta para lo nuestro**: `estook.com` y
`www.estook.com` los lleva el codigo de la API (0036), que es donde se ve. Se deja
para anadir algun origen mas —una previsualizacion, el dominio de un cliente—,
separados por comas. **Nunca `*`**: seria dejar que cualquier pagina del mundo
llame a la API desde el navegador de quien la visite.

## En tu maquina

`.env.local`, partiendo de `.env.example`. Esta en `.gitignore` y ahi se queda.

Ademas de las publicas, dos que solo viven aqui:

| Nombre              | Para que                                                   |
| ------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`      | Las herramientas de base de datos                          |
| `CLAVE_DE_SERVICIO` | `pnpm almacen:preparar`, que crea y comprueba el cubo (M5) |

## Una cosa que aprendio M5, y que vale para cualquier clave

**Una etiqueta miente; una direccion no.**

La semilla de credenciales de M4 se negaba a correr «en produccion» mirando la
variable `ENTORNO`. Y esa negativa no podia saltar nunca: `ENTORNO` dice
`desarrollo` en el `.env.local` de quien desarrolla, mientras `DATABASE_URL`, dos
lineas mas abajo del mismo fichero, apunta al Supabase de verdad. Acabaron ocho
cuentas con una contrasena publicada en la base de produccion.

Ahora esa decision la toma quien abre la conexion, mirando **a donde apunta**. Si
alguna vez hay que decidir algo por el entorno, se mira la direccion, no el
nombre que alguien le haya puesto.
La unica que no aparece en ningun panel es `DATABASE_URL`, que solo la usan las
herramientas de migracion de tu ordenador.

## Pendientes de dar de alta

**Stripe ya no está pendiente** (E2, 0048): una sola clave, `STRIPE_SECRET_KEY`, de prueba,
puesta el 25-sep. El pago se hace en la página de Stripe, así que no hace falta la
publicable; y los productos, los precios y el aviso (webhook) los crea el código, que
guarda el secreto del aviso donde solo llega la API. **La real (`sk_live_`) no se pone
hasta que se decida cobrar**, con la cuenta de Stripe activada. El secreto del reloj
tampoco se pone a mano: lo genera la migración `0047` en el Vault de Supabase.

Pendientes: la API unificada del TPV para M18 y el acceso OAuth de Google Business
Profile para las resenas propias. Cuando existan, las publicas van a Variables y las secretas a
los secretos de Supabase.

## Si una clave se filtra

Se regenera en su panel de origen y se cambia el valor en el panel donde vive. No
hay que tocar codigo: por eso ninguna esta escrita aqui dentro.
