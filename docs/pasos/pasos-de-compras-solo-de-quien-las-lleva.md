# Pasos de Compras, solo de quien las lleva

> **Para qué es esto:** comprobar que un cocinero no ve Compras, y que si le invitas a un pedido le llega al chat, lo rellena y no lo puede
> enviar ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 23). **Sin migración y desplegando la API. Sin caja nueva.**

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Compras, solo de quien las lleva, y la maqueta del pedido (0199)»**.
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

## 4 · El cocinero no ve Compras

- **Dónde:** en IKATZ, entrando como un **cocinero**, en **Almacén**.
- **Qué debe salir:** **Resumen** y **Productos**, y nada de Compras. En el buscador, escribe el nombre de un proveedor: no sale ni el
  proveedor, ni sus pedidos, ni sus facturas. En el Calendario tampoco salen las entregas.
- **Si ve algo de Compras:** dime en qué pantalla.

## 5 · Le invitas a un pedido

- **Dónde:** entrando tú (como gerente), **Almacén** → **Compras** → abre un pedido sin enviar.
- **Qué hacer:** en **«Pedir ayuda»**, elige al cocinero y pídeselo.
- **Qué debe salir:** a quién se lo has pedido.

## 6 · Le llega y lo rellena

- **Dónde:** en el móvil del cocinero.
- **Qué debe salir:** un aviso en la **campana** (y en el móvil, si tiene los avisos encendidos) y un mensaje tuyo en el **chat**, con el
  pedido debajo.
- **Qué hacer:** toca el pedido, cambia una cantidad, guarda y pulsa **«Listo, avisar a …»**.
- **Qué debe salir:** ni un precio, ni botones de enviar o cancelar. Al cerrarlo, está en el Resumen de Almacén.

## 7 · Lo envías tú

- **Qué debe salir:** te avisa de que está relleno. Lo abres, lo revisas y lo envías. Después, el cocinero ya no puede cambiarlo.

## 8 · La maqueta del pedido

- **Dónde:** `docs/maquetas/compras-el-pedido.html`, con doble clic, o en el archivo que te mando por el chat.
- **Qué hacer:** pulsa los seis botones de arriba, en ordenador y en móvil. En «Compras», pulsa **«Seguir»** en Frutas Antonio: así se
  abrirá en vez del panel de la derecha.
- **Dime** si te vale o qué cambiarías. No se programa hasta tu sí.
