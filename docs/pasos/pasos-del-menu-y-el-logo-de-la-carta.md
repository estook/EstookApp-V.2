# Pasos de «La carta online: el menú del día aparte y el logo» (la 0195)

> **Para qué es esto:** poner en producción la [0195](../decisiones/0195-la-carta-online-el-menu-y-el-logo.md)
> y probarla en IKATZ. **No trae migración** ni caja nueva: cambia **la API** (el inglés del nombre del menú) y
> **las páginas** (la carta del cliente y la vista de Carta online).
>
> **Qué cambia:**
>
> 1. **El menú del día, aparte**: encima de las categorías, «La carta» y «Menú del día · 19 €». El menú, con
>    sus títulos de verdad (PRIMEROS, SEGUNDOS…), su precio y lo que incluye.
> 2. **El nombre del menú, en inglés** (Fogón).
> 3. **El logo apaisado de IKATZ, entero**; el cuadrado, en su círculo como antes.
> 4. **La foto al abrir un plato**, en su sitio en los cuatro diseños.
> 5. **El icono de la pestaña**, el logo del local si es casi cuadrado (el de IKATZ es apaisado: seguirá el de
>    Estook).

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«La carta online: el menú del día aparte y el logo (0195)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

No hace falta `bd:migrar`: esta PR no trae migración.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`.
- **Qué debe salir:** el círculo verde.
- **Si sale en rojo:** cópiame lo que dice el paso que falla.

## 4 · El menú del día, aparte

- **Antes:** en Estook, Carta › Menús, que el menú del día de hoy tenga platos.
- **Dónde:** en el móvil, `estook.com/carta/ikatz` (si ya la tenías abierta, recarga).
- **Qué debe salir:** encima de las categorías, dos botones: **«La carta»** y **«Menú del día · 19 €»**. Al pulsar
  el menú, la carta se cambia por el menú: arriba su nombre, su precio y «Con pan y café»; debajo, **PRIMEROS**,
  **SEGUNDOS**… como títulos, cada uno entre dos líneas. «La carta» vuelve a la carta.
- **Prueba los cuatro diseños** (en Estook, Carta › Carta online › Diseño): en la Clásica y De noche, el título
  grande de arriba pasa a decir «Menú del día».
- **Si no salen los dos botones:** mira que en Carta › Carta online › Qué se enseña › **Más**, «Menú del día»
  esté encendido, y que hoy sea un día en que se sirve.

## 5 · El interruptor del menú

- **Dónde:** en Estook, Carta › Carta online › Qué se enseña › **Más** › «Menú del día».
- **Qué hacer:** apágalo.
- **Qué debe salir:** en la carta del cliente (recargando) ya no salen los dos botones: solo la carta. Vuelve a
  encenderlo.

## 6 · El menú en inglés

- **Dónde:** en Estook, Carta › Carta online. Al abrirla, **Fogón traduce solo** lo que falta (ahora, el nombre
  del menú). Después pulsa **«Inglés · Revisar»**.
- **Qué hacer:** si dice «Fogón está traduciendo… salen aquí en un rato», espera un minuto y vuelve a abrir.
  Entre lo traducido debe estar el nombre del menú («Menú del día» → «Set menu» o parecido). Puedes corregirlo
  y Guardar.
- **Qué debe salir:** en la carta del cliente, con **EN**, el botón y el título dicen el nombre en inglés, y las
  partes también («Starters», «Mains»…).

## 7 · El logo

- **Dónde:** `estook.com/carta/ikatz`, en la **Desenfadada**, la **Clásica** y **De noche**.
- **Qué debe salir:** el logo de IKATZ **entero**, sin recortar (en De noche, más pequeño y sobre una placa
  clara, al lado del nombre).
- **Si sale recortado o en un círculo:** recarga; si sigue, hazme una captura.

## 8 · La foto al abrir un plato

- **Dónde:** la carta en la **Desenfadada**; pulsa un plato con foto.
- **Qué debe salir:** la foto llena todo el hueco de arriba, centrada, sin repetirse ni moverse.

## 9 · El icono de la pestaña

- Con el logo de IKATZ (apaisado), la pestaña sigue con el icono de Estook: es lo esperado.
- Si algún día subes un logo cuadrado (en Ajustes › Datos y marca › Logo y color), la pestaña de la carta llevará ese logo.
