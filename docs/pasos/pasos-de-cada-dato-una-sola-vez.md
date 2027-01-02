# Cada dato, una sola vez · tus pasos

> La [0281](../decisiones/0281-cada-dato-una-sola-vez.md). **Con la migración 0221 y con la API.** Sin caja nueva. Es la prueba 151.

## 1 · Ponerlo

1. **Fusiona el pull request** en GitHub, cuando esté en verde. Antes tienen que estar fusionados el de «Lo que se informa» y el del logo.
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

Tiene que salir la **0221** aplicada, y **221** en total.

3. **Despliega la API**: GitHub → **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Tiene que acabar en verde.

**Si falla algo**: no sigas, y pégame lo que diga.

## 2 · Una cuenta nueva, hasta antes de pagar

1. En una ventana de incógnito, crea una cuenta con un correo que no tenga ninguna.
2. Pulsa **«Elegir Pro»**. La dirección va en cuatro casillas.
3. En el código postal escribe **48001** (Bilbao). Sale que allí Estook TPV todavía no puede hacer tickets, y **el botón de pagar se apaga**.
4. Cámbialo por **35002** (Las Palmas). El aviso se va, y la línea del IVA dice **0,00 €**.
5. Cámbialo por **28013** (Madrid). Vuelve el IVA del 21 %.

**Si no cambia al escribirlo**: recarga la página y prueba otra vez. Si sigue, dime qué código y qué sale.

## 3 · Pagar y no volver a escribirlo

1. Con Madrid puesto, rellena un NIF tuyo y paga con la **tarjeta de prueba** de Stripe: 4242 4242 4242 4242, una fecha que no haya pasado y tres números cualquiera.
2. Acaba el alta y entra en **Ajustes › Facturación › Tu empresa**. **El NIF, el nombre y la dirección ya están puestos.**
3. Pulsa **«Guardar la empresa»**.
4. Vuelve a abrirla y cambia el número de la calle. Sale «Al guardarlo»: qué cambia solo y qué no cambia.

**Si el NIF ya lo usa otra cuenta tuya**, te lo dirá al guardar. Está bien: con que salga todo puesto, vale.

## 4 · Dímelo

«La 151, bien», o qué ha fallado y en qué paso.
