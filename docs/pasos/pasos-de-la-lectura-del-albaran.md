# Pasos de «La lectura que no se equivoca»

> **Para qué es esto:** comprobar que Estook lee un albarán, **pregunta lo que no está claro** y no deja que entre dos veces
> ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 18). **Con migración (la 0174) y desplegando la API. Sin caja nueva.**

---

## 1 · Fusionar, en este orden

- **Dónde:** en GitHub. Primero la PR **«Compras · 1 · El lector de códigos (0199)»** y después **«Compras · 2 · La lectura que no se equivoca
  (0199)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar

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

- **Qué debe salir:** que se ha aplicado la **0174**.
- **Si falla:** copia el mensaje entero y pégamelo. No hace falta tocar nada más.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.

## 4 · Leer un albarán de verdad

- **Qué necesitas:** un albarán de un proveedor que ya tengas en IKATZ, con dos o tres productos que estén en tu Almacén.
- **Dónde:** **Almacén** → **Compras** → **«Ha llegado algo»** → elige el proveedor → **«Apuntar lo que ha llegado»** →
  **«Foto del albarán»**. Haz la foto con el papel entero, plano y con luz. Cuesta 3 créditos.
- **Qué debe salir:** arriba, **«Revisa estos 2 y listo»** (o «Todo claro»), con una tarjeta naranja por cada cosa dudosa y lo que pone el
  papel. Abajo, lo que está claro, también con lo que pone el papel.
- **Si lo tienes en PDF, o son varias hojas:** pulsa **«PDF o varias fotos»** y elígelas todas a la vez. Caben 6; si hay más, lo dice y no lee
  nada.
- **Compáralo con el papel**: cantidades, importes, lote y caducidad. **Lo que más me importa saber: si algo salió mal y Estook no lo preguntó.**

## 5 · Contestar lo dudoso

- **Qué hacer:** contesta cada tarjeta: «Sí, es ese», «Es otro», cuánto trae cada caja…
- **Qué debe salir:** la tarjeta se va y el producto baja a la lista. **«Apuntar lo que ha llegado» no se puede pulsar hasta que no queda
  ninguna.** Púlsalo entonces.

## 6 · El mismo papel, otra vez

- **Qué hacer:** repite el paso 4 con la misma foto.
- **Qué debe salir:** **«Este albarán ya está registrado»**, con quién y cuándo. Pulsa **«Ver el que ya está»**. No pulses «Es otro
  albarán, seguir».

## 7 · El siguiente del mismo proveedor

- **Qué hacer:** cuando llegue otro albarán suyo con los mismos productos, léelo.
- **Qué debe salir:** **lo que ya contestaste no te lo vuelve a preguntar.**

## 8 · Una foto mala, a propósito

- **Qué hacer:** haz una foto borrosa o con media hoja fuera, y luego cierra sin apuntar.
- **Qué debe salir:** avisa de que no cuadra con el papel, o pregunta más cosas. **Nunca «Lo leído suma lo mismo que el papel» si no es verdad.**

## 9 · Borrar la clave de las pruebas

Ya se ha medido todo lo que hacía falta.

- **Dónde:** en **console.anthropic.com**, **API Keys**, la que se llama **«Estook pruebas»** → **Delete**. **Solo esa**: la otra es la que usa Estook.
- **Y en tu ordenador:** en el fichero `.env.local`, borra la línea que empieza por `AI_API_KEY=`.

## 10 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **83**: «Hecha» si todo salió como aquí, o dime qué paso falló. **Si leyó algo
mal, mándame una foto del papel con los datos del proveedor tapados.**
