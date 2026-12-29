# Pasos de la comisión de cada vendedor y los pagos

> **Para qué es esto:** poner en marcha la [0248](../decisiones/0248-la-comision-y-los-pagos.md): lo que gana cada vendedor y apuntar lo que se le paga. **Lleva migración (la 0207) y API.** Stripe sigue en modo prueba: nadie paga de verdad, y Estook no mueve dinero.

## 1 · Fusionar

- **Dónde:** en GitHub, la **#368** (la comisión de cada vendedor y los pagos).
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

- **Qué debe salir:** la **0207** aplicada, y ninguna pendiente.
- **Si falla:** no sigas y mándame lo que ponga.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Un vendedor con su comisión

1. En `estook.com/admin/`, entra en **Vendedores** → **Nuevo vendedor**. Escribe un nombre de prueba y toca **Siguiente**.
   - **Debe salir:** «Cómo cobra», con tres tipos: cuota lineal, pago escalonado y pago inicial.
2. Elige **Pago escalonado** y cambia el primer escalón a **6** meses.
   - **Debe salir:** los demás se corren solos, y abajo, lo que le pagarías si vende tres locales al mes.
3. Toca **Crear el vendedor**.
   - **Debe salir:** su ficha, con «gana este mes» a cero y cuatro pestañas: Clientes, Códigos, Comisión y Pagos.

## 5 · Un cliente suyo que paga

1. Con el QR de su código, crea una cuenta con otro correo tuyo. Elige **Pro** y paga con la tarjeta de prueba `4242 4242 4242 4242`.
2. Vuelve a su ficha en el admin.
   - **Debe salir:** el cliente en su lista, con lo que ha pagado sin IVA y lo que gana tu vendedor. Con un Pro sin descuento y un 20 %: ha pagado 69,00 € y gana 13,80 €.

## 6 · Cambiar su comisión

1. En su ficha, **Comisión** → **Cambiar su comisión**. Pon otra y guarda.
   - **Debe salir:** la nueva en la tabla. Y en **Clientes**, el del paso 5 sigue ganando lo de antes.
2. Entra en **Auditoría**.
   - **Debe salir:** una frase con la comisión de antes y la de ahora.

## 7 · Pagarle, desde el día 1

**Hasta el día 1 no hay ningún mes cerrado**, y Pagos lo dice. El 1 de enero se cierra diciembre solo.

1. Entra en **Vendedores**.
   - **Debe salir:** «Diciembre está cerrado», con lo que falta por pagar.
2. Toca **Ver los pagos** y, en tu vendedor, **Apuntar el pago**.
   - **Debe salir:** los locales que no cuentan, arriba y en rojo con su porqué, si los hay; y la cuenta: su comisión, el IVA, la retención y lo que hay que pagarle.
3. Escribe un número de factura inventado y toca **Apuntar el pago**. **Ojo: un pago apuntado no se cambia.**
   - **Debe salir:** «Pagado».
4. En su ficha, **Pagos** → **Descargar su resumen**.
   - **Debe salir:** un PDF con cada local y lo que ha ganado con él.

## 8 · Darlo de baja

1. En su ficha, **Sus datos** → **Dar de baja**.
   - **Debe salir:** dos opciones: «Ha fallado a su contrato» y «Se va sin haber fallado», con doce meses puestos.
2. Elige la segunda, escribe **3** y confirma.
   - **Debe salir:** «De baja» junto a su nombre, y hasta cuándo sigue ganando.

## Antes de pagar a un vendedor de verdad

Un asesor tiene que ver su contrato: si es agente comercial, su retención, qué pasa cuando se va (0245, apartado 7) y qué pasa con un cliente suyo que se va y vuelve (0248, apartado 7).

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla, sin nombres de clientes.
