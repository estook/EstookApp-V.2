# Pasos de «Un servicio de verdad»

> **Para qué es esto:** poner en marcha la [0216](../decisiones/0216-un-servicio-de-verdad.md), la parte 4 de la auditoría. **Con dos migraciones, la API y la caja 1.13.0.** Va **después** de la de «Mandar» y «Marchar» ([la 104](pasos-de-mandar-al-momento.md)). Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Un servicio de verdad (0216)». **Antes tiene que estar fusionada la [#333](https://github.com/estook/EstookApp-V.2/pull/333).**
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla y migrar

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

- **Qué debe salir:** que ha puesto la **0186** y la **0187**.
- **Si da un error:** no sigas; mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre el TPV en cada aparato.

## 4 · Publicar la caja 1.13.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
- **Qué debe salir:** en verde, y en **Releases**, «v1.13.0» como **Latest**. La campana de la caja avisa de la versión nueva.
- **Si en Releases sigue la 1.12.0:** el hueco se quedó vacío. Repítelo escribiendo **publicar**.

## 5 · Probarlo en IKATZ, sin impresora

1. **Dos a la vez.** La misma mesa en la caja y en un móvil. Quitad el mismo plato a la vez: en cocina sale quitado una vez, y al otro le dice que ya lo estaba.
2. **La misma mesa sin internet.** Quita el wifi y los datos de dos móviles. Abre la mesa 4 en los dos, pide algo distinto en cada uno y manda. Vuelve a ponerlos: en la 4 están los platos de los dos.
3. **El menú de noche.** Pasadas las doce y antes de la hora de corte, pon un plato en el menú del día. En la sala se puede pedir en ese menú.

## 6 · Con la impresora y el router de verdad (cuando los tengas, o en el local del amigo)

1. **La impresora apagada.** Apaga la de cocina, manda **siete** comandas y espera dos minutos. La sala avisa de que no responde. Enciéndela: salen las siete, una vez cada una.
2. **Sin papel.** Quítale el rollo, manda una comanda y ponlo: sale sola.
3. **El router.** Apágalo un minuto en mitad de un pedido y enciéndelo. Lo que se mandó llega a cocina una vez, y la franja dice cuántas cosas ha subido.
4. **El apagón.** Con una mesa cobrada sin internet, apaga la caja del botón. Al encenderla, el cobro sigue en «Por subir» y sube solo.
5. **El cajón.** Cóbrale a una mesa en efectivo: se abre. Desenchúfalo, cobra otra y enchúfalo: no se abre solo después.

**Si algo no sale así:** una foto de la pantalla, el número de la mesa y la hora.
