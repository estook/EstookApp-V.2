# Pasos de Para llevar del local (M29 · 1 · 1, 0181)

> **Para qué es esto:** poner en producción lo de la
> [0181](../decisiones/0181-m29-1-1-para-llevar-del-local.md) y probarlo en IKATZ. Trae la migración
> 0160, la API y Estook TPV. **En este orden**: la migración antes que la API. Uber Eats todavía no:
> llega en la siguiente entrega (M29 · 1 · 2).

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«M29 · 1 · 1 · Para llevar del local (0181)»**.
- **Qué debe salir antes:** las comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- Pulsa **Merge pull request** → **Confirm merge**.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Migrar la base (la 0160)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0160** (`para_llevar_del_local`), y nada en rojo.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**. Sin este paso, «Para llevar» da un error.

## 5 · El tablero

- **Dónde:** en la caja de IKATZ, arriba, **«Para llevar»**.
- **Qué debe salir:** tres columnas, **Nuevos**, **En curso** y **Acabados**; arriba, Uber Eats, Glovo
  y Just Eat con **«Próximamente»**, y el botón naranja **«Para llevar del local»**. En el móvil, las
  tres columnas son tres pestañas.

## 6 · Un pedido a domicilio

- Pulsa **«Para llevar del local»**. Sale la hoja del cliente.
- Pulsa **«Seguir con el pedido»** sin rellenar nada: debe decir **«Falta el nombre.»**
- Elige **«A domicilio»**, escribe un teléfono de nueve cifras, un nombre, la calle y el piso. En
  **¿Cómo paga?**, **Efectivo**, y en **¿Con cuánto paga?**, **50 €**. Pulsa **«Seguir con el pedido»**.
- **Qué debe salir:** la venta rápida con el cliente arriba (nombre, «A domicilio · la calle» y
  «Sobre las … · Efectivo, con 50 €») y abajo **un solo botón, «Mandar a cocina»**. Tica dos cosas y
  púlsalo.
- **En el tablero:** el pedido en **En curso**, con la moto, «Sale a las …» (la hora de ahora más 15
  minutos), el piso y «con 50 €». En la pantalla de cocina, la comanda como una más.

## 7 · Listo, cobrar y que salga

- Pulsa **Listo** en la tarjeta: pasa a **Acabados**, «Listo para salir», con **Cobrar**.
- Pulsa **Cobrar**, cobra en efectivo con 50 € y **«Listo · entregado»**.
- **Qué debe salir:** el ticket, y el pedido en **«Ya salieron»**, con su hora.

## 8 · El cliente que se recuerda

- Otra vez **«Para llevar del local»** y escribe **el mismo teléfono**.
- **Qué debe salir:** en verde, **«(nombre) ya ha pedido 1 vez»** con su calle, y **«Usar»**, que pone
  el nombre y la dirección. Cierra la hoja con la ✕: vuelves al tablero sin apuntar nada.
- **Si quieres**, en la app, **Servicio** → **Reservas** → **Clientes**: sale ese cliente. Bórralo y,
  al volver a escribir su teléfono en la hoja, ya no sale «ya ha pedido».

## 9 · Ajustes › Integraciones

- **Dónde:** en la caja, **Ajustes** → **Integraciones** (en «El servicio», con el enchufe verde).
- Sube **el tiempo de preparación** a 20 min.
- **Qué debe salir:** «Guardado», y en la lista de Ajustes, «20 min». Un pedido nuevo sale con 20
  minutos. Vuelve a dejarlo en 15 si quieres.

## 10 · La venta rápida, sin «Para llevar»

- **Dónde:** arriba, **«Rápida»**.
- **Qué debe salir:** abajo, solo **«Nombre o número»** y **«Pasar a una mesa»** (en el móvil, «Nombre
  o nº» y «Pasar a mesa»). Si hay algo mandado desde la
  rápida y sin cobrar, arriba sale **«1 sin cobrar»**: tócalo y sale la lista; tocar una la abre.

**Si algo falla:** dime en qué paso y qué sale. No hace falta deshacer nada.
