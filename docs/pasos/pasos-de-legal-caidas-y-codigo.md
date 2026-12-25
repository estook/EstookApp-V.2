# Pasos de «Legal, caídas y código»

> **Para qué es esto:** poner en marcha la [0219](../decisiones/0219-legal-caidas-y-codigo.md). **Solo la API**: sin migración y sin caja nueva. **Antes tiene que estar hecha** [la de los cambios en la cocina](pasos-de-los-cambios-en-la-cocina.md).

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Legal, caídas y código (0219)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre el TPV en cada aparato.

## 4 · Que Sentry te avise si se cae Estook

1. Entra en [sentry.io](https://sentry.io) → **Monitors** → **Create Monitor** → **Uptime**.
2. En **URL**, la dirección de la API acabada en **`/salud/entera`**. Es el valor de `VITE_API_URL`: en GitHub, **Settings** → **Secrets and variables** → **Actions** → **Variables**.
3. Cada **1 minute**, y guarda. Que avise a tu correo.

- **Qué debe salir:** en unos minutos, el monitor en verde.
- **Si sale en rojo:** abre esa dirección en el navegador y mándame lo que pone. No lleva ninguna clave.
- **Si dice que tu plan solo deja uno:** cambia el que vigila `estook.com` por este, que importa más.

## 5 · Que Sentry no guarde direcciones IP

En Sentry, **Settings** → **Security & Privacy** → enciende **Prevent Storing of IP Addresses**. Estook ya no las manda; esto lo asegura.

## 6 · Probarlo en IKATZ

1. **Un fichaje a mano.** En **Equipo › Fichajes**, apunta uno que falte, con su motivo. Descarga el registro en PDF: esa línea dice «Apuntado a mano», quién lo puso y por qué.
2. **La copia.** GitHub → **Actions** → **Copia de seguridad** → **Run workflow**. En verde, y en el resumen, «Recuperarla entera».

**Si algo no sale así:** una foto y la hora.
