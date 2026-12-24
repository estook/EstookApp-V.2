# Pasos de las cifras cuadran

> **Para qué es esto:** poner en marcha la [0212](../decisiones/0212-lo-vendido-es-lo-cobrado.md). **Con migración, la 0184.** Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Lo vendido es lo cobrado (0212)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar la base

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

- **Qué debe salir:** que ha aplicado la **0184**, sin errores.
- **Si falla:** no sigas; cópiame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre la caja.

## 4 · Probarlo en IKATZ

1. Mira cuánto dice el **Panel** en ventas de hoy y apúntalo.
2. En el TPV, cobra una mesa de **20,00 €** en efectivo con un **10 % de descuento**: el cliente paga **18,00**. (Si no sale el descuento, se enciende en Ajustes del TPV › Formas de pago.)
3. En el **Panel**, las ventas suben **16,36 €** (los 18,00 sin IVA), y no 18,18. En **Servicio** y en **Por producto**, lo mismo.
4. En el TPV, abre ese ticket, **Devolver**, todo, con el motivo **«Se cobró de más»**. El cajón se abre con 18,00.
5. El **Panel**, **Servicio** y **Por producto** vuelven a lo de antes.
6. **Si alguna cifra no cuadra**, mándame una foto de las tres.
