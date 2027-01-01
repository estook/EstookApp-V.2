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

## 3 · Un local que pueda cobrar por internet

> **Todavía no se puede** (1-ene). El alta de Estook dice que otro local «se añade desde Ajustes», y en Ajustes no hay dónde. Hasta que se construya, no sigas con este apartado ni con los siguientes.

IKATZ se dio de alta solo para cobrar en el local, y en su ficha de Tapaya no hay forma de añadirle internet (mirado el 1-ene). Hace falta otro:

1. En la misma cuenta, abre **otro local** y entra en él.
2. En **Ajustes** → **Cobro con tarjeta**, haz el alta con datos de prueba. **No subas un DNI de verdad**: es el entorno de pruebas, y aprueba el alta solo en cuanto está completa.
3. En el panel de pruebas de Tapaya, en **Merchants**, mira que ese comercio lleve **los dos canales**, el local e internet.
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
