# Pasos de «El plan de gestión, por dentro»

> **Para qué es esto:** poner en marcha la [0231](../decisiones/0231-gestion-por-dentro.md). Lleva **una migración (0197) y la API**. Va después de la 116. **Todavía no se ve nada nuevo**: aquí se comprueba que todo sigue igual.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «El plan de gestión, por dentro (0231)». **Después** de «El Centro de control (0230)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerla y poner la migración

En PowerShell, en la carpeta del proyecto, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que se ha aplicado la **0197** y que está todo al día, con 197.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Que todo sigue igual, en IKATZ

1. En la caja, abre una mesa, pide una caña, cóbrala en efectivo y mira que sale el ticket.
2. Cierra la caja.
   - **Debe salir:** el cierre, como siempre, y en Negocio lo vendido hoy.
3. En Estook, pregunta algo a Fogón.
   - **Debe salir:** su respuesta, y los créditos que quedan, como hasta ahora.
4. En Almacén, Compras, haz la foto de un albarán.
   - **Debe salir:** lo que pone, para revisarlo. No hace falta guardarlo.

**Si algo de esto no sale**, mándame una foto y dime en qué paso.
