# Pasos de «Cobrar primero, entregar sin marcar y la auditoría» (0187)

> **Para qué es esto:** poner en producción lo que viste el 14-dic
> ([0187](../decisiones/0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md)) y probarlo en IKATZ.
> **No trae migración ni caja nueva**: la API, Estook TPV y la web de Estook (la caja de Windows carga Estook
> TPV de la web, así que se pone sola al día). **En este orden**: fusionar y desplegar la API.
>
> **Qué cambia:**
>
> 1. **La venta rápida va a la cocina cuando está pagada**, no antes. Si vuelves del cobro sin cobrar, la
>    cocina no la ve.
> 2. **«Entregado» y «Pedido entregado» no preguntan por las bebidas.** Solo preguntan si la cocina no ha
>    tachado algo, con la lista.
> 3. **Tocar un pedido de Para llevar enseña su comanda** ahí mismo.
> 4. **El alta del almacén, «Por unidades»**: sin gramos con una unidad suelta.
> 5. **Uber**: la ventana se cierra, y sin tiendas te deja entrar con otra cuenta.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«Cobrar primero, entregar sin marcar y la auditoría (0187)»**.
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

**No hay que migrar**: no toca la base.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar-api
```

- **Qué debe salir:** todo en verde, con **dos comandos más** que la última vez (`entregar_el_pedido` y
  `volver_sin_cobrar`).
- **Si sale algo en rojo:** cópiame lo que dice.

## 4 · Para llevar: primero se cobra

- **Dónde:** en la caja de IKATZ, **Venta rápida**, con la **pantalla de cocina** encendida al lado.
- Pide **un plato de cocina** (una hamburguesa) y **una caña**, marca **«Para llevar»** y pulsa **Cobrar en
  tarjeta**.
- En el cobro, pulsa **Volver** sin cobrar.
- **Qué debe salir:** «**Sin cobrar: vuelve al ticket. La cocina no lo ha visto.**», con la hamburguesa y la
  caña otra vez en el ticket. **En la pantalla de cocina no sale nada.**
- Ahora sí: **Cobrar en tarjeta** → **Cobrado con tarjeta**. **Qué debe salir:** la comanda, en la cocina en
  ese momento.
- **Si la cocina la recibe antes de cobrar**, o después de volver sin cobrar: dime qué ves.

## 5 · Para llevar: el tablero

- Ve a **Para llevar**. El pedido está en **«En curso»**, con **«Pagado»**.
- **Toca la tarjeta** (fuera de los botones). **Qué debe salir:** debajo, «Abrir la cuenta». En
  **«Acabados»**, al tocarla, sale además lo que lleva, con la caña.
- Pulsa **«Pedido listo»** **sin tachar nada en la cocina**. **Qué debe salir:** una ventana «**La cocina no
  lo ha marcado como listo**» con la hamburguesa (la caña no) y «¿Seguro? Se quitará de la pantalla de
  cocina.». Pulsa **Volver**: no cambia nada.
- **Tacha la hamburguesa en la cocina.** El pedido pasa solo a **«Acabados»** con **«Pedido entregado»** (no
  «Cobrar»: ya está pagado).
- Pulsa **«Pedido entregado»**. **Qué debe salir:** pasa a «Entregados» **sin preguntar por la caña**.
- **Si te pregunta por bebidas sin servir**, o sale «Cobrar» en algo pagado: hazme una captura.

## 6 · En el local: «Entregado»

- En **Venta rápida**, pide **una hamburguesa** y **una caña**, deja **«En el local»** y cobra.
- En la **sala**, en **«Ahora»**, la venta sale en «En marcha» con **«Pagado»** a la derecha (no «0,00 €»).
- **Tócala.** **Qué debe salir:** abajo, el botón **«Entregado»** (no «Liberar»).
- Pulsa **«Entregado»** antes de que la cocina la tache. **Qué debe salir:** la misma pregunta, con la
  hamburguesa. Pulsa **«Sí, entregado»**: la venta desaparece de «Ahora» y **de la pantalla de cocina**.
- Repite con **solo dos cañas**: al cobrar, se cierra sola y no sale en «Ahora».

## 7 · El almacén: «Por unidades»

- **Dónde:** en Estook (la web), **Almacén** → **Productos** → **Añadir**.
- Escribe **«Pan de masa madre»**, elige **Comida** y pulsa **Siguiente**.
- Toca **«Por unidades»**. **Qué debe salir:** «**Sueltas | En caja**» con «De una en una», «**Unidad
  suelta**» y «**+ Peso de cada una · opcional**». **Ni gramos ni kilos a la vista.**
- Toca **«En caja»**: sale «Cuántas vienen en cada caja» con − y +.
- Cambia «Unidad suelta» por **«Lata»**: sale al lado lo que trae cada una (por ejemplo, 330 ml).
- **Si te pide gramos con una unidad suelta:** hazme una captura.

## 8 · Uber Eats: conectar la tienda de prueba

- **Dónde:** en la caja de IKATZ, **Ajustes** → **Integraciones** → **Conectar Uber Eats** → **Entrar en
  Uber Eats**, con la cuenta de la **tienda de prueba** (su contraseña, en tu correo o tu gestor de
  contraseñas; **nunca por el chat**).
- **Qué debe salir al volver:** el paso 2 de 3 con **«Estook Test Restaurant»**. Si sale, sigue con
  [los pasos de Uber Eats](pasos-de-uber-eats.md), desde el 7.
- **Si dice que esa cuenta no tiene ninguna tienda:** el botón de abajo es **«Entrar con otra cuenta»**, y la
  **X** de arriba cierra la ventana (y no se vuelve a abrir sola). Dime qué cuenta usaste (sin la
  contraseña) y lo miro.
