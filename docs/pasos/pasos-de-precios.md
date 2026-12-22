# Pasos de Precios

> **Para qué es esto:** comprobar que Compras dice qué sube, qué baja y dónde puedes ahorrar, en euros al mes y con lo que compras de
> verdad ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 26). **Sin migración propia; desplegando la API. Sin caja
> nueva.** Va **después** de [la factura y la lista por días](pasos-de-la-factura-y-los-dias.md): se fusionan en ese orden.

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Precios (0199)»** (#316), con la de la factura ya fusionada.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Con una vez vale para las dos PR.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto de lo que sale en rojo.

Hasta que acabe, Precios dice «No he podido leer los precios»: es normal.

## 3 · Preparar algo que comparar

IKATZ tiene pocas compras. Con dos se ve:

- **Compras** → **«Registrar compra»** → **«A mano»**: un producto, con fecha de **hace 40 días** y un precio.
- Otra vez, el mismo producto y proveedor, con fecha de **hoy** y un precio **más caro**.
- **Qué debe salir** al registrar la segunda: «1 producto ha subido».

## 4 · Qué sube y qué baja

- **Dónde:** **Almacén** → **Compras** → **Precios**, la pestaña nueva.
- **Qué debe salir:** arriba, lo que te cuesta de más al mes y lo que puedes ahorrar. En «Suben», tu producto con el precio de antes y el de
  ahora, el tanto por ciento y los euros al mes.
- **Mira** también «Bajan», «Dónde ahorrar» y «Pactados». Si no hay nada, dice cómo se llena.

## 5 · Un producto

- **Qué hacer:** pulsa su fila.
- **Qué debe salir:** la gráfica de seis meses, y al pasar por un mes, lo que costaba. Debajo, «Cada precio». Y los platos que lo llevan, con lo
  que cuestan de cada venta.
- **«Atrás»** te deja en la misma lista.

## 6 · Más barato, y «Pedirle»

- **Qué hacer:** pon a ese producto un precio más barato de **otro proveedor** (en su ficha del Almacén, «Cambiar el precio») y vuelve a Precios →
  «Dónde ahorrar».
- **Qué debe salir:** el otro proveedor y lo que ahorras al mes. En la página del producto, **«Pedirle»** abre su pedido con el producto
  dentro. **No lo envíes**: es la prueba.

## 7 · Un cocinero

- **Qué hacer:** entra con un cocinero.
- **Qué debe salir:** no ve Compras ni ningún precio.
