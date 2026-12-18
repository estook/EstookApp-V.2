# Pasos de «Tu enlace de la carta» (la 0196)

> **Para qué es esto:** poner en producción la [0196](../decisiones/0196-tu-enlace-de-la-carta.md) y probarla
> en IKATZ. **Trae la migración 0171** (los enlaces de antes) y cambia **la API** y **las páginas**. No hay caja
> nueva.
>
> **Qué cambia:** en Carta › Carta online › «QR», un botón **«Cambiar el enlace»**. Eliges tu enlace
> (`estook.com/carta/lo-que-quieras`) si está libre, y **el de antes sigue llevando a tu carta**: los QR que ya
> están impresos siguen valiendo.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«La carta online: tu enlace (0196)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main` y migrar la base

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

```powershell
.\estook.cmd bd:comprobar
```

- **Qué debe salir:** `bd:migrar` aplica la **0171_tu_enlace_de_la_carta**, y `bd:comprobar` dice **171 de 171**.
- **Si falla:** cópiame lo que sale en rojo y no sigas.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`.
- **Qué debe salir:** el círculo verde.
- **Si sale en rojo:** cópiame lo que dice el paso que falla.

## 4 · Cambiar el enlace

- **Dónde:** en Estook, con IKATZ, **Carta › Carta online** → en «Tu enlace y tu QR», pulsa **«QR»** (recarga la
  página si ya la tenías abierta).
- **Qué debe salir:** debajo de «Imprímelo una vez…», el botón **«Cambiar el enlace»**. Púlsalo.
- **Qué hacer:** escribe, por ejemplo, `IKATZ Prueba`. Debajo sale `estook.com/carta/ikatz-prueba` y, en un
  momento, **«Libre: puedes quedártelo»**. Pulsa **Guardar**.
- **Qué debe salir:** la hoja se cierra y el enlace de la tarjeta dice ya `estook.com/carta/ikatz-prueba`.
- **Prueba también:** escribe `estook` o dos letras: debe decir que no vale y no dejar guardar.

## 5 · El de antes sigue valiendo

- **Dónde:** en el móvil, abre `estook.com/carta/ikatz` (el de antes), o escanea un QR que ya tengas impreso.
- **Qué debe salir:** **la carta de IKATZ**, como siempre, y en la barra de arriba el enlace pasa a
  `estook.com/carta/ikatz-prueba`.
- **Si sale «Esta carta no existe»:** dime qué enlace abriste.

## 6 · Volver a `ikatz`

- **Qué hacer:** repite el paso 4 y escribe `ikatz`: debe decir **«Libre»** (es tuyo, de antes). Guarda.
- **Qué debe salir:** el enlace vuelve a ser `estook.com/carta/ikatz`, y `estook.com/carta/ikatz-prueba` también
  lleva a tu carta.
- **Ojo:** cada local puede cambiar de enlace **cinco veces** (volver a uno suyo de antes no cuenta). Con estas
  pruebas has usado una.

## 7 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **74**: «Hecha» si todo salió como aquí, o dime qué
paso falló.
