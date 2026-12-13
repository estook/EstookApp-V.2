# Pasos de «Qué es cada plato» (el IVA de cada plato · 1 · 1, 0185)

> **Para qué es esto:** poner en producción la primera parte del IVA de cada plato
> ([0185](../decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 8) y
> probarla en IKATZ. Trae **dos migraciones** (la 0163 y la 0164), la API y la Carta de Estook. **En
> este orden**: fusionar, migrar, desplegar.
>
> **Qué cambia:** cada plato sabe **qué es para Hacienda** (comida elaborada, pan y básicos, bebida
> sin alcohol, refresco con azúcar o edulcorante, bebida con alcohol u otro artículo) y la Carta enseña
> **lo que paga en tu local y para llevar**. **Qué NO cambia todavía:** ningún ticket. Lo que se cobra
> sigue igual que hoy; cobrar cada línea con su IVA es la parte siguiente (la 1 · 2).

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«El IVA de cada plato · 1 · 1 · Qué es cada plato (0185)»**.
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

## 3 · Migrar la base (la 0163 y la 0164)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica **la 0163** (`que_es_cada_plato`) y **la 0164** (`el_pan_al_cuatro`),
  y nada en rojo. Después, **164 de 164**.
- **Si sale algo en rojo:** no sigas; cópiame lo que pone.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar-api
```

- **Qué debe salir:** todo en verde, con **un comando más** que la última vez
  (`decir_que_es_el_plato`).

## 5 · La Carta de IKATZ: el aviso «Por revisar»

- **Dónde:** en Estook (`estook.com/app/`), con IKATZ, **Carta**.
- **Qué debe salir:** arriba, el botón **«Nuevo plato»**. Si en tu carta hay algo que Estook no sabe
  seguro qué es (una limonada, una kombucha, una tabla de quesos…), un aviso ámbar **«N por revisar
  para Hacienda»** con **«Revisar»** a la derecha. Si no sale, es que lo sabe todo: está bien.
- **Pulsa «Revisar»:** cada plato con su pregunta («¿Lleva azúcar o edulcorante añadido?») y dos
  botones con su IVA para llevar. **Un toque en cada uno**: desaparece de la lista. Abajo, «El resto ya
  está», contado por tipos.
- **Si algo de lo que propone está mal** (por ejemplo, te dice que tu cerveza es comida): dímelo con
  el nombre exacto del plato y su sección.

## 6 · Un plato nuevo

- **Dónde:** Carta → **«Nuevo plato»**.
- Escribe **«Barra de masa madre»**. **Qué debe salir**, solo, sin tocar nada: **«Comida»** marcado
  arriba y, en **Para Hacienda**, **«Pan y básicos sin elaborar»**, «Propuesto por Estook: es pan, sin
  nada más», **En tu local 10 %** y **Para llevar y reparto 4 %**.
- Borra el nombre y escribe **«Coca-Cola Zero»**: se marca **«Bebida»** y sale **«Refresco o zumo con
  azúcar o edulcorante»**, **10 %** en tu local y **21 %** para llevar (la Zero también, por el
  edulcorante).
- Pulsa **«Cambiar»**: las **seis opciones**, cada una con su IVA en tu local y para llevar (lo que
  cambia, en ámbar). Elige una y pulsa **«Elegir»**: ahora pone **«Elegido por tu local»**.
- Pulsa **«Dejarlo»** para no guardarlo (o **«Guardar plato»** si quieres; luego lo archivas).
- **Añadir varios de golpe sigue**: en **«⋯» → «Añadir varios platos»**, y abajo en la hoja del Nuevo
  plato.

## 7 · La ficha de un plato

- **Dónde:** Carta → pulsa cualquier plato.
- **Qué debe salir:** debajo de los precios, **«Para Hacienda»**, con lo que es y sus dos IVA, y
  **«Cambiar»**. Cámbialo, pulsa **«Elegir»**: sale **«Guardado»**. Abajo, en **Historial**, una
  línea «Para Hacienda: … → …».
- **Con el móvil**, lo mismo: que nada se salga ni se corte.

## 8 · Lo que no debe cambiar

- **Cobra algo en la caja de IKATZ** (una mesa o una venta rápida). **Qué debe salir:** el ticket
  igual que ayer, con el IVA de siempre. **Si cambia algo del ticket, dímelo**: esta parte no lo toca.

---

**Si todo va bien**, dímelo y sigo con **la 1 · 2 · El IVA por modo** (cada línea del cobro con su tipo
según se tome en el local o se lleve).
