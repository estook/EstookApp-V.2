# Pasos de los descuentos y la declaración responsable (0173)

> **Para qué es esto:** poner en producción lo de la
> [0173](../decisiones/0173-los-descuentos-y-la-declaracion.md): los descuentos al cobrar (migración
> 0158, también sin internet con la caja para Windows 1.9.0) y la declaración responsable nueva, que
> firmas tú en el admin. **En este orden**: primero la PR de la web (#254), luego esta; la migración y
> la API antes que la caja.

---

## 1 · Fusionar las dos PR

- **Dónde:** en GitHub, primero la PR **#254** «La web primero, el aviso de versión nueva y lo que falta
  sin internet (0172)», y después la PR «Los descuentos al cobrar y la declaración responsable (0173)».
- **Qué debe salir antes, en cada una:** las comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- En cada una, pulsa **Merge pull request** → **Confirm merge**.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Migrar la base (la 0158)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0158** (`los_descuentos`), y nada en rojo. Añade el interruptor de
  los descuentos (apagado en todos los locales) y dónde se apunta el descuento de cada cobro.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar** (en minúsculas, sin comillas).
- **Qué debe salir:** el **círculo verde**. Sin este paso, el interruptor de los descuentos no sale en
  Ajustes.

## 5 · Publicar la caja para Windows 1.9.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, rama `main`, y en la
  casilla escribe **publicar**. Tarda unos 10 minutos.
- **Qué debe salir:** en **Releases**, «v1.9.0» marcada como **Latest**, con tres ficheros: el `.exe`,
  su `.blockmap` y `latest.yml`. La caja instalada se pone al día sola al cerrarla y volver a abrirla.

## 6 · Firmar la declaración responsable

- **Dónde:** en el admin, **Facturación** → la tarjeta **«Quién produce Estook (la declaración
  responsable)»**.
- **Qué escribir:**
  - **Nombre o razón social:** Ricardo Ruiz García.
  - **NIF:** el tuyo. Lo escribes tú aquí: no va en el código, que es público en GitHub.
  - **Dirección postal completa:** calle, número, piso, código postal, localidad y provincia.
  - **Firmada el:** la fecha de hoy.
  - **Lugar (localidad, país):** tu localidad, y «España».
- Pulsa **Guardar**.
- **Qué debe salir:** la declaración deja de decir «borrador». En Estook (IKATZ), en **Ajustes** →
  **Facturación** → la tarjeta **«Declaración responsable»**: lleva tu nombre, tu NIF y la versión
  **1.2**, y su PDF se descarga.

## 7 · Encender los descuentos en IKATZ y probarlos

- **Encender:** en la caja, **Ajustes** → **Formas de pago y propinas** → **Descuentos**, encendido.
- **En la caja:** abre una mesa con dos platos y pulsa **Cobrar**. Bajo el total, pequeño, sale
  **«Aplicar descuento»**.
  - Tócalo: salen **5 %, 10 %, 20 % y Otro**. Toca **10 %**.
  - **Qué debe salir:** el total grande baja un 10 % y debajo pone, en verde, «Descuento 10 % · −X €»
    con una ✕ para quitarlo. Cobra en efectivo.
  - **El ticket en papel:** cada plato con su precio de carta, debajo «Descuento 10 %» con lo quitado, y
    el total que pagó el cliente.
- **Otro:** en otra mesa, **Otro** → escribe **2** → toca **€** → **Aplicar**: «Descuento · −2,00 €».
- **Al dividir no sale:** en **Dividir** no hay «Aplicar descuento», a propósito.
- **En el comandero:** cobra una mesa en efectivo con un 5 % y déjala para la caja: en la caja, el
  pendiente dice lo justo y, al cobrarlo con el PIN, lleva ese descuento.
- **En «Cómo va» y al cerrar la caja:** sale **«Descuentos»** con cuántos, cuánto y de quién. También en
  el papel de la X y de la Z.
- **Apagarlos:** con el interruptor apagado, al cobrar ya no sale «Aplicar descuento».

**Si algo falla:** dime en qué paso y qué sale. No hace falta deshacer nada.
