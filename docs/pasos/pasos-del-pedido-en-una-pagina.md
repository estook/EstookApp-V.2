# Pasos del pedido en una sola página

> **Para qué es esto:** comprobar que un pedido se abre en su página, ya relleno, se guarda solo y se envía con un botón
> ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 24). **Sin migración y desplegando la API. Sin caja nueva.**

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«El pedido, en una sola página (0199)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main`

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

No hay que migrar nada.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto de lo que sale en rojo.

## 4 · Pedir

- **Dónde:** en IKATZ, **Almacén** → **Compras** → **Pedidos**. En «Toca pedir hoy», pulsa **«Pedir»** en un proveedor. Si hoy no toca
  ninguno, pulsa **«Hacer un pedido»** y elige uno.
- **Qué debe salir:** la página del pedido, con lo que te falta ya puesto, y debajo lo demás que te sirve ese proveedor.
- **Si sale una ventana o un panel a la derecha:** recarga la página; si sigue, dímelo.

## 5 · Cambiarlo y salir sin guardar

- **Qué hacer:** suma uno, quita otro con la papelera (sale al llegar a 1) y añade alguno de abajo. Pulsa la flecha de volver.
- **Qué debe salir:** en «Toca pedir hoy», ese proveedor con **«Por enviar»** y **«Seguir»**. Al pulsarlo, está todo como lo dejaste.

## 6 · Que lo rellene otro

- **Qué hacer:** dentro del pedido, **«Que lo rellene otro»** y elige al cocinero.
- **Qué debe salir:** en tu pedido, **«… lo está rellenando»**. En su móvil le llega el aviso y el mensaje del chat; al abrirlo ve la misma
  página **sin un precio**, cambia lo que falte y pulsa **«Listo, avisar a…»**.
- **Después:** te llega el aviso y en Compras sale «… ya lo ha rellenado».

## 7 · Enviarlo

- **Qué hacer:** **«Enviar el pedido»**. Se abre WhatsApp con el texto ya escrito; si el proveedor no lo tiene, el correo o el PDF.
- **Al volver a Estook** te pregunta «¿Lo has enviado?»: pulsa **«Sí, enviado»**. Si lo pediste de palabra, «Ya se lo he pedido por teléfono».
- **Qué debe salir:** la página pasa a **«Enviado hoy a las…»**, con **«Recibir el pedido»**.
- **Prueba también** «Descargar PDF»: sale sin precios.

## 8 · Cambiar uno ya enviado

- **Qué hacer:** en ese pedido, los **tres puntos** → **«Cambiar el pedido»**, cambia una cantidad y **«Guardar los cambios»**.
- **Qué debe salir:** te recuerda que se lo digas al proveedor. Estook no se lo manda solo.

## 9 · En el móvil

- **Qué debe salir:** el total y **«Enviar el pedido»** siempre abajo, sin tapar nada ni salirse de la pantalla.
