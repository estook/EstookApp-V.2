# Pasos de «Los tipos de bebida» (0190, la parte 2)

> **Para qué es esto:** poner en producción la parte 2 de la
> [0190](../decisiones/0190-la-carta-en-su-sitio-y-a-domicilio.md) y probarla en IKATZ. **Trae la
> migración 0166** (a cada sección de la carta, lo que es para Hacienda y si sale al final) **y cambia la
> API**. No trae caja nueva.
>
> **Qué cambia:**
>
> 1. **Bebidas, por tipos.** Cada tipo (Cervezas, Refrescos, Cafés…) en su tarjeta, con **cuándo sale**
>    («con la comida» o «al final») y **lo que es para Hacienda**. Cada bebida cambia de tipo con un toque.
> 2. **«Lo que deja» ya no es una pestaña**: cada bebida dice en su fila su coste, su precio y lo que te
>    deja. **El pan y la burrata ya no salen** en Bebidas.
> 3. **«Tipos de bebida»**, en el «⋯» de Bebidas: los tuyos, los de serie para añadir de un toque, y uno
>    nuevo.
> 4. **Canales sale de la Carta**: la comisión y el envase de Uber Eats y Glovo se ponen en **Estook TPV ›
>    Ajustes › Integraciones**. En su sitio entra **Carta online**, con el QR y la carta que subiste.
> 5. **«Monta tus bebidas» del TPV sigue como hoy**: pasa a ser la misma pantalla en la parte 3.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«Los tipos de bebida (0190, parte 2)»**.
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

- **Qué debe salir:** que aplica **la 0166** (`0166_los_tipos_de_bebida`) sin errores.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar
```

- **Qué debe salir:** **166 de 166** migraciones.
- **Si falla:** copia el mensaje entero y pásamelo. No sigas.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Si sale en rojo:** ábrelo, copia el último mensaje en rojo y pásamelo.

## 5 · La barra de la Carta

- **Dónde:** en Estook (el ordenador), **Carta**.
- **Qué debe salir debajo de Carta:** **Comida**, **Bebidas**, **Menús** (si tu local da menús) y
  **Carta online**. **Canales ya no está.**
- **Carta online:** arriba, **El QR de tu carta**; debajo, **La que subiste** (la carta en PDF o fotos).
- **En Ajustes › Tu local › Tu carta** quedan tus menús y un botón, **«El QR y la carta que subiste, en
  Carta online»**, que te lleva allí.

## 6 · Bebidas, por tipos

- **Dónde:** **Carta › Bebidas**.
- **Qué debe salir:** arriba, una fila con **Todas** y el nombre de cada tipo (tus secciones de bebidas).
  Debajo, una tarjeta por tipo con su dibujo, «Barra · con la comida» o «Barra · al final», y sus bebidas
  en una tabla: **Bebida · Coste · Precio · Te deja**.
- **Pulsa un tipo de arriba:** solo se ve ese. **Todas** los vuelve a enseñar.
- **Lo que deja:** busca la **Fanta**. Con un coste de **0,72 €** y un precio de **2,50 €**, «Te deja»
  dice **1,55 €** (2,50 € sin el 10 % son 2,27 €; menos 0,72 €).
- **El pan y la burrata** no salen en Bebidas: siguen en Comida.
- **Si «Te deja» sale con «—»:** la bebida no tiene coste (no está unida al almacén). Es normal.

## 7 · Cambiar una bebida de tipo

- **Dónde:** en la fila de una bebida, el botón de la flecha (**«Cambiar de tipo»**).
- **Qué hacer:** se abre «¿De qué tipo es…?»; el suyo dice **Ahora**. Toca otro tipo: se cambia al
  momento.
- **Qué debe salir:** la bebida pasa a la tarjeta de su tipo nuevo. Vuelve a dejarla donde estaba.

## 8 · Tipos de bebida

- **Dónde:** **Carta › Bebidas** → **«⋯»** → **Tipos de bebida**.
- **Qué debe salir:** una fila por cada tipo tuyo, con su dibujo, su nombre y **dos pastillas**: **lo que
  es para Hacienda** («Sin alcohol», «Con azúcar» o «Con alcohol») y **cuándo sale** («Con la comida» o
  «Al final»). Debajo, **De serie**: los que aún no tienes (por ejemplo, «Licores y chupitos»), y la caja
  naranja de **Nuevo tipo**.
- **Prueba:** toca la pastilla de Hacienda de tu tipo de cervezas hasta que diga **Con alcohol** (cada
  toque pasa a la siguiente). Detrás, la tarjeta de Cervezas dice **«Con alcohol»** al momento.
- **Prueba:** toca **«Con la comida»** de un tipo: pasa a **«Al final»**, y su tarjeta dice «Barra · al
  final». Vuelve a tocarla para dejarlo como estaba.
- **Prueba:** pulsa uno **de serie** (por ejemplo, «Licores y chupitos»): aparece en tus tipos, vacío. Si
  no lo quieres, pulsa su lápiz en la tarjeta → **Borrar la sección**.
- **Lo que hace «para Hacienda»:** las bebidas de ese tipo lo toman, **salvo las que ya tienen lo suyo
  elegido** en su ficha. Y algo con alcohol seguro (un carajillo entre los cafés) **sigue siendo con
  alcohol**, y su fila lo marca.

## 9 · Uber Eats y Glovo, en Estook TPV

- **Dónde:** en la caja de IKATZ, **Ajustes del TPV** → **Integraciones** → la tarjeta de **Uber Eats**
  (sale porque la tienda de prueba está conectada).
- **Qué debe salir:** debajo de «Aceptar solos», **«Lo que se lleva Uber Eats»** con **30 %**, y
  **«Envase por pedido»** vacío.
- **Prueba:** pon **25** en la comisión y **0,20** en el envase; pulsa fuera de la casilla para que se
  guarde.
- **Comprueba en Estook:** **Carta › Comida**, abre un plato con precio en Uber Eats: debajo dice
  «Uber Eats se lleva…: te quedan…», ahora con **el 25 % más 0,20 €** (de 10,00 €, se lleva 2,70 €).
  Después, vuelve a poner **30** y deja el envase vacío.
- **Glovo** sale igual cuando su tienda esté conectada.

## 10 · «Monta tus bebidas», como hoy

- **Dónde:** en la caja, **Ajustes del TPV** → **Productos** → **Monta tus bebidas**.
- **Qué debe salir:** lo mismo que antes. **Si ya está la parte 3** (la prueba 68), el botón se llama
  **Bebidas** y es la misma pantalla que en Estook: se prueba allí, en su paso 12.

## 11 · En el móvil

- **Dónde:** Estook en el iPhone, **Carta › Bebidas**.
- **Qué debe salir:** los tipos de arriba se deslizan de lado; cada tarjeta, a todo lo ancho, y nada se
  sale de la pantalla.

**Si algo no sale como aquí:** haz una foto de la pantalla y dime el número del paso.
