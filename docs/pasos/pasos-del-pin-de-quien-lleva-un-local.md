# Pasos de «Quien tiene un PIN entra con su PIN, y la contraseña nueva»

> **Para qué es esto:** poner en marcha la [0228](../decisiones/0228-quien-tiene-pin-entra-con-su-pin.md). **Se despliega la API. Sin migración y sin caja nueva.** Va después de la 113.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «El PIN de quien lleva un local, la contraseña nueva y los textos (0228)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.
- **La app y la web se publican solas** al fusionar, en unos minutos.

## 2 · Traerla a tu ordenador

En PowerShell, en la carpeta del proyecto, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Desplegar la API, enseguida

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.
- **Si falla:** no pasa nada grave: se entra como hasta hoy. Mándame lo que pone.

## 4 · El fallo del 26-dic: entrar con el PIN de un gerente

**Necesitas** una persona de IKATZ que sea **gerente**, con un correo que puedas abrir tú, y su PIN. Si no la tienes: en
Estook, **Equipo › Personas**, el botón **Invitar**, puesto **Gerente**, y apunta el PIN que sale.

1. En tu móvil, abre `estook.com/app/`. Si estás dentro, sal de tu cuenta.
2. Escribe el correo del gerente y toca **PIN**.
   - **Debe salir:** «Mira tu correo», y abajo, «Entrar con contraseña» y «Entrar con Google».
3. Abre su correo y escribe el código de seis cifras. Luego, su PIN.
   - **Debe salir:** está dentro.
4. **Sal y vuelve a entrar** igual, con su correo y **PIN**.
   - **Debe salir:** le llega **otro código**. El de antes ya no vale.

**Si le llega un correo que habla de la contraseña en vez del código:** la API no está desplegada. Repite el paso 3.

## 5 · Un camarero sigue como estaba

1. En el mismo móvil, entra con el correo de un camarero, **PIN**, su código y su PIN.
2. Sal y vuelve a entrar.
   - **Debe salir:** «Hola», con su nombre, y el teclado. **Sin código.**

## 6 · La contraseña nueva

- **Dónde:** en Estook, **Ajustes › Contraseña y acceso**, el botón **Cambiar mi contraseña**.
- **Qué hacer:** escribe despacio una que no valga, por ejemplo `croqueta`.
- **Qué debe salir:** una lista con cuatro requisitos, que se van marcando. No te deja guardarla hasta que están los cuatro.
- **No hace falta que cambies la tuya:** la que tienes sigue valiendo.

## 7 · La web y Fogón

1. En `estook.com`, baja hasta los planes y pulsa **«Ver qué lleva cada plan»**. **Debe salir** la tabla de Precios, justo en su sitio.
2. En un iPhone, en Estook, toca el botón de Fogón y, enseguida, **«Pregúntale a Fogón»**. **Debe abrirse a la primera.** Repítelo cinco veces.

**Si algo no sale así:** una foto y la hora.
