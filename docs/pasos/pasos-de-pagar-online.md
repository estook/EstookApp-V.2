# Pasos de pagar online

> **Para qué es esto:** que un cliente pague con tarjeta al pedir en tu tienda online ([0267](../decisiones/0267-pagar-online.md)). **Lleva la migración 0216 y la API.** Todo es **de prueba**: no se cobra dinero de verdad, y solo lo ve tu cuenta.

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

## 2 · Prepararlo en Tapaya

1. Entra en el panel de **pruebas** de Tapaya. A la izquierda, en «Online payments», toca **Defaults** y baja hasta **Redirect URLs**.
2. En **Allowed websites**, añade `https://estook.com`.
3. En **Default success URL** y **Default cancel URL**, elige `https://estook.com` en «Domain», deja «Path and parameters» vacío y guarda.
   - **Si no se hace:** al pagar, tu cliente leerá «La página de pago no se ha abierto».
4. En la misma página, deja encendidos **Apple Pay** y **Google Pay**, y mira que **Checkout color** sea el naranja, `#FF7A00`.
5. A la izquierda, en **APIs** → **Webhooks**, en el aviso que ya tienes, marca también los de `payment.online` y los de `checkout.session`.
   - **Si no se hace:** funciona igual, pero más lento cuando el cliente cierra la página.
6. A la izquierda, en **Pricing offers**, mira que haya **dos ofertas**: la que ya tienes, de «In-store payments», y otra de **Online payments**. Si falta la segunda, créala como la primera, con tu comisión («Your commission») **a cero**.
   - **Si no se hace:** el alta del otro local dirá que no está listo de nuestro lado.

## 3 · Un local que pueda cobrar por internet

IKATZ se dio de alta solo para cobrar en el local, y Tapaya no deja añadirle internet. Hace falta otro:

1. En la misma cuenta, abre **otro local** (o usa uno que ya tengas) y entra en él.
2. En **Ajustes** → **Cobro con tarjeta**, haz el alta con datos de prueba, como la primera vez.
3. En el panel de pruebas de Tapaya, mira que ese comercio lleve **los dos canales**, el local e internet, y espera a que los apruebe.
4. En Estook, abre **Carta** → **Carta online** → **Pedidos online** y mira «Cómo se paga».
   - **Debe salir:** «Online, con tarjeta», encendido.
   - **Si pone «Se está revisando tu alta»:** Tapaya aún no ha dicho que sí. No es un fallo.

**Si prefieres no hacer otro local**, pregúntales en la reunión si pueden rehacer el alta de IKATZ con internet.

## 4 · Pagar

Con la caja de ese local abierta y algún plato a la venta:

1. Con el móvil, entra en su tienda, elige un plato y ve a tu pedido.
   - **Debe salir:** «Con tarjeta, ahora», ya marcada, y debajo «Al recogerlo».
2. Toca **Pedir y pagar**. Se abre la página de Tapaya. Paga con la tarjeta de prueba `4242 4242 4242 4242`, una fecha que no haya pasado y cualquier código.
   - **Debe salir:** vuelves a la página de tu pedido y, en unos segundos, «Esperando a que el restaurante lo acepte».
3. En la caja, en **Para llevar**, suena y sale con «Pagado online con tarjeta». Toca **Aceptar**.
   - **Debe salir:** la comanda en la cocina al momento, el ticket impreso y el pedido como «Pagado online».
   - **En el móvil:** «Aceptado y cobrado».

## 5 · Cuando no sale

1. Haz otro, págalo y **recházalo** en la caja.
   - **Debe salir en el móvil:** «No se te ha cobrado». En el panel de Tapaya, ese pago aparece cancelado.
2. Haz otro y, en la página de Tapaya, **vuelve sin pagar**.
   - **Debe salir:** tu pedido como lo dejaste, y en la caja, nada.
3. En la caja, busca el ticket del apartado 4 y **devuélvelo**.
   - **Debe salir en Tapaya:** la devolución de ese pago.

## 6 · El cierre

1. En la caja, mira **Cómo va la caja**.
   - **Debe salir:** «Con tarjeta», «Pagado en la web» y «En el datáfono», que no cuenta lo de la web.

**Si algo no sale**, mándame una foto de la pantalla y la hora: con la hora lo encuentro.
