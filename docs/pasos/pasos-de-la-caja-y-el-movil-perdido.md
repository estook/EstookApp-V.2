# Pasos de «El datáfono al cerrar la caja, y el móvil perdido»

> **Para qué es esto:** poner en marcha la [0226](../decisiones/0226-el-datafono-al-cerrar-y-el-movil-perdido.md). **Con una migración, la API y la caja 1.17.0.** Va después de «Preparado para crecer» (la 112). Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «El datáfono al cerrar la caja, y el móvil perdido (0226)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla y migrar

En el terminal, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que ha puesto la **0194**.
- **Si falla:** no sigas, y mándame lo que pone. La caja sigue funcionando.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Publicar la caja 1.17.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
- **Qué debe salir:** en verde. Lleva también lo de la 112: la caja que avisa al momento.

## 5 · Probarlo en IKATZ

1. **El datáfono.** Con la caja abierta, cobra algo de 20 € **con tarjeta** en Estook (sin pasar ninguna tarjeta de verdad). En **Tickets**, devuélvelo entero. Abre **Cómo va**: debe decir «Con tarjeta», «Devuelto con tarjeta −20,00» y «En el datáfono», con la resta hecha.
2. **El cierre.** Cierra la caja e imprime el Z: las mismas tres líneas. En Estook, en **Servicio › Jornadas › Cierres de caja**, también.
3. **Un cierre de otro día**: ábrelo. Tiene que estar igual que antes.
4. **El móvil perdido.** Entra en Estook en un móvil con la cuenta de un camarero. En tu ordenador, **Equipo › Personas › Acceso** de ese camarero, y pulsa **Cerrar Estook en sus aparatos**. En el móvil, toca cualquier cosa: pide entrar otra vez. Con su PIN sigue fichando en el TPV.

**Si algo no sale así:** una foto y la hora.
