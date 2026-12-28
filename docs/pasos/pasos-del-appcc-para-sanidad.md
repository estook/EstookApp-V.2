# Pasos del APPCC, para Sanidad

> **Para qué es esto:** poner en marcha la [0239](../decisiones/0239-el-appcc-para-sanidad.md): los papeles, el plan escrito, seguir un lote, retirar un producto y enseñárselo todo a Sanidad. Lleva **una migración (0202) y la API**. Antes tiene que estar fusionada [la cocina](pasos-del-appcc-la-cocina.md) (la 0201).

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «APPCC, para Sanidad (0239)». **Después de la de la cocina, nunca antes.**
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerla y poner la migración

En PowerShell, en la carpeta del proyecto, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que se ha aplicado la **0202** y que está todo al día, con 202.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Los papeles, en IKATZ

1. En **Servicio** → **APPCC**, abre la vista **Papeles**.
   - **Debe salir:** en rojo lo que falta y en verde lo que está al día.
2. Toca **Certificado de plagas** → **Guardar el papel** → **Hacer una foto**, y hazla a cualquier factura.
   - **Debe salir:** la foto y los datos que ha leído Fogón, para corregirlos. Toca **Guardar**.
3. En **Hoy**, toca **Lavarse las manos** y **Leído**.
   - **Debe salir:** que desaparece de la lista.

## 5 · El plan, cuando cambia la carta

1. En la **Carta**, crea un plato que se llame **Tartar de atún**.
2. Vuelve a **Papeles** → **El plan de autocontrol**.
   - **Debe salir:** «Hay que revisarlo», con el tartar.
3. Toca **Ver el cambio** y **Aprobar versión 2**.
   - **Debe salir:** «Versión 2». Después puedes borrar el plato.

## 6 · Un lote, y retirarlo

**Hazlo con una compra inventada, no con género de verdad: al final lo da de baja del Almacén.**

1. En **Compras**, registra 1 kg de algo con el lote **PRUEBA-1**, y ponlo en la ficha de un plato.
2. En **APPCC** → **Historial** → **Buscar un lote**, escribe **PRUEBA**.
   - **Debe salir:** quién lo trajo, cuándo llegó y el plato que lo lleva.
3. Toca **Retirar este lote** y sigue los cinco pasos. En el tercero, **mira el aviso, pero no lo mandes a nadie**.
   - **Debe salir:** el expediente en PDF, y ese género fuera del Almacén.
4. **Vuelve a poner el plato a la venta**, si lo quitaste.

## 7 · Para Sanidad

1. Toca **Para Sanidad** (en el móvil, el escudo de arriba).
   - **Debe salir:** los diez apartados, a pantalla entera, y nada que se pueda cambiar.
2. Entra en **Temperaturas** y vuelve.
3. Toca **PDF**.
   - **Debe salir:** el documento con su portada y su índice. Del equipo, **solo las iniciales**: si ves un nombre entero, dímelo.

## 8 · El Panel

1. Abre el **Panel**.
   - **Debe salir:** el widget **APPCC**, con lo que falta hoy.
2. Toca su botón.
   - **Debe salir:** lo que toca hacer, ya abierto.

Si tienes más de un restaurante, en el **Centro de control** sale **APPCC**: arriba, el que tiene un problema.

## 9 · Las fichas de los planes

1. Abre **estook.com** en el móvil y baja hasta los precios.
   - **Debe salir:** en los cuatro planes, «APPCC digital: registros, trazabilidad e informe para Sanidad».

## Qué decirme

«La 123, bien», o en qué paso falla y qué sale.
