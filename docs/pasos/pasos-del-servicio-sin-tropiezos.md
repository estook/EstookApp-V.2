# Pasos de «El servicio sin tropiezos» (la lista del 19-dic, parte 1)

> **Para qué es esto:** que la venta rápida no se quede pillada, que el comandero no pregunte en qué caja va lo que
> cobra, que la sala salga la primera y que cada local tenga sus avisos
> ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 12). **Sin migración** y sin caja nueva.

---

## 1 · Fusionar

- **Dónde:** en GitHub. Primero la PR **«La lista del 19-dic: el plan (0199)»** y después **«El servicio sin tropiezos
  (0199, parte 1)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main`

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`.
- **Qué debe salir:** el círculo verde.
- **Si sale en rojo:** cópiame lo que dice el paso que falla.

## 4 · Lo que se quedó pillado, fuera

- **Dónde:** en la caja de IKATZ, **Rápida**. Recarga la página una vez.
- **Qué debe salir:** la cuenta «Barra · 0,00 €» desaparece sola en unos segundos. Si el té y el refresco de aquel día
  siguen en el ticket, toca **Tarjeta**: sale **«Tienes un cobro a medias»** y se cobra esa venta.
- **Si no se va:** mándame la captura.

## 5 · Cortar el internet a mitad

- **Qué hacer:** pon una caña en la venta rápida, quita el wifi de la caja y toca **Tarjeta**. Cóbrala. Vuelve a poner
  el wifi.
- **Qué debe salir:** se cobra igual, y al volver la conexión hay **una venta y un ticket**, no dos (en **Tickets**).

## 6 · El comandero ya no pregunta la caja

- **Qué hacer:** con **dos cajas abiertas**, cobra una mesa con tarjeta desde el móvil.
- **Qué debe salir:** se cobra sin «¿En qué caja va?». Lo cobrado está en la caja de centro o, si no la hay, en la que
  se abrió antes.
- **Con una sola caja** no hace falta probarlo: nunca lo preguntaba.

## 7 · «Sala», la primera

- **Dónde:** el comandero del móvil.
- **Qué debe salir:** abre en **«Sala»**, a la izquierda; «Ahora», a la derecha, con su número.

## 8 · Los avisos de cada local

- **Dónde:** Estook, con tu cuenta, que lleva dos locales.
- **Qué debe salir:** en IKATZ, la campana solo enseña los de IKATZ. En el menú de los locales, un punto y cuántos hay
  en el otro. Al cambiar, los suyos.
- **Y en el móvil:** toca un aviso del otro local: Estook se abre **en ese local**.

## 9 · La copa de las bebidas

Todavía no está en el TPV: mira [la maqueta](../maquetas/la-marca-de-bebidas-en-la-mesa.html) y dime si vale.

## 10 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **78**: «Hecha» si todo salió como aquí, o dime qué paso
falló. Y mira lo que decidió la IA (la 0199, apartado 12).
