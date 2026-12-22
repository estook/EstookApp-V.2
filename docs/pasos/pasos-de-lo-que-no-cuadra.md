# Pasos de «No cuadran» y del pedido por WhatsApp

> **Para qué es esto:** comprobar que un producto en negativo dice por qué lo está y se arregla ahí mismo, que una compra atrasada no cuenta dos veces, y que
> el pedido sale por WhatsApp con su PDF ([la decisión](../decisiones/0202-los-pasos-1-2-y-3-y-lo-que-no-cuadra.md)). **Sin migración, desplegando la API.**
> El cobro, los tickets y las facturas no cambian.

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Lo que no cuadra en el almacén (0202)»** ([#319](https://github.com/estook/EstookApp-V.2/pull/319)).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto de lo que sale en rojo. Hasta que acabe, todo sigue como antes.

## 3 · Ver lo que no cuadra

- **Dónde:** en Estook, **Almacén** → **Resumen**.
- **Qué debe salir:** una tarjeta roja, «N productos no cuadran», con la foto de cada uno, su causa y su botón.
- **Si no sale ninguno:** en un producto de prueba con 5 kg, saca 200 con el **−** y confirma. Saldrá con «Salida de 200 kg hoy».

## 4 · Arreglar uno

- **Qué hacer:** tócalo → **«Anular esa salida»**.
- **Qué debe salir:** «Ya cuadra y sale de la lista», y arriba, en verde, lo que consta.
- **Prueba otro** con **«Es otra cosa»** → **«Contar lo que hay»**: pregunta si ha llegado algo sin registrar, y después cuánto hay.
- **Mira si la causa es la buena** en los de verdad de IKATZ. Si alguna no lo es, dime el producto.

## 5 · Lo que ve un cocinero

- **Qué hacer:** entra con un cocinero y abre **Almacén** → **Resumen**.
- **Qué debe salir:** los mismos productos. En los de compras, «Lo arregla quien lleva el almacén», sin proveedor ni precios.

## 6 · Una compra que ya estaba contada

- **Preparar:** en un producto, **«¿No cuadra?»** y pon 10.
- **Qué hacer:** **Compras** → **Registrar compra** → **a mano**, con **fecha de ayer** y 5 de ese producto.
- **Qué debe salir:** «¿Ya estaba cuando contaste?», con «Sí» puesto y «Sigue en 10». Pulsa «No» para ver «Pasa de 10 a 15», y vuelve a «Sí».
- **Guarda la compra** y mira el producto: siguen 10, y la compra está en Compras con su precio.

## 7 · Contar con mesas abiertas

- **Preparar:** en Estook TPV, una mesa con algo mandado y sin cobrar.
- **Qué hacer:** **Almacén** → **Resumen** → **Revisar movimientos** → **Contar una zona**.
- **Qué debe salir:** «Hay 1 mesa sin cobrar», con su nombre. **«Contar ahora»** te deja contar igual.

## 8 · El pedido por WhatsApp, en un Android y en un iPhone

- **Preparar:** un proveedor de prueba con **tu propio** número en «WhatsApp», y un pedido suyo con dos productos.
- **Qué hacer:** **Enviar el pedido** → **«WhatsApp con el PDF»** → elige WhatsApp y tu chat.
- **Qué debe salir:** el PDF y, con él, el pedido escrito. Al volver, «¿Lo has enviado?».
- **Si el texto no sale:** mantén pulsado donde se escribe y dale a **Pegar**: está copiado. **Dime en qué móvil ha pasado.**
- **Prueba también «Por WhatsApp»**: abre su chat con el texto, como siempre.
