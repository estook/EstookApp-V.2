# Pasos de «Registrar compra»

> **Para qué es esto:** comprobar la pestaña Pedidos nueva, recibir un pedido y registrar una compra a mano
> ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 20). **Con migración (la 0175) y desplegando la API. Sin caja nueva.**
> La foto que lee sola el proveedor y los productos nuevos va en el siguiente pull request.

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Compras · 3 · 1 · La pestaña Pedidos y Registrar compra (0199)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que se ha aplicado la **0175**.
- **Si falla:** copia el mensaje entero y pégamelo. No hace falta tocar nada más.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto de lo que sale en rojo.

## 4 · La pestaña Pedidos

- **Dónde:** **Almacén** → **Compras**, en el ordenador y en el móvil.
- **Qué debe salir:** arriba, **«Hacer un pedido»** y **«Registrar compra»**. Debajo, **«Toca pedir hoy»**, **«Llega hoy»** y **«Últimas compras»**.
- **Pulsa «Ver todo»**: la lista entera, con sus botones (Sin factura, Con incidencias, Devoluciones, Pedidos abiertos, Cancelados).

## 5 · Una compra a mano

- **Qué hacer:** **«Registrar compra»** → **«A mano»** → elige a quién. Si es una tienda nueva, escribe su nombre y pulsa **«Añadir»**.
- Busca o escanea un producto, pon cuántos y el precio, y pulsa **«Añadir»**. Haz lo mismo con otro.
- **Qué debe salir:** en cada uno, **cuánto queda y cuánto habrá**, y en rojo si el precio sube.

## 6 · Dejarla a medias

- **Qué hacer:** con dos productos puestos y sin registrar, cierra la app y vuelve a **«Registrar compra»**.
- **Qué debe salir:** **«La dejaste a medias»**, con esa tienda. Púlsala: los dos productos siguen ahí.
- Pulsa **«Registrar»**. Debe salir **«Compra registrada»**, y en **Productos** la cantidad nueva.

## 7 · Un tique

- **Qué hacer:** otra compra a mano. Arriba pulsa **«Albarán de … · hoy»** y elige **«Tique»**.
- **Qué debe salir:** los precios pasan a **«Con IVA»**. Al registrarla, **no aparece en «Sin factura»**.

## 8 · La misma, otra vez

- **Qué hacer:** registra dos veces lo mismo: la misma tienda, los mismos productos, las mismas cantidades y el mismo precio.
- **Qué debe salir:** **«Esta compra ya está registrada»**. Pulsa **«Ver la que ya está»**.
- **Si entra sin avisar:** dime qué tienda y qué productos eran.

## 9 · Recibir un pedido con cambios

- **Qué necesitas:** un pedido enviado que llegue hoy.
- **Qué hacer:** **«Recibir»** → **«Con cambios»**. Baja la cantidad de uno y, en los tres puntos de otro, marca **«No se acepta»**. Pulsa **«Registrar»**.
- **Qué debe salir:** **«Lo que no ha cuadrado»**, con esos dos, y **«Pedir lo que faltó»**. En Productos solo ha entrado lo que llegó.

## 10 · Desde el Almacén, y quien no ve precios

- **Dónde:** **Almacén** → **Productos** → **«Registrar compra»** (en el móvil, **«Compra»**). Debe abrir lo mismo.
- **Con un cocinero:** **no le sale «Registrar compra» ni «Recibir»**: desde el 21-dic, recibir y registrar son del jefe de cocina y del gerente ([0199](../decisiones/0199-la-lista-del-19-dic.md), apartado 21). Sí puede rellenar un pedido al que le inviten.
