# Pasos de un solo cobro y la venta rápida

> **Para qué es esto:** cobrar sin que se pregunte dos veces lo mismo, y que cada venta rápida tenga su número ([0260](../decisiones/0260-un-solo-cobro-y-la-rapida-con-su-numero.md)). Lleva **migración (la 0214)** y **la API**. **En este orden.** Antes tiene que estar fusionada la de las librerías, la #378 ([sus pasos](pasos-de-las-librerias-al-dia.md)).

## 1 · Ponerlo

1. En GitHub, fusiona el pull request «Un solo cobro y la venta rápida con su número», la #379.
   - **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
2. En PowerShell, en la carpeta del proyecto, uno cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir en el último:** la **0214** aplicada, y **214** en total.
- **Si falla:** no sigas. Hazle una foto y dímelo.

3. En GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Debe quedar en verde.
4. En la caja y en el móvil, cierra Estook TPV y ábrelo otra vez.

## 2 · Una mesa en efectivo, en la caja

1. Abre una mesa, pide dos platos y mándalos. Toca la mesa y **Cobrar**.
   - **Debe salir:** «¿Cómo paga?», con Efectivo, Tarjeta y Dividir.
2. Toca **Efectivo** y, en «¿Con cuánto paga?», un billete.
   - **Debe salir:** el cambio en grande, y el botón «Cobrar y dar…» con ese cambio.
3. Tócalo.
   - **Debe salir:** «Tu PIN para cobrar».
4. Teclea primero un PIN que no exista.
   - **Debe salir:** que no es de nadie de este local. Ni cobra ni abre el cajón.
5. Teclea el tuyo.
   - **Debe salir:** «cobrada», el cambio, el ticket por la impresora y el cajón abierto.

## 3 · Una mesa en efectivo, desde el móvil

1. En el móvil, toca una mesa y **Cobrar** → **Efectivo** → un billete → **Llevar a la caja**.
   - **Debe salir:** «Lleva 50 € a la caja» y el cambio.
2. Mira **Ahora** en el móvil.
   - **Debe salir:** la mesa, una sola vez, con lo que tienes que llevar.
3. En la caja, en «Ahora», toca **Cobrar** en esa mesa.
   - **Debe salir:** tu nombre y lo que traes, con el cambio ya hecho. **No te pregunta otra vez cómo paga.**
4. Toca **Cobrar y dar…** y teclea el PIN.
5. Repítelo con otra mesa, pero en la caja toca **Paga con tarjeta** antes de cobrar.
   - **Debe salir:** se cobra con tarjeta, sin decirte que hay un cobro pendiente.

## 4 · Dos ventas rápidas

1. En **Rápida**, pide una pizza, ponle el nombre «Laura» y cóbrala en efectivo.
   - **Debe salir:** «Cobrar · Rápida» con un número, y directamente «¿Con cuánto paga?».
2. Haz otra, sin nombre, con tarjeta.
3. Ve a **Sala** y mira **Ahora**.
   - **Debe salir:** cada una con su número, que no se repite. Ninguna se llama «Barra».
4. En la cocina, dalas por hechas.
   - **Debe salir en Ahora:** «Lista para entregar», con el botón verde **Entregado**.
5. Toca una por el nombre.
   - **Debe salir:** la hora, quién la tomó, por dónde va y lo pedido.
6. Haz un pedido en **Para llevar**.
   - **Debe salir:** con el número siguiente, en su tablero y no en «Ahora».

## 5 · Lo que se quedó de otro día

En IKATZ hay ventas rápidas sin cobrar de otros días.

1. En **Ahora**, toca la línea de abajo, «pedidos sin cerrar de otro día».
   - **Debe salir:** cada una con su día y lo que falta por cobrar.
2. En una, toca **Anular**.
   - **Debe salir:** por qué, y qué estaba hecho. Lo que marques va a merma.
   - **Si no sale la línea:** es que no queda ninguna.
