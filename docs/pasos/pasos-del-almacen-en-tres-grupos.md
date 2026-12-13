# Pasos de «El almacén» (el IVA de cada plato · 1 · 3, 0185)

> **Para qué es esto:** poner en producción la tercera parte del IVA de cada plato
> ([0185](../decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 11) y
> probarla en IKATZ. Trae **una migración** (la 0165), la API y el Almacén de Estook. **En este orden**:
> fusionar, migrar, desplegar.
>
> **Qué cambia:**
>
> 1. **El almacén, en tres grupos**: cada categoría es de **Comida**, **Bebida** u **Otro artículo**. Las
>    bebidas pasan de dos categorías a siete (Aguas, Refrescos, Zumos, Cervezas, Vinos y cava, Licores y
>    destilados, y Café e infusiones), y tus productos de «Bebidas sin alcohol» y «Bebidas con alcohol» se
>    reparten solos. Lo que Estook no reconoce **se queda donde estaba**.
> 2. **«Añadir producto», en tres pasos**: Qué es · Cómo lo compras · Lo que tienes. Hace lo mismo que
>    antes, ordenado.
> 3. **Lo dado de alta a mano ya no cuenta como comida**: un ron propone el 21 % de compra; el aceite de
>    oliva, el pan, la leche o la fruta, el 4 %; la lejía, «Otro artículo».
>
> **Qué NO cambia:** nada de lo vendido ni de lo que ya tienes apuntado (cantidades, precios, proveedores).

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«El IVA de cada plato · 1 · 3 · El almacén (0185)»**.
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

## 3 · Migrar la base (la 0165)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica **la 0165** (`el_almacen_en_tres_grupos`) y nada en rojo. Después,
  **165 de 165**.
- **Si sale algo en rojo:** no sigas; cópiame lo que pone.

## 4 · Desplegar la API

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

## 5 · Tus bebidas, en su sitio

- **Dónde:** en Estook (`estook.com/app/`), con IKATZ, **Almacén** → **Productos**. Arriba, el filtro
  **«Todas las categorías»**.
- **Qué debe salir:** en la lista de categorías, **Aguas, Refrescos, Zumos, Cervezas, Vinos y cava,
  Licores y destilados** (y Café e infusiones, si ya la tenías). Tus cervezas, en **Cervezas**; tus aguas, en **Aguas**; tus
  refrescos, en **Refrescos**.
- **«Bebidas sin alcohol» o «Bebidas con alcohol»** solo siguen si dentro quedó algo que Estook no supo
  repartir (una kombucha, por ejemplo). Mira qué es y muévelo tú desde su ficha si quieres.
- **Si una bebida está en un sitio que no es** (una cerveza en Aguas): dime su nombre exacto.

## 6 · Un producto del catálogo

- **Dónde:** Almacén → Productos → **«Añadir producto»**.
- **Qué debe salir:** la ventana **«Un producto nuevo»** con una barra de tres trozos arriba: **1 Qué es ·
  2 Cómo lo compras · 3 Lo que tienes**.
- Escribe **«Cerveza de barril»** y elige **«Cerveza de barril»** de la lista **«Del catálogo · vienen
  rellenos»**.
- **Qué debe salir:** una línea verde «Del catálogo: …»; en **¿Qué es?**, **Bebida** marcada; la categoría
  **Cervezas**; en **Para Hacienda**, **«Con alcohol»** con **IVA 21 %**; y en **Quién lo usa**, **Sala**.
- **Siguiente.** Paso 2: **Por litros** y **En envase · Barril** de 30 l, ya puestos. Escribe el precio del
  barril (por ejemplo, **66**). **Qué debe salir:** «Sale a **2,20 €** el litro sin IVA».
- **Siguiente.** Paso 3: **Cuánto hay ahora** con **−** y **+**, y al lado la medida. Cambia la medida a
  **barriles**: se puede poner **1,5** (medio barril abierto). Debajo sale la otra cuenta.
- **Guardar el producto.** **Qué debe salir en la lista:** la cerveza con lo que pusiste y **2,20 €/l**.

## 7 · Una bebida a mano

- **Añadir producto** → escribe **«Ron Brugal añejo»**. **No elijas nada de la lista** (si sale algo del
  catálogo, ignóralo).
- **Qué debe salir:** **Bebida** marcada y, en **Para Hacienda**, **«Con alcohol» · IVA 21 %**. **Antes
  de este arreglo salía como comida, al 10 %.**
- Elige la categoría **Licores y destilados** y sigue hasta **Guardar**.
- **Si sale «Comida» o el 10 %:** dímelo.

## 8 · El 4 % y «Cambiar»

- **Añadir producto** → **«Aceite de oliva de la almazara»** → marca **Comida**.
- **Qué debe salir en Para Hacienda:** **«Básico sin elaborar» · IVA 4 %**, «Es aceite de oliva».
- Pulsa **«Cambiar»**: salen los tipos de comida con un ejemplo y su IVA. Elige **Alimento**: pasa al
  **10 %** y dice **«Elegido por ti»**. Lo que eliges tú manda.
- No hace falta guardarlo: **Dejarlo** (o la ×) cierra sin crear nada.

## 9 · Algo que no se come

- **Añadir producto** → **«Lejía con detergente»** (sin elegir nada de la lista).
- **Qué debe salir:** **Otro artículo** marcado, **«Otro artículo» · IVA 21 %** y, en **Quién lo usa**,
  **Limpieza** con la línea «Limpieza no lleva categorías, como hoy…». Toca **Sala**: salen sus categorías.
- **Una categoría nueva:** toca **«+ Otra»**, escribe un nombre y **«Crear y usarla»**: queda marcada y,
  después, sale con las demás de su grupo.

## 10 · En el móvil

- Repite el paso 6 en el móvil. **Qué debe salir:** los tres pasos se ven enteros, **nada se sale por los
  lados**, y abajo **Siguiente** o **Guardar el producto** ocupa el ancho con la flecha **←** para volver.
- **Si algo se corta:** mándame una captura.

---

**Lo que decidió la IA** (0185, apartado 11, del 21 al 27): el barril del catálogo se sigue contando en
mililitros (se pasa a litros o a barriles en el desplegable), la razón que sale en «Para Hacienda», el icono
de «Con alcohol», Limpieza solo para «Otro artículo», que «¿Qué es?» lo toques tú si Estook no lo sabe, las
dos líneas de ayuda que se quedan y «Precio del barril». Si algo no te cuadra, dímelo.
