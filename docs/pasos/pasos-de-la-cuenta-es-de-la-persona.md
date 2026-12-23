# Pasos de la cuenta de cada persona

> **Para qué es esto:** poner en marcha la [0207](../decisiones/0207-la-cuenta-es-de-la-persona.md). **Hazlo seguido y cuanto antes**: fusionar, migrar y desplegar.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«La cuenta es de la persona (0207)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar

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

- **Qué debe salir:** que se ha aplicado la **0182**.
- **Si falla:** no sigas y mándame lo que salga.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Probarlo

1. En Estook, **Equipo › Accesos**, con alguien que solo trabaje en tu local: **«Darle una contraseña nueva»** funciona como siempre.
2. Con alguien que también esté en otra empresa: sale «su contraseña solo la cambia ella».
