# Pasos de «La carta avisa al TPV» (la 0197)

> **Para qué es esto:** poner en producción la [0197](../decisiones/0197-la-carta-avisa-al-tpv.md) y probarla en
> IKATZ. **Trae la migración 0172** (el nombre de la sección en el TPV) y cambia **la API** y **Estook TPV**. No hay
> caja nueva.
>
> **Qué cambia:** lo que cambies en la Carta (nombres, precios, agotados, opciones, menús) **sale en el TPV al
> momento**, sin recargar. Y lo que se vende sin internet sube siempre, aunque después cambie el precio.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«La carta avisa al TPV (0197)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main` y migrar la base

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

```powershell
.\estook.cmd bd:comprobar
```

- **Qué debe salir:** `bd:migrar` aplica la **0172_el_nombre_de_la_seccion_en_el_tpv**, y `bd:comprobar` dice
  **172** migraciones aplicadas.
- **Si falla:** cópiame lo que sale en rojo y no sigas.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`.
- **Qué debe salir:** el círculo verde.
- **Si sale en rojo:** cópiame lo que dice el paso que falla.

## 4 · «Hamburguesa», que ya debería estar

- **Dónde:** en la caja de IKATZ, **Venta rápida** (recarga una vez, para que coja la versión nueva).
- **Qué debe salir:** la sección que seguía como «Specials» se llama ya **«Hamburguesa»**.
- **Si sigue «Specials»:** dime si alguna vez le cambiaste el nombre en Ajustes del TPV › Productos.

## 5 · El nombre y el precio, al momento

- **Qué hacer:** con la **Venta rápida abierta en la caja** y Estook al lado, añade **una hamburguesa** al ticket.
  Sin tocar la caja, en Estook › **Carta** cambia **el nombre de la sección** y **el precio** de esa hamburguesa.
- **Qué debe salir:** en un par de segundos, en la caja, **el nombre nuevo**, **el precio nuevo** en el botón y **el
  total del ticket** con él.
- Marca la hamburguesa como **agotada** en Estook: en la caja sale agotada al momento. Quítalo y déjalo todo como
  estaba.
- **Si tarda más de diez segundos:** dime cuánto y si la caja dice que no hay internet.

## 6 · Vendido sin internet, y después cambia el precio (toca dinero)

- **Qué hacer:** en la caja, **quita internet** (el wifi del ordenador). Vende **una hamburguesa** y cóbrala en
  efectivo. Con la caja aún sin internet, cambia **desde el móvil** el precio de la hamburguesa en la Carta.
  **Vuelve a poner internet** en la caja.
- **Qué debe salir:** en un momento, «Por subir» se vacía y en **Tickets** está la venta **al precio que cobraste**,
  no al nuevo. Deja el precio como estaba.
- **Si se queda en «Por subir»:** dime lo que pone.

## 7 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **75**: «Hecha» si todo salió como aquí, o dime qué
paso falló.
