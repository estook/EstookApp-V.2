# Pasos de «Los tres caminos» (0190, la parte 3)

> **Para qué es esto:** poner en producción la parte 3 de la
> [0190](../decisiones/0190-la-carta-en-su-sitio-y-a-domicilio.md) y probarla en IKATZ. **Trae la
> migración 0167** (la dosis de café de la casa, junto a las de las copas) **y cambia la API**. No trae
> caja nueva: Estook TPV se actualiza solo al publicarse.
>
> **Qué cambia:**
>
> 1. **«Añadir bebida», por tres caminos**: **Del almacén** (con su ración), **Combinado** (la botella, la
>    dosis y con qué se pide) y **Elaborada** (los cafés, las infusiones y «Crea la tuya»).
> 2. **Una copa cuesta lo que es**: la dosis más lo que cuesta de media el refresco.
> 3. **«Monta tus bebidas» pasa a ser la misma pantalla**: en la caja, Ajustes del TPV › Productos ›
>    **Bebidas** es lo mismo que Carta › Bebidas en Estook.
> 4. **«Dosis de las copas · 50 ml»**, en el pie de «Tipos de bebida».

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«Los tres caminos (0190, parte 3)»**.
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

## 3 · Migrar la base

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica **la 0167** (`0167_los_tres_caminos`) sin errores.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar
```

- **Qué debe salir:** **167 de 167** migraciones.
- **Si falla:** copia el mensaje entero y pásamelo. No sigas.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Si sale en rojo:** ábrelo, copia el último mensaje en rojo y pásamelo.

## 5 · Los tres caminos

- **Dónde:** en Estook (el ordenador), **Carta › Bebidas** → **Añadir bebida** (arriba a la derecha).
- **Qué debe salir:** una hoja, **«Añadir bebida»**, que pregunta **«¿Cómo se sirve?»**, con tres
  tarjetas de colores: **Del almacén** (azul), **Combinado** (morada) y **Elaborada** (marrón).
- **Si en vez de eso sale un aviso** de que «lo hace quien puede cambiar las dos»: tu usuario no puede
  cambiar la Carta o Escandallos. En IKATZ, con tu cuenta, no debería salir.

## 6 · Del almacén: una caña

- **Qué hacer:** pulsa **Del almacén** y busca una bebida que tengas, por ejemplo **la cerveza de barril**.
- **Qué debe salir:** sus raciones (**Caña · 200 ml**, **Doble**, **Jarra** y **Otra**), con la caña ya
  elegida; el **Nombre** («Caña») y el **Precio en sala**. Escribe **2,00**.
- **Abajo:** lo que cuesta, lo que es sin IVA y **lo que te deja**, con su tanto por ciento. **Ya
  puesto**: dice el producto del almacén y su tipo (Cervezas).
- Pulsa **Guardar bebida**. **Qué debe salir:** la hoja se cierra y la caña está en su tipo, Cervezas.
- **Si ya tenías la caña**, elige otra ración (la jarra) para no repetirla.

## 7 · Del almacén: una que no está

- **Qué hacer:** **Añadir bebida** → **Del almacén**, y escribe un nombre que no tengas, por ejemplo
  **Mahou Tostada**.
- **Qué debe salir:** **«Darlo de alta: «Mahou Tostada»»**. Púlsalo: pide **cómo viene** (elige **Lata o
  botellín**) y **Lo que te cuesta cada una** (escribe **0,60**).
- Pon el precio en sala (**2,50**) y **Guardar bebida**.
- **Comprueba:** en **Almacén › Productos** está la Mahou Tostada; desde ahora se descuenta al venderla.
  Si no la quieres, quítala de la Carta y del Almacén después.

## 8 · Combinado: un ron con cola

- **Qué hacer:** **Añadir bebida** → **Combinado** → elige una botella (por ejemplo, **un ron**).
- **Qué debe salir:** **Dosis** con **50 ml · la de la casa** elegida; el **Precio en sala** (escribe
  **8,00**); y **«Con qué se pide · lo elige el cliente en el TPV»**, con tus refrescos marcados y **Solo, con hielo** sin marcar. Marca o desmarca lo que quieras.
- **El coste, abajo:** la dosis, **más lo que cuesta de media el refresco** (si la Coca-Cola cuesta 0,60
  € y la tónica 0,80 €, suma 0,70 €).
- Pulsa **Guardar bebida**. Sale en **Copas y cócteles**, con el nombre de la botella.

## 9 · El ron con Coca-Cola, en la caja

- **Dónde:** en la caja de IKATZ, una mesa → el ron que acabas de crear.
- **Qué debe salir:** **«¿Con qué?»** con tus refrescos. Toca **Coca-Cola**: va al pedido con su precio.
- **Si no lo ves en la caja:** lo añadido en Estook llega como siempre, por **«Nuevos en la carta»**
  (Ajustes del TPV › Productos). O ve al paso 12 y toca el ron en **Bebidas**: se pone en el TPV.

## 10 · Elaborada: los cafés

- **Dónde:** **Añadir bebida** → **Elaborada**.
- **Qué debe salir:** arriba, **Kilo de café**, **Litro de leche** y **Dosis por café** (7 g). Si el
  café y la leche ya están en tu almacén, salen con su precio y una nota verde; si no, escríbelos.
- **La tabla:** **Marca los que vendes · Coste · Precio · Te deja**. Los que ya tienes en la carta dicen
  **Ya en tu carta**. Marca uno que no tengas (por ejemplo, el **Bombón**), escribe su precio y pulsa
  **Guardar 1 café**.
- **Comprueba:** sale en **Cafés e infusiones**. Su fila dice su coste.
- **«Crea la tuya»** (abajo a la izquierda): un batido o una limonada, con lo que lleva del almacén.

## 11 · La dosis de las copas

- **Dónde:** **Carta › Bebidas** → **«⋯»** → **Tipos de bebida** → abajo, **Dosis de las copas · 50 ml**.
- **Qué debe salir:** **La copa de la casa** (50 ml) y **La copa de vino** (150 ml). Cámbiala a **60** y pulsa
  **Guardar las dosis**: el botón dice **«Dosis de las copas · 60 ml»**. Lo que ya está montado no cambia; vale para lo
  que añadas después. **Déjala como estaba.**

## 12 · Bebidas en la caja

- **Dónde:** en la caja, **Ajustes del TPV** → **Productos** → **Bebidas** (antes «Monta tus bebidas»).
- **Qué debe salir:** **la misma lista que en Estook**, por tipos, con la caña, la Mahou, el ron y el
  café de antes. Arriba, **Dosis de las copas** y **Añadir bebida**, que abre la misma hoja.
- **Toca una bebida:** se abre su botón (el precio, sus opciones y «Quitar del TPV»).
- **Añade una desde aquí** (por ejemplo, otra ración): entra en el TPV en ese momento, en la página de su
  tipo.

## 13 · En el móvil

- **Dónde:** Estook en el iPhone, **Carta › Bebidas** → **Añadir bebida**.
- **Qué debe salir:** la hoja a todo lo ancho; en los cafés, la tabla cabe sin salirse.

**Si algo no sale como aquí:** haz una foto de la pantalla y dime el número del paso.
