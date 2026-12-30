# Pasos de la calle, el envío y el pedido mínimo

> **Para qué es esto:** que al apuntar un pedido a domicilio la calle salga sola, y que el envío se sume sin que nadie se acuerde ([0257](../decisiones/0257-lo-que-ahorra-teclear.md)). Es la cuarta entrega del reparto. **No lleva migración**, solo la API. **En este orden.**
>
> **Antes, mira una cosa.** Si en **Estook** → **Carta** → **Tu carta online** ya tienes puesto un envío, se empezará a cobrar también en los pedidos a domicilio del TPV. Si no lo quieres, déjalo vacío.

## 1 · Fusionar

- **Dónde:** en GitHub, primero la **#376** con [sus pasos](pasos-del-reparto-3.md), y después la **#377**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerlo a tu ordenador

En PowerShell, en la carpeta del proyecto, uno cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.
- Si fusionas las dos seguidas, basta con desplegar una vez al final, después de poner la migración de la 3.

## 4 · El envío y el mínimo

1. En la caja de IKATZ, **Ajustes** → **Reparto**.
2. En **Envío a domicilio**, toca **+**.
   - **Debe salir:** 2,00 €.
3. En **Pedido mínimo**, toca **+** hasta 15,00 €.
   - **Debe salir debajo:** «Guardado».

## 5 · La calle

1. **Para llevar** → **Para llevar del local** → **A domicilio**.
2. Pon un teléfono y un nombre, y en **Calle y número** escribe una calle de tu ciudad, sin «Calle» y sin tildes. Por ejemplo, **mayor 12**.
   - **Debe salir en un segundo:** hasta tres calles, con su código postal.
3. Toca una.
   - **Debe salir:** escrita en su sitio.
4. Escribe otra inventada y toca **Seguir con el pedido**.
   - **Debe dejarte seguir:** nunca obliga a elegir.

## 6 · El pedido

1. Añade algo que no llegue a 15,00 €.
   - **Debe salir:** el envío sumado en el total, y «Pedido mínimo a domicilio: 15,00 €. Faltan …».
2. **Mandar a cocina** igualmente. Debe dejar.
   - **En la cocina** no debe salir el envío.
3. Toca el pedido en el tablero.
   - **Debe salir:** «Envío a domicilio, 2,00 €» encima del total.
4. **Cambiar los datos** → **Lo recoge** → **Guardar**.
   - **Debe salir:** el total sin el envío.

## 7 · El ticket

- Cobra un pedido a domicilio.
  - **Debe salir en el ticket:** «Envío a domicilio» como una línea más, y su IVA en el desglose.

## Si algo no sale

- **No sale el envío en Ajustes › Reparto:** falta el paso 3.
- **No salen calles:** dime qué calle has escrito y en qué ciudad está el local. Mientras, se escribe a mano.
- **Se suma un envío que no quieres:** en **Ajustes** → **Reparto**, toca **−** hasta que diga «Sin envío».
- **Otra cosa:** dime en qué paso estás y mándame una foto de la pantalla.
