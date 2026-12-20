# Pasos de «Entrar con PIN»

> **Para qué es esto:** que tu plantilla entre en Estook con su correo y su PIN
> ([la decisión](../decisiones/0200-entrar-con-pin.md)). **Con migración (la 0173) y desplegando la API. Sin caja nueva.**

---

## 1 · Primero, que el correo vuelva a salir

**Desde el 14-dic Estook no manda ningún correo**, y el código para entrar llega por correo. Esto va antes que nada.

- **Dónde:** en **resend.com**, con tu cuenta, **Domains** → **estook.com**.
- **Qué debe salir:** una lista de registros. Los que no pongan **Verified** son los que faltan.
- **Qué hacer:** en **Hostinger**, en la zona DNS de `estook.com`, pon esos registros **tal cual los da Resend** (tipo,
  nombre y valor). El 19-dic faltaba `resend._domainkey`, y `send` apuntaba a otro sitio (`send.forge.rmta.net`).
- **Después:** en Resend, **Verify DNS Records**. Debe salir **Verified** arriba; puede tardar un rato.
- **Si falla:** mándame una foto de la lista de Resend. **La clave, nunca por el chat.**
- **Comprobarlo:** en `estook.com/app/`, pide «He olvidado mi contraseña» con tu correo. Tiene que llegar.

## 2 · Fusionar

- **Dónde:** en GitHub, la PR **«Entrar en Estook con PIN (0200)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 3 · Migrar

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

- **Qué debe salir:** que se ha aplicado la **0173**.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde.

## 5 · Entrar con PIN, la primera vez

- **Antes:** en **Equipo**, ten a un camarero con un correo que puedas abrir tú, y su PIN a mano. Si no lo sabes, dale
  uno nuevo.
- **Dónde:** en tu móvil, `estook.com/app/`. Escribe su correo y toca **«PIN»**.
- **Qué debe salir:** «Mira tu correo». Llega un código de seis cifras: escríbelo, y después su PIN. Está dentro.

## 6 · La segunda vez

- **Qué hacer:** sal de la cuenta y vuelve a entrar.
- **Qué debe salir:** «Hola», con su nombre, y el teclado. **Sin código.**

## 7 · Seis fallos

- **Qué hacer:** sal y teclea mal el PIN seis veces.
- **Qué debe salir:** «PIN incorrecto. Te quedan 5 intentos.», y así hasta **«PIN bloqueado»**.
- **Mira que en el TPV ese PIN sigue entrando.**
- **Después:** **«Sacar un PIN nuevo»**. En el correo, pulsa el botón, apunta el PIN nuevo y toca **«Entrar ya»**.

## 8 · Tú, con tu contraseña

- **Qué hacer:** toca **«No soy…»** y entra con tu correo y **«Contraseña»**, o con Google.
- **Qué debe salir:** entras como siempre. La próxima vez, te saluda por tu nombre.
- **Si pides «PIN» con tu correo de dueño:** te llega un correo que dice que entras con contraseña. Está bien así.

## 9 · Apúntalo

Dime qué ha salido bien y qué no, con el número del paso. Es la prueba 81 de
[las pruebas pendientes](../pruebas-pendientes.md).
