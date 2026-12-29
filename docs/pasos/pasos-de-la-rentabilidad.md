# Pasos de la rentabilidad

> **Para qué es esto:** ver cuánto queda cada mes después de pagar comisiones, IA, Stripe, Verifacti, servidor y gastos fijos, y cuánto deja cada cliente ([0251](../decisiones/0251-la-rentabilidad.md)). **Lleva migración (la 0210) y API.**

## 1 · Fusionar

- **Dónde:** en GitHub, la **#371** (la rentabilidad), **después de la #369 y de la #370**.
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

- **Qué debe salir:** la **0210** aplicada, y ninguna pendiente.
- **Si falla:** no sigas y mándame lo que ponga.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Escribir tus gastos

1. En `estook.com/admin/`, abre **Rentabilidad**, en el menú de la izquierda. En el móvil, dentro de **Más**.
   - **Debe salir:** «Nos queda este mes» y la cuenta del mes. **Saldrá en negativo mientras no haya clientes que paguen**: es lo normal, solo hay gastos.
2. Pulsa **Ver los gastos** y escribe lo que pagas de verdad cada mes, sin IVA. Lo que tengas gratis se queda en 0.
   - Si pagas algo que no está, **Añadir un gasto**.
3. Pulsa **Guardar**.
   - **Debe salir:** el total nuevo en «Gastos fijos».
4. Pulsa cualquier línea de la cuenta.
   - **Debe salir:** de dónde sale esa cifra.

## 5 · Lo demás

1. Abre **Clientes**. **Debe salir:** «Cuesta» y «Nos queda» en cada uno.
2. Abre **Vendedores** y la ficha de uno. **Debe salir:** «Nos queda», y en **Pagos**, «Lo que nos deja, mes a mes».
3. Abre **Auditoría**. **Debe salir:** que escribiste los gastos del mes.

## 6 · Cuando empiece el mes siguiente

Entra en **Rentabilidad**. **Debe salir:** «Toca confirmar los gastos de…». Míralos y pulsa **Están bien**. Ese mes ya no cambia.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla, **sin nombres de verdad**.
