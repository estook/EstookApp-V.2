# Pasos de las cuentas finas

> **Para qué es esto:** poner en marcha la [0213](../decisiones/0213-las-cuentas-finas.md). **Con migración, la 0185.** Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Las cuentas finas (0213)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**. La app y el TPV se publican solos.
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

- **Qué debe salir:** que ha aplicado la **0185**, sin errores.
- **Si falla:** no sigas; cópiame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre la app y la caja.

## 4 · Probarlo en IKATZ

1. **Las formas de pago.** En el TPV cobra dos veces algo de **10,00 €** con tarjeta. Abre uno de los dos tickets y **Devolver**, todo. En **Servicio**, la tarjeta sube **10,00** y no 20,00.
2. **El IVA.** Entra en Servicio, Almacén, Compras, Escandallos, la Carta y el Panel. Cada cifra de dinero dice «con IVA» o «sin IVA». **Si ves una que no lo dice, mándame una foto.**
3. **Fogón.** Pregúntale «¿Cuánto hemos vendido hoy?». Dice lo mismo que el **Panel**.
4. **El fichaje.** Si hay alguien que entró hace más de doce horas y no fichó la salida, en **Equipo › Fichajes** pone doce horas y no más, y sale en **Incidencias**. Ponle su salida y se cuenta la de verdad.
5. **El sueldo.** Cambia el sueldo de una persona de prueba desde hoy: lo de los días de antes no cambia.
