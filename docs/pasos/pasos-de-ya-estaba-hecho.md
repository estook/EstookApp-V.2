# Pasos de «¿Ya estaba hecho?»

> **Para qué es esto:** comprobar que, al quitar un plato o anular una mesa, lo que ya se había hecho baja del almacén como merma
> ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 27). **Con la migración 0178 y desplegando la API. Sin caja nueva.**
> El cobro, los tickets y las facturas no cambian.

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«¿Ya estaba hecho? (0199)»** ([#317](https://github.com/estook/EstookApp-V.2/pull/317)).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main` y migrar

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que se ha aplicado la **0178**, y **178 migraciones** en total.
- **Si falla:** no sigas; cópiame lo que sale.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto de lo que sale en rojo.

Hasta que acabe, el TPV quita los platos como siempre, sin preguntar.

## 4 · Preparar una mesa

- **Dónde:** en Estook TPV, con tu PIN. Abre una mesa y pide **2 de un plato que tenga su escandallo**, otro plato y **2 cañas**. Mándalo a cocina.

## 5 · Quitar un plato

- **Qué hacer:** toca el plato de 2 → **«Quitar»**.
- **Qué debe salir:** su foto arriba, los motivos en botones de colores y «¿Cuánto estaba hecho?», con «Nada» puesto.
- **Toca** «No lo quieren» y **«1»**. El botón rojo dice «Quitar · 1 a merma». Púlsalo.
- **Qué debe salir:** el plato, tachado en la cuenta, y debajo «Hecho 1 de 2».

## 6 · «Era de otra mesa»

- **Qué hacer:** toca otro plato → «Quitar» → **«Era de otra mesa»**.
- **Qué debe salir:** ya no pregunta cuánto, y dice «Apúntalo en la mesa buena». No va a merma. Ciérralo sin quitarlo.

## 7 · Un camarero, en el móvil

- **Qué hacer:** entra con un camarero en su móvil, abre la mesa y quita una caña.
- **Qué debe salir:** debajo del botón, «Con el PIN de un encargado». Al pulsarlo sale el teclado **por encima de todo**, y con tu PIN se quita.
- **Si no puedes tocar los números:** dímelo; es justo lo que se ha arreglado.

## 8 · Anular la mesa

- **Qué hacer:** con tu PIN, en la mesa, los **tres puntos** → **«Anular la mesa»**.
- **Qué debe salir:** las fotos de lo mandado. Lo que la cocina ya sacó viene encendido. Con **«Se fueron sin pagar»** se enciende todo, y
  tocando una foto se apaga. El botón rojo dice cuántos van a merma. Púlsalo.

## 9 · Verlo en Mermas

- **Dónde:** en Estook, **Almacén** → **Mermas**.
- **Qué debe salir:** los ingredientes de lo hecho, con el motivo **«Hecho y no cobrado»** y la mesa. En el Almacén han bajado esas cantidades.
- **Si un plato no sale:** mira si tiene escandallo. Sin él, Estook no sabe qué gasta.
