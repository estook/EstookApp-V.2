# Pasos de la caja de centro con permiso

> **Para qué es esto:** poner en marcha la [0211](../decisiones/0211-la-caja-de-centro-con-permiso.md). **Lleva migración.** Mejor fuera del servicio y en este orden. **Los pasos 1, 2 y 3, hechos el 23-dic**: quedan el 4 y el 5.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«La caja de centro, con permiso (0211)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Bajarlo y migrar

En el terminal, de una en una:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que ha aplicado la **0183**.
- **Si sale algo en rojo:** no sigas y pégamelo.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, en `main`.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Publicar la caja para Windows

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
- **Qué debe salir:** en verde, en unos minutos, y en **Releases**, «v1.12.0» marcada como **Latest**. La caja se actualiza sola: la campana avisa de la **1.12.0**.
- **Si sale en verde y en Releases sigue la 1.11.0:** el hueco se quedó vacío, y entonces solo se construye. Repítelo escribiendo **publicar**.

## 5 · Probarlo en la caja

1. **Ajustes › Aparatos.** Tu caja lleva el sello verde **«Caja de centro»**: ya lo era y no hay que permitir nada.
2. Toca tu caja: sale **«Caja de centro»** con **«Quitar»**. Tócalo.
3. Vuelve a **Aparatos**: arriba sale tu caja con **«Pide ser la caja de centro»**. Toca **Revisar** y **Permitir**.
4. El aviso se va y vuelve el sello. En su ficha, **«Permitida por»** y tu nombre.
5. **Espera tres minutos**, quita internet y entra con el PIN de alguien que hoy no haya entrado en esa caja. Tiene que entrar.

**Si en el paso 3 no sale arriba**, espera un minuto: lo dice la caja para Windows en su aviso de cada minuto, y una caja abierta en el navegador nunca lo pide.
