# Pasos de «La Carta en cuatro» y de la Mahou Roja (0190)

> **Para qué es esto:** poner en producción las dos primeras piezas de la
> [0190](../decisiones/0190-la-carta-en-su-sitio-y-a-domicilio.md) y probarlas en IKATZ. **No traen
> migración ni caja nueva.** Son **dos PR**, y se fusionan **en este orden**:
>
> 1. **«Las bebidas por su categoría»**: la Mahou Roja va a «Cervezas» en «Monta tus bebidas».
> 2. **«La Carta en cuatro»**: la Carta partida en Comida, Bebidas y Menús, con «⋯ · Análisis · Nuevo
>    plato» arriba.
>
> **Qué cambia:**
>
> 1. **La Mahou Roja, a Cervezas.** «Monta tus bebidas» ya no adivina por el nombre: manda la categoría
>    del almacén (Cervezas, Refrescos, Aguas…) y, si no la tiene, la marca. Al dar de alta una bebida a
>    mano en el almacén, la categoría sale propuesta por la marca.
> 2. **La Carta, en apartados**: **Comida**, **Bebidas** y **Menús** en la barra. **Canales** sigue
>    hasta la parte 2, que lo pasa a Estook TPV › Integraciones y pone **Carta online** en su sitio.
> 3. **Arriba, «⋯ · Análisis · Nuevo plato»**, como en la maqueta. En «⋯», **Importar tu carta**,
>    **Añadir varios platos** y **Nueva sección**. **«Desde el almacén» ya no está en Comida** (un plato se
>    une al almacén en su ficha): está en **Bebidas**, para lo que se vende tal cual.
> 4. **Análisis ya no está en la barra**: es el botón de arriba. Abre el equilibrio y tu zona de **lo que
>    eliges: Comida, Bebidas o Todo**, y «‹ Comida» vuelve a la carta.

---

## 1 · Fusionar las dos PR, en orden

- **Dónde:** en GitHub, primero la PR **«Las bebidas por su categoría: la Mahou Roja, a Cervezas»** y,
  cuando esté dentro, la PR **«La Carta en cuatro»**.
- **Qué debe salir antes de cada una:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- En cada una, pulsa **Merge pull request** → **Confirm merge**.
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
  casilla escribe **desplegar** (no «publicar»: con otra palabra se para sin hacer nada).
- **Qué debe salir:** el **círculo verde**.

## 4 · La Mahou Roja, en Cervezas

- **Dónde:** en la caja de IKATZ, **Ajustes del TPV** → **Productos** → **Monta tus bebidas**.
- **Qué debe salir:** la **Mahou Roja** en el grupo **«van a Cervezas»**, no en «van a Bebidas». Lo
  mismo cualquier cerveza que esté en la categoría **Cervezas** del almacén.
- **Y en el almacén:** **Añadir producto**, escribe «Estrella Galicia» y di que es **una bebida**: la
  categoría **Cervezas** sale ya marcada. Puedes cancelar sin guardarlo.
- **Si sigue en «Bebidas»:** mira en el Almacén en qué categoría está la Mahou Roja y dímelo.

## 5 · La Carta, en apartados

- **Dónde:** en Estook (el ordenador), **Carta**.
- **Qué debe salir en la barra de la izquierda, debajo de Carta:** **Comida**, **Bebidas**, **Menús**
  (si tu local da menús) y **Canales**. **Análisis ya no está.**
- **Comida**: arriba pone «Carta» en pequeño y **«Comida»** en grande. Solo salen las secciones de
  comida (Entrantes, Principales…).
- **Bebidas**: solo las secciones de bebidas (Refrescos, Cervezas, Vinos…). Una sección va donde van la
  mayoría de sus platos: si en «Cervezas» tienes unas patatas, siguen con las cervezas.
- **En el móvil**, abajo: **Apps** y los apartados. **Nada de «Apps» arriba.**
- **Si una sección sale en el sitio que no es:** dime cuál, y qué platos tiene.

## 6 · Los botones de arriba

- **En Comida**, arriba a la derecha: **«⋯»**, **«Análisis»** y **«Nuevo plato»**.
- Toca **«⋯»**: salen **Importar tu carta**, **Añadir varios platos** y **Nueva sección**. **«Desde el
  almacén» no sale.**
- **En Bebidas**: **«⋯»**, **«Análisis»** y **«Añadir bebida»**. En su «⋯» sí está **«Desde el almacén»**
  (lo que se vende tal cual: un refresco, una botella).
- **Si falta algún botón o sale otro:** hazme una captura.

## 7 · Análisis

- **En Comida**, toca **«Análisis»**: se abre el **equilibrio** de la comida, con **Equilibrio · Tu
  zona** arriba y, a la derecha, **Comida · Bebidas · Todo** con **Comida** marcado.
- Toca **Bebidas**: el equilibrio de las secciones de bebidas. **Todo**: el de toda la carta, como antes.
- Ve a **Tu zona**: lo que elegiste sigue marcado.
- Toca **«‹ Comida»** (arriba a la izquierda): vuelves a Carta › Comida.
- **Desde Bebidas**, «Análisis» abre con **Bebidas** marcado, y el botón de volver dice **«‹ Bebidas»**.
- **Si algo no cuadra:** dime qué ves y en qué paso.

## 8 · Lo que deja cada bebida (el arreglo del 16-dic)

> Lo viste tú el 16-dic: en **Carta › Bebidas › Lo que deja** salían cifras como **«−3070 %»**. La cuenta
> trataba el coste como si viniera en tanto por uno y venía en tanto por ciento
> ([lección 337](../lecciones.md)). **Solo cambia la web**: ni API ni migración.

- **Dónde:** en GitHub, la PR **«Lo que deja cada bebida, bien contado»**. Con las tres comprobaciones en
  verde, **Merge pull request** → **Confirm merge**. La web se publica sola en unos minutos
  (**Actions** → **Publicar**, con su círculo verde).
- **Después**, en Estook: **Carta** → **Bebidas** → **Lo que deja**. Recarga la página si la tenías abierta.
- **Qué debe salir:** porcentajes entre 0 y 100. La **Fanta de naranja** (0,72 € de coste, 2,50 € de
  precio) deja un **68 %** (el precio sin IVA es 2,27 €). Una bebida que cuesta más de lo que se cobra sale
  en negativo, en pocas cifras.
- **Si sigue saliendo algo como «−3070 %»:** espera a que acabe «Publicar», recarga y, si sigue, hazme una
  captura.
