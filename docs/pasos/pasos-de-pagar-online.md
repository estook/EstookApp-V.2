# Pasos de pagar online

> **Para qué es esto:** que un cliente pague con tarjeta al pedir en tu tienda online ([0267](../decisiones/0267-pagar-online.md)). **Lleva la migración 0216 y la API.** Todo es **de prueba**: no se cobra dinero de verdad, y solo lo ven las cuentas que tú digas.

> **El 1 y el 2 están hechos.** Lo que queda es del 3 en adelante, **con una cuenta nueva y no en Pizzeriacazzo** (Richi, 2-ene). Cuando quieras: sirve para llegar a la reunión con Tapaya sabiendo si funciona.

## 1 · Ponerlo

1. En GitHub, fusiona **primero** «Las cartas, en catalán, gallego y euskera» y **después** «Pedidos online, parte 2: pagar con tarjeta al pedir».
   - **Qué debe salir antes:** las tres comprobaciones obligatorias en verde en cada uno. Si alguna está en rojo, no fusiones y dime cuál.
2. En PowerShell, uno detrás de otro:

   ```powershell
   git checkout main
   ```

   ```powershell
   git pull
   ```

   ```powershell
   .\estook.cmd bd:migrar
   ```

   - **Debe salir:** que se ha puesto la 0216. Si da error, no sigas: hazle una foto y dímelo.

3. En GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
   - **Debe quedar en verde.**

## 2 · Tapaya, ya preparado

**Hecho y mirado en su panel de pruebas el 1-ene** (`platform.tapaya.com`), menos lo de debajo de la tabla. Queda aquí para cuando se haga igual en la cuenta de verdad:

| A la izquierda     | Qué tiene que poner                                                                                                                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Defaults**       | **Checkout color**, `#FF7A00`. En **Redirect URLs**: «Allowed websites», `https://estook.com`; «Default success URL» y «Default cancel URL», `estook.com` y «Path and parameters» vacío                  |
| **Pricing offers** | Una oferta en **In-store payments** y otra en **Online payments**, las dos en euros y con «Your commission» a cero. **Ojo:** la de internet sale en florines húngaros (HUF); se añade EUR y se quita HUF |
| **APIs**           | En la pestaña **Webhooks**, «Selected events» con el grupo **Online payments** entero (17 de 17) y el de **Merchants** (14 de 14). La clave no se cambia. «Send test webhook» manda uno de prueba        |
| **Application**    | Solo **Plugin**. «Tipping», apagado. En **App theme**, los logos y estos colores: en claro, `#FF7A00`, `#111C1F`, `#FFF1E5` y `#111C1F`; en oscuro, `#FF7A00`, `#111C1F`, `#33220F` y `#FFFFFF`          |
| **Settings**       | «In-store payments» y «Online payments» encendidos, «Vault» apagado, EUR y `#FF7A00`                                                                                                                     |

**Falta una cosa, y es tuya:** en **Application** → **App theme** → **Receipt logo**, toca la papelera. Ese logo es el del recibo, y se decidió dejarlo vacío para que salga el nombre de cada bar ([0161](../decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md)).

## 3 · Preparar la cuenta nueva

**Antes**: fusiona los cuatro pull requests del 2-ene, migra y despliega la API. Sin eso, lo de aquí no sale igual.

**Por qué una nueva:** IKATZ se dio de alta en Tapaya solo para cobrar en el local, y una vez enviada no deja añadir internet.

### 3.0 · Crear la cuenta, sin pagar

1. En una ventana de incógnito, abre **estook.com/app** → **Crear cuenta**, con un correo tuyo que no tenga ninguna. En «El nombre de tu negocio», **Bar de la tarjeta**.
   - **Debe salir:** la pantalla de elegir plan. **No elijas ninguno** y deja la ventana abierta.
