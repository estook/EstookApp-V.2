# Pasos del contrato de cada comisión

> **Para qué es esto:** guardar en la ficha de cada vendedor el contrato que firmó ([0249](../decisiones/0249-el-contrato-de-cada-comision.md)). **Lleva migración (la 0208) y API.**

## 1 · Fusionar

- **Dónde:** en GitHub, la **#369** (el contrato de cada comisión).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traer los cambios y poner la migración

- **Dónde:** en PowerShell, en la carpeta de Estook. Uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** la **0208** aplicada, y ninguna pendiente.
- **Si falla:** no sigas y mándame lo que ponga.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Subir uno y verlo

Usa un PDF cualquiera y un vendedor de prueba: **un contrato guardado no se borra**.

1. En `estook.com/admin/`, entra en **Vendedores**, abre uno y toca **Comisión**.
   - **Debe salir:** su comisión y, debajo, «Falta su contrato».
2. Toca **Subir el contrato**, elige el PDF y toca **Guardar**.
   - **Debe salir:** el nombre del fichero y el día.
3. Toca **Ver**.
   - **Debe salir:** el PDF en otra pestaña. Si el navegador la bloquea, permite las ventanas de `estook.com`.

## 5 · Cambiar la comisión

1. Toca **Cambiar su comisión** y guarda otra, sin contrato.
   - **Debe salir:** la nueva con «Falta su contrato», y en **Comisiones de antes**, la anterior con el suyo.
2. Entra en **Auditoría**.
   - **Debe salir:** quién subió el contrato y quién lo abrió.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla, **sin el contrato ni nombres de verdad**.
