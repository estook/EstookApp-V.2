# Las puertas de la ley · tus pasos

> La [0275](../decisiones/0275-las-puertas-de-la-ley.md). **Con la migración 0218 y con la API.** Es la prueba 148.

## 1 · Ponerlo

1. **Fusiona el pull request** en GitHub, cuando esté en verde y **después del de las condiciones**.
2. En PowerShell, en la carpeta del proyecto, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

Tiene que salir la **0218** aplicada, y **218** en total.

3. **Despliega la API**: GitHub → **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Tiene que acabar en verde.

**Si falla la migración**: no sigas, y pégame lo que diga.

## 2 · La tienda online, en Pizzeriacazzo

Si su tienda ya estaba abierta, **ahora sale cerrada. Es lo que tiene que pasar.**

1. En Estook, **Carta › Carta online › Pedidos online**. Arriba pone «Tu tienda no puede abrir todavía» y qué falta. Lo normal es que falte «un correo para tus clientes».
2. Pulsa **«Ponerlo»**. Te lleva a Ajustes, a los datos del local. Escribe un correo en **«Correo para tus clientes»** y pulsa **«Guardar»**. Si el botón dice **«Ir a Facturación»**, lo que falta es la empresa, y se pone primero.
3. Vuelve a **Pedidos online**. El aviso ya no está.
4. En la lista, los platos sin alérgenos ponen «No se vende» y «Faltan sus alérgenos». Toca ese texto en uno: se abre el plato. Marca los suyos o **«No lleva ninguno de los catorce»**, y **«Guardar»**.
5. Abre la caja, y la tienda con su enlace en el móvil: sale ese plato, y los demás no.
6. En el móvil, pon ese plato en el pedido y mira abajo, en **«Quién te lo vende»**: sale el correo que has puesto, **no el de tu cuenta**.

## 3 · La caja, con una cuenta sin facturación

Cuando hagas la 118 con una cuenta nueva de Pro, o con cualquier local que no tenga puesta la facturación:

1. En su caja, pulsa **«Abrir caja»** y teclea el PIN.
2. Sale «Antes de abrir, acaba tu facturación», con lo que falta y el botón **«Ir a Facturación»**.
3. Abre una mesa y manda algo a cocina: tiene que ir como siempre.

**En IKATZ no cambia nada**: su facturación está puesta y la caja se abre como cada día.

## 4 · Dímelo

«La 148, bien», o qué ha fallado y en qué paso.
