# Pasos de la factura y la lista por días

> **Para qué es esto:** comprobar que una factura se adjunta, Estook la compara con lo que registraste, y si te cobran de más
> tienes el mensaje escrito ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 25). **Con la migración 0177 y
> desplegando la API. Sin caja nueva.**

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«La factura y la lista por días (0199)»** (#315).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main` y migrar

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

- **Qué debe salir:** que se ha aplicado la **0177**.
- **Si falla:** no despliegues; mándame lo que sale.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto de lo que sale en rojo.

Hasta que acabe, «Todo lo pedido y lo comprado» y las facturas pueden dar un error: es normal.

## 4 · Lo comprado, por días

- **Dónde:** en IKATZ, **Almacén** → **Compras** → **Pedidos** → **«Ver todo»**.
- **Qué debe salir:** el mes arriba, con lo que suma, y debajo cada día con sus compras. Con las flechas cambias de mes.
- **Pulsa una compra**: arriba, «Adjuntar factura»; abajo, «Descargar en PDF».

## 5 · Adjuntar una factura de verdad

- **Dónde:** **Compras** → **Facturas** → **«Adjuntar factura»**. Elige el PDF que te mandó un proveedor, o hazle una foto.
- **Qué hacer:** **«Enviar»** (3 créditos) y espera unos segundos.
- **Qué debe salir:** «Revisa la factura», con lo que cobra, lo que suman tus compras y si cuadra. Las compras que cubre ya están marcadas.
- **Si cuadra**, no hay nada que mirar: **«Guardar la factura»**.
- **Si lee algo mal**, dímelo con una foto de la pantalla (tapa los datos del proveedor si quieres). El lápiz deja corregirlo.

## 6 · Una que no cuadra

- **Qué hacer:** adjunta otra, o en «Escribir los datos» pon una base mayor que lo que registraste. Pulsa **«El que registré»** si te lo
  pregunta, y guárdala.
- **Qué debe salir:** «Te cobran … de más» y **«Reclamar»**. Al pulsarlo, el mensaje ya escrito, con WhatsApp y correo.
- **Al volver a Estook** te pregunta «¿Lo has enviado?». Para la prueba, pulsa «Todavía no» y no lo envíes.

## 7 · Un albarán que no tenías

- **Cuándo sale:** si la factura lista un albarán que no registraste. Sale el primero, con **«Registrar esa compra»** y **«No ha llegado»**.
- **Qué debe salir:** al registrarla, «Unida a la factura …», y la factura ya cuadra.

## 8 · Ver una factura, cambiarla y quitarla

- **Dónde:** **Facturas**, y pulsa una. **«Ver la factura»** enseña el papel; abajo, «Cambiar qué compras cubre» y «Quitar esta factura».
- **Qué debe salir al quitarla:** sus compras vuelven a «Sin factura todavía».

## 9 · «Entregar en», en el PDF del pedido

- **Dónde:** en un pedido, **«Enviar el pedido»** → **«Descargar PDF»**.
- **Qué debe salir:** bajo el logo y el nombre, **«Entregar en»** con la calle, el código postal y la población de ese local.
- **Si el local no la tiene puesta**, lo avisa ahí mismo, con «Ponerla en Ajustes».

## 10 · Un cocinero

- **Qué hacer:** entra con un cocinero.
- **Qué debe salir:** no ve Compras ni ninguna factura.
