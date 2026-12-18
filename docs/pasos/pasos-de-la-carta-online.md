# Pasos de «La carta online» (M12, la 0194)

> **Para qué es esto:** poner en producción la [0194](../decisiones/0194-la-carta-online.md) y probarla en
> IKATZ. **Trae la migración 0170** (lo que elige cada local para su carta online) **y cambia la API y la
> app**. No trae caja nueva.
>
> **Qué cambia:**
>
> 1. **Carta › Carta online**, como la maqueta: tu enlace y tu QR, qué abre el QR y qué se enseña, los
>    botones con su interruptor, **Para llevar** con el envío y el pedido mínimo, y **cuatro diseños** con la
>    vista al momento.
> 2. **La carta que ve tu cliente** (`estook.com/carta/ikatz`): tus platos con los precios de la sala, en el
>    idioma de su móvil, con lo agotado al momento y el filtro de alérgenos y dietas.
> 3. **La carta en inglés**: la traduce Fogón y tú la corriges.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«La carta online (0194)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.
- **Importante:** la migración 0170 viaja **dentro** de esta PR. El orden es siempre **fusionar → traer
  `main` → migrar → desplegar**.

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

- **Qué debe salir:** que aplica **la 0170** (`0170_la_carta_online`) sin errores.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar
```

- **Qué debe salir:** **170 de 170** migraciones.
- **Si falla:** copia el mensaje entero y pásamelo. No sigas.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**. (Si no desplegaste la de los avisos al momento, la #293, va
  también en este despliegue.)
- **Si sale en rojo:** ábrelo, copia el último mensaje en rojo y pásamelo.

## 5 · Abrir Carta online

- **Dónde:** en Estook, en el ordenador, con IKATZ → **Carta** → **Carta online**.
- **Qué debe salir:** arriba **«Tu enlace y tu QR»**; debajo **«Qué se enseña»**, **«Los botones»** y
  **«Diseño»**; y **a la derecha, un teléfono con tu carta**, tal cual la verá tu cliente.
- **Si tenías una carta subida** (PDF o fotos), el QR la sigue abriendo: en «Qué se enseña», pulsa **«La
  carta de Estook»** para enseñar tus platos.
- **Si sale la pantalla de antes** (solo el QR): la API no está desplegada o la base sin migrar; dímelo.

## 6 · Qué se enseña

1. Apaga el interruptor de una sección (por ejemplo, **Postres**).
2. **Qué debe salir:** en el teléfono de la derecha, **Postres desaparece al momento**.
3. Vuelve a encenderla.

## 7 · El diseño

1. En **Diseño**, pulsa **Desenfadada**, **Con fotos**, **Clásica** y **De noche**, uno tras otro.
2. **Qué debe salir:** el teléfono cambia al momento. En **De noche**, las bebidas van primero.
3. **Deja el que más te guste**: es el que verá tu cliente.

## 8 · Para llevar

1. En **Los botones**, enciende **Para llevar**, escribe **2** en **Envío** y **20** en **Mínimo**.
2. **Qué debe salir:** se quedan en **2,00 €** y **20,00 €**, y **al final de la carta**, en pequeño:
   **«Para llevar · Envío a domicilio 2 € · Pedido mínimo 20 €»**.
3. Si IKATZ no reparte, apágalo.

## 9 · El inglés

1. En **Qué se enseña**, pulsa **«Inglés · Revisar»**.
2. **Qué debe salir:** la hoja **«La carta en inglés»**, con el castellano a la izquierda y el inglés a la
   derecha. Si Fogón está encendido, **traduce solo lo que falta** (un crédito por cada 40 textos).
3. Corrige uno a tu gusto y pulsa **Guardar**.
4. En el teléfono de la derecha, pulsa **ES · EN** arriba: **sale tu corrección**.

## 10 · En el móvil de un cliente

1. Con tu móvil, **escanea el QR** (o abre `estook.com/carta/ikatz`).
2. **Qué debe salir:** tu carta con el diseño elegido y **los precios de la sala**. Abajo, **«Alérgenos y
   dietas»**: marca **Gluten** y mira que se van los platos que lo llevan.
3. Si tu móvil está en inglés, la carta sale en inglés.

## 11 · Lo agotado, al momento

1. Deja la carta abierta en el móvil.
2. En la caja de IKATZ, marca un plato como **agotado**.
3. **Qué debe salir:** **en unos 20 segundos**, sin recargar, el plato sale apagado con **«Agotado hoy»**.
4. Quítale el agotado al acabar.

## 12 · En el móvil de Estook

1. Abre Estook en tu móvil → **Carta** → **Carta online**.
2. **Qué debe salir:** «Qué se enseña» y «Los botones» plegados, y abajo el botón naranja **«Ver tu carta»**.
3. Púlsalo: **tu carta a pantalla completa**, con la barra **«Así la ve tu cliente»** y **«Cerrar»**.

## 13 · Dime

- Si **la letra de la Clásica** te gusta como sale (la del sistema, parecida a la de la maqueta) o prefieres
  que Estook sirva la de la maqueta (Cormorant Garamond, libre y gratis, como ya hace con Montserrat).
- Y **mira lo que decidió la IA** en la [0194](../decisiones/0194-la-carta-online.md), apartado 4.
