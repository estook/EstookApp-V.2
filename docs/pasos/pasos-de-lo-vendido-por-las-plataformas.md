# Pasos de «Lo vendido por las plataformas» (M29 · 2 · 3, la 0193)

> **Para qué es esto:** poner en producción la [0193](../decisiones/0193-lo-vendido-por-las-plataformas.md)
> y probarla en IKATZ con la tienda de prueba de Uber. **Trae la migración 0169** (lo que se lleva cada
> pedido y el pedido cancelado) **y cambia la API**. No trae caja nueva: Estook TPV se actualiza solo al
> publicarse.
>
> **Qué cambia:**
>
> 1. **Lo vendido por Uber Eats y Glovo cuenta en las ventas**, cada plataforma aparte. **Lo que se
>    llevan** (la comisión y el envase de Ajustes) es **un gasto, aparte**. El cuadre de la caja no cambia:
>    ese dinero lo cobran ellas.
> 2. **Servicio › Jornada › Cierres de caja**, como la maqueta: «Hoy, en vivo», cada día con su barra por
>    canal, y el día entero con su cuadre, sus gastos y sus pedidos.
> 3. **Negocio › Ventas › Resumen**, como la maqueta: lo facturado, «Cómo se vendió», los gastos de las
>    plataformas, el día a día y «Cada cierre».
> 4. **El plato de Uber baja del almacén al aceptar el pedido.**
> 5. **El pedido cancelado**: en la cocina, en rojo hasta «OK, visto»; en la caja, un aviso para decir qué
>    se llegó a hacer (a merma) y qué vuelve al almacén.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«Lo vendido por las plataformas (0193)»**. (La #289 ya está fusionada.)
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.
- **Importante:** la migración 0169 viaja **dentro** de esta PR. Si migras antes de fusionarla, sale «la
  base de datos ya estaba al día», porque tu `main` todavía no la tiene. Por eso el orden es siempre:
  **fusionar → traer `main` → migrar**.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Migrar la base

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica **la 0169** (`0169_lo_vendido_por_las_plataformas`) sin errores.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar
```

- **Qué debe salir:** **169 de 169** migraciones.
- **Si falla:** copia el mensaje entero y pásamelo. No sigas.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Si sale en rojo:** ábrelo, copia el último mensaje en rojo y pásamelo.

## 5 · La comisión, en Ajustes

- **Dónde:** en **Estook TPV** (la caja de IKATZ) → **Ajustes** → **Integraciones**, en la tarjeta de
  **Uber Eats**.
- **Qué hacer:** mira que tenga **su comisión** (la de tu contrato con Uber, o el 30 % que viene puesto) y
  **el envase** por pedido, si lo pones.
- **Qué debe salir:** se guarda solo. Cada pedido se queda con la comisión **del día en que llegó**: si la
  cambias mañana, los de hoy no cambian.

## 6 · Un pedido de prueba que baja del almacén

- **Cómo se pide:** como en la ronda, **G2** ([todas en orden](todas-las-pruebas-en-orden.md)): la tienda
  abierta en Uber Eats Orders y pides tú como cliente, con un plato de la carta que tenga su escandallo.
- **En la caja:** **Para llevar** → **Aceptar**.
- **Qué debe salir:** en **Estook › Almacén › Movimientos**, lo de ese plato baja, como una venta de la
  caja.
- **Después:** «Pedido listo» y «Pedido recogido», como siempre.

## 7 · Servicio › Jornada › Cierres de caja

- **Dónde:** en **Estook** (el navegador) → **Servicio** → **Jornada** → **Cierres de caja**.
- **Qué debe salir, con la caja abierta:**
  1. Arriba, **«Hoy, en vivo»**: **Vendido hasta ahora** con una barra por canal (la caja en azul, Uber
     Eats en verde) y debajo cuánto lleva cada uno; a la derecha, cada cajón con su efectivo; abajo, la
     **previsión al cierre**.
  2. En **«Cada día»**, el de hoy con sus horas, su barra y «Abierta».
- **Toca el día.** Debe salir:
  1. **Vendido**, en la tarjeta verde: la caja **más** Uber Eats.
  2. **Diferencia en efectivo** y **Gastos de las plataformas** (en granate).
  3. **De dónde sale lo vendido**: la caja con tarjeta y efectivo; Uber Eats con sus pedidos.
  4. **El cuadre de la caja**: **solo la caja**. Lo de Uber no entra en «Debería haber».
  5. **Gastos de las plataformas**, con la comisión de cada pedido. **«Ajustes»** está subrayado: al tocarlo
     abre Estook TPV › Ajustes › Integraciones.
  6. **Los pedidos de las plataformas**, uno por fila, con su hora y lo que se lleva Uber.
- **Si algo no cuadra:** haz una captura y dime qué cifra esperabas.

## 8 · El pedido cancelado

- **Cómo:** pide otro como en el paso 6, **acéptalo** y cancélalo desde **Uber Eats Orders** (si la tienda
  de prueba deja cancelar; si no, dímelo y se prueba con Glovo cuando llegue).
- **En la pantalla de cocina:** la comanda sale **la primera y en rojo**, «✕ PEDIDO CANCELADO · UBER
  EATS», sin minutos. Pulsa **«OK, visto»**: desaparece.
- **En la caja:** en la campana, **«Pedido cancelado · Uber Eats #…»**. Pulsa **Ver**: cada plato con
  **Hecho** o **No se empezó**. Marca uno como **Hecho** y pulsa **Guardar**.
- **Qué debe salir:** lo hecho, en **Almacén**, como merma **«Pedido cancelado»**; lo demás vuelve al
  almacén. En **Cierres de caja**, ese día, el pedido **tachado** con «Cancelado · X € a merma», y en
  Uber Eats, **«1 cancelado, que no cuenta»**.

## 9 · Negocio › Ventas › Resumen

- **Dónde:** **Negocio** → **Ventas** → **Resumen**.
- **Qué debe salir:**
  1. **Facturado · sin IVA**, en la tarjeta roja, con lo de Uber dentro.
  2. **Cómo se vendió · con IVA**: la caja y Uber Eats, cada uno con su parte, y **Vendido** abajo.
  3. **Gastos de las plataformas**: lo de Uber, el total y **«De cada 100 € que vendes con ellas, se
     llevan…»**.
  4. **Día a día**: pasa el ratón por el día de hoy y sale su detalle; tócalo y abre su cierre.
  5. **Cada cierre**: el de hoy, con sus horas, la caja, las plataformas y si cuadró. **«Ver ›»** abre su
     día.

## 10 · En el móvil

- Abre Estook en el móvil y repite el paso 7.
- **Qué debe salir:** nada cortado ni fuera de la pantalla; **el cuadre** y **los pedidos**, plegados (se
  abren al tocarlos).

## 11 · Lo que decidió la IA, para mirarlo

En la [0193](../decisiones/0193-lo-vendido-por-las-plataformas.md), el **apartado 5** (del 1 al 11) y el
**apartado 8** (del 1 al 8). Si algo no te cuadra, dímelo.
