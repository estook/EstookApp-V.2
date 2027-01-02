# Lo que se informa · tus pasos

> La [0279](../decisiones/0279-lo-que-se-informa-construido.md). **Con la migración 0219 y con la API.** Es la prueba 149.

## 1 · Ponerlo

1. **Fusiona el pull request** en GitHub, cuando esté en verde.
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

Tiene que salir la **0219** aplicada, y **219** en total. **Borra el punto exacto de los fichajes que hay**, como dijiste: se quedan la hora y los metros. No se puede deshacer.

3. **Despliega la API**: GitHub → **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Tiene que acabar en verde.

**Si falla la migración**: no sigas, y pégame lo que diga.

## 2 · En tu Panel, en IKATZ

1. Entra en Estook con tu cuenta y abre IKATZ. Arriba pone **«Hemos actualizado las condiciones»**. Con **«Ver»** se abren en la web. Con **«Vale»** la línea se va y no vuelve.
2. En su sitio sale **«Si vendes para llevar, la ley pide un cartel»**. Pulsa **«Ver el cartel»**.
3. Se abre el cartel con el logo y el color de IKATZ. Pulsa **«Imprimir»** y sácalo en una impresora normal, en A4. Tiene que salir **solo el cartel**, de lado a lado. Si tu impresora deja un borde blanco, es ella.
4. Pulsa **«Descargar»**: baja el mismo cartel en PDF.
5. Ciérralo. Está siempre en **Ajustes › Ventas y canales › Cartel de los envases**.

## 3 · Con la cuenta de un camarero

1. En el móvil, entra con alguien del equipo que no seas tú.
2. Sale **«Hola,»** y su nombre, con una frase y **«Aceptar y entrar»**. Tócalo: entras. No vuelve a salir.
3. Ficha la entrada dando permiso a la ubicación, y luego la salida. Todo como siempre.
4. En tu cuenta, **Equipo › Fichajes**: salen la hora y los metros.

## 4 · El correo y la carta

1. Cuando crees la próxima cuenta de prueba, mira el correo: llega **«Ya tienes tu cuenta de Estook»**, con el logo arriba y el botón **«Entrar en Estook»**.
2. Abre la carta de IKATZ con su QR y baja del todo. Lo último, en pequeño, es **«¿Ves algo raro en esta página? Avísanos»**. Lleva al punto 22 de las condiciones.

## 5 · Dímelo

«La 149, bien», o qué ha fallado y en qué paso.
