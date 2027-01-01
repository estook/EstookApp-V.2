# Pasos de «Cerrar un local»

> **Para qué es esto:** poner en marcha la [0234](../decisiones/0234-cerrar-un-local.md). Lleva **una migración (0199) y la API**. Va después de la 118.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Cerrar un local (0234)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerla y poner la migración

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

- **Qué debe salir:** que se ha aplicado la **0199** y que está todo al día, con 199.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Que todo sigue igual

1. En la caja de IKATZ, abre una mesa, cobra y saca el ticket.
   - **Debe salir:** como siempre.

## 5 · Pedir que se cierre uno

**Necesitas** la cuenta de prueba de la [111](pasos-de-stripe-de-verdad.md), con la tarjeta de mentira y **al menos dos restaurantes**. **No lo hagas con IKATZ.**

1. Entra en Estook → **Ajustes** → **Plan y locales** → **Tus locales**.
   - **Debe salir:** «Tus restaurantes», con un «Cerrar» en cada uno.
2. Toca **Cerrar** en el segundo.
   - **Debe salir:** qué pasa hasta ese día, qué pasa ese día, y cuánto pagas ahora y cuánto después. Pone que hoy no se cobra ni se devuelve nada.
3. Toca el botón naranja.
   - **Debe salir:** arriba, hasta qué día está pagado y cuánto pagarás después. En su fila, «Se cierra el…» y **No cerrarlo**.
4. Entra en ese restaurante.
   - **Debe salir:** todo como siempre. Hasta ese día se trabaja igual.
5. Vuelve a **Tus locales** y toca **No cerrarlo**.
   - **Debe salir:** la fila como al principio.

## 6 · El único que queda

1. Pide otra vez el cierre del segundo, y toca **Cerrar** en el primero.
   - **Debe salir:** que es el único que queda, y que eso es darse de baja. No deja cerrarlo.
2. Toca **No cerrarlo** en el segundo, y déjalo como estaba.

## 7 · Lo que no se puede ver hoy

El día del cierre llega cuando acaba lo pagado, dentro de un mes. Está probado con el reloj adelantado en el Stripe de prueba. **Si quieres verlo de verdad**, deja pedido el cierre del segundo y míralo ese día:

- **Debe salir:** el restaurante en «Cerrados», con **Ver lo suyo** y **Volver a abrirlo**. En «Ver lo suyo» se pueden corregir y devolver sus facturas, y no se vende nada nuevo. En «Tarjeta y facturas», una cuota con un restaurante menos.

## Qué decirme

«La 119, bien», o en qué paso falla y qué sale.
