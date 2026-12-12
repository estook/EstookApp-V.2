# Pasos de Glovo, los pedidos (M29 · Glovo · 1, 0184)

> **Para qué es esto:** poner en producción lo de la
> [0184](../decisiones/0184-m29-glovo-los-pedidos.md) y probarlo. Trae la migración 0162, la API y
> Estook TPV. **En este orden**: fusionar, migrar, desplegar. Los pasos 1 a 5 se hacen ya; **del 6 en
> adelante hace falta que Glovo dé el acceso de integrador** (pedido el 12-dic, sin respuesta).
>
> **Importante:** mientras no pongas `GLOVO_TOKEN`, Glovo sale en **«Próximamente»** en todas partes y
> nada cambia para IKATZ. Lo único que se ve ya son **los textos nuevos del tablero**, también en los
> pedidos de Uber y del local: «Pedido listo», «Por recoger», «Esperando al cliente», «Pedido
> entregado», «Pedido recogido» y «Entregados».

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«M29 · Glovo · 1 · Los pedidos (0184)»**.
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

## 3 · Migrar la base (la 0162)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0162** (`glovo_los_pedidos`), y nada en rojo.
- **Si sale algo en rojo:** no sigas; cópiame lo que pone.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**.
- **Para comprobarlo:**

```powershell
.\estook.cmd bd:comprobar-api
```

- **Qué debe salir:** todo en verde.

## 5 · La caja, con los textos nuevos

- **Dónde:** en la caja de IKATZ, arriba, **«Para llevar»**.
- **Qué debe salir:** arriba, **Glovo con «Próximamente»** (aún no tiene su clave) y Uber Eats como
  siempre. Haz un pedido del local con **«Para llevar del local»** y mándalo a cocina: en **En curso**,
  el botón verde **«Pedido listo»**, a lo ancho de la tarjeta. Al tocarlo pasa a **Acabados**, debajo de
  **«Por recoger»**, con **«Esperando al cliente»** y **«Cobrar»**. Cóbralo: sale en **«Entregados»**.
- **Mira también en el móvil**: ningún texto ni botón se sale de su tarjeta.
- **Si algo se sale o se corta:** hazme una captura.

---

**Del 6 en adelante, cuando Glovo dé el acceso.**

## 6 · Poner la clave de Glovo

- **Dónde:** en Supabase → tu proyecto → **Edge Functions** → **Secrets**.
- Añade **`GLOVO_TOKEN`** con la clave que te dé Glovo (**nunca por el chat**) y **`GLOVO_ENTORNO`** con
  `pruebas`.
- **Qué debe salir:** en la caja, arriba, Glovo pasa de «Próximamente» a **«Sin conectar»** en rojo.

## 7 · Conectar Glovo

- **Dónde:** en la caja, **Ajustes › Integraciones** → en Glovo, **«Conectar»**.
- **Qué debe salir:** la hoja **«Conectar Glovo»**, con **tu código para Glovo** (como `EST-7K2QX9`).
  Pulsa **«Copiar»** y mándaselo a tu gestor de Glovo, con las tres direcciones de los avisos que ya le
  diste. Pulsa **«Código enviado»**: sale **«Esperando a Glovo»**. Pulsa **«Entendido»**.
- En la lista de plataformas, Glovo dice **«Esperando a Glovo»** en ámbar.

## 8 · El primer pedido de prueba

- **Qué hacer:** pide a Glovo que mande un pedido de prueba a tu tienda.
- **Qué debe salir:** suena la campana y entra en **Nuevos**, con el **código de recogida** grande en
  amarillo, la **alergia** en rojo si la hay y **«El repartidor llega a las…»**. En Integraciones, Glovo
  pasa a **«Conectado»** en verde.
- Pulsa **«Aceptar»**: sale en cocina y en **En curso**. Prueba **«+5»** (si sale) y **«Pedido listo»**.
  En **Acabados**, «Esperando al repartidor» y **«Pedido recogido»**. Cuando Glovo avise de que se
  recogió, sale solo.
- **Si no entra nada en un minuto:** cópiame lo que te diga Glovo de su pedido de prueba.

## 9 · Cancelar y cerrar la tienda

- Pide otro pedido de prueba y pulsa **«Cancelar»**: elige un motivo. **Qué debe salir:** el aviso de
  que **no se deshace** y de los **5 € + IVA**; al confirmar, «#… cancelado: Glovo se lo dice al cliente».
- Arriba, toca **Glovo · Abierta** → **30 min**: pasa a **«Cerrada»** en rojo. Vuelve a tocarla →
  **«Volver a abrir»**.

## 10 · Aceptar solos

- En **Ajustes › Integraciones**, en la tarjeta de Glovo, enciende **«Aceptar solos»**.
- **Qué debe salir:** el siguiente pedido de prueba entra ya aceptado y va a cocina, con la caja
  encendida. Apágalo después si no lo quieres así.
