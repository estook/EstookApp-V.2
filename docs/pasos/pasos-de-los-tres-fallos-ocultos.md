# Pasos de «Tres fallos ocultos» (0186)

> **Para qué es esto:** poner en producción los tres arreglos que viste el 13-dic
> ([0186](../decisiones/0186-tres-fallos-ocultos-y-el-efecto-rebote.md)) y probarlos en IKATZ. **No trae
> migración ni caja nueva**: la API, Estook TPV y la web de Estook (la caja de Windows carga Estook TPV de
> la web, así que se pone sola al día). **En este orden**: fusionar y desplegar la API.
>
> **Qué cambia:**
>
> 1. **La venta rápida con comida no desaparece al cobrarla**: si es para llevar, sigue en **«En curso»**
>    de Para llevar hasta entregarla; si es en el local, sigue en **«Ahora»** de la sala y, cuando la
>    cocina la acaba, sale **«Pedido listo»** con el botón **«Entregado»**. Lo de llevar ya no sale en
>    «Ahora». Solo bebida, se cierra al cobrar, como siempre.
> 2. **«Nuevos» queda para los pedidos**: sin la tarjeta grande de «Conectar Uber Eats».
> 3. **Una reserva cobrada y liberada sale «Finalizada»**, no «Sentada».

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«Tres fallos ocultos y el efecto rebote (0186)»**.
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

- **Qué debe salir:** todo en verde, con **los mismos** comandos y consultas que la última vez (no añade
  ninguno).
- **Si sale algo en rojo:** cópiame lo que dice.

## 4 · La venta rápida para llevar, con comida

- **Dónde:** en la caja de IKATZ, **Venta rápida**.
- Pide **un plato de cocina** (una hamburguesa, por ejemplo), marca **«Para llevar»** y cobra con
  **Tarjeta**.
- **Qué debe salir al cobrar:** «**Pagado · en cocina.** Sigue en «En curso» de Para llevar hasta
  entregarlo», y el botón **«Listo · otra venta»**.
- Ve a **Para llevar**: el pedido está en **«En curso»** y debajo del nombre pone **«Pagado»**. **No**
  está en «Entregados».
- En la **pantalla de cocina**, tacha el plato: el pedido pasa a **«Por recoger»** con el botón verde
  **«Pedido entregado»** (no «Cobrar»: ya está pagado). Tócalo: pasa a **«Entregados»**.
- **Si sale en «Entregados» nada más cobrar**, o pide cobrar otra vez: dime qué ves.

## 5 · La venta rápida en el local, con comida

- **Dónde:** en la caja, **Venta rápida**, con **«En el local»** marcado (sale así de serie).
- Pide **un plato de cocina** y cobra.
- **Qué debe salir al cobrar:** «Sigue en «Ahora» de la sala hasta entregarlo».
- Ve a la **Sala** → **Ahora**: abajo, en **«En marcha»**, sale **«Barra»** con lo que lleva la cocina.
- Tacha el plato en la cocina: en **«Te toca»** sale **«Pedido listo»** («Pagado · … € · para entregar»)
  con el botón **«Entregado»**. Tócalo: desaparece de «Ahora».
- **Y en la Venta rápida**, el botón **«Sin cobrar»** no cuenta este pedido (ya está pagado).
- **Solo con bebida** (una caña): al cobrar se cierra como siempre y no sale en «Ahora».

## 6 · Lo de llevar ya no sale en «Ahora»

- Con un pedido en «En curso» de Para llevar (el del paso 4, o uno nuevo con **«Para llevar del local»**),
  mira **Sala** → **Ahora**: **no** está. Se sigue en su tablero.

## 7 · «Nuevos», sin la tarjeta de Uber

- **Dónde:** **Para llevar**, en el ordenador.
- **Qué debe salir:** arriba, **Uber Eats** y **Glovo** «Sin conectar» (al tocarlos, Ajustes ›
  Integraciones). En **«Nuevos»**, solo **«Nada por aceptar.»**: sin la tarjeta grande ni el botón
  «Conectar Uber Eats».
- **En el móvil**, en la pestaña **Nuevos**: una sola línea, «Nada por aceptar. Uber Eats y Glovo se
  conectan en Ajustes › Integraciones.»

## 8 · La reserva «Finalizada»

- **Dónde:** en la caja, **Reservas**. Haz una reserva para ahora, tócala → **Sentar**.
- Pide algo en esa mesa, cóbrala y **libera la mesa** (con la casilla «Liberar mesa después del cobro» o
  con «Liberar»).
- **Qué debe salir en Reservas:** la reserva atenuada y, a la derecha, **«Finalizada»** (antes seguía
  «Sentada»). **Mientras están sentados**, sigue el botón **«Sentada»**, que abre su mesa.
- **En Estook** (el móvil o el ordenador), **Servicio** → **Reservas**: la misma reserva dice
  **«Finalizada»**.
- **Si sigue diciendo «Sentada»** después de liberar: dime si la liberaste cobrando o con «Liberar».

---

**Lo que decidió la IA** (0186, apartado 4): solo la cocina deja abierta la venta rápida (las bebidas, no);
con la cocina solo en papel, lo del local se cierra al cobrar (nadie lo tacharía); y los textos «Pedido
listo», «Entregado» y «Finalizada». Si algo no te cuadra, dímelo.
