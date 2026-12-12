# Pasos de Uber Eats, los pedidos (M29 · 1 · 2, 0183)

> **Para qué es esto:** poner en producción lo de la
> [0183](../decisiones/0183-m29-1-2-uber-eats-los-pedidos.md) y probarlo. Trae la migración 0161, la
> API, Estook TPV y la app. **En este orden**: fusionar, migrar, desplegar. Los pasos 1 a 6 se hacen ya;
> **del 7 en adelante hace falta la tienda de prueba** que pediste a Uber.
>
> **Importante:** mientras `UBER_ENTORNO` no diga `real`, Estook habla con las **pruebas** de Uber.
> **No conectes la tienda de verdad de IKATZ**: solo un programa acepta los pedidos de una tienda, y si
> hoy los aceptas con otro, dejaría de hacerlo ese.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«M29 · 1 · 2 · Uber Eats, los pedidos (0183)»**.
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

## 3 · Migrar la base (la 0161)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0161** (`uber_eats_los_pedidos`), y nada en rojo.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar-api
```

- **Qué debe salir:** todo en verde. Si dice algo del reloj de Uber, cópiame lo que pone.

## 5 · La caja, sin conectar todavía

- **Dónde:** en la caja de IKATZ, arriba, **«Para llevar»**.
- **Qué debe salir:** arriba, Glovo y Just Eat con «Próximamente» y **Uber Eats con «Sin conectar»** en
  rojo; en **Nuevos**, el logo de Uber Eats, «Los pedidos de Uber Eats, aquí», los tres pasos y el
  botón **«Conectar Uber Eats»**. Los pedidos del local siguen igual.
- **Si sale «Próximamente» en Uber Eats:** la API no ve las claves de Uber. Mira en Supabase que
  `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET` están puestos y vuelve a desplegar.

## 6 · La dirección de los avisos, en el panel de Uber

**Para qué:** cuando alguien pide en Uber Eats, Uber avisa a Estook en esta dirección. Sin ella, los
pedidos no llegan a la caja.

1. **Dónde:** en [developer.uber.com](https://developer.uber.com/dashboard), con tu cuenta, entra en la
   app **Estook** y, en el **menú de la izquierda**, pulsa **Webhooks** (el último, debajo de «Test
   Entities»).
2. **Qué debe salir:** «Webhooks», con la tabla vacía y **«No Webhooks»**. Pulsa **«Add Webhook»** (el
   botón negro de arriba a la derecha, o el del centro: hacen lo mismo).
3. Sale la ventana **«Add New Webhook»**, con «Webhook URL Type». Pulsa **«Primary Webhook»** (el de la
   izquierda). **«Other Webhook» no**: Uber solo manda los pedidos al principal.
4. Al elegirlo salen más campos. En el de la dirección (**«Webhook URL»**), pega esta, entera y sin
   espacios:
   `https://efgtzujwjztihyiwgpwg.supabase.co/functions/v1/api/uber/aviso`
5. En **«Authentication Type»**, elige **«Basic HMAC»** («oAuth» no: pediría que Estook diera sus
   propias claves, y no lo usa). Sale **«Signing Key»**: la clave con la que Uber firma cada aviso.
6. **En «Signing Key» va el mismo «Client Secret» de la página «Setup»**, el que ya está en Supabase: así la
   firma cuadra tanto si Uber firma con una como con la otra, y Estook no cambia. **Nunca por el chat**:
   - Pulsa **Cancel**. En el menú de la izquierda, **Setup**. En «Client Secret», pulsa el icono de
     **copiar** (los dos cuadraditos, a la derecha de la fecha; no la papelera roja).
   - Vuelve a **Webhooks** → **Add Webhook** → **Primary Webhook**, pega otra vez la dirección y elige
     **Basic HMAC**.
   - Haz clic en **«Signing Key»** y pega con **Ctrl + V**. **«Secondary Signing Key», vacía.**
   - Pulsa **Save**. **Qué debe salir:** en la tabla, una fila con «Primary», la dirección y «Basic HMAC».
     Mándame una captura de la tabla (no de la clave).
   - **Si dice que la clave no vale** (por larga o por su forma), no inventes otra: mándame captura.
