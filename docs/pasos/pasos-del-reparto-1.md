# Pasos de Para llevar, claro y en orden

> **Para qué es esto:** que cada pedido se vea de un vistazo y se pueda corregir ([0254](../decisiones/0254-para-llevar-claro-y-en-orden.md)). Es la primera de las cinco entregas del reparto. Lleva la **migración 0211** y la API. **En este orden.**

## 1 · Fusionar

- **Dónde:** en GitHub, la **#373**. Va antes que la del dinero del reparto.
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

- **Qué debe salir:** que aplica la **0211**, y nada en rojo.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 5 · Un pedido a domicilio

1. En la caja de IKATZ, **Para llevar** → **Para llevar del local**. Elige **A domicilio** y pon un nombre, un teléfono, una calle, un piso y **Efectivo** con **50 €**.
   - **Debe salir:** «Lo antes posible · Sobre las…», con lo que tarda la cocina y 10 minutos más.
2. Toca **Seguir con el pedido**, elige dos platos y **Mandar a cocina**.
   - **Debe salir** en **En curso**: un pedido con el talón naranja, **su número**, la calle en grande y los minutos que le quedan. En la cocina, «Para llevar 1 · (el nombre)».

## 6 · Su ventana

1. Toca el pedido.
   - **Debe salir:** la calle en grande, el teléfono, los platos con su precio, el total y el **cambio**.
2. Toca **Cambiar los datos**, cambia la calle y **Guardar**.
   - **Debe salir:** abajo, «(nombre): datos cambiados.», y la calle nueva en el pedido.

## 7 · Recoger y repartir

1. Haz otro pedido, ahora con **Lo recoge**, y otro en **Rápida**.
   - **Debe salir:** uno azul y otro violeta.
2. Toca **Listo** en los tres.
   - **Debe salir** en **Acabados**: dos pestañas, **Por recoger** y **Para repartir**, cada una con su número.
3. Cobra o entrega los tres.
   - **Debe salir:** «Entregados», plegado. Al tocarlo, los tres con su hora.

## 8 · Que avise

1. Con la caja en **Sala**, apunta un pedido para llevar desde un comandero.
   - **Debe salir** en la caja: el número de **Para llevar**, en naranja, late tres veces. Al entrar, el pedido dice **Nuevo** durante un minuto. En el comandero que lo apuntó, no avisa.

## 9 · Ajustes y el móvil

1. En **Ajustes** → **Reparto**, sube a 15 minutos.
   - **Debe salir:** «Guardado».
2. Abre Para llevar en el móvil.
   - **Debe salir:** «+ Pedido» arriba (con la caja sin abrir, solo el «+»), y debajo las pestañas y los pedidos.

## Si algo no sale

- **No sale el número, o no está Ajustes › Reparto:** falta el paso 3 o el 4.
- **Se ve como antes:** recarga con **Ctrl + F5**.
- **Otra cosa:** dime en qué paso estás y mándame una foto de la pantalla.
