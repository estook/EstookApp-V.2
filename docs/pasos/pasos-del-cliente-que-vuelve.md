# Pasos del cliente que se va y vuelve

> **Para qué es esto:** que quien se va del todo y vuelve lo haga sin su descuento, y sin vendedor si el suyo ya no trabaja con Estook ([0250](../decisiones/0250-el-cliente-que-se-va-y-vuelve.md)). **Lleva migración (la 0209) y API.**

## 1 · Fusionar

- **Dónde:** en GitHub, la **#370** (el cliente que vuelve), **después de la #369**.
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

- **Qué debe salir:** la **0209** aplicada, y ninguna pendiente.
- **Si falla:** no sigas y mándame lo que ponga.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Mirar que todo sigue igual

1. En `estook.com/admin/`, entra en **Clientes** y abre uno que tenga vendedor.
   - **Debe salir:** en **Cómo llegó**, su vendedor de siempre.

**Verlo de verdad pide que un cliente se dé de baja y vuelva**, con Stripe en modo prueba. No hace falta: lo prueban las pruebas automáticas. Si lo haces, en su ficha debe salir «Se fue y volvió el…», con quién lo trajo.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla, **sin nombres de verdad**.