7. **Si sale cualquier otro campo** que no sea la dirección o la autenticación, para y mándame una
   captura antes de pulsar Save: no se rellena nada a ciegas.

La de vuelta (`…/api/uber/vuelta`), en «Redirect URIs», ya está bien puesta: se ve en tus capturas.
«Verify Integration» **todavía no**: es el final, cuando todo esté probado con la tienda de prueba.

## 7 · Conectar la tienda de prueba (cuando Uber la dé)

- **Dónde:** en la caja, **Ajustes** → **Integraciones**. En Uber Eats, **«Conectar»**.
- **Qué debe salir:** la hoja «Conectar Uber Eats», paso 1 de 3, con los dos avisos. Pulsa **«Entrar en
  Uber Eats»** y entra con **la cuenta de la tienda de prueba**.
- Al volver: paso 2, **«Las tiendas de tu cuenta de Uber Eats:»**. Elige la de prueba y **«Conectar esta
  tienda»**. Paso 3: **«Uber Eats conectado»** → **«Ir a Para llevar»**.
- **En Para llevar:** arriba, el logo de Uber con **«Abierta · Uber Eats · 15 min»**.
- **También desde el móvil:** en Estook, **Ajustes** → **Conexiones**, la tarjeta **Uber Eats**: dice
  con qué tienda está conectado, desde cuándo y por quién.
- **Si dice «Este enlace ya no vale»:** tardaste más de 15 minutos; vuelve a empezar desde «Conectar».

## 8 · Un pedido de prueba

- Con **la cuenta de cliente de prueba** de Uber, pide algo a la tienda de prueba.
- **Qué debe salir en la caja:** suena una campanada cada dos segundos, en cualquier pantalla. En
  **Nuevos**, la tarjeta con el nombre, el código, los platos, la nota, **«Acepta en 1:29 o Uber llama
  al local»** contando hacia atrás, y **«Rechazar»** y **«Aceptar · listo HH:MM»**. Arriba, en «Para
  llevar», el número en rojo latiendo.
- Pulsa **Aceptar**. Deja de sonar. El pedido pasa a **En curso** con «#código · total» y llega a la
  pantalla de cocina como una comanda más. **No sale ticket**: lo factura Uber.
- Pulsa **Listo**. Pasa a **Acabados** con **«Espera al repartidor»** y **«Ya lo recogió»**. En la app
  de cliente de prueba, el pedido dice que está listo (puede tardar hasta un minuto si lo marca la
  cocina en vez del tablero).
- Pulsa **«Ya lo recogió»**: sale a **«Ya salieron»**, con el logo de Uber.
- **En Estook, en el Panel**, «Ventas según canal»: el pedido cuenta en **Reparto**.

## 9 · Rechazar, y lo que cancela el cliente

- Haz otro pedido y pulsa **Rechazar**: elige un motivo y **«Rechazar el pedido»**. En la app de
  cliente, el pedido sale cancelado.
- Haz otro y **cancélalo desde la app de cliente** antes de aceptarlo: en la caja suena una vez y la
  tarjeta sale tachada, «Lo ha cancelado el cliente».

## 10 · La tienda

- Toca **«Abierta»** arriba. **Pausar 30 min**: dice **«Pausada · Hasta las …»**, y en la app de
  cliente la tienda no deja pedir. **Volver a abrir**: abierta otra vez.
- **Vamos con retraso +20 min**: dice **«Con retraso · +20 min · hasta …»** durante una hora. No se puede
  quitar antes (Uber no documenta cómo).

## 11 · Ajustes › Integraciones

- **Aceptar solos**: enciéndelo y haz un pedido. Entra solo en **En curso**, sin pulsar nada, y suena una
  vez. Lo acepta la caja: **con la caja apagada, no se acepta solo**.
- **Imprimir al aceptar** (encendido de fábrica): con la impresora de cocina, al aceptar sale la comanda.
  Apágalo y acepta otro: no sale.
- **El aviso** → **Probar**: suena una vez. **Suena en** → **Solo la caja**: en el comandero ya no suena.
- **Desconectar** (dos toques): Uber Eats vuelve a «Sin conectar».