2. En **estook.com/admin** → **Clientes**, abre «Bar de la tarjeta». Apunta lo que pone en **Código**: hace falta en el 3.1.
3. En su ficha, en la suscripción, toca **Hacer de la casa** y escribe el motivo («prueba de la tarjeta»).
   - **Debe salir:** «De la casa: no paga».
   - **Si no sale ese botón:** es que ya tiene un pago en marcha. Dímelo.
4. Vuelve a la ventana de la cuenta y recárgala. Acaba el alta: un local, **en Madrid**, y siete u ocho platos con su precio.
   - **Si te sigue pidiendo elegir plan:** cierra sesión y vuelve a entrar.

### 3.1 · El permiso para probar la tarjeta

1. En Supabase, el proyecto de Estook → **Edge Functions** → **Secrets**. En **Key** escribe `TAPAYA_PRUEBAN_EN`. En **Value**, `ikatz`, una coma y el código del 3.0, sin espacios. Por ejemplo:

   ```
   ikatz,bar-de-la-tarjeta
   ```

   Toca **Save**.
   - **Van los dos.** El valor nuevo sustituye al de antes: si pones solo el nuevo, IKATZ deja de verlo.
   - **No hay que desplegar nada:** Supabase lo usa desde ese momento ([su documentación](https://supabase.com/docs/guides/functions/secrets)).

### 3.2 · La facturación de prueba

**No te la saltes:** sin ella, la tienda no deja pagar con tarjeta, porque no podría hacer el ticket.

1. Entra en **estook.com/admin** → **Facturación** → **La empresa de pruebas de Verifacti**. En «En qué local», elige **Bar de la tarjeta** y toca **Ponerla en ese local**.
   - **Debe salir:** «(ya la tiene)» al lado de su nombre.
   - **Si no está en la lista:** no está «de la casa». Repite el 3.0, punto 3.
2. En la cuenta nueva: **Ajustes** → **Facturación** → **3 · Las series** → deja las que propone y toca **Guardar las series**.
   - **Debe salir:** los cinco pasos hechos, y arriba, «En pruebas».

### 3.3 · La caja

La caja de Windows está puesta en IKATZ y se deja como está. Esta se abre en el navegador:

1. En la cuenta nueva: **Ajustes** → **Ventas y canales** → **Vincular un aparato**. Elige **Caja** y, en «Su cajón», **Cajón 1**. Toca **Sacar el código**.
   - **Debe salir:** un código de seis cifras, que dura diez minutos.
2. Abre **estook.com/tpv** en un navegador donde no tengas otra caja de Estook (Microsoft Edge, por ejemplo) → **Tengo un código** → escríbelo.
3. Toca **Abrir caja**, con el PIN de Dirección o de un gerente. Si te pide fichar, ficha. Como es la primera vez, te pide contar el cajón: pon lo que quieras.
   - **Deja esa ventana abierta y a la vista** durante toda la prueba: si la caja deja de dar señales dos minutos, la tienda se cierra sola.

### 3.4 · La tienda

1. En Estook, **Carta** → **Carta online** → **Pedidos online** → **Con toda la carta**.
2. Deja puesto «Para recoger».
   - **El horario manda.** Pon uno que esté abierto ahora: fuera de esas horas no se puede pedir.
   - **Si dice que falta algo para abrir**, está ahí mismo qué es: el correo para los clientes y los alérgenos de los platos.

### 3.5 · El alta en Tapaya

Todo con datos inventados. **Nunca un DNI, un CIF ni una cuenta de verdad.**

1. En Estook, **Ajustes** → **Cobro con tarjeta** → **Activar el cobro con tarjeta**.
   - **Si no sale «Cobro con tarjeta»:** revisa el 3.1, que el código esté igual que en el admin.
2. Elige **De una sociedad**, que pide menos papeles, con estos datos. **Si algo sale ya escrito y es tuyo de verdad, bórralo:**
   - **El CIF:** `B87654323`. Es inventado y Estook lo da por bueno.
   - **El IBAN:** `ES91 2100 0418 4502 0005 1332`. Es el de ejemplo de España.
   - **El correo:** uno tuyo que puedas abrir, que ahí llega el enlace.
   - **El papel de la cuenta:** cualquier imagen que no tenga datos de nadie. En pruebas no los miran.
3. Toca **Enviar**.
   - **Si marca en rojo el CIF:** Tapaya no deja repetir el de otro local, y puede ser el que pusiste en IKATZ. Cámbialo por `B76543214` y vuelve a enviar.
4. En esa misma pantalla, toca **Poner mis datos** (o **Abrir sus datos**) → **Abrir el formulario**, y rellena los datos de la persona, también inventados. Donde pida un documento, elige **Use sample document** («usar un documento de muestra»).
5. Vuelve a Estook y toca **Mirar cómo va**.
   - **Debe salir:** activado. En pruebas lo aprueban solos en cuanto está completo.
6. En el panel de Tapaya, **Checkout**: **debe salir «Bar de la tarjeta» con «Ready»**. Hoy esa lista está vacía.
7. En Estook, **Carta** → **Carta online** → **Pedidos online** → «Cómo se paga»: **debe salir «Online, con tarjeta» encendido.**

**Lo que no se ha podido comprobar antes:** los apartados 3.1 a 3.4 están mirados en el código y en la base. Del 3.5 están miradas las pantallas de Estook, el panel de Tapaya y su documentación, pero **nadie ha hecho todavía un alta con internet**: esta es la primera. Tampoco se ha hecho nunca el 3.0 en `estook.com` con una cuenta sin pagar. Si algo no sale como aquí, para y manda una foto.

## 4 · Pagar

Con la caja de la cuenta nueva abierta:

1. Con el móvil, entra en su tienda, elige un plato y ve a tu pedido.
   - **Debe salir:** «Con tarjeta, ahora», ya marcada, y debajo «Al recogerlo».
2. Toca **Pedir y pagar**. Se abre la página de Tapaya. Paga con la tarjeta de prueba `4242 4242 4242 4242`, una fecha que no haya pasado y cualquier código.
   - **Fíjate en dos cosas y hazle una foto:** arriba tiene que poner **Bar de la tarjeta**, y no el nombre de la sociedad; y **en qué idioma está**, que es una pregunta de la reunión.
   - **Debe salir:** vuelves a la página de tu pedido y, en unos segundos, «Esperando a que el restaurante lo acepte».
3. En la caja, en **Para llevar**, suena y sale con «Pagado online con tarjeta». Toca **Aceptar**.
   - **Debe salir:** el pedido como «Pagado online» y, en **Tickets**, su ticket. En papel no sale: la caja del navegador no tiene impresora. Lo de imprimir se prueba en la caja de Windows.
   - **En el móvil:** «Aceptado y cobrado».

## 5 · Cuando no sale

1. Haz otro, págalo y **recházalo** en la caja.
   - **Debe salir en el móvil:** «No se te ha cobrado». En el panel de Tapaya, ese pago aparece cancelado.
2. Haz otro y págalo con la tarjeta que **no pasa**: `4916 0184 7581 4056`.
   - **Debe salir:** su página dice que no, y deja probar con otra. En la caja, nada. Paga con la `4242…` y entra como siempre.
3. Haz otro y, en la página de Tapaya, **vuelve sin pagar**.
   - **Debe salir:** tu pedido como lo dejaste, y en la caja, nada.
4. En la caja, busca el ticket del apartado 4 y **devuélvelo**.
   - **Debe salir en Tapaya:** la devolución de ese pago.

## 6 · El cierre

1. En la caja, mira **Cómo va la caja**.
   - **Debe salir:** «Con tarjeta», «Pagado en la web» y «En el datáfono», que no cuenta lo de la web.

**Si algo no sale**, mándame una foto de la pantalla y la hora: con la hora lo encuentro. Si todo sale, dime **«la 144, bien»** y en qué idioma estaba la página de pago.
