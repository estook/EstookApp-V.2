# Pasos del móvil que solo reparte

> **Para qué es esto:** que quien nada más reparte tenga su móvil con los pedidos, y no vea ni la sala, ni la caja, ni los tickets ([0256](../decisiones/0256-el-movil-que-solo-reparte.md)). Es la tercera entrega del reparto. Lleva la **migración 0213** y la API. **En este orden.**
>
> Un camarero no lo necesita: reparte con su comandero, como en [los pasos de la 2](pasos-del-reparto-2.md).

## 1 · Fusionar

- **Dónde:** en GitHub, la **#PR3**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerlo a tu ordenador

En PowerShell, en la carpeta del proyecto, uno cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Poner la migración

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0213**, y nada en rojo.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 5 · Añadir el móvil

1. En la caja de IKATZ, **Ajustes** → **Reparto**. Si «Apuntar quién lleva cada pedido» está apagado, enciéndelo.
2. Toca **Añadir un móvil que solo reparte**.
   - **Debe salir:** «Añadir un aparato», con **Reparto** ya marcado y **¿De quién es?**.
3. Elige a la persona y toca **Sacar el código**.
   - **Debe salir:** un QR y un código de seis cifras.
4. Con el móvil, apunta al QR con la cámara. O entra en **estook.com/tpv** y escribe el código.
   - **Debe salir en el móvil:** «Hola», con el nombre de esa persona, y el teclado del PIN.
5. En la caja, toca **Hecho**.

## 6 · Entrar y repartir

1. **Ficha la entrada** de esa persona en la caja, con **Fichar**.
2. Apunta un pedido **a domicilio** en efectivo, mándalo a cocina y toca **Listo**.
3. En el móvil, teclea su PIN.
   - **Debe salir:** «Reparto», con el pedido. No hay sala, ni caja, ni tickets, ni flecha para volver.
4. Tócalo, **Salir con 1 pedido**, y di con cuánto cambio.
5. Toca **Cobrado y entregado**.
   - **Debe salir en la caja:** «Trae …», junto a su nombre.
6. En la caja, **Trae …** → **Está bien, …**.
   - **Debe salir en el móvil:** «Reparto acabado», y **Entrar con mi PIN**.

## 7 · Que no entra nadie más

- En ese móvil, teclea **tu** PIN.
  - **Debe salir:** que ese aparato es de otra persona.

## 8 · Si se pierde

1. En la caja, **Ajustes** → **Aparatos del local** → **Móvil de …** → **Desvincular**.
   - **Debe salir en el móvil,** al tocarlo: «Este aparato ya no está vinculado».

## Si algo no sale

- **No está «Añadir un móvil que solo reparte»:** el interruptor está apagado, o falta el paso 3 o el 4.
- **No sale la persona en «¿De quién es?»:** no puede cobrar. Se cambia en **Estook** → **Equipo**.
- **El móvil dice que hay que fichar:** falta el paso 6, punto 1.
- **Otra cosa:** dime en qué paso estás y mándame una foto de la pantalla.
