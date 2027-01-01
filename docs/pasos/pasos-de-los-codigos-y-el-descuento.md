# Pasos de los códigos de vendedor y el descuento para todos

> **Para qué es esto:** poner en marcha la [0247](../decisiones/0247-los-codigos-y-el-descuento-general.md): los códigos de cada vendedor, el registro con el código y el descuento general. **Lleva migración (la 0206) y API.** Stripe sigue en modo prueba: nadie paga de verdad.

## 1 · Fusionar, por este orden

- **Dónde:** en GitHub, primero la **#366** (las ventas por horas) y después la **#367** (los códigos y el descuento para todos).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traer los cambios y poner la migración

- **Dónde:** en PowerShell, en la carpeta de Estook. Uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** la **0206** aplicada, y ninguna pendiente.
- **Si falla:** no sigas y mándame lo que ponga.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Un vendedor y sus códigos

1. En `estook.com/admin/`, entra en **Vendedores** y toca **Nuevo vendedor**. Escribe un nombre de prueba y toca **Crear el vendedor**.
   - **Debe salir:** su ficha, sin ningún código y con **Generar su primer código**.
2. Toca **Generar su primer código** → **Descuento escalonado**.
   - **Debe salir:** una tabla con cuatro escalones y sus precios. No te pregunta de quién es.
3. Cambia el primer escalón a **5** meses.
   - **Debe salir:** los demás se corren solos: el segundo empieza en el mes 6.
4. Toca **Siguiente** y **Generar el código**.
   - **Debe salir:** su QR, su enlace y lo que paga el restaurante, mes a mes.

## 5 · Registrarse con el código

1. Con la cámara del móvil, abre el QR.
   - **Debe salir:** «Crea tu cuenta», con el código y lo que da en verde.
2. Crea una cuenta con otro correo tuyo.
   - **Debe salir:** «Elige tu plan», con cada precio rebajado, el normal tachado y lo que se paga después.
3. Elige **Pro** y paga con la tarjeta de prueba de Stripe, `4242 4242 4242 4242`, con cualquier fecha futura y cualquier número detrás.
   - **Debe salir:** el mismo importe en Estook y en Stripe.
4. En la app, entra en **Ajustes** → **Plan y locales**.
   - **Debe salir:** lo que pagas ahora, cuántos meses quedan y lo que pagarás después.

## 6 · Sin código, y ponerlo después

1. En una ventana de incógnito, abre `estook.com` y toca **Crear cuenta**.
   - **Debe salir:** «¿Tienes un código de vendedor?», y debajo **Continuar sin código**.
2. Sigue sin él y llega a «Elige tu plan». Toca **¿Tienes un código de vendedor?**, escribe el tuyo y toca **Aplicar**.
   - **Debe salir:** los precios bajan al momento.

## 7 · El descuento para todos

**Ojo: esto lo ve todo el mundo en estook.com mientras esté encendido.** Apágalo al acabar.

1. En el admin, **Oferta general** → **Descuento para todos**. Pon cuánto y cuántos meses.
   - **Debe salir:** a la derecha, cómo queda. Y «Sin guardar: todavía no lo ve nadie».
2. Toca **Guardar** y abre `estook.com/precios/`.
   - **Debe salir:** el aviso naranja, y los precios rebajados en las tarjetas y en la tabla.
3. Abre otra vez «Elige tu plan» con la cuenta del paso 6, que tiene código.
   - **Debe salir:** «Tienes dos ofertas. Elige una».
4. Vuelve al admin, apágalo y toca **Guardar**.
   - **Debe salir:** al recargar Precios, los de siempre.

## 8 · De dónde viene cada cliente

- **Dónde:** en el admin, **Clientes** → **De vendedores** y **De la web**.
- **Qué debe salir:** las cuentas de los pasos 5 y 6, en «De vendedores», con el nombre de quien los trajo.

## Al acabar

Cierra los códigos de prueba (en cada código, **Cerrar el código**) y da de baja al vendedor (**Sus datos** → **Dar de baja**).

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla, sin nombres de clientes.
