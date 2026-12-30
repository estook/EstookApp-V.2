# Pasos de quién lo lleva y su dinero

> **Para qué es esto:** que cada pedido a domicilio tenga a alguien que lo lleva, y que la caja sepa cuánto dinero trae ([0255](../decisiones/0255-quien-lo-lleva-y-su-dinero.md)). Es la segunda entrega del reparto. Lleva la **migración 0212** y la API. **En este orden.**

## 1 · Fusionar

- **Dónde:** en GitHub, primero la **#373** y después la de «Quién lo lleva y su dinero».
- **Qué debe salir antes:** en cada una, las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerlo a tu ordenador

En PowerShell, en la carpeta del proyecto, uno cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Poner las migraciones

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0211** y la **0212** (solo la 0212 si ya pusiste la otra), y nada en rojo.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto. Sirve para las dos entregas.

## 5 · Encenderlo

1. En la caja de IKATZ, **Ajustes** → **Reparto**, enciende **Apuntar quién lleva cada pedido**.
   - **Debe salir:** «Guardado».
2. Abre la caja, si está cerrada, y **ficha** la entrada de quien vaya a repartir.

## 6 · Salir con dos pedidos

1. En **Para llevar** → **Para llevar del local**, apunta dos **a domicilio**: uno que pague en **efectivo con 50 €** y otro con **tarjeta**. Mándalos a cocina y toca **Listo** en los dos.
   - **Debe salir** en **Acabados** → **Para repartir**: los dos, con **¿Quién lo lleva?**.
2. En un **comandero**, con el PIN de quien ha fichado: **Para llevar** → **Repartir** → **Lo llevo yo** en el primero. Marca el segundo y toca **Salir con 2 pedidos**.
   - **Debe salir:** «¿Con cuánto cambio sales?», con la cuenta de lo que hay que devolver.
3. Toca **30 €**.
   - **Debe salir en el móvil:** la primera entrega, con la calle, lo que cobra y lo que devuelve.
   - **Por la impresora:** los dos tickets, con la calle arriba.
   - **En la caja:** «Dale 30,00 €» a su nombre. Al tocarlo se abre el cajón.

## 7 · En la puerta

1. Quita el wifi y los datos del móvil, y toca **Cobrado y entregado**.
   - **Debe salir:** el pedido siguiente, y «Sin cobertura. Sigue repartiendo».
2. Vuelve a poner el wifi y entrega el segundo.
   - **Debe salir en el móvil:** «Llevas … de la caja», con el cambio más lo cobrado en efectivo. En la caja, «Trae …», con lo mismo.

## 8 · Entregar el dinero

1. En la caja, toca **Trae …** y **Está bien, …**.
   - **Debe salir:** el cajón se abre y los dos pedidos pasan a «Entregados». En el móvil, «Reparto acabado».
2. En el botón de la caja, **Cómo va**, mira los movimientos.
   - **Debe salir:** la salida y la vuelta de «Cambio · (su nombre)», y lo cobrado.

## 9 · Uno que no se entrega

1. Haz otro pedido a domicilio, ponlo en **Listo** y dáselo a alguien desde la caja, con **¿Quién lo lleva?** y **Sin cambio**.
2. En su móvil: **No se ha podido entregar** → **No contesta** → **Lo llevo de vuelta**.
   - **Debe salir en la caja:** arriba y en rojo, «No entregado: no contesta».
3. Toca **Anular**, di si se había hecho y acepta.
   - **Debe salir:** el pedido desaparece, y en **Tickets**, el suyo con su rectificativa.

## Si algo no sale

- **No está el interruptor en Ajustes › Reparto:** falta el paso 3 o el 4.
- **Sigue saliendo «Cobrar»:** está apagado (paso 5), o recarga con **Ctrl + F5**.
- **No sale nadie en «¿Quién lo lleva?»:** no ha fichado. Está en **Alguien que no ha fichado**, o en **No han fichado** si no lo ha hecho nadie.
- **Quieres volver a lo de antes:** apaga el interruptor. Lo que ya esté en la calle acaba como empezó.
- **Otra cosa:** dime en qué paso estás y mándame una foto de la pantalla.
