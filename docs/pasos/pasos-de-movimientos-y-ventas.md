# Pasos de Movimientos y Ventas

> **Para qué es esto:** comprobar que las ventas ya no tapan los demás movimientos del almacén, que se ve cuánto se ha ido de cada producto y en qué platos, y que
> «Tickets y facturas» se abre al momento ([la decisión](../decisiones/0203-movimientos-y-ventas-y-que-un-ano-no-pese.md)). **Con migración (la 0179) y desplegando
> la API.** Ningún ticket, ningún cobro y ninguna cantidad del almacén cambian.

---

## 1 · Fusionar

- **Antes:** la [#319](https://github.com/estook/EstookApp-V.2/pull/319), «Lo que no cuadra en el almacén», tiene que estar fusionada.
- **Dónde:** en GitHub, la PR **«Movimientos y Ventas, aparte, y que un año no pese (0203)»** ([#320](https://github.com/estook/EstookApp-V.2/pull/320)).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar

En PowerShell, en la carpeta de Estook, de uno en uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** la `0179` aplicada, y **179 migraciones**.
- **Si falla:** no sigas y mándame lo que sale. No se queda a medias.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto. Mientras tanto, «Ventas» enseña los cobros, como antes.

## 4 · Movimientos

- **Dónde:** en Estook, **Almacén** → **Resumen** → **Revisar movimientos** → pestaña **Movimientos**.
- **Qué debe salir:** compras, salidas, mermas y ajustes, cada uno con su color, quién lo hizo y cuánto quedó. **Ninguna venta.**
- **Prueba:** **Entradas**, **Salidas** y **Ajustes**, y busca un producto.

## 5 · Ventas

- **Preparar:** en Estook TPV, cobra dos mesas con el mismo plato, que tenga su escandallo.
- **Dónde:** pestaña **Ventas**, en **Hoy**.
- **Qué debe salir:** cada producto **una sola vez**, con cuánto se ha ido y en cuántos platos. Al tocarlo, en qué platos.
- **Comprueba uno a mano:** si el plato lleva 200 g y has cobrado 3, tienen que salir 600 g.
- **Pulsa «Por cobro»:** cada mesa, con lo que restó.

## 6 · Lo que ve un cocinero

- **Qué hacer:** entra con un cocinero y abre **Ventas**.
- **Qué debe salir:** las cantidades y los platos, **sin ningún euro**.

## 7 · Tickets y facturas

- **Dónde:** en Estook, **Negocio** → **Ventas** → **Tickets y facturas**; y en Estook TPV, **Tickets**.
- **Qué debe salir:** los mismos de siempre, y al momento.
- **Si falta alguno o tarda:** dime cuál y desde qué sitio.
