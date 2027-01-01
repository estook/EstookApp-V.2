# Pasos de «Stripe, listo para encender»

> **Para qué es esto:** cobrar la cuota de Estook con tarjetas de verdad ([0222](../decisiones/0222-stripe-listo-para-encender.md)). Son cuatro partes, y **la C y la D solo si la A y la B han salido bien**. Las claves no se mandan por el chat ni se escriben en ningún documento.

## A · Ponerlo en marcha, todavía de prueba

1. **Fusionar** en GitHub la #342, «Stripe cobra al momento al pasar a anual, la pantalla dice cuánto antes de confirmar, y el fallo de la sala (0223)», con las tres comprobaciones en verde. Si alguna está en rojo, no fusiones y dime cuál.
2. **Traerla**, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

3. **Desplegar la API**: GitHub → **Actions** → **Desplegar la API** → **Run workflow** → escribe **desplegar**. En verde, en un minuto. No hay migración.

## B · Probarlo con el Stripe de prueba

**B1 · La comprobación automática.**

**Ya está hecho** (26-dic, con subir y bajar de plan): 22 de 22 en verde, con la clave que dejaste puesta. Solo se repite si algo de Stripe cambia. Así se preparó:

1. En `dashboard.stripe.com`, arriba a la izquierda, pulsa el nombre de tu cuenta → **Nueva cuenta**. Llámala `Comprobacion`. **No la actives**: es un Stripe vacío y aparte, solo para probar. **No se usa la de Estook**: está unida a la API de verdad, y la comprobación se niega a correr si se la das.
2. Dentro de ella, en modo de prueba, **Desarrolladores** → **Claves de API** → copia la **clave secreta**. Empieza por `sk_test_`.
3. En la carpeta de Estook, abre `.env.local` con el Bloc de notas y añade al final una línea: `STRIPE_CLAVE_DE_PRUEBA=` y, pegada, la clave. Guarda.
4. En el terminal:

```powershell
.\estook.cmd stripe:probar
```

- **Qué debe salir:** una lista en verde y, al final, «Todo bien: Estook y Stripe se entienden de punta a punta». Tarda unos seis minutos.
- **Si sale algo en rojo:** no sigas. Mándame una foto, sin la clave. También puedes dejar puesta la clave en el fichero y decírmelo: la paso yo.

**B2 · Pagar en la página, con una tarjeta de mentira.** IKATZ no vale, porque es de la casa y no paga.

1. En una ventana de incógnito, `estook.com` → **Crear cuenta**, con otro correo tuyo.
2. Elige Pro al mes. En la página de Stripe tiene que poner **«Modo de prueba»** o **«Entorno de prueba»**. Si no lo pone, no pagues.
3. Tiene que pedirte el **NIF** y no dejarte pagar sin él. Para la prueba, escribe `B12345674`. Tarjeta `4242 4242 4242 4242`, una fecha que no haya pasado y tres números cualquiera. **Si no te pide el NIF, mándame una foto y no sigas con la C.**
4. **Qué debe salir:** vuelve a Estook y entra. En **Ajustes → Plan y locales**, el plan y «Visa ···· 4242».
5. Pulsa **Cancelar la suscripción** → **Sí, cancelar**, y después deshazlo con el botón que sale: lo dice cada vez. Abre **Tarjeta y facturas**: sale la factura con el IVA aparte.
6. **Pásate a anual**: Ajustes → Plan y locales → **Cambiar de plan** → **Cada año** → Pro. Antes de confirmar tiene que decir cuánto se cobra hoy: **unos 834,90 €, IVA incluido**, si lo haces el mismo día. Confirma, y en **Tarjeta y facturas** sale esa factura pagada. Es dinero de mentira.
7. **Si ya está puesta la [prueba 115](pasos-de-subir-y-bajar-de-plan.md)**, haz ahora sus pasos del 4 al 6 con esta misma cuenta. Si no, déjalo para entonces: hasta ese día, volver a pagar al mes deja un saldo a favor, que es lo que se ha quitado.
8. En Stripe, con tu cuenta en modo de prueba: **Desarrolladores** → **Webhooks** → el de Estook. Los últimos avisos, en verde (200).

## C · Encenderlo de verdad

**C1 · Activar tu cuenta.** En `dashboard.stripe.com`, **Activar la cuenta**. Pide quién eres, tu DNI o NIE, a qué te dedicas, la web (`https://estook.com`), el correo de atención (`info@estook.com`) y la cuenta del banco donde quieres el dinero. Si te pide algo que no entiendes, para y pregúntame.

**C2 · Cuatro ajustes**, ya con la cuenta activada y **fuera** del modo de prueba (arriba a la derecha):

1. **Configuración → Facturación → Facturas**: en la información fiscal, añade tu **NIF** y márcalo para que salga en todas. Mira que la numeración sea **de toda la cuenta** (_account-level_), no por cliente.
2. **Configuración → Facturación → Suscripciones y correos**: enciende el correo con la factura, el de cuando falla un pago y el de cuando el banco pide confirmar.
3. **Configuración → Métodos de pago**: deja **Tarjetas** (con Apple Pay y Google Pay) y apaga lo demás.
4. **Configuración → Datos públicos de la empresa**: nombre Estook, y lo que verá el cliente en el extracto del banco: `ESTOOK`.

**C3 · Poner la clave.**

1. Fuera del modo de prueba, **Desarrolladores → Claves de API → Clave secreta**. Empieza por `sk_live_`. Se enseña una sola vez: guárdala en tu gestor de contraseñas.
2. En Supabase, el proyecto de Estook → **Edge Functions → Secrets** → `STRIPE_SECRET_KEY`. **Antes de cambiarla, guarda la de prueba** en tu gestor, que es la que hace falta para volver atrás.
3. Pega la nueva y guarda. No hay que desplegar nada.

**C4 · Un pago tuyo, de verdad.**

1. Otra cuenta nueva, con otro correo tuyo, en una ventana de incógnito. Elige Pro al mes.
2. La página te pide tu NIF: ponlo. **Ya no** dice «prueba» y pone **69,00 € + 21 % de IVA = 83,49 €**. Si pone otra cosa, no pagues y dímelo. Si está encendida la oferta de días gratis, hoy no cobra: apágala antes en el admin.
3. Paga con tu tarjeta. Tienes que entrar en Estook, y verla en Ajustes → Plan y locales.
4. En **Stripe → Desarrolladores → Webhooks**: el aviso de Estook existe y sus envíos están en verde.
5. En **el admin → Ventas**: el cobro, como real. Y abre la factura en PDF: tu nombre, tu NIF, el número y el IVA aparte.

**C5 · Devolvértelo.**

1. En Stripe, **Pagos** → el tuyo → **Reembolsar**, entero.
2. En **Suscripciones** → la tuya → **Cancelar** → **ahora mismo**, para que no se cobre el mes que viene.
3. **Qué debe salir:** en el admin, la devolución restada; y esa cuenta, en solo lectura. El dinero tarda unos días en volver a tu tarjeta. **La comisión de Stripe por ese pago no se devuelve.**

## D · Volver atrás, si algo va mal

1. En Supabase, en `STRIPE_SECRET_KEY`, vuelve a poner la clave de prueba y guarda. Tarda un minuto.
2. **Qué pasa:** quien ya haya pagado de verdad sigue trabajando. Nadie nuevo paga de verdad. Los cambios de plan de quien paga esperan.
3. **No tardes más de tres días en volver a poner la real**: Stripe guarda sus avisos ese tiempo, y después habría que repasarlos a mano.
4. No borres nada en Stripe. Avísame con la hora y una foto.
