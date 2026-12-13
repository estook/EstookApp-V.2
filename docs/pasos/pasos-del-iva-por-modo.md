# Pasos de «El IVA por modo» (el IVA de cada plato · 1 · 2, 0185)

> **Para qué es esto:** poner en producción la segunda parte del IVA de cada plato
> ([0185](../decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 10) y
> probarla en IKATZ. **No trae migración**: la API, Estook TPV y la caja para Windows 1.11.0. **En este
> orden**: fusionar, desplegar la API y, después, publicar la caja (una caja nueva con la API de antes
> no podría subir lo que cobre sin internet).
>
> **Qué cambia:** **en la mesa y en la barra, todo igual que hoy** (10 %). **Para llevar y a domicilio,
> cada línea con su IVA**: la comida al 10 %, el pan al 4 %, la cerveza y los refrescos con azúcar o
> edulcorante al 21 %. El ticket lleva **una letra en cada línea** (A, B, C) y abajo **la base y el IVA
> de cada letra**. **Lo ya cobrado no cambia.**

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«El IVA de cada plato · 1 · 2 · El IVA por modo (0185)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- Pulsa **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

**No hay que migrar**: esta parte no toca la base.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar-api
```

- **Qué debe salir:** todo en verde, con **los mismos** comandos y consultas que la última vez (esta
  parte no añade ninguno).

## 4 · Publicar la caja para Windows 1.11.0

- **Antes, el paso 3**: con la API de antes, lo que la caja nueva cobre sin internet no se podría subir.
- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, rama `main`, y en la
  casilla escribe **publicar**. Tarda unos 10 minutos.
- **Qué debe salir:** en **Releases**, «v1.11.0» marcada como **Latest**.
- **En la caja de IKATZ:** al rato, en la campana, **«Versión nueva de la caja · 1.11.0»** con
  **«Actualizar ahora»**. Tócalo.

## 5 · La venta rápida: «En el local | Para llevar»

- **Dónde:** en la caja de IKATZ, **Venta rápida**.
- **Qué debe salir:** arriba de la comanda, dos botones: **«En el local»** (marcado) y **«Para
  llevar»**.
- Añade **un plato de comida, una cerveza (o una caña) y un refresco con azúcar** (una Coca-Cola).
  Encima del total, **«Ver el IVA»** con su flecha. Tócalo: **una sola línea, IVA 10 %**, como hoy.
- Pulsa **«Para llevar»**. **Qué debe salir:** «Pasar a mesa» se **apaga**, y en «Ver el IVA» **dos
  líneas**: **A · IVA 10 %** (la comida) y **B · IVA 21 %** (la cerveza y el refresco), con la base
  arriba. La base y los IVA suman el total.
- **Cobra con tarjeta.** **Qué debe salir en el ticket:** cada línea con su letra a la derecha (A o B) y
  abajo **«A · IVA 10 % incluido»** con su **Base** debajo, y lo mismo con la B. Y el botón vuelve solo a
  **«En el local»**.
- **Si una bebida sale con la letra que no es** (una cerveza en la A): dime su nombre exacto y mira en
  Estook › Carta qué dice su **Para Hacienda**.

## 6 · Un menú para llevar (si IKATZ tiene alguno)

- En la venta rápida, **«Para llevar»** y un menú con comida y bebida. Cóbralo.
- **Qué debe salir en el ticket:** arriba **el menú con su precio**, y debajo **cada plato** con su
  parte del precio y su letra (la comida A, la bebida B). Las partes suman el precio del menú.

## 7 · Una mesa, como siempre

- **Dónde:** abre una mesa, pide comida y bebida, mándalo y cóbrala.
- **Qué debe salir:** el ticket **igual que ayer**: sin letras y todo al 10 %. **Si cambia algo,
  dímelo.**

## 8 · Un pedido de Para llevar del local

- **Dónde:** en la caja, **Para llevar** → **«Para llevar del local»**. Rellena la hoja del cliente como
  siempre, añade comida y una cerveza y pulsa **«Mandar a cocina»**.
- **Toca el pedido** en el tablero (la tarjeta, no su botón «Cobrar»): se abre su cuenta. **Qué debe
  salir:** encima del total, **«Ver el IVA»**; al tocarlo, la A (10 %) y la B (21 %), igual que en la venta
  rápida.
- Cóbralo: **el ticket, con sus letras**.

## 9 · Sin internet (con la caja 1.11.0)

- **Desenchufa el cable de red** (o quita el wifi) de la caja.
- En la venta rápida, **«Para llevar»** con comida y una cerveza, y cobra **en efectivo**.
- **Qué debe salir:** el papel, **con las letras** en cada línea y el IVA de cada una abajo.
- **Vuelve a enchufarlo.** En un minuto, en **«Por subir»** no queda nada y **no sale ningún fallo**.
- **Si sale un fallo al subir:** no toques nada y cópiame lo que dice.

## 10 · Lo que no debe cambiar

- **El cierre del día y «Cómo va hoy»** en Estook: las ventas «sin IVA» siguen saliendo, ahora con el IVA
  de lo que se cobró de verdad. **Si algo no cuadra** con lo que cobraste, dímelo con el día.

## 11 · Glovo (cuando Glovo dé el acceso)

- Al abrir un pedido nuevo de Glovo, **cada plato con su IVA** (10 % o 21 %) antes de su precio, y debajo
  del total **«El IVA»** con su flecha: la base y cada IVA. Uber, cuando dé su tienda de prueba: cada
  plato con su IVA, sin suma (Uber no dice lo que vale cada plato).

---

**Una cosa que mirar y decidir** (0185, apartado 10, punto 12): en el papel, el IVA de cada letra va **en
dos líneas** («A · IVA 10 % incluido» y debajo «Base»), y no en la tabla de cuatro columnas de la maqueta.
Dime si te vale así o prefieres la tabla.
