# Pasos del ticket nada más cobrar

> **Para qué es esto:** poner en marcha la [0214](../decisiones/0214-el-ticket-nada-mas-cobrar.md). **Sin migración propia y sin caja nueva.** Va detrás de [las cuentas finas](pasos-de-las-cuentas-finas.md), que llevan la 0185. Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub. **Primero** la PR «Las cuentas finas (0213)» y **después** «El ticket, nada más cobrar (0214)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde, en cada una.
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

- **Qué debe salir:** que ha aplicado la **0185**. Si ya la habías puesto, que no hay nada pendiente.
- **Si falla:** no sigas; cópiame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**. Una sola vez vale para las dos.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre la app y la caja.

## 4 · Probarlo en IKATZ, con la impresora

1. **El ticket.** Cobra algo de **10,00 €** con **tarjeta** (así no se abre el cajón). La pantalla de «Cobrado» sale al momento y el ticket, en uno o dos segundos. **Si tarda más de tres, dime cuánto.**
2. **A partes.** Cobra una mesa en dos partes: sale un ticket con cada una.
3. **A mano.** En una mesa pagada y sin liberar, entra en la comanda y toca **Ticket**: sale otra vez, con «COPIA».
4. **Anular.** Apunta lo que dice **Cómo va la caja**. Cobra **10,00 €** en efectivo, espera a que el ticket ponga «Correcto» en Tickets y anúlalo. El cajón se abre y la caja vuelve a decir lo de antes.

**Si algo no sale así:** una foto de la pantalla y la hora.
