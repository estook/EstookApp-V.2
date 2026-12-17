# Pasos de «Uber Eats en Carta online» (M29 · 2, la 0192)

> **Para qué es esto:** poner en producción la [0192](../decisiones/0192-m29-2-uber-eats-en-carta-online.md)
> y probarla en IKATZ con la tienda de prueba de Uber («Estook Test Restaurant»). **Trae la migración
> 0168** (la carta en Uber, el horario y los tramos de Google) **y cambia la API**. No trae caja nueva:
> Estook TPV se actualiza solo al publicarse.
>
> **Qué cambia:**
>
> 1. **Carta › Carta online** tiene dos pestañas: **Tu QR y tu web** y **Uber Eats** (esta, solo con la
>    tienda conectada).
> 2. En **Uber Eats**: qué platos van, a cuánto (la regla, o un precio fijo en naranja), lo que te queda,
>    su IVA y **«Subir a Uber Eats»**. La primera vez, **«Trae tu carta de Uber Eats»**.
> 3. **Lo agotado** en Estook o en la caja se agota en Uber al momento.
> 4. **El horario en Uber**, en Estook TPV › Ajustes › Integraciones, en la tarjeta de Uber Eats.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«M29 · 2 · Uber Eats en Carta online (0192)»**.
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

- **Qué debe salir:** que aplica **la 0168** (`0168_la_carta_en_uber`) sin errores.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar
```

- **Qué debe salir:** **168 de 168** migraciones (si la 0167 de los tres caminos ya estaba).
- **Si falla:** copia el mensaje entero y pásamelo. No sigas.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Si sale en rojo:** ábrelo, copia el último mensaje en rojo y pásamelo.

## 5 · El horario en Uber (en la caja)

- **Dónde:** en la caja de IKATZ, **Ajustes** → **Integraciones** → la tarjeta **Uber Eats**.
- **Qué debe salir:** una fila nueva, **«Horario en Uber»**, plegada, con un resumen a la derecha.
- Tócala: se despliega con **«Usar el horario de Google»** y los siete días.
- **Ojo, en IKATZ:** su ficha de Google está unida a un Burger King. **Apaga «Usar el horario de
  Google»** y pon el horario a mano: en cada día, **«+ Abrir»** abre el día (de 13:00 a 16:00) y
  **«+ Turno»** añade la cena; cambia las horas tocándolas. **«Abierto»** cierra el día entero.
- **Qué debe salir:** el resumen de arriba cambia al momento («Mar a dom 13:00–16:00 · 20:00–23:30»…).
- **Si no se guarda:** copia el aviso que salga.

## 6 · La primera vez: traer la carta de Uber

- **Dónde:** en Estook (el ordenador), **Carta** → **Carta online** → la pestaña **Uber Eats**.
- **Qué debe salir:** la hoja **«Trae tu carta de Uber Eats»**.
  - **Si la tienda de prueba tiene platos:** salen a la izquierda y, a la derecha, con cuál de tu carta
    se juntan. Los que salen en **ámbar**, míralos y elige el bueno; **«+ Crear en Estook»** crea el
    plato. Pulsa **«Traer N platos»**.
  - **Si no tiene ninguno:** pulsa **«Empezar de cero»**: tu carta de Estook va entera.
- **Qué debe salir:** la lista de tu carta por secciones, cada plato con su interruptor.

## 7 · La lista

1. **Apaga un plato que no viaja bien** (un chuletón): sale **«Fuera»** y su precio en gris.
2. **Escribe un precio fijo** en un plato: toca su precio en **«En Uber»**, escribe, por ejemplo,
   **13,50** y pulsa Intro. **Qué debe salir:** el precio **en naranja**. Si lo borras, vuelve a la regla.
3. En **«Precio en Uber»** (a la derecha), elige **+ 15 %** y **a 0,10 €**. **Qué debe salir:** los
   precios que no son fijos suben (un plato de 9,50 € pasa a 10,90 €).
4. Debajo de cada precio, **«te quedan X €»**: el precio menos la comisión de Uber (la que dice «Uber se
   lleva un 30 % · se cambia en Estook TPV»).
5. Una bebida con alcohol dice **«Se sube marcada con alcohol»**; un plato sin foto, **«Falta la foto»**.

## 8 · Subir a Uber Eats

- Pulsa **«Subir a Uber Eats»** (arriba, con el número de cambios).
- **Qué debe salir:** la hoja con cada cambio (nuevo, precio, sale, el horario) → pulsa **«Subir ahora»**.
- **Qué debe salir después:** arriba, **«Subida hoy a las HH:MM»**, y los platos, **«Subido»**.
- **Para comprobarlo en Uber:** entra en la web de Uber Eats Manager con la cuenta de la tienda de prueba
  (la de tu gestor de contraseñas) y mira el menú: tus platos, tus precios y tu horario. **Solo mira: no
  cambies nada allí**, que Estook sustituye la carta al subir.
- **Si sale un aviso rojo:** cópialo entero y pásamelo.

## 9 · Lo agotado, al momento

- En la caja, **Agotados**: agota un plato que esté en Uber.
- **Qué debe salir:** en Estook, Carta online › Uber Eats, ese plato **«Agotado»**; en Uber Eats Manager,
  agotado en unos segundos.
- Quítalo de Agotados: en Uber vuelve a venderse.

## 10 · En el móvil

- Abre Estook en el móvil → **Carta** → **Carta online** → **Uber Eats**.
- **Qué debe salir:** cada plato en una fila, con su precio, su estado y su interruptor; nada cortado ni
  fuera de su sitio.

## 11 · El correo de las ofertas a Uber (antes del 18-dic)

En el caso abierto con Uber, añade estas dos preguntas (las ofertas no se programan hasta saberlo):

> 3. Promotions API: which OAuth scope must our app have approved to call
>    `POST /v1/delivery/stores/{store_id}/promotion`? The reference only says "ensure your application's
>    scopes are approved". Can it be enabled for our Client ID and the test store?
>
> 4. When an order uses a BOGO promotion created through the API, how does it appear in Get Order? Do we
>    receive `payment.payment_detail.promotions.details[]` (with `discount_items` and
>    `promo_funding_splits`), or does that need to be enabled for our app?

**Cuando contesten**, pásame su respuesta.
